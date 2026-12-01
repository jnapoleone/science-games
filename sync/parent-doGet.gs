/**
 * Science Games: parent progress summary (read-only).
 *
 * PASTE THIS AT THE BOTTOM of the existing Apps Script attached to the "Science progress" Sheet.
 * Leave the existing doPost exactly as it is: answers keep being recorded the same way.
 * (If the script already has a function called doGet, delete that one first.)
 *
 * Same summary shape as the Geography and English sheets, so one parent key and one parents page cover every subject.
 * doGet returns a SUMMARY only (per deck, per question, answers per day), with no device ids and no raw rows,
 * and only to a request that carries the parent key. The key lives in
 * Project Settings > Script properties as PARENT_KEY (12+ characters), never in the public site's code.
 * With no PARENT_KEY set, doGet returns nothing.
 *
 * Every name below starts with SP_ so it can't clash with the existing script.
 */
const SP_MIN_KEY = 12;
const SP_TZ = 'America/Toronto';
const SP_WORD = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const SP_PER_MINUTE = 60;

function SP_reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function SP_underLimit() {
  const cache = CacheService.getScriptCache();
  const key = 'sp-rate-' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(key) || 0);
  if (n >= SP_PER_MINUTE) return false;
  cache.put(key, String(n + 1), 120);
  return true;
}

// The Sheet may hold timestamps as text or as dates; return an ISO string either way ('' if neither).
function SP_iso(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : v.toISOString();
  const s = String(v || '');
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s) ? s : '';
}

function doGet(request) {
  try {
    // Spaces or line breaks pasted around the key are ignored on both sides.
    const want = String(PropertiesService.getScriptProperties().getProperty('PARENT_KEY') || '').trim();
    const given = String((request && request.parameter && request.parameter.key) || '').trim();
    // 'hint' says why a key was refused (never the key itself), to help the parent fix the setup.
    if (!want) return SP_reply({ ok: false, error: 'key', hint: 'PARENT_KEY is not set in this script' });
    if (want.length < SP_MIN_KEY) return SP_reply({ ok: false, error: 'key', hint: 'PARENT_KEY here is shorter than 12 characters' });
    if (given !== want) return SP_reply({ ok: false, error: 'key', hint: 'the key does not match PARENT_KEY here' });
    if (!SP_underLimit()) return SP_reply({ ok: false, error: 'busy' });

    const book = SpreadsheetApp.getActiveSpreadsheet();
    if (!book) return SP_reply({ ok: false, error: 'sheet' });
    const sheet = book.getSheets()[0];
    const last = sheet.getLastRow();
    const out = { ok: true, decks: {}, items: {}, days: {}, lastActive: '' };
    if (last < 2) return SP_reply(out);

    const cutoff = Utilities.formatDate(new Date(Date.now() - 13 * 86400000), SP_TZ, 'yyyy-MM-dd');
    // Columns: received_at, at, device, app, kind, item, result, value, event_id
    sheet.getRange(2, 1, last - 1, 9).getValues().forEach(function (r) {
      const at = SP_iso(r[1]);
      const app = String(r[3]), kind = String(r[4]), item = String(r[5]);
      const result = String(r[6]), value = String(r[7]);
      if (!at || !SP_WORD.test(app) || !SP_WORD.test(kind) || !SP_WORD.test(item)) return;

      if (kind === 'start' || kind === 'finish') {
        const d = out.decks[app + ':' + item] ||
          (out.decks[app + ':' + item] = { opened: 0, runs: 0, best: 0, lastScore: '', lastAt: '', lastDoneAt: '' });
        // 'opened' counts start rows. Games log a start whenever they open on a default deck, so don't show it to the parent.
        if (kind === 'start') { d.opened++; return; }
        // value is "7of10" (the old Chemistry game added " 3stars"; its result "fell" meant not cleared).
        const m = /^(\d+)of(\d+)/.exec(value);
        if (!m || Number(m[2]) <= 0) return;
        d.runs++;
        d.best = Math.max(d.best, Math.round(100 * Number(m[1]) / Number(m[2])));
        if (at > d.lastAt) { d.lastAt = at; d.lastScore = m[1] + '/' + m[2]; }
        if (result !== 'fell' && at > d.lastDoneAt) d.lastDoneAt = at;
      } else if (kind === 'answer') {
        const it = out.items[app + ':' + item] || (out.items[app + ':' + item] = { r: 0, w: 0, last: '' });
        if (value === 'first') { if (result === 'right') it.r++; else if (result === 'wrong') it.w++; }
        if (at > it.last) it.last = at;
        if (at > out.lastActive) out.lastActive = at;
        const day = Utilities.formatDate(new Date(at), SP_TZ, 'yyyy-MM-dd');
        if (day >= cutoff) out.days[day] = (out.days[day] || 0) + 1;
      }
    });
    return SP_reply(out);
  } catch (err) {
    return SP_reply({ ok: false });
  }
}
