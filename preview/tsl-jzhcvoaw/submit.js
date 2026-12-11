/* Shared order saving: POST to the Apps Script web app and wait for its JSON confirmation.
   Resolves only when the server says ok:true. Anything else rejects (so callers never say "done" early).
   Content-Type is text/plain on purpose: it is a "simple" request, so no CORS preflight (Apps Script can't answer one). */
(function () {
  // Paste the deployed Apps Script web app URL here (ends with /exec). See apps-script/Code.gs.
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbz8mxWqqRTGPwFa3wDc9VbzdTHjMABPqhDH302Tab4SOgvQzWCJti91PbZIGNrd2ctb/exec";
  var TIMEOUT_MS = 20000;

  function newId() {
    return "T" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function save(payload) {
    if (!ENDPOINT) return Promise.reject(new Error("no-endpoint"));
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("http-" + r.status);
      return r.json();
    }).then(function (j) {
      if (!j || j.ok !== true) throw new Error((j && j.error) || "not-ok");
      return j;
    }).catch(function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  // enabled=false while ENDPOINT is empty: pages then fall back to the plain WhatsApp flow (no saving, no claims of saving).
  window.TafselaSubmit = { save: save, newId: newId, enabled: !!ENDPOINT };
})();
