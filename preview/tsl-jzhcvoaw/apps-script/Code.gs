/**
 * Tafsela orders -> Google Sheet.
 * Deploy: Extensions > Apps Script (from the Sheet) > paste this > Deploy > New deployment >
 * type "Web app", Execute as "Me", Who has access "Anyone" > copy the /exec URL into submit.js (ENDPOINT).
 * Returns JSON {ok:true,id} only after the row is really written.
 */
var SHEET_NAME = 'الطلبات';
var HEADERS = ['الوقت', 'رقم الطلب', 'المصدر', 'النوع', 'العدد', 'المنتج', 'المقاسات',
  'التاريخ المطلوب', 'المحافظة', 'الاسم', 'رقم الواتساب', 'الإضافات', 'ملاحظات', 'الرسالة كاملة'];

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function clean_(v) {
  var s = (v === null || v === undefined) ? '' : String(v).trim();
  if (s.length > 4000) s = s.slice(0, 4000);
  return /^[=+\-@]/.test(s) ? "'" + s : s; // block formula injection
}
function doGet() { return out_({ ok: true, service: 'tafsela-orders' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var name = clean_(d.name), phone = clean_(d.phone), id = clean_(d.id);
    if (!name || String(phone).replace(/\D/g, '').length < 9) return out_({ ok: false, error: 'invalid' });
    if (!id) return out_({ ok: false, error: 'no-id' });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    }
    // retry-safe: same id already saved -> confirm without a duplicate row
    var last = sh.getLastRow();
    if (last > 1) {
      var ids = sh.getRange(2, 2, last - 1, 1).getValues();
      for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) return out_({ ok: true, id: id, dup: true });
    }
    sh.appendRow([
      new Date(), id, clean_(d.source), clean_(d.audience), clean_(d.count), clean_(d.product), clean_(d.sizes),
      clean_(d.date), clean_(d.governorate), name, "'" + phone, clean_(d.adds), clean_(d.notes), clean_(d.message)
    ]);
    SpreadsheetApp.flush();
    return out_({ ok: true, id: id });
  } catch (err) {
    return out_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
