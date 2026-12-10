/* Theme: follows the device preference, remembers the manual choice. Load in <head> (no flash). */
(function () {
  var KEY = "tafsela-theme", root = document.documentElement, saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var dark = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  function apply(t) {
    root.setAttribute("data-theme", t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#191919" : "#FFFAE3");
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-label", t === "dark" ? "التبديل للوضع الفاتح" : "التبديل للوضع الداكن");
      b.textContent = t === "dark" ? "☀" : "☾";
    });
  }
  apply(saved || (dark ? "dark" : "light"));
  document.addEventListener("DOMContentLoaded", function () {
    apply(root.getAttribute("data-theme"));
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try { localStorage.setItem(KEY, t); } catch (e) {}
        apply(t);
      });
    });
  });
})();
