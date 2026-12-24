#!/usr/bin/env python3
"""Download any photo listed in img/photos.json that isn't in the repo yet.

Runs on GitHub's servers (the fetch-photos workflow), resizes each photo to
1200px wide and saves it as a JPG, so quiz pages never depend on another
site to load an image.
"""
import io, json, os, re, sys, urllib.parse, urllib.request
from PIL import Image

MANIFEST = "img/photos.json"
WIDTH = 1200

UA = ("10EverydayPhotoFetch/1.0 (https://10everyday.com; hello@10everyday.com) Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/129.0 Safari/537.36")

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    return urllib.request.urlopen(req, timeout=60).read()

def candidates(p):
    # Wikimedia Commons photos: Special:FilePath redirects to the file itself.
    if p.get("commons_file"):
        yield "commons", "https://commons.wikimedia.org/wiki/Special:FilePath/%s?width=1600" % urllib.parse.quote(p["commons_file"])
        return
    # 1. The photo page's og:image, which points at images.unsplash.com.
    yield "page", None
    # 2. Unsplash's public download link.
    yield "download", "https://unsplash.com/photos/%s/download?force=true" % p["unsplash_id"]

def fetch(p):
    errs = []
    for how, url in candidates(p):
        try:
            if how == "page":
                html = get(p["page"]).decode("utf-8", "replace")
                m = re.search(r'property="og:image" content="([^"]+)"', html) or \
                    re.search(r'(https://images\.unsplash\.com/photo-[^"?\s]+)', html)
                if not m:
                    raise ValueError("no og:image on page")
                url = m.group(1).split("?")[0] + "?w=1600&fm=jpg&q=85"
            return get(url)
        except Exception as e:
            errs.append("%s: %s" % (how, e))
    raise RuntimeError("; ".join(errs))

def commons_credit(name):
    """Look up author and license for a Commons file via the public API."""
    api = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo"
           "&iiprop=extmetadata&titles=" + urllib.parse.quote("File:" + name))
    data = json.loads(get(api))
    page = next(iter(data["query"]["pages"].values()))
    meta = page["imageinfo"][0]["extmetadata"]
    strip = lambda v: re.sub(r"<[^>]+>", "", v or "").strip()
    return {"author": strip(meta.get("Artist", {}).get("value")),
            "license": strip(meta.get("LicenseShortName", {}).get("value"))}

def credits(photos):
    # Keep credits already looked up, so a busy Commons API can't wipe them.
    try:
        with open("img/photos-credits.json") as fh:
            out = json.load(fh)
    except Exception:
        out = {}
    for p in photos:
        if p.get("commons_file") and not out.get(p["file"], {}).get("license"):
            try:
                out[p["file"]] = commons_credit(p["commons_file"])
            except Exception as e:
                out[p["file"]] = {"error": str(e)}
    with open("img/photos-credits.json", "w") as fh:
        json.dump(out, fh, indent=2)

def main():
    with open(MANIFEST) as fh:
        photos = json.load(fh)["photos"]
    report = []
    for p in photos:
        out = p["file"]
        if os.path.exists(out):
            continue
        try:
            im = Image.open(io.BytesIO(fetch(p))).convert("RGB")
            if im.width > WIDTH:
                im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
            os.makedirs(os.path.dirname(out), exist_ok=True)
            im.save(out, quality=82, optimize=True, progressive=True)
            print("saved", out, im.size)
        except Exception as e:
            print("FAILED", out, e)
            report.append("%s  %s" % (out, e))
    credits(photos)
    # Leave a readable report in the repo so failures are visible without
    # opening the Actions log.
    with open("img/photos-report.txt", "w") as fh:
        fh.write("\n".join(report) + "\n" if report else "All photos present.\n")

if __name__ == "__main__":
    main()
