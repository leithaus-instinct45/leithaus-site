/* Swipe cards: scroll-snap (RTL-safe), dots, arrows. No autoplay. */
(function () {
  document.querySelectorAll(".card, .shot").forEach(function (card) {
    var track = card.querySelector(".track");
    if (!track) return;
    var imgs = [].slice.call(track.children);
    if (!imgs.length) return;
    var dots = card.querySelector(".dots"), tag = card.querySelector(".tag");
    var prev = card.querySelector(".prev"), next = card.querySelector(".next");
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cur = 0;

    var PREV_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" style="display:block"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var NEXT_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" style="display:block"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    if (prev && !prev.querySelector("svg")) prev.innerHTML = PREV_SVG;
    if (next && !next.querySelector("svg")) next.innerHTML = NEXT_SVG;

    if (dots) imgs.forEach(function (im, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "صورة " + (i + 1) + " من " + imgs.length);
      b.addEventListener("click", function () { go(i); });
      dots.appendChild(b);
    });

    function go(i) {
      i = Math.max(0, Math.min(imgs.length - 1, i));
      var r = imgs[i].getBoundingClientRect(), t = track.getBoundingClientRect();
      track.scrollBy({ left: r.left - t.left, behavior: reduce ? "auto" : "smooth" });
      cur = i;
      paint();
    }

    function nearest() {
      var t = track.getBoundingClientRect(), best = 0, bd = Infinity;
      imgs.forEach(function (im, i) {
        var d = Math.abs(im.getBoundingClientRect().left - t.left);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }

    function paint() {
      if (dots) [].forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === cur ? "true" : "false"); });
      if (tag) tag.textContent = imgs[cur].getAttribute("data-t") || "";
      if (prev) prev.disabled = cur === 0;
      if (next) next.disabled = cur === imgs.length - 1;
    }

    if (prev) prev.addEventListener("click", function () { go(cur - 1); });
    if (next) next.addEventListener("click", function () { go(cur + 1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(function () { cur = nearest(); paint(); }); }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(cur + 1); e.preventDefault(); }   /* RTL: left = next */
      if (e.key === "ArrowRight") { go(cur - 1); e.preventDefault(); }
    });
    cur = nearest();
    paint();
  });
})();
