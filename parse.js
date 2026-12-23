// מפענח משפט בעברית: מה, מתי, איפה. דוגמה:
// "ביקור אצל שיננית ב-20 לדצמבר בשעה 1600 במגדלי נצרת"
(function (g) {
  const MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
  const MONTH_RE = '(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)';
  const DAYS = {'ראשון':0,'שני':1,'שלישי':2,'רביעי':3,'חמישי':4,'שישי':5,'שבת':6};
  const HOURW = [['אחת עשרה',11],['אחת-עשרה',11],['שתיים עשרה',12],['שתים עשרה',12],['שתים-עשרה',12],
    ['אחת',1],['שתיים',2],['שתים',2],['שלוש',3],['ארבע',4],['חמש',5],['שש',6],['שבע',7],['שמונה',8],['תשע',9],['עשר',10]];
  const HW = '(' + HOURW.map(x => x[0]).join('|') + ')';
  const MINW = '(?:\\s*(וחצי|ורבע|ועשרה|ועשרים|וחמישה|וחמש|ארבעים וחמש|רבע ל))?';
  const B = '(?:^|[\\s,])'; // תחילת מילה
  const E = '(?=$|[\\s,.?!])'; // סוף מילה
  const QUAL = '(?:\\s*(בבוקר|בצהריים|בצהרים|אחר הצהריים|אחרי הצהריים|אחה"צ|אחה״צ|בערב|בלילה))?';

  function parseHe(text, now) {
    now = now || new Date();
    let s = ' ' + String(text).replace(/[״"]/g, '"').replace(/\s+/g, ' ').trim() + ' ';
    s = wordDates(s);
    const cut = []; // קטעים שזוהו כתאריך או שעה
    const take = (m) => { cut.push([m.index, m.index + m[0].length]); };
    let date = null, hh = null, mm = 0, qual = '';
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let m;

    // ---- טווח תאריכים: "מ-1.1.2027 עד 5.1.2027", "מה-1 בינואר עד ה-5 בינואר", "מ-1 עד 5 בינואר" ----
    let endDate = null;
    const DTOK = '(\\d{1,2}(?:[./]\\d{1,2}(?:[./]\\d{2,4})?|\\s?(?:ב|ל|של)?[-־]?\\s?' + '(?:' + MONTH_RE.slice(1, -1) + ')(?:\\s\\d{4})?)?)';
    if ((m = new RegExp(B + '(?:החל\\s)?(?:תמיד\\s)?(?:מ|מה|בין|בין\\sה|ב)?(?:\\s?(?:תאריך|יום)\\s?)?(?:ה)?[-־]?\\s?' + DTOK + '\\s?(?:עד|ועד|-|–|ל)(?:\\s(?:תאריך|יום))?\\s?(?:ה|ל)?[-־]?\\s?' + DTOK + E).exec(s))) {
      const b = tok(m[2], null, now, today);
      const a = b && tok(m[1], b, now, today);
      if (a && b && b >= a && (b - a) / 864e5 <= 60) { date = a; endDate = b; take(m); }
    }

    // ---- תאריך ----
    if (date) {
    } else if ((m = new RegExp(B + '(?:ה|ב)?[-־]?\\s?(\\d{1,2})\\s?(?:ב|ל|של)?[-־]?\\s?' + MONTH_RE + '(?:\\s(\\d{4}))?' + E).exec(s))) {
      let mon = MONTHS.indexOf(m[2] === 'מרס' ? 'מרץ' : m[2]);
      let y = m[3] ? +m[3] : now.getFullYear();
      date = new Date(y, mon, +m[1]);
      if (!m[3] && date < today) date.setFullYear(y + 1);
      take(m);
    } else if ((m = new RegExp(B + '(?:ה|ב)?[-־]?\\s?(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?' + E).exec(s)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31 && (m[3] || m[0].includes('/') || !/שעה\s*$/.test(s.slice(0, m.index)))) {
      let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : now.getFullYear();
      date = new Date(y, +m[2] - 1, +m[1]);
      if (!m[3] && date < today) date.setFullYear(y + 1);
      take(m);
    } else if ((m = new RegExp(B + '(מחרתיים|מחר|היום|הערב)' + E).exec(s))) {
      date = new Date(today);
      if (m[1] === 'מחר') date.setDate(date.getDate() + 1);
      if (m[1] === 'מחרתיים') date.setDate(date.getDate() + 2);
      if (m[1] === 'הערב') qual = 'בערב';
      take(m);
    } else if ((m = new RegExp(B + '(?:ב)?(?:יום\\s)?(?:ה)?(ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)(?:\\s(?:הקרוב|הבא))?' + E).exec(s)) && (/יום|^\s?בשבת|הקרוב|הבא/.test(m[0]))) {
      date = new Date(today);
      let add = (DAYS[m[1]] - today.getDay() + 7) % 7;
      if (add === 0) add = 7;
      date.setDate(date.getDate() + add);
      take(m);
    } else if ((m = new RegExp(B + 'בעוד\\s(\\d+|יומיים|שבוע|שבועיים)\\s?(ימים)?' + E).exec(s))) {
      date = new Date(today);
      const n = {'יומיים':2,'שבוע':7,'שבועיים':14}[m[1]] || +m[1];
      date.setDate(date.getDate() + n);
      take(m);
    }

    // ---- שעה ----
    if ((m = new RegExp(B + '(?:בשעה|שעה|ב)?[-־]?\\s?(\\d{1,2})[:.](\\d{2})' + QUAL + E).exec(s))) {
      hh = +m[1]; mm = +m[2]; qual = m[3] || qual; take(m);
    } else if ((m = new RegExp(B + '(?:בשעה|שעה|ב)[-־]?\\s?(\\d{3,4})' + QUAL + E).exec(s)) && +m[1].slice(-2) < 60) {
      hh = Math.floor(+m[1] / 100); mm = +m[1] % 100; qual = m[2] || qual; take(m);
    } else if ((m = new RegExp(B + '(?:בשעה|שעה)\\s?(\\d{1,2})' + MINW + QUAL + E).exec(s))) {
      hh = +m[1]; mm = minw(m[2]); qual = m[3] || qual; take(m);
    } else if ((m = new RegExp(B + '(?:בשעה\\s|שעה\\s|ב)' + HW + MINW + QUAL + E).exec(s))) {
      hh = HOURW.find(x => x[0] === m[1])[1]; mm = minw(m[2]); qual = m[3] || qual; take(m);
    } else if ((m = new RegExp(B + '(?:ב)?[-־]?\\s?(\\d{1,2})' + QUAL + E).exec(s)) && m[2]) {
      hh = +m[1]; qual = m[2]; take(m);
    }
    if (hh !== null) {
      if (mm < 0) { hh -= 1; mm += 60; }
      if (/צהר|ערב|לילה/.test(qual) && hh < 12) { if (!(/לילה/.test(qual) && hh === 12)) hh += 12; }
      else if (/בוקר/.test(qual) && hh === 12) hh = 0;
      else if (!qual && hh >= 1 && hh <= 6) hh += 12; // "בשעה 4" = 16:00
      if (hh > 23 || mm > 59) hh = null;
    }
    // תאריך בלי שעה: יום שלם. שעה בלי תאריך: היום, ואם עבר אז מחר.
    let start = null, allDay = false;
    if (date && hh !== null) { start = new Date(date); start.setHours(hh, mm, 0, 0); }
    else if (date) { start = date; allDay = true; }
    else if (hh !== null) {
      start = new Date(today); start.setHours(hh, mm, 0, 0);
      if (start < now) start.setDate(start.getDate() + 1);
    }

    // ---- מה ואיפה ----
    cut.sort((a, b) => a[0] - b[0]);
    const parts = []; let p = 0;
    for (const [a, b] of cut) { parts.push(s.slice(p, a)); p = Math.max(p, b); }
    parts.push(s.slice(p));
    const clean = x => x.replace(/^[\s,.\-־]+|[\s,.?!\-־]+$/g, '');
    let segs = parts.map(clean);
    let title = '', place = '';
    if (cut.length) {
      const last = segs[segs.length - 1];
      if (segs.length > 1 && /^(ב|אצל|ליד|בכתובת|במקום)/.test(last) && (segs.slice(0, -1).some(x => x) )) {
        place = last; segs = segs.slice(0, -1);
      }
      title = segs.filter(x => x).join(' ');
    } else title = clean(s);
    const pm = /\s(?:במקום|בכתובת|כתובת|מיקום)\s(.+)$/.exec(' ' + title);
    if (!place && pm) { place = pm[1]; title = clean((' ' + title).slice(0, pm.index)); }
    place = place.replace(/^(?:במקום|בכתובת|כתובת|מיקום)\s/, '').replace(/^ב[-־]?(?=[א-ת]{2})/, '');
    title = title.replace(/^(?:תכניס|תכניסי|תרשום|תרשמי|תוסיף|תוסיפי|תקבע|תקבעי|קבע|רשום)\s(?:ליומן|ביומן|לי)?\s?/, '')
                 .replace(/^(?:תזכיר|תזכירי)\sלי\s?/, '').replace(/^(?:יש\sלי|לי)\s/, '');
    title = clean(title.replace(/(^|\s)(?:ב|מ|ה)?תאריך(?=\s|$)/g, ' ').replace(/\s+/g, ' '));
    // טווח של כמה ימים = אירוע של ימים שלמים (end = היום האחרון, כולל)
    if (endDate) { start = date; allDay = true; }
    return { title, place: clean(place), start, end: endDate, allDay, found: !!start };
  }
  // תאריך בודד מתוך טווח. ref = התאריך השני (נותן חודש ושנה אם חסרים)
  function tok(t, ref, now, today) {
    t = t.trim(); let m, d, mon, y = null;
    if ((m = /^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?$/.exec(t))) {
      d = +m[1]; mon = +m[2] - 1; if (m[3]) y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    } else if ((m = new RegExp('^(\\d{1,2})\\s?(?:ב|ל|של)?[-־]?\\s?' + MONTH_RE + '(?:\\s(\\d{4}))?$').exec(t))) {
      d = +m[1]; mon = MONTHS.indexOf(m[2] === 'מרס' ? 'מרץ' : m[2]); if (m[3]) y = +m[3];
    } else if ((m = /^(\d{1,2})$/.exec(t)) && ref) {
      d = +m[1]; mon = ref.getMonth(); y = ref.getFullYear();
    } else return null;
    if (mon < 0 || mon > 11 || d < 1 || d > 31) return null;
    let r = new Date(y || (ref ? ref.getFullYear() : now.getFullYear()), mon, d);
    if (y === null && !ref && r < today) r.setFullYear(r.getFullYear() + 1);
    if (y === null && ref && r > ref) r.setFullYear(r.getFullYear() - 1); // 30 בדצמבר עד 3 בינואר
    return r;
  }
  // תאריך שנאמר במילים -> ספרות. "ראשון לראשון 2027" -> 1.1.2027, "חמישה בינואר" -> 5 בינואר
  const U = [[1,'אחד|אחת|ראשון|ראשונה'],[2,'שניים|שתיים|שנים|שתים|שני|שנייה|שניה'],[3,'שלושה|שלוש|שלישי|שלישית'],[4,'ארבעה|ארבע|רביעי|רביעית'],
    [5,'חמישה|חמש|חמישי|חמישית'],[6,'שישה|שש|שישי|שישית'],[7,'שבעה|שבע|שביעי|שביעית'],[8,'שמונה|שמיני|שמינית'],[9,'תשעה|תשע|תשיעי|תשיעית'],[10,'עשרה|עשר|עשירי|עשירית']];
  const NUMW = [];
  for (const [n, w] of U) if (n < 10) {
    NUMW.push([n + 10, '(?:' + w.split('|').filter(x => !/י$|ית$|ון$|ונה$|יה$/.test(x)).join('|') + ')\\s(?:עשרה|עשר)']);
    NUMW.push([20 + n, 'עשרים\\sו(?:' + w + ')']);
    if (n === 1) NUMW.push([31, 'שלושים\\sו(?:' + w + ')']);
  }
  NUMW.push([20, 'עשרים'], [30, 'שלושים']);
  for (const [n, w] of U) NUMW.push([n, '(?:' + w + ')']);
  const NW = '(?:ה)?(' + NUMW.map(x => x[1]).join('|') + ')';
  const numOf = w => { w = w.replace(/^ה(?=[א-ת]{3})/, ''); for (const [n, r] of NUMW) if (new RegExp('^(?:' + r + ')$').test(w)) return n; return null; };
  function wordDates(s) {
    // יום + חודש, אחד מהם לפחות במילים: "ראשון לראשון 2027", "1 לראשון", "חמישי לחודש הראשון"
    s = s.replace(new RegExp('((?:^|[\\s,\\-־])מ?)(?:' + NW + '|(\\d{1,2}))\\s?(?:ל|ב|של)[-־]?\\s?(?:חודש\\s)?(?:' + NW + '|(\\d{1,2}))(?:\\s(\\d{4}))?(?=$|[\\s,.?!])', 'g'),
      (all, pre, dw, dn, mw, mn, y) => {
        if (!dw && !mw) return all;
        const d = dw ? numOf(dw) : +dn, mo = mw ? numOf(mw) : +mn;
        if (!d || !mo || d > 31 || mo > 12) return all;
        return pre + (/מ$/.test(pre) ? '-' : '') + d + '.' + mo + (y ? '.' + y : '');
      });
    // יום במילים + שם חודש: "חמישה בינואר"
    s = s.replace(new RegExp('((?:^|[\\s,\\-־])מ?)' + NW + '(?=\\s?(?:ב|ל|של)[-־]?\\s?' + MONTH_RE + ')', 'g'),
      (all, pre, dw) => { const d = numOf(dw); return d && d <= 31 ? pre + (/מ$/.test(pre) ? '-' : '') + d : all; });
    return s;
  }
  function minw(w) {
    return {'וחצי':30,'ורבע':15,'ועשרה':10,'ועשרים':20,'וחמישה':5,'וחמש':5,'ארבעים וחמש':45,'רבע ל':-15}[w] || 0;
  }
  g.parseHe = parseHe;
  if (typeof module !== 'undefined') module.exports = parseHe;
})(typeof window !== 'undefined' ? window : globalThis);
