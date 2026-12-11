/* Quick inquiry: piece, approximate count, batch name -> review -> WhatsApp. No prices. */
(function () {
  var WA = "201129234241", f = document.getElementById("qf");
  var rv = document.getElementById("review"), rvt = document.getElementById("rv"), err = document.getElementById("err"), go = document.getElementById("go");
  if (TafselaSubmit.enabled) {
    var sub = document.querySelector(".sub"), note = document.querySelector(".note");
    if (sub) sub.textContent = "3 خطوات بس، وبعدها بتكمّل معانا على واتساب. بنسجّل استفسارك عندنا الأول، وبعدين بنفتحلك واتساب.";
    if (note) note.textContent = "الزر ده بيسجّل استفسارك عندنا وبيفتح واتساب برسالة جاهزة. لو التسجيل فشل بنقولك ومابنفتحش واتساب.";
  }
  var ready = false, sending = false, oid = null;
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
    if (!TafselaSubmit.enabled) {
      var u0 = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg());
      var w0 = window.open(u0, "_blank");
      if (w0) w0.opener = null;
      else { err.hidden = false; err.className = "err"; err.innerHTML = 'المتصفح منع الفتح التلقائي. <a href="' + u0 + '" target="_blank" rel="noopener">دوس هنا لفتح واتساب</a>.'; }
      return;
    }
    if (sending) return;
    sending = true; go.disabled = true; go.textContent = "بنحفظ طلبك…"; err.hidden = true;
    if (!oid) oid = TafselaSubmit.newId();
    TafselaSubmit.save({
      id: oid, source: "المسار السريع", audience: "", count: val("count"), product: val("piece"), sizes: "",
      date: "", governorate: "", name: f.batch.value.trim(), phone: "", adds: "", notes: "اسم الدفعة: " + f.batch.value.trim(),
      message: msg()
    }).then(function () {
      oid = null; sending = false; go.disabled = false; go.textContent = "افتح واتساب وابعت الرسالة";
      var url = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg());
      var w = window.open(url, "_blank");
      if (w) w.opener = null;
      err.hidden = false; err.className = "err ok";
      if (w) err.textContent = "استفسارك اتسجل عندنا. فتحنا واتساب والرسالة جاهزة — دوس إرسال هناك.";
      else err.innerHTML = 'استفسارك اتسجل عندنا. المتصفح منع الفتح التلقائي — <a href="' + url + '" target="_blank" rel="noopener">دوس هنا لفتح واتساب</a>.';
    }).catch(function () {
      sending = false; go.disabled = false; go.textContent = "افتح واتساب وابعت الرسالة";
      err.hidden = false; err.className = "err";
      err.innerHTML = 'ماقدرناش نسجل استفسارك، ومافتحناش واتساب. اتأكد من النت وجرب تاني. <button type="button" class="retry" id="retry">جرب تاني</button>';
      document.getElementById("retry").addEventListener("click", function () { f.requestSubmit ? f.requestSubmit() : go.click(); });
    });
  });
})();
