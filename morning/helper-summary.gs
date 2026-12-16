// ===== Morning summary: add this file to the Google helper (Apps Script) =====
// Then, in the helper's doPost, right after the key check, add one line:
//     if (b.action) return summaryRoute_(b);
// (b = the parsed request body; use whatever name doPost already uses.)
//
// Two steps so the summary goes out exactly once a day:
//   summaryClaim: from 06:00 Israel time, gives the sender the text and a claim (10 minutes).
//   summaryDone:  the sender confirms after ntfy accepted it; only then the day counts as sent.

const SUM_TZ = 'Asia/Jerusalem';

function summaryRoute_(b) {
  let out;
  try {
    out = b.action === 'summaryClaim' ? summaryClaim_(b)
        : b.action === 'summaryDone' ? summaryDone_(b)
        : { ok: false, err: 'unknown action' };
  } catch (e) { out = { ok: false, err: String(e) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function summaryClaim_(b) {
  const now = new Date();
  const today = Utilities.formatDate(now, SUM_TZ, 'yyyy-MM-dd');
  const hhmm = +Utilities.formatDate(now, SUM_TZ, 'HHmm');
  if (hhmm < 600) return { ok: true, status: 'early' };
  if (hhmm >= 2200) return { ok: true, status: 'late' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let id;
  try {
    const p = PropertiesService.getScriptProperties();
    if (p.getProperty('sumSent') === today) return { ok: true, status: 'done' };
    const c = JSON.parse(p.getProperty('sumClaim') || 'null');
    if (c && c.date === today && Date.now() - c.at < 10 * 60 * 1000) return { ok: true, status: 'busy' };
    id = Utilities.getUuid();
    p.setProperty('sumClaim', JSON.stringify({ id: id, date: today, at: Date.now(), by: b.sender || '?' }));
  } finally { lock.releaseLock(); }

  const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const dow = days[+Utilities.formatDate(now, SUM_TZ, 'u') % 7];
  const title = '📅 התוכנית להיום · יום ' + dow + ' ' + Utilities.formatDate(now, SUM_TZ, 'd/M');

  const start = new Date(Utilities.formatDate(now, SUM_TZ, "yyyy-MM-dd'T'00:00:00XXX"));
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  const events = CalendarApp.getDefaultCalendar().getEvents(start, end)
    .filter(function (e) { return e.isAllDayEvent() || e.getEndTime() > now; });

  const lines = events.map(function (e) {
    const t = e.isAllDayEvent() ? 'כל היום' : Utilities.formatDate(e.getStartTime(), SUM_TZ, 'HH:mm');
    const loc = e.getLocation() ? ' 📍' + e.getLocation() : '';
    return '🔹 ' + t + ' – ' + e.getTitle() + loc;
  });
  let message = lines.length ? lines.join('\n') : 'אין אירועים מתוכננים היום';
  if (hhmm >= 700) message += '\n⏰ נשלח ב-' + Utilities.formatDate(now, SUM_TZ, 'HH:mm') + ' (באיחור)';

  return { ok: true, status: 'go', claim: id, title: title, message: message };
}

function summaryDone_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = PropertiesService.getScriptProperties();
    const c = JSON.parse(p.getProperty('sumClaim') || 'null');
    if (!c || c.id !== b.claim) return { ok: false, err: 'claim not found or expired' };
    p.setProperty('sumSent', c.date);
    p.deleteProperty('sumClaim');
    return { ok: true };
  } finally { lock.releaseLock(); }
}
