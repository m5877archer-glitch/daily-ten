// Holiday shop bar: a slim bar pinned to the bottom of every page, so the
// shop is one tap away on every question, not only after the last answer.
// Taps are tracked as /shop-bar (Cloudflare page view, same trick as trackPath).
(function () {
  var PRODUCTS = [
    { img: "img/products/hoodie-front.jpg",    name: "hoodie" },
    { img: "img/products/ornament.jpg",        name: "ornament" },
    { img: "img/products/tee-cream-front.jpg", name: "IYKYK tee" },
    { img: "img/products/pint-glass.jpg",      name: "pint glass" },
    { img: "img/products/candle.jpg",          name: "candle" },
    { img: "img/products/coaster.jpg",         name: "coaster" },
    { img: "img/products/crop-tee-front.jpg",  name: "crop tee" }
  ];

  function pacificParts() {
    var s = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
    var p = s.split("-");
    return { y: +p[0], m: +p[1], d: +p[2], key: s };
  }

  function message(t) {
    // Christmas order-by date: Fourthwall print-on-demand cutoff (confirm each year).
    if (t.m === 12 && t.d <= 10) {
      var left = 10 - t.d;
      var when = left === 0 ? "Today is the last day" : (left === 1 ? "1 day left" : left + " days left");
      return when + " to order for Christmas.";
    }
    if (t.m === 11) return "Gifts for the friend who sends you the quiz.";
    return "Gear for people who play 10Everyday.";
  }

  function offer(t) {
    // QUIZ25: 25% off for everyone through Dec 10, 2026. After that, the subscriber perk.
    if (t.y === 2026 && (t.m === 11 || (t.m === 12 && t.d <= 10))) {
      return 'Code <b style="display:inline;font-size:inherit;letter-spacing:.03em;">QUIZ25</b> takes 25% off.';
    }
    return "Subscribers get 20% off.";
  }

  function track(path) {
    try {
      var back = location.pathname + location.search + location.hash;
      history.pushState(null, "", path);
      setTimeout(function () { try { history.replaceState(null, "", back); } catch (e) {} }, 120);
    } catch (e) {}
  }

  function build() {
    var t = pacificParts();
    if (document.getElementById("shopBar")) return;
    try { if (localStorage.getItem("tenShopBarHidden") === t.key) return; } catch (e) {}

    var start = Date.UTC(t.y, 0, 0);
    var doy = Math.floor((Date.UTC(t.y, t.m - 1, t.d) - start) / 86400000);
    var prod = PRODUCTS[doy % PRODUCTS.length];

    var css = document.createElement("style");
    css.textContent =
      "#shopBar{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#1e3a1e;color:#f7f4ec;" +
      "font-family:Georgia,'Times New Roman',serif;border-top:3px solid #b23a48;box-shadow:0 -2px 10px rgba(0,0,0,.25);}" +
      "#shopBar .sbin{max-width:640px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:8px 12px;}" +
      "#shopBar img{width:44px;height:44px;object-fit:cover;border-radius:4px;background:#fff;flex:none;}" +
      "#shopBar .sbt{flex:1;font-size:.88rem;line-height:1.25;}" +
      "#shopBar .sbt b{display:block;font-size:.95rem;}" +
      "#shopBar .sbgo{flex:none;background:#b23a48;color:#fff;text-decoration:none;font-weight:bold;" +
      "padding:10px 14px;border-radius:4px;font-size:.95rem;white-space:nowrap;}" +
      "#shopBar .sbx{flex:none;background:none;border:0;color:#cfc8b5;font-size:1.3rem;line-height:1;cursor:pointer;padding:4px;}" +
      "body.hasShopBar{padding-bottom:84px !important;}";
    document.head.appendChild(css);

    var bar = document.createElement("div");
    bar.id = "shopBar";
    bar.setAttribute("role", "complementary");
    bar.setAttribute("aria-label", "10Everyday holiday shop");
    bar.innerHTML =
      '<div class="sbin">' +
        '<img src="/' + prod.img + '" alt="The 10Everyday ' + prod.name + '">' +
        '<div class="sbt"><b>&#127873; The 10Everyday holiday shop</b>' + message(t) + ' ' + offer(t) + '</div>' +
        '<a class="sbgo" href="/shop" target="_blank" rel="noopener">Shop</a>' +
        '<button class="sbx" type="button" aria-label="Hide the shop bar for today">&times;</button>' +
      '</div>';
    document.body.appendChild(bar);
    document.body.classList.add("hasShopBar");

    bar.querySelector(".sbgo").onclick = function () { track("/shop-bar"); };
    bar.querySelector(".sbx").onclick = function () {
      bar.remove();
      document.body.classList.remove("hasShopBar");
      try { localStorage.setItem("tenShopBarHidden", t.key); } catch (e) {}
      track("/shop-bar-hide");
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
