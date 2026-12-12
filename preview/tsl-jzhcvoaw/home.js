/* Swipe cards: scroll-snap (RTL-safe), dots, arrows. No autoplay. */
(function () {
  document.querySelectorAll(".card, .shot, .tstrip").forEach(function (card) {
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
      b.setAttribute("aria-label", (card.getAttribute("data-dot") || "صورة") + " " + (i + 1) + " من " + imgs.length);
      b.addEventListener("click", function () { go(i); });
      dots.appendChild(b);
    });

    var rtl = getComputedStyle(track).direction === "rtl";
    var settle = 0, touched = false;
    ["pointerdown", "touchstart", "wheel"].forEach(function (ev) {
      track.addEventListener(ev, function () { touched = true; }, { passive: true });
    });

    function go(i) {
      i = Math.max(0, Math.min(imgs.length - 1, i));
      var step = imgs.length > 1 ? (imgs[1].getBoundingClientRect().left - imgs[0].getBoundingClientRect().left) : 0;
      var max = track.scrollWidth - track.clientWidth;
      var target = step * i;
      target = rtl ? Math.max(-max, Math.min(0, target)) : Math.max(0, Math.min(max, target));
      touched = false;
      clearTimeout(settle);
      if (reduce || !track.scrollTo) track.scrollLeft = target;
      else {
        track.scrollTo({ left: target, behavior: "smooth" });
        settle = setTimeout(function () {
          settle = 0;
          if (!touched && Math.abs(track.scrollLeft - target) > 2) track.scrollLeft = target;
          cur = nearest(); paint();
        }, 700);
      }
      cur = i;
      paint();
    }

    function nearest() {
      var t = track.getBoundingClientRect(), best = 0, bd = Infinity;
      imgs.forEach(function (im, i) {
        var r = im.getBoundingClientRect();
        var d = rtl ? Math.abs(t.right - r.right) : Math.abs(r.left - t.left);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }

    function edges() {
      var max = track.scrollWidth - track.clientWidth, sl = track.scrollLeft;
      if (rtl) return { start: sl >= -1, end: sl <= -max + 1 };
      return { start: sl <= 1, end: sl >= max - 1 };
    }

    function paint() {
      if (dots) [].forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === cur ? "true" : "false"); });
      if (tag) tag.textContent = imgs[cur].getAttribute("data-t") || "";
      var e = edges();
      if (prev) prev.disabled = e.start;
      if (next) next.disabled = e.end;
    }

    if (prev) prev.addEventListener("click", function () { go(cur - 1); });
    if (next) next.addEventListener("click", function () { go(cur + 1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(function () { if (settle) return; cur = nearest(); paint(); }); }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(cur + 1); e.preventDefault(); }   /* RTL: left = next */
      if (e.key === "ArrowRight") { go(cur - 1); e.preventDefault(); }
    });
    cur = nearest();
    paint();
  });
})();
