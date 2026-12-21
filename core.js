// Pure logic: dates, categories, recurring rules, totals, import parsing. No DOM here.
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addM = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
const diffM = (a, b) => { const [y, m] = a.split('-').map(Number), [q, w] = b.split('-').map(Number); return (q - y) * 12 + w - m; };
const dim = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const MN = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const WD = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const mName = ym => `${MN[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
const r2 = n => Math.round(n * 100) / 100;
const sum = (a, f = x => x) => r2(a.reduce((s, x) => s + f(x), 0));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const CATS = {
  food: ['סופר ומכולת', 'cart', 'e'], eat: ['מסעדות וקפה', 'eat', 'e'], home: ['דיור', 'home', 'e'], bills: ['חשמל, מים וארנונה', 'bill', 'e'],
  car: ['רכב ותחבורה', 'car', 'e'], phone: ['תקשורת ומנויים', 'phone', 'e'], health: ['בריאות', 'health', 'e'], kids: ['ילדים וחינוך', 'kids', 'e'],
  shop: ['קניות וביגוד', 'shirt', 'e'], fun: ['פנאי ובילויים', 'fun', 'e'], travel: ['חופשות', 'plane', 'e'], ins: ['ביטוחים', 'shield', 'e'],
  gift: ['מתנות ותרומות', 'gift', 'e'], pet: ['חיות מחמד', 'paw', 'e'], bank: ['הלוואות ועמלות', 'bank', 'e'], other: ['שונות', 'tag', 'e'],
  salary: ['משכורת', 'work', 'i'], free: ['עסק ופרילנס', 'laptop', 'i'], benef: ['קצבאות', 'hand', 'i'], invest: ['השקעות', 'up', 'i'],
  refund: ['החזרים', 'repeat', 'i'], giftin: ['מתנות', 'gift', 'i'], otherin: ['הכנסה אחרת', 'cash', 'i']
};
const KW = [
  ['food', /שופרסל|רמי לוי|יוחננוף|ויקטורי|טיב טעם|מגה|אושר עד|חצי חינם|קרפור|יינות ביתן|סופר(?!.?פארם)|מכולת|מינימרקט|מאפ|ירקות|am.?pm|קשת טעמים/i],
  ['eat', /מסעד|קפה|פיצה|בורגר|וולט|wolt|תן ביס|10bis|סושי|פלאפל|שווארמה|ארומה|מקדונלד|cafe|coffee/i],
  ['car', /פז|דלק|סונול|דור אלון|ten |חני|פנגו|סלופארק|רב.?קו|רכבת|אגד|דן |מטרופולין|gett|yango|מוסך|כביש 6|מנהרות/i],
  ['bills', /חברת.?ה?חשמל|חשמל|ארנונה|מי[ -]|תאגיד|גז |אמישראגז|סופרגז|פזגז|עיריי?ת|ועד בית/i],
  ['home', /שכר דירה|שכ.?ד|משכנת|איקאה|ikea|הום סנטר|ace/i],
  ['phone', /סלקום|פרטנר|פלאפון|הוט|בזק|yes|019|גולן|נטפליקס|netflix|spotify|apple|google|openai|claude|anthropic|disney/i],
  ['health', /סופר.?פארם|super.?pharm|מכבי|כללית|מאוחדת|לאומית|בית מרקחת|רופא|שיניים|good pharm|גוד פארם/i],
  ['kids', /גן |צהרון|בית ספר|חוג|אוניברסיט|מכללה|קורס|שילב/i],
  ['ins', /ביטוח|הראל|מגדל|הפניקס|מנורה|איילון|ביטוח ישיר/i],
  ['shop', /זארה|zara|h&m|קסטרו|fox|פוקס|amazon|aliexpress|shein|ksp|קניון|נעל|מחסני חשמל/i],
  ['fun', /סינמה|קולנוע|יס פלנט|הופעה|תיאטרון|כושר|הולמס|steam|פיס/i],
  ['travel', /אל.?על|ישראייר|arkia|ארקיע|booking|airbnb|מלון|hotel|wizz|ryanair/i],
  ['bank', /עמל|ריבית|הלוואה|דמי כרטיס|דמי ניהול/i], ['pet', /וטרינר|חיות|פט /i], ['gift', /תרומ|עמותת|פרחים/i]
];
const KWI = [['salary', /משכורת|שכר/], ['benef', /ביטוח לאומי|קצבה|קצבת/], ['invest', /דיבידנד|ריבית|ניע/], ['refund', /החזר|זיכוי|מס הכנסה/]];
const CARD = /ישראכרט|כאל|כ\.א\.ל|מקס איט|max it|לאומי קארד|אמריקן אקספרס|דיינרס|ויזה/i;
const guess = (n, t) => (t === 'i' ? KWI : KW).find(k => k[1].test(n + ' '))?.[0] || (t === 'i' ? 'otherin' : 'other');

// A recurring rule is stored once; its monthly occurrences are derived, so nothing is written twice.
function ruleAt(r, id, ym) {
  if (ym < r.s || (r.e && ym > r.e) || r.skip?.[ym]) return null;
  let a = r.a, i;
  if (r.k === 'inst') {
    i = diffM(r.s, ym); if (i >= r.N) return null;
    const base = Math.floor(r.a * 100 / r.N) / 100; a = i ? base : r2(r.a - base * (r.N - 1));
  }
  return { id: 'r:' + id + ':' + ym, rid: id, d: `${ym}-${pad(Math.min(r.day, dim(ym)))}`, t: r.t, a, c: r.c, n: r.n || '', p: r.p, k: r.k, i: i + 1, N: r.N };
}
// Everything in a month, newest first. pl = dated after today (planned).
function monthTx(B, ym) {
  const T = today(), out = [];
  for (const [id, x] of Object.entries(B['m-' + ym]?.items || {})) if (x) out.push({ id, ...x });
  for (const [id, r] of Object.entries(B.rules?.items || {})) if (r) { const o = ruleAt(r, id, ym); if (o) out.push(o); }
  for (const x of out) x.pl = x.d > T;
  return out.sort((a, b) => b.d < a.d ? -1 : b.d > a.d ? 1 : (b.ts || 0) - (a.ts || 0));
}
const goalsOf = B => Object.entries(B.goals?.items || {}).filter(g => g[1]).map(([id, g]) => {
  const dep = Object.entries(g.dep || {}).filter(x => x[1]).map(([k, v]) => ({ id: k, ...v })).sort((a, b) => a.d < b.d ? 1 : -1);
  return { id, ...g, dep, have: sum(dep, x => x.a) };
});
function firstMonth(B) {
  const a = Object.keys(B).filter(k => k.startsWith('m-') && Object.values(B[k].items || {}).some(Boolean)).map(k => k.slice(2));
  for (const r of Object.values(B.rules?.items || {})) if (r) a.push(r.s);
  return a.sort()[0] || null;
}
// Totals. In the current month only what has already happened counts; a future month counts its plan.
function stats(B, ym, upto) {
  const cur = today().slice(0, 7), all = monthTx(B, ym), tx = all.filter(x => (ym > cur || !x.pl) && (!upto || +x.d.slice(8) <= upto));
  const inc = sum(tx.filter(x => x.t === 'i'), x => x.a), exp = sum(tx.filter(x => x.t === 'e'), x => x.a);
  const saved = sum(goalsOf(B).flatMap(g => g.dep).filter(x => x.d.startsWith(ym)), x => x.a), by = {};
  for (const x of tx) if (x.t === 'e') by[x.c] = r2((by[x.c] || 0) + x.a);
  return { ym, all, tx, inc, exp, saved, left: r2(inc - exp - saved), by, plan: all.filter(x => x.pl) };
}
// Mean of up to n completed months before ym that hold any data.
function prevAvg(B, ym, n = 3) {
  const f = firstMonth(B), L = []; if (f) for (let i = 1; i <= n && addM(ym, -i) >= f; i++) L.push(stats(B, addM(ym, -i)));
  const by = {}; for (const s of L) for (const c in s.by) by[c] = (by[c] || 0) + s.by[c] / L.length;
  return { n: L.length, by, exp: L.length ? sum(L, s => s.exp) / L.length : 0, inc: L.length ? sum(L, s => s.inc) / L.length : 0 };
}
function forecast(B, s) {
  const T = today(), day = +T.slice(8), D = dim(s.ym), v = x => x.t === 'e' && !x.rid;
  let pace = sum(s.tx.filter(v), x => x.a) / day;
  if (day < 7) { const p = []; for (let i = 1; i < 4; i++) { const q = stats(B, addM(s.ym, -i)); if (q.tx.length) p.push(sum(q.tx.filter(v), x => x.a) / dim(q.ym)); } if (p.length) pace = sum(p) / p.length; }
  const pi = sum(s.plan.filter(x => x.t === 'i'), x => x.a), pe = sum(s.plan.filter(x => x.t === 'e'), x => x.a);
  const planVar = sum(s.plan.filter(v), x => x.a);
  const more = Math.max(0, pace * (D - day) - planVar);
  return { left: s.left + pi - pe - more, exp: s.exp + pe + more, pace };
}
// Growth of a deposit plus monthly savings, compounded monthly.
const grow = (p, m, rate, months) => { const r = rate / 1200; return r ? p * (1 + r) ** months + m * (((1 + r) ** months - 1) / r) : p + m * months; };

/* ---- import ---- */
function parseCSV(t) {
  t = t.replace(/^\ufeff/, ''); const head = t.split('\n').slice(0, 15).join('\n');
  const sep = ['\t', ';', ','].map(s => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [[]]; let q = false, c = '';
  for (let i = 0; i < t.length; i++) { const h = t[i];
    if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
    else if (h === '"' && c.trim() === '') { q = true; c = ''; }
    else if (h === sep) { rows.at(-1).push(c.trim()); c = ''; }
    else if (h === '\n') { rows.at(-1).push(c.trim()); c = ''; rows.push([]); }
    else if (h !== '\r') c += h; }
  rows.at(-1).push(c.trim()); return rows.filter(r => r.some(x => x !== ''));
}
function toDate(v) {
  if (typeof v === 'number') { if (v < 30000 || v > 70000) return null; const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return d.toISOString().slice(0, 10); }
  const s = String(v ?? '').trim(); let m, y, mo, d;
  if (m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)) [, y, mo, d] = m;
  else if (m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/)) { [, d, mo, y] = m; if (y.length === 2) y = '20' + y; }
  else return null;
  [y, mo, d] = [+y, +mo, +d]; if (mo < 1 || mo > 12 || d < 1 || d > dim(`${y}-${pad(mo)}`) || y < 1990 || y > 2100) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}
function toNum(v) {
  if (typeof v === 'number') return isFinite(v) ? r2(v) : null;
  let s = String(v ?? '').replace(/[₪$€\s\u200e\u200f\u202a-\u202e\u2066-\u2069]|ש"?ח|NIS|ILS/gi, '').replace(/[−–]/g, '-'); if (!s) return null;
  const neg = /^\(.*\)$|^-|-$/.test(s); s = s.replace(/[()\-+]/g, '');
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); s = s.replace(/,/g, '');
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? r2(neg ? -s : +s) : null;
}
function detect(rows) {
  const H = { d: [/תאריך.*(עסקה|רכישה|פעולה)/, /תאריך|^date/i], n: [/בית.?ה?עסק|שם.*עסק/, /תיאור|פרטים|פעולה|הערה|תנועה|description|details|merchant|note/i], a: [/סכום.*חיוב/, /סכום|amount/i], o: [/חובה|debit/i], i: [/זכות|credit/i] };
  let best = { row: -1, map: {} }, bs = 0;
  rows.slice(0, 40).forEach((r, ri) => { const map = {}, used = new Set();
    for (const k in H) for (const re of H[k]) { const c = r.findIndex((v, j) => !used.has(j) && typeof v === 'string' && v.length < 40 && re.test(v.replace(/\s+/g, ' ')) && !(k !== 'd' && /תאריך/.test(v))); if (c >= 0) { map[k] = c; used.add(c); break; } }
    const s = (map.d != null ? 2 : 0) + (map.a != null || map.o != null ? 2 : 0) + (map.n != null ? 1 : 0); if (s > bs) { bs = s; best = { row: ri, map }; } });
  if (best.map.o != null && best.map.i != null) delete best.map.a;
  if (bs < 4) { // no header: infer from the values
    const W = Math.max(...rows.map(r => r.length)), sc = f => { let b = -1, n = 0; for (let c = 0; c < W; c++) { const k = rows.filter(r => f(r[c], c)).length; if (k > n) { n = k; b = c; } } return b < 0 ? undefined : b; };
    const d = sc(v => toDate(v)), a = sc((v, c) => c !== d && toNum(v) != null), n = sc((v, c) => c !== d && c !== a && typeof v === 'string' && /[A-Za-zא-ת]{2}/.test(v)); best = { row: -1, map: { d, a, n } };
  }
  return best;
}
// A bank file is mostly negative (money out); a card file is positive with the odd negative refund.
const negShare = (rows, c) => { const v = rows.map(r => toNum(r[c])).filter(Boolean); return v.length ? v.filter(x => x < 0).length / v.length : 0; };
function rowsToTx(rows, det, posIs, learn = {}) {
  const { map: M, row } = det, out = []; let bad = 0; const body = rows.slice(row + 1), two = M.o != null || M.i != null;
  const pos = posIs || (negShare(body, M.a) >= .5 ? 'i' : 'e');
  for (const r of body) { const d = toDate(r[M.d]); let a, t;
    if (two && M.a == null) { const o = toNum(r[M.o]), i = toNum(r[M.i]); if (o) { a = Math.abs(o); t = o < 0 && M.i == null ? 'i' : 'e'; } else if (i) { a = Math.abs(i); t = 'i'; } }
    else { const v = toNum(r[M.a]); if (v) { a = Math.abs(v); t = v > 0 ? pos : pos === 'e' ? 'i' : 'e'; } }
    if (!d || !a) { bad++; continue; }
    const n = String(r[M.n] ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
    out.push({ d, t, a, n, c: learn[t + n] || guess(n, t), card: two && t === 'e' && CARD.test(n) }); }
  return { list: out, bad, pos };
}
if (typeof module !== 'undefined') module.exports = { monthTx, stats, forecast, grow, parseCSV, toDate, toNum, detect, rowsToTx, addM, diffM, dim, ruleAt, prevAvg, guess, today, firstMonth };
