/* Swipe cards: scroll-snap (RTL-safe), dots, arrows. No autoplay. */
(function () {
  document.querySelectorAll(".card, .shot").forEach(function (card) {
    var track = card.querySelector(".track"), imgs = [].slice.call(track.children);
    var dots = card.querySelector(".dots"), tag = card.querySelector(".tag");
    var prev = card.querySelector(".prev"), next = card.querySelector(".next"), cur = 0;
    imgs.forEach(function (im, i) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", "صورة " + (i + 1) + " من " + imgs.length);
      b.addEventListener("click", function () { go(i); });
      dots.appendChild(b);
    });
    function go(i) {
      i = Math.max(0, Math.min(imgs.length - 1, i));
      imgs[i].scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "start", block: "nearest" });
    }
    function sync() {
      var w = track.clientWidth || 1;
      cur = Math.max(0, Math.min(imgs.length - 1, Math.round(Math.abs(track.scrollLeft) / w)));
      [].forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === cur ? "true" : "false"); });
      tag.textContent = imgs[cur].getAttribute("data-t") || "";
      prev.disabled = cur === 0; next.disabled = cur === imgs.length - 1;
    }
    prev.addEventListener("click", function () { go(cur - 1); });
    next.addEventListener("click", function () { go(cur + 1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(sync); }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(cur + 1); e.preventDefault(); }       // RTL: left = next
      if (e.key === "ArrowRight") { go(cur - 1); e.preventDefault(); }
    });
    sync();
  });
})();
