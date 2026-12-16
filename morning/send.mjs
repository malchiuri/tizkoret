// Morning summary sender, run by GitHub Actions (and usable from any machine with Node 18+).
// Asks the Google helper (Apps Script) for today's summary, posts it to ntfy,
// then confirms, so the summary goes out once a day whichever sender is first.
//
// Needs env: GAS_URL (the helper's .../exec address), GAS_KEY, NTFY_TOPIC.
// Optional: NTFY_SERVER (default https://ntfy.sh), SENDER (default "github").

const { GAS_URL, GAS_KEY, NTFY_TOPIC } = process.env;
const NTFY = (process.env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
const SENDER = process.env.SENDER || 'github';

if (!GAS_URL || !GAS_KEY || !NTFY_TOPIC) {
  console.log('Settings are not filled in yet (GAS_URL, GAS_KEY, NTFY_TOPIC). Nothing sent.');
  process.exit(0);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function helper(body) {
  const r = await fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ key: GAS_KEY, sender: SENDER, ...body }) });
  const text = await r.text();
  try { return JSON.parse(text); } catch { throw new Error(`helper answered ${r.status}: ${text.slice(0, 200)}`); }
}

const claim = await helper({ action: 'summaryClaim' });
if (!claim.ok) throw new Error('helper refused: ' + (claim.err || '?'));
if (claim.status !== 'go') {
  console.log('Nothing to do:', claim.status); // early | late | done | busy
  process.exit(0);
}

let lastErr;
for (let i = 0; i < 4; i++) {
  try {
    const r = await fetch(NTFY + '/', {
      method: 'POST',
      body: JSON.stringify({ topic: NTFY_TOPIC, title: claim.title, message: claim.message, tags: ['calendar'], priority: 3 }),
    });
    if (r.ok) {
      const done = await helper({ action: 'summaryDone', claim: claim.claim });
      console.log('Sent.', done.ok ? 'Marked as sent.' : 'Could not mark as sent: ' + done.err);
      process.exit(0);
    }
    lastErr = `ntfy ${r.status}: ${(await r.text()).slice(0, 200)}`;
  } catch (e) { lastErr = e.message; }
  console.log(`Try ${i + 1} failed: ${lastErr}`);
  await sleep(15000 * (i + 1));
}
// Not marked as sent: the claim runs out after 10 minutes and the next run tries again.
throw new Error('ntfy did not accept the message: ' + lastErr);
