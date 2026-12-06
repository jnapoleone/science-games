/**
 * Science Games: records answers in the "Science progress" Sheet.
 *
 * ONLY NEEDED IF Code.gs NO LONGER HAS A function called doPost. Paste this at the bottom of Code.gs
 * (next to the parent-doGet block), save, then Deploy > Manage deployments > pencil > Version: New version > Deploy.
 * If Code.gs already has a doPost, don't add this one: Apps Script keeps only one function with that name.
 *
 * The games send {"events":[{at, device, app, kind, item, result, value, event_id}, ...]} as text.
 * This can only ADD rows. Every field must match a strict pattern (so nobody can inject a formula),
 * repeats are skipped by event_id, and requests are rate-limited.
 * Every helper name starts with SR_ so nothing clashes with the rest of the script.
 */
const SR_COLUMNS = ['received_at', 'at', 'device', 'app', 'kind', 'item', 'result', 'value', 'event_id'];
const SR_MAX_BODY = 131072;     // bytes per request
const SR_MAX_BATCH = 200;       // events per request (the games send at most 200)
const SR_PER_MINUTE = 120;      // requests per minute, all devices together
const SR_MAX_ROWS = 200000;     // stops junk from filling the Sheet
const SR_DEDUPE = 20000;        // recent rows checked for repeats
const SR_WORD = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const SR_VALUE = /^[A-Za-z0-9][A-Za-z0-9 _.:-]{0,63}$/;
const SR_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/;
const SR_DEVICE = /^([0-9a-f]{12}|nostorage000)$/;
const SR_WHEN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

function SR_reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function SR_underLimit() {
  const cache = CacheService.getScriptCache();
  const key = 'sr-rate-' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(key) || 0);
  if (n >= SR_PER_MINUTE) return false;
  cache.put(key, String(n + 1), 120);
  return true;
}

function SR_opt(v, re) {
  const s = v === undefined || v === null ? '' : String(v);
  return s === '' || re.test(s) ? s : null;
}

function SR_row(e, now) {
  if (!e || typeof e !== 'object') return null;
  const at = String(e.at), device = String(e.device), app = String(e.app), kind = String(e.kind), id = String(e.event_id);
  const item = SR_opt(e.item, SR_WORD), result = SR_opt(e.result, SR_WORD), value = SR_opt(e.value, SR_VALUE);
  if (!SR_WHEN.test(at) || !SR_DEVICE.test(device) || !SR_WORD.test(app) || !SR_WORD.test(kind) || !SR_ID.test(id)) return null;
  if (item === null || result === null || value === null) return null;
  return [now, at, device, app, kind, item, result, value, id];
}

function doPost(request) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    const body = request && request.postData && request.postData.contents;
    if (!body || body.length > SR_MAX_BODY) return SR_reply({ ok: false });
    if (!SR_underLimit()) return SR_reply({ ok: false, error: 'busy' });
    const data = JSON.parse(body);
    if (!data || !Array.isArray(data.events) || data.events.length > SR_MAX_BATCH) return SR_reply({ ok: false });

    lock.waitLock(20000);
    locked = true;
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) { sheet.appendRow(SR_COLUMNS); sheet.setFrozenRows(1); }
    const last = sheet.getLastRow();
    if (last >= SR_MAX_ROWS) return SR_reply({ ok: false, error: 'full' });

    const seen = {};
    const n = Math.min(last - 1, SR_DEDUPE);
    if (n > 0) sheet.getRange(last - n + 1, 9, n, 1).getValues().forEach(function (r) { seen[r[0]] = true; });

    const now = new Date().toISOString();
    const rows = [];
    let repeats = 0, rejected = 0;
    data.events.forEach(function (e) {
      const row = SR_row(e, now);
      if (!row) { rejected++; return; }
      if (seen[row[8]]) { repeats++; return; }
      seen[row[8]] = true;
      rows.push(row);
    });
    if (rows.length) {
      const range = sheet.getRange(last + 1, 1, rows.length, SR_COLUMNS.length);
      range.setNumberFormat('@'); // keep every value as plain text
      range.setValues(rows);
    }
    return SR_reply({ ok: true, added: rows.length, repeats: repeats, rejected: rejected });
  } catch (err) {
    return SR_reply({ ok: false });
  } finally {
    if (locked) lock.releaseLock();
  }
}
