/* Quick inquiry: piece, approximate count, batch name -> review -> WhatsApp. No prices. */
(function () {
  var WA = "201129234241", f = document.getElementById("qf");
  var rv = document.getElementById("review"), rvt = document.getElementById("rv"), err = document.getElementById("err"), go = document.getElementById("go");
  var ready = false;
  var p = new URLSearchParams(location.search).get("p");
  if (p) [].forEach.call(f.querySelectorAll('input[name=piece]'), function (i) { if (i.value === p) i.checked = true; });
  function val(n) { var c = f.querySelector('input[name=' + n + ']:checked'); return c ? c.value : ""; }
  function msg() {
    return "استفسار سريع من موقع تفصيلة\nالقطعة: " + val("piece") + "\nالعدد التقريبي: " + val("count") +
      "\nاسم الدفعة: " + f.batch.value.trim() + "\n(المصدر: المسار السريع)";
  }
  function reset() { ready = false; rv.hidden = true; err.hidden = true; go.textContent = "راجع واستفسر على واتساب"; }
  f.addEventListener("change", reset);
  f.addEventListener("input", reset);
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!val("piece") || !val("count") || !f.batch.value.trim()) { err.textContent = "اختار القطعة والعدد واكتب اسم الدفعة الأول."; err.hidden = false; return; }
    err.hidden = true;
    if (!ready) {
      rvt.textContent = val("piece") + " · " + val("count") + " · " + f.batch.value.trim();
      rv.hidden = false; ready = true; go.textContent = "افتح واتساب وابعت الرسالة";
      rv.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    var url = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg());
    var w0 = window.open(url, "_blank");
    if (w0) w0.opener = null;
    else { err.hidden = false; err.className = "err"; err.innerHTML = 'المتصفح منع الفتح التلقائي. <a href="' + url + '" target="_blank" rel="noopener">دوس هنا لفتح واتساب</a>.'; }
  });
})();
