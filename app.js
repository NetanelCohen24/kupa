// Views, forms and storage. Data lives in Supabase; see backend.js.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ICON.tag}</svg>`;
const money = (n, dec) => { const v = Math.abs(n), f = dec && v % 1 ? 2 : 0; const s = v.toLocaleString('en-US', { minimumFractionDigits: f, maximumFractionDigits: f }); return `\u2066${n < 0 && s !== '0' ? '−' : ''}₪${s}\u2069`; };
const pc = n => `\u2066${Math.round(n)}%\u2069`;
const dShort = d => `${+d.slice(8)}.${+d.slice(5, 7)}`;
const css = v => `var(--${v})`;

/* ---------- storage ---------- */
let col = null, base = {}, pend = {}, busy = {}, B = {}, ready = false, demo = false, late = false, dead = '';
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(o[k] && typeof o[k] === 'object' ? o[k] : {}, b[k]) : b[k]; return o; };
function rebuild() { B = { ...base }; for (const id in pend) for (const p of pend[id]) B[id] = merge(B[id] || {}, p); }
function write(ch) { // ch: {docId: patch}; null marks a removed item
  if (!ready && !demo) return toast('הנתונים עוד נטענים. נסה שוב בעוד רגע');
  if (demo) { for (const id in ch) base[id] = merge(base[id] || {}, ch[id]); rebuild(); return render(); }
  for (const id in ch) (pend[id] ??= []).push(ch[id]);
  rebuild(); render(); for (const id in ch) flush(id);
}
async function flush(id) {
  if (busy[id] || !pend[id]?.length) return; busy[id] = true;
  const n = pend[id].length, patch = pend[id].reduce(merge, {});
  const go = () => base[id] ? col.doc(id).update(patch) : col.doc(id).set(patch);
  let ok = true;
  try { try { await go(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); await go(); } }
  catch (e) { ok = false; console.error(e);
    const lost = pend[id]; pend[id] = []; rebuild(); render();
    toast(e?.code === 'quota_exceeded' ? 'האחסון מלא, השינוי לא נשמר' : 'השינוי לא נשמר', 'נסה שוב', () => write({ [id]: lost.reduce(merge, {}) }), 1e5); }
  if (ok) { base[id] = merge(base[id] || {}, patch); pend[id].splice(0, n); rebuild(); }
  busy[id] = false; if (pend[id].length) flush(id);
}
async function connect() {
  const t = setTimeout(() => { late = true; bar(); }, 10000);
  let db = null, uidv = null;
  try { const c = window.claude; if (c?.use) { const [d, u] = await Promise.all([c.use('db'), c.use('user')]); db = d; uidv = u && await u.id(); } } catch (e) { console.error(e); }
  if (!db || !uidv) { clearTimeout(t); dead = 'לא ניתן להתחבר לאחסון. רענן את הדף ונסה שוב.'; return render(); }
  col = db.collection(`data/users/${uidv}/lists/book`);
  col.onSnapshot(s => {
    const b = {}; for (const d of s.docs) b[d.id] = d.data();
    if (!demo) { base = b; } else held = b;
    if (!s.metadata.fromCache) { ready = true; late = false; clearTimeout(t); }
    if (!demo && (ready || s.docs.length)) { rebuild(); shown = true; render(); } else bar();
  }, e => { clearTimeout(t); ready = false; dead = 'החיבור לאחסון נותק. סגור ופתח את הדף מחדש כדי להמשיך.'; console.error(e); render(); });
}
let held = null, shown = false;

/* ---------- categories ---------- */
const catOf = id => { const c = B.settings?.cats?.[id]; return CATS[id] || (c ? [c.n, 'tag', c.t] : ['קטגוריה שנמחקה', 'tag', 'e']); };
const catList = t => [...Object.keys(CATS), ...Object.keys(B.settings?.cats || {}).filter(k => B.settings.cats[k])].filter(k => catOf(k)[2] === t);
const cn = id => esc(catOf(id)[0]);
const budgets = () => Object.fromEntries(Object.entries(B.settings?.budgets || {}).filter(x => x[1] > 0));

/* ---------- shell ---------- */
const VIEWS = [['overview', 'סקירה', 'dash'], ['transactions', 'תנועות', 'list'], ['analysis', 'ניתוחים', 'chart'], ['budget', 'תקציב', 'wallet'], ['savings', 'חיסכון', 'pig']];
let view = 'overview', ym = today().slice(0, 7), range = 6, flt = { q: '', t: '', c: '', all: false }, lim = 150, sim = { p: 0, m: 1000, r: 4, y: 10 };
$('#nav').innerHTML = VIEWS.map(v => `<a href="#${v[0]}">${ic(v[2])}${v[1]}</a>`).join('');
$('#hadd').innerHTML = ic('plus') + 'תנועה חדשה'; $('#fab').innerHTML = ic('plus'); $('#imp').innerHTML = ic('upload'); $('#gear').innerHTML = ic('gear');
const route = () => { const h = location.hash.slice(1); view = VIEWS.some(v => v[0] === h) ? h : 'overview'; $$('#nav a').forEach((a, i) => VIEWS[i][0] === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
addEventListener('hashchange', () => { route(); render(); scrollTo(0, 0); });

function guilloche() { // engraved rosettes, as on a banknote; original geometry
  const s = $('#gui'), w = s.clientWidth, h = s.clientHeight; if (!w) return;
  const ros = (cx, cy, R, k, a, n) => Array.from({ length: n }, (_, j) => { let p = ''; for (let i = 0; i <= 360; i += 2) { const t = i * Math.PI / 180, r = R * (.62 + a * Math.sin(k * t + j * 6.283 / n) + .012 * j); p += (i ? 'L' : 'M') + (cx + r * Math.cos(t)).toFixed(1) + ' ' + (cy + r * Math.sin(t)).toFixed(1); } return p; }).join('');
  let wav = ''; for (let j = 0; j < 11; j++) { for (let x = 0; x <= w + 14; x += 14) wav += (x ? 'L' : 'M') + x + ' ' + (h - 4 - j * 3 + Math.sin(x / 58 + j * .42) * 11).toFixed(1); }
  const R = Math.min(h * .78, w * .5);
  s.innerHTML = `<g fill="none" stroke="#fff"><path d="${wav}" stroke-opacity=".13"/><path d="${ros(w * .13, h * .5, R, 9, .2, 9)}" stroke-opacity=".17"/><path d="${ros(w * .13, h * .5, R * .5, 14, .28, 6)}" stroke-opacity=".2"/></g>`;
}
function bar() {
  const el = $('#bar');
  if (demo) el.innerHTML = `<div class="in row sp wrap"><span><b>מצב הדגמה.</b> כל הנתונים כאן מומצאים ושום דבר לא נשמר.</span><button class="btn" id="undemo">חזרה לנתונים שלי</button></div>`;
  else if (dead) el.innerHTML = `<div class="in err">${esc(dead)}</div>`;
  else el.innerHTML = late ? '<div class="in">האחסון עוד לא ענה. ייתכן שמה שמוצג אינו מעודכן, ואי אפשר להוסיף נתונים כרגע.</div>' : '';
}
const monthNav = `<div class="month"><button class="ib" data-mv="-1" aria-label="חודש קודם">${ic('right')}</button><b id="mname"></b><button class="ib" data-mv="1" aria-label="חודש הבא">${ic('left')}</button></div>`;
const TITLES = { transactions: 'כל התנועות', analysis: 'ניתוחים', budget: 'תקציב חודשי', savings: 'חיסכון ויעדים' };
const hasData = () => !!firstMonth(B) || goalsOf(B).length > 0;

function render() {
  bar(); const H = $('#hero'), V = $('#view'); route();
  if (!demo && !ready && !shown) { H.innerHTML = '<h1 class="vtitle">הקופה שלי</h1>'; V.innerHTML = dead ? empty(false) : '<p class="mut">טוען את הנתונים שלך…</p>'; return guilloche(); }
  if (!hasData() && view !== 'savings' && view !== 'budget') { H.innerHTML = `<h1 class="vtitle">לאן הולך הכסף?</h1><p style="max-width:34em">מוסיפים תנועה ראשונה, והקופה מתחילה לחשב מה נשאר, איפה חורגים וכמה אפשר לחסוך.</p>`; V.innerHTML = empty(true); return guilloche(); }
  const s = stats(B, ym);
  H.innerHTML = view === 'overview' ? heroOverview(s) : (view === 'savings' ? '' : view === 'analysis' ? '' : monthNav) + `<h1 class="vtitle">${TITLES[view]}</h1>` + heroSub(s);
  if ($('#mname')) $('#mname').textContent = mName(ym);
  const foc = document.activeElement?.id, pos = foc === 'q' ? document.activeElement.selectionStart : 0;
  V.innerHTML = { overview: vOverview, transactions: vTx, analysis: vAnalysis, budget: vBudget, savings: vSavings }[view](s);
  if (foc && V.contains(document.getElementById(foc))) { const e = document.getElementById(foc); e.focus({ preventScroll: true }); if (foc === 'q') e.setSelectionRange(pos, pos); }
  charts(); guilloche();
}
const empty = ok => `<div class="empty">${ok ? `<ol>
<li><button data-act="add"><span class="ci">${ic('plus')}</span><span><b>הוספת תנועה</b><br><span class="mut">הוצאה, הכנסה, תשלום קבוע או עסקה בתשלומים</span></span>${ic('left')}</button></li>
<li><button data-act="import"><span class="ci">${ic('upload')}</span><span><b>ייבוא קובץ מהבנק או מהאשראי</b><br><span class="mut">Excel או CSV, עם סיווג אוטומטי לקטגוריות</span></span>${ic('left')}</button></li>
<li><button data-act="goal"><span class="ci">${ic('pig')}</span><span><b>יעד חיסכון ראשון</b><br><span class="mut">סכום ותאריך, והקופה תחשב כמה להפקיד בחודש</span></span>${ic('left')}</button></li></ol>` : ''}
<button class="btn alt" data-act="demo" style="justify-self:start">${ic('chart')}הצצה עם נתוני דוגמה</button></div>`;

/* ---------- overview ---------- */
function heroOverview(s) {
  const cur = today().slice(0, 7), f = ym === cur ? forecast(B, s) : null, tot = Math.max(s.inc, s.exp + s.saved, 1);
  const top = Object.entries(s.by).sort((a, b) => b[1] - a[1]), rest = sum(top.slice(4), x => x[1]), W = ['#ffffff', '#cdd7ff', '#a3b4fb', '#7f95ee'];
  const seg = [...top.slice(0, 4).map((x, i) => [cn(x[0]), x[1], W[i]]), ...(rest ? [['כל השאר', rest, '#5d76dc']] : []), ...(s.saved > 0 ? [['לחיסכון', s.saved, '#3fd6b6']] : []), ...(s.left > 0 ? [['נשאר', s.left, '#ff8a4a']] : [])];
  return `${monthNav}<p style="margin-top:8px">${s.left < 0 ? 'חסר לך החודש' : ym > cur ? 'צפוי להישאר' : ym < cur ? 'נשאר בסוף החודש' : 'נשאר לך החודש'}</p><h1 class="big">${money(Math.abs(s.left))}</h1>
<p>${f ? `לפי הקצב והחיובים שעוד צפויים, החודש ייסגר ${f.left < 0 ? 'במינוס' : 'בפלוס'} של כ־${money(Math.abs(f.left))}` : s.inc > 0 ? `${pc((s.inc - s.exp) / s.inc * 100)} מההכנסות לא הוצאו` : 'לא נרשמו הכנסות בחודש הזה'}</p>
${seg.length ? `<div class="flow" aria-hidden="true">${seg.map(x => `<i style="width:${x[1] / tot * 100}%;background:${x[2]}"></i>`).join('')}</div><div class="flowk">${seg.map(x => `<span><em style="background:${x[2]}"></em>${x[0]} <b>${money(x[1])}</b></span>`).join('')}</div>` : ''}
<div class="trio"><div>הכנסות<b>${money(s.inc)}</b></div><div>הוצאות<b>${money(s.exp)}</b></div><div>הופקד לחיסכון<b>${money(s.saved)}</b></div></div>`;
}
function heroSub(s) {
  if (view === 'transactions') return `<p>${s.tx.length} תנועות. נכנסו ${money(s.inc)}, יצאו ${money(s.exp)}</p>`;
  if (view === 'budget') { const b = budgets(), t = sum(Object.values(b)), u = sum(Object.keys(b), c => s.by[c] || 0); if (!t) return '<p>קובעים תקרה לכל קטגוריה ורואים בזמן אמת כמה נשאר.</p>'; const D = dim(ym) - +today().slice(8) + 1; return `<div class="big" style="font-size:clamp(46px,9vw,80px)">${money(Math.abs(t - u))}</div><p>${u > t ? 'חריגה מ' : 'נשארו מ'}תקציב של ${money(t)}${ym === today().slice(0, 7) && u < t ? `. זה ${money((t - u) / D)} ליום עד סוף החודש` : ''}</p>`; }
  if (view === 'savings') { const g = goalsOf(B); return g.length ? `<div class="big" style="font-size:clamp(46px,9vw,80px)">${money(sum(g, x => x.have))}</div><p>נחסכו עד היום מתוך ${money(sum(g, x => +x.target))} ביעדים</p>` : '<p>מגדירים יעד, מפקידים אליו, ורואים מתי מגיעים.</p>'; }
  return `<div class="row wrap" style="margin-top:10px">${[3, 6, 12].map(n => `<button class="btn" data-range="${n}" aria-pressed="${range === n}" style="${range === n ? 'background:#fff;color:#2340b5' : 'background:#ffffff22;color:#fff'}">${n} חודשים</button>`).join('')}</div>`;
}
function insights(s) {
  const out = [], cur = ym === today().slice(0, 7), av = prevAvg(B, ym), day = +today().slice(8);
  const b = budgets(); for (const c in b) if ((s.by[c] || 0) > b[c]) out.push(['wallet', `חריגה של ${money(s.by[c] - b[c])} מהתקציב של ${cn(c)}.`, 1]);
  if (cur) { const p = stats(B, addM(ym, -1), day); if (p.exp > 0) { const d = (s.exp - p.exp) / p.exp * 100; if (Math.abs(d) >= 3) out.push([d > 0 ? 'up' : 'check', `הוצאת ${pc(Math.abs(d))} ${d > 0 ? 'יותר' : 'פחות'} מאשר עד אותו יום בחודש שעבר (${money(s.exp)} לעומת ${money(p.exp)}).`, d > 15]); } }
  if (av.n) { const j = Object.keys(s.by).map(c => [c, s.by[c] - (av.by[c] || 0)]).filter(x => x[1] > 100 && x[1] > .2 * (av.by[x[0]] || 0)).sort((a, z) => z[1] - a[1])[0]; if (j) out.push(['up', `${cn(j[0])}: ${money(s.by[j[0]])} החודש, ${money(j[1])} מעל הממוצע שלך ${av.n > 1 ? `ב־${av.n} החודשים הקודמים` : 'בחודש הקודם'}.`, 1]); }
  const soon = cur ? s.plan.filter(x => x.t === 'e') : []; if (soon.length) out.push(['cal', `עוד ${money(sum(soon, x => x.a))} צפויים לרדת עד סוף החודש${soon.length > 1 ? `, ב־${soon.length} חיובים` : ` (${esc(soon[0].n || catOf(soon[0].c)[0])})`}.`]);
  if (s.inc > 0) { const r = (s.inc - s.exp) / s.inc * 100; if (r < 0) out.push(['bank', `ההוצאות גבוהות מההכנסות ב־${money(s.exp - s.inc)}.`, 1]); else if (!cur || day > 20) out.push(['pig', `${pc(r)} מההכנסות נשארו אחרי ההוצאות.`]); }
  const inst = Object.values(B.rules?.items || {}).filter(r => r && r.k === 'inst').map(r => ({ ...r, left: r.N - 1 - diffM(r.s, ym) })).filter(r => r.left > 0 && r.s <= ym && !(r.e && r.e <= ym)); if (inst.length) out.push(['repeat', `התחייבת ל־${money(sum(inst, r => r.a / r.N * r.left))} בתשלומים עתידיים, אחרי החודש הזה.`]);
  return out.slice(0, 5);
}
const insHTML = L => L.map(x => `<div class="ins ${x[2] ? 'w' : ''}">${ic(x[0])}<p>${x[1]}</p></div>`).join('');
const catRow = (c, v, max, sub) => `<button class="cat" data-cat="${esc(c)}"><span class="ci">${ic(catOf(c)[1])}</span><span class="row sp"><b style="font-weight:600">${cn(c)}</b><span>${money(v)}${sub ? ` <span class="mut sm">${sub}</span>` : ''}</span></span><span class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></span></button>`;
function vOverview(s) {
  const top = Object.entries(s.by).sort((a, b) => b[1] - a[1]), I = insights(s), g = goalsOf(B);
  return `<div class="g2"><section><div class="row"><h2>קצב ההוצאות</h2></div><div class="lg"><span><em style="background:var(--out)"></em>${mName(ym)}</span><span><em style="background:var(--mut)"></em>${mName(addM(ym, -1))}</span></div><svg class="ch" data-ch="pace" height="250" role="img" aria-label="הוצאות מצטברות לפי יום, החודש מול החודש הקודם"></svg></section>
<section><h2>מה חשוב לדעת</h2><div>${I.length ? insHTML(I) : '<p class="mut">תובנות יופיעו כאן אחרי עוד כמה תנועות.</p>'}</div></section>
<section><div class="row"><h2>לאן הלך הכסף</h2><a class="lk" href="#analysis">לניתוח${ic('left')}</a></div><div>${top.length ? top.slice(0, 6).map(x => catRow(x[0], x[1], top[0][1], pc(x[1] / s.exp * 100))).join('') : '<p class="mut">אין הוצאות בחודש הזה.</p>'}</div></section>
<section><div class="row"><h2>תנועות אחרונות</h2><a class="lk" href="#transactions">הכול${ic('left')}</a></div><div>${s.tx.slice(0, 6).map(txRow).join('') || '<p class="mut">אין תנועות בחודש הזה.</p>'}</div></section></div>
${g.length ? `<section style="margin-top:40px;display:grid;gap:14px"><div class="row"><h2>היעדים שלך</h2><a class="lk" href="#savings">לחיסכון${ic('left')}</a></div><div class="goals">${g.slice(0, 3).map(goalCard).join('')}</div></section>` : ''}`;
}
const txRow = x => `<button class="tx ${x.pl ? 'pl' : ''}" data-tx="${esc(x.id)}"><i>${ic(catOf(x.c)[1])}</i><span><b>${esc(x.n) || cn(x.c)}</b><span class="mut sm">${[x.n ? cn(x.c) : '', dShort(x.d), x.k === 'inst' ? `תשלום ${+x.i} מתוך ${+x.N}` : x.k ? 'קבוע' : '', x.pl ? 'צפוי' : '', esc(x.p)].filter(Boolean).join(' · ')}</span></span><strong class="${x.t === 'i' ? 'inc' : ''}">${x.t === 'i' ? '\u2066+\u2069' : ''}${money(x.a, 1)}</strong></button>`;

/* ---------- transactions ---------- */
function filtered() {
  let L; if (flt.all) { L = []; const f = firstMonth(B); let m = today().slice(0, 7); for (const k in B) if (k.startsWith('m-') && k.slice(2) > m) m = k.slice(2); for (; f && m >= f; m = addM(m, -1)) L.push(...monthTx(B, m)); } else L = monthTx(B, ym);
  const q = flt.q.trim().toLowerCase();
  return L.filter(x => (!flt.t || x.t === flt.t) && (!flt.c || x.c === flt.c) && (!q || (x.n + ' ' + catOf(x.c)[0] + ' ' + x.a + ' ' + (x.p || '')).toLowerCase().includes(q)));
}
function listHTML() {
  const L = filtered(); let day = '', h = '';
  for (const x of L.slice(0, lim)) { if (x.d !== day) { day = x.d; const e = sum(L.filter(y => y.d === day && y.t === 'e'), y => y.a); h += `<div class="day"><span>יום ${WD[parseD(day).getDay()]}, ${+day.slice(8)} ב${MN[+day.slice(5, 7) - 1]}${flt.all ? ' ' + day.slice(0, 4) : ''}</span><span>${e ? money(e) : ''}</span></div>`; } h += txRow(x); }
  if (L.length > lim) h += `<button class="btn alt" data-act="more" style="margin-top:16px">עוד ${L.length - lim} תנועות</button>`;
  const e = sum(L.filter(x => x.t === 'e'), x => x.a), i = sum(L.filter(x => x.t === 'i'), x => x.a), on = flt.q || flt.t || flt.c || flt.all;
  return (on ? `<p style="padding-top:14px"><b>${L.length} תנועות</b> · הוצאות ${money(e)} · הכנסות ${money(i)} <button class="lk" data-act="clear" style="margin-inline-start:8px">ניקוי הסינון</button></p>` : '') + (h || `<p class="mut" style="padding:24px 0">${on ? 'אין תנועות שמתאימות לסינון.' : 'אין תנועות בחודש הזה.'}</p>`);
}
const vTx = () => `<div style="max-width:860px"><div class="filters"><input class="ctl" id="q" type="search" placeholder="חיפוש לפי תיאור, קטגוריה או סכום" aria-label="חיפוש" value="${esc(flt.q)}"><select class="ctl" id="ft" aria-label="סוג"><option value="">הכול</option><option value="e" ${flt.t === 'e' ? 'selected' : ''}>הוצאות</option><option value="i" ${flt.t === 'i' ? 'selected' : ''}>הכנסות</option></select><select class="ctl" id="fc" aria-label="קטגוריה"><option value="">כל הקטגוריות</option>${[...catList('e'), ...catList('i')].map(c => `<option value="${esc(c)}" ${flt.c === c ? 'selected' : ''}>${cn(c)}</option>`).join('')}</select></div><label class="row" style="min-height:48px"><input type="checkbox" id="fa" ${flt.all ? 'checked' : ''}>חיפוש בכל החודשים</label><div id="list">${listHTML()}</div></div>`;

/* ---------- analysis ---------- */
function months() { const cur = today().slice(0, 7), f = firstMonth(B) || cur; return Array.from({ length: range }, (_, i) => addM(cur, i - range + 1)).filter(m => m >= f); }
function vAnalysis() {
  const M = months().map(m => stats(B, m)), full = M.filter(s => s.ym < today().slice(0, 7)), A = full.length ? full : M, n = A.length || 1;
  const inc = sum(A, s => s.inc) / n, exp = sum(A, s => s.exp) / n, tot = {}; for (const s of M) for (const c in s.by) tot[c] = (tot[c] || 0) + s.by[c];
  const L = Object.entries(tot).sort((a, b) => b[1] - a[1]), ex = M.flatMap(s => s.tx).filter(x => x.t === 'e'), all = sum(ex, x => x.a) || 1, fix = sum(ex.filter(x => x.rid), x => x.a);
  const mer = {}; for (const x of ex) if (x.n) { const o = mer[x.n] ??= [0, 0]; o[0] += x.a; o[1]++; }
  const avT = {}; for (const s of A) for (const c in s.by) avT[c] = (avT[c] || 0) + s.by[c] / n; const now = stats(B, today().slice(0, 7));
  return `<div class="stackd"><section><div class="kp"><div class="mut">הכנסה חודשית ממוצעת<b style="color:var(--ink)">${money(inc)}</b></div><div class="mut">הוצאה חודשית ממוצעת<b style="color:var(--ink)">${money(exp)}</b></div><div class="mut">נשאר בממוצע<b style="color:var(--ink)">${money(inc - exp)}</b></div><div class="mut">שיעור חיסכון<b style="color:var(--ink)">${inc > 0 ? pc((inc - exp) / inc * 100) : 'אין נתון'}</b></div></div><p class="mut sm">${full.length ? `הממוצעים לפי ${n > 1 ? n + ' חודשים מלאים' : 'חודש מלא אחד'}, בלי החודש הנוכחי.` : 'לפי החודש הנוכחי בלבד, כי עוד אין חודש מלא.'}</p></section>
<section><h2>הכנסות מול הוצאות</h2><div class="lg"><span><em style="background:var(--in);height:12px"></em>הכנסות</span><span><em style="background:var(--out);height:12px"></em>הוצאות</span></div><svg class="ch" data-ch="bars" height="280" role="img" aria-label="הכנסות והוצאות לפי חודש"></svg>
<details><summary>הצגה כטבלה</summary><div class="scroll"><table><thead><tr><th>חודש<th class="n">הכנסות<th class="n">הוצאות<th class="n">נשאר</tr></thead><tbody>${M.map(s => `<tr><td>${mName(s.ym)}<td class="n">${money(s.inc)}<td class="n">${money(s.exp)}<td class="n">${money(s.inc - s.exp)}</tr>`).join('')}</tbody></table></div></details></section>
<div class="g2"><section><h2>קטגוריות בתקופה</h2><div>${L.slice(0, 12).map(x => catRow(x[0], x[1], L[0][1], pc(x[1] / all * 100))).join('') || '<p class="mut">אין הוצאות בתקופה.</p>'}</div></section>
<div class="stackd"><section><h2>באיזה יום מוציאים</h2><p class="mut sm">ממוצע ליום בשבוע, בלי תשלומים קבועים</p><svg class="ch" data-ch="week" height="200" role="img" aria-label="הוצאה ממוצעת לפי יום בשבוע"></svg></section>
<section><h2>קבוע מול משתנה</h2><div class="bar" style="height:22px;display:flex;gap:2px;background:none"><i style="width:${fix / all * 100}%;background:var(--in);height:22px"></i><i style="flex:1;height:22px"></i></div><div class="lg"><span><em style="background:var(--in);height:12px"></em>קבועים ותשלומים ${money(fix)}</span><span><em style="background:var(--out);height:12px"></em>משתנות ${money(ex.length ? all - fix : 0)}</span></div></section></div></div>
<div class="g2"><section><h2>החודש מול הממוצע</h2><table><thead><tr><th>קטגוריה<th class="n">החודש<th class="n">ממוצע<th class="n">הפרש</tr></thead><tbody>${full.length ? L.slice(0, 10).map(([c]) => { const a = now.by[c] || 0, d = a - (avT[c] || 0); return `<tr><td>${cn(c)}<td class="n">${money(a)}<td class="n">${money(avT[c] || 0)}<td class="n" style="${d > 50 ? 'color:var(--bad);font-weight:600' : ''}">${d > 0 ? '\u2066+\u2069' : ''}${money(d)}</tr>`; }).join('') : '<tr><td colspan="4" class="mut">ההשוואה תופיע אחרי חודש מלא אחד.</tr>'}</tbody></table></section>
<section><h2>איפה הוצאת הכי הרבה</h2><table><thead><tr><th>תיאור<th class="n">פעמים<th class="n">סך הכול</tr></thead><tbody>${Object.entries(mer).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10).map(x => `<tr><td>${esc(x[0])}<td class="n">${x[1][1]}<td class="n">${money(x[1][0])}</tr>`).join('') || '<tr><td colspan="3" class="mut">כשיהיו תיאורים לתנועות, הם יסוכמו כאן.</tr>'}</tbody></table></section></div></div>`;
}

/* ---------- budget ---------- */
function vBudget(s) {
  const b = budgets(), av = prevAvg(B, ym), cur = ym === today().slice(0, 7), D = dim(ym), day = +today().slice(8), has = Object.keys(b).length;
  const L = catList('e').sort((x, y) => (b[y] ? 1 : 0) - (b[x] ? 1 : 0) || (s.by[y] || 0) / (b[y] || 1) - (s.by[x] || 0) / (b[x] || 1));
  return `<div class="stackd">${av.n && !has ? `<section style="background:var(--soft);padding:20px;border-radius:14px"><h3>אפשר להתחיל מההרגלים שלך</h3><p>תקציב לכל קטגוריה לפי הממוצע ${av.n > 1 ? `ב־${av.n} החודשים האחרונים` : 'בחודש הקודם'}, מעוגל כלפי מעלה. אפשר לשנות כל סכום אחר כך.</p><button class="btn" data-act="autob" style="justify-self:start;align-self:start">מילוי אוטומטי</button></section>` : ''}
<section><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:22px 48px">${L.map(c => { const u = s.by[c] || 0, t = b[c], over = t && u > t, risk = t && cur && !over && day >= 7 && u / day * D > t * 1.05;
    return `<button class="cat" data-bud="${esc(c)}"><span class="ci">${ic(catOf(c)[1])}</span><span class="row sp"><b style="font-weight:600">${cn(c)}</b><span>${money(u)}${t ? ` <span class="mut sm">מתוך ${money(t)}</span>` : ''}</span></span>${t ? `<span class="bar"><i style="width:${Math.min(100, u / t * 100)}%;background:var(--${over ? 'bad' : 'act'})"></i></span><span></span><span class="sm ${over ? 'err' : 'mut'}">${over ? `חריגה של ${money(u - t)}` : `נשארו ${money(t - u)}${risk ? '. בקצב הזה תהיה חריגה' : ''}`}</span>` : `<span class="sm" style="color:var(--act);font-weight:600">קביעת תקציב${av.by[c] ? ` <span class="mut" style="font-weight:400">(ממוצע ${money(av.by[c])})</span>` : ''}</span>`}</button>`; }).join('')}</div></section></div>`;
}

/* ---------- savings ---------- */
function goalPlan(g) { const rem = g.target - g.have; if (rem <= 0) return 'היעד הושלם'; const n = g.due ? diffM(today().slice(0, 7), g.due.slice(0, 7)) : 0;
  if (g.due && n <= 0) return `נשארו ${money(rem)}, ותאריך היעד הגיע`; if (g.due) return `${money(rem / n)} בחודש כדי להגיע עד ${mName(g.due.slice(0, 7))}`; return `נשארו ${money(rem)}`; }
const goalCard = g => { const p = Math.min(100, Math.max(0, g.have / g.target * 100)); return `<div class="goal"><div class="row sp"><h3>${esc(g.n)}</h3><button class="ib" data-gedit="${esc(g.id)}" aria-label="עריכת ${esc(g.n)}" style="margin:-10px">${ic('edit')}</button></div><div><span class="n">${money(g.have)}</span> <span class="mut">מתוך ${money(+g.target)}</span></div><div class="bar"><i style="width:${p}%"></i></div><p class="sm">${pc(p)} · ${goalPlan(g)}</p><button class="btn" data-dep="${esc(g.id)}">${ic('plus')}הפקדה</button></div>`; };
function cuts() { const a = prevAvg(B, addM(today().slice(0, 7), 0), 6); return a.n ? ['eat', 'food', 'fun', 'shop', 'phone', 'travel', 'car', ...Object.keys(B.settings?.cats || {})].filter(c => a.by[c] > 80).map(c => [c, a.by[c]]).sort((x, y) => y[1] - x[1]).slice(0, 4) : []; }
function vSavings() {
  const g = goalsOf(B), C = cuts(), dep = g.flatMap(x => x.dep.map(d => ({ ...d, g: x }))).sort((a, b) => a.d < b.d ? 1 : -1);
  return `<div class="stackd"><section><div class="row wrap"><h2>יעדים</h2><button class="btn ${g.length ? 'alt' : ''}" data-act="goal">${ic('plus')}יעד חדש</button></div><div class="goals">${g.map(goalCard).join('') || '<p class="mut">קרן חירום, חופשה, רכב או מקדמה לדירה. כל מטרה עם סכום.</p>'}</div></section>
<div class="g2"><section><h2>מחשבון חיסכון</h2><p class="mut">כמה יצטבר אם תפקיד סכום קבוע בכל חודש</p><div class="f2">${[['p', 'סכום התחלתי', 0, 200000, 1000], ['m', 'הפקדה חודשית', 0, 10000, 100], ['r', 'תשואה שנתית', 0, 10, .5], ['y', 'שנים', 1, 30, 1]].map(x => `<label class="fld"><span class="row sp"><span>${x[1]}</span><b id="sv-${x[0]}"></b></span><input type="range" id="sim-${x[0]}" data-sim="${x[0]}" min="${x[2]}" max="${x[3]}" step="${x[4]}" value="${sim[x[0]]}"></label>`).join('')}</div><p id="simout"></p><div class="lg"><span><em style="background:var(--sav)"></em>עם תשואה</span><span><em style="background:var(--mut)"></em>רק ההפקדות</span></div><svg class="ch" data-ch="sim" height="230" role="img" aria-label="צמיחת החיסכון לפי שנים"></svg><p class="mut sm">הדגמה חשבונית עם תשואה קבועה, לפני מס, דמי ניהול ואינפלציה. תשואה אמיתית משתנה, וזה לא ייעוץ השקעות.</p></section>
<div class="stackd"><section><h2>איפה אפשר לחסוך</h2>${C.length ? `<p class="mut">מה שווה קיצוץ של 10%, לפי הממוצע שלך</p><table><thead><tr><th>קטגוריה<th class="n">ממוצע לחודש<th class="n">חיסכון בשנה</tr></thead><tbody>${C.map(x => `<tr><td>${cn(x[0])}<td class="n">${money(x[1])}<td class="n"><b>${money(x[1] * 1.2)}</b></tr>`).join('')}<tr><td><b>ביחד</b><td><td class="n"><b>${money(sum(C, x => x[1]) * 1.2)}</b></tr></tbody></table>` : '<p class="mut">אחרי חודש מלא של נתונים יופיעו כאן הצעות לפי ההוצאות שלך.</p>'}</section>
${dep.length ? `<section><h2>הפקדות אחרונות</h2><div>${dep.slice(0, 6).map(d => `<div class="row" style="min-height:52px;border-bottom:1px solid var(--line)"><span style="flex:1">${esc(d.g.n)}<br><span class="mut sm">${dShort(d.d)}</span></span><b>${money(d.a, 1)}</b><button class="ib" data-ddel="${esc(d.g.id)}|${esc(d.id)}" aria-label="מחיקת הפקדה">${ic('trash')}</button></div>`).join('')}</div></section>` : ''}</div></div></div>`;
}

/* ---------- charts ---------- */
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= m) || m; };
const axis = v => v >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'K' : String(+v.toFixed(0));
let hits = [];
function charts() { hits = []; $$('svg.ch').forEach(s => { const w = s.clientWidth, h = +s.getAttribute('height'); if (w) ({ pace, bars, week, sim: simch })[s.dataset.ch](s, w, h); }); }
const grid = (mx, w, y0, y) => [0, .5, 1].map(f => `<line x1="42" x2="${w}" y1="${y(mx * f)}" y2="${y(mx * f)}" stroke="${css('line')}"/><text x="36" y="${y(mx * f) + 4}" text-anchor="end">${axis(mx * f)}</text>`).join('');
function lines(s, w, h, S, n, xl, tip) { // S: [{v:[...],c,dash,fill}]
  const mx = nice(Math.max(1, ...S.flatMap(a => a.v))), x = i => 48 + (w - 58) * (n > 1 ? i / (n - 1) : 0), y = v => h - 28 - (h - 42) * v / mx;
  const P = a => a.v.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
  s.innerHTML = grid(mx, w, 0, y) + S.map(a => a.v.length ? (a.fill ? `<path d="${P(a)}L${x(a.v.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${a.c}" opacity=".13"/>` : '') + `<path d="${P(a)}" fill="none" stroke="${a.c}" stroke-width="${a.fill ? 3 : 2}" stroke-linejoin="round" stroke-linecap="round" ${a.fill ? '' : 'stroke-dasharray="1 5"'}/>` + (a.fill ? `<circle cx="${x(a.v.length - 1)}" cy="${y(a.v.at(-1))}" r="5" fill="${a.c}" stroke="${css('bg')}" stroke-width="2"/>` : '') : '').join('') + xl.map(l => `<text x="${x(l[0])}" y="${h - 6}" text-anchor="${l[0] >= n - 1 ? 'end' : 'middle'}">${l[1]}</text>`).join('') + `<line class="cx" y1="8" y2="${h - 28}" stroke="${css('mut')}" visibility="hidden"/>`;
  s._hit = px => { const i = Math.max(0, Math.min(n - 1, Math.round((px - 48) / (w - 58) * (n - 1)))), c = s.querySelector('.cx'); c.setAttribute('x1', x(i)); c.setAttribute('x2', x(i)); c.setAttribute('visibility', 'visible'); return tip(i); };
}
function pace(s, w, h) {
  const cur = today().slice(0, 7), cum = (m, n) => { const v = Array(n).fill(0); for (const x of stats(B, m).tx) if (x.t === 'e') { const i = +x.d.slice(8) - 1; if (i < n) v[i] += x.a; } let t = 0; return v.map(a => t += a); };
  const p = addM(ym, -1), n = Math.max(dim(ym), dim(p)), a = cum(ym, ym === cur ? +today().slice(8) : dim(ym)), b = cum(p, dim(p));
  lines(s, w, h, [{ v: b, c: css('mut') }, { v: a, c: css('out'), fill: 1 }], n, [1, 8, 15, 22, n].map(d => [d - 1, d]), i => `עד ${i + 1} בחודש\n${i < a.length ? `${MN[+ym.slice(5) - 1]}: ${money(a[i])}\n` : ''}${i < b.length ? `${MN[+p.slice(5) - 1]}: ${money(b[i])}` : ''}`);
}
function simch(s, w, h) {
  const n = sim.y + 1, a = Array.from({ length: n }, (_, i) => grow(sim.p, sim.m, sim.r, i * 12)), b = Array.from({ length: n }, (_, i) => sim.p + sim.m * 12 * i), st = Math.max(1, Math.ceil(sim.y / 5));
  lines(s, w, h, [{ v: b, c: css('mut') }, { v: a, c: css('sav'), fill: 1 }], n, Array.from({ length: n }, (_, i) => i).filter(i => i % st === 0).map(i => [i, i]), i => `אחרי ${i} שנים\nעם תשואה: ${money(a[i])}\nהפקדות: ${money(b[i])}`);
  $('#sv-p').textContent = money(sim.p); $('#sv-m').textContent = money(sim.m); $('#sv-r').textContent = `\u2066${sim.r}%\u2069`; $('#sv-y').textContent = sim.y;
  $('#simout').innerHTML = `אחרי ${sim.y === 1 ? 'שנה' : sim.y + ' שנים'}: <b style="font:700 32px/1.2 var(--disp)">${money(a.at(-1))}</b><br><span class="mut">מתוכם ${money(a.at(-1) - b.at(-1))} מתשואה</span>`;
}
const rbar = (x, y, w, h, c) => { const r = Math.min(4, w / 2, h); return h > 0 ? `<path d="M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}Z" fill="${c}"/>` : ''; };
function bars(s, w, h) {
  const M = months().map(m => stats(B, m)), mx = nice(Math.max(1, ...M.flatMap(m => [m.inc, m.exp]))), y = v => h - 28 - (h - 42) * v / mx, g = (w - 48) / M.length, bw = Math.min(30, g * .34);
  s.innerHTML = grid(mx, w, 0, y) + M.map((m, i) => { const c = 48 + g * (i + .5); return rbar(c - bw - 1, y(m.inc), bw, y(0) - y(m.inc), css('in')) + rbar(c + 1, y(m.exp), bw, y(0) - y(m.exp), css('out')) + `<text x="${c}" y="${h - 6}" text-anchor="middle">${g > 62 ? MN[+m.ym.slice(5) - 1] : +m.ym.slice(5) + '.' + m.ym.slice(2, 4)}</text>`; }).join('');
  if (g < 34) $$('text', s).slice(3).forEach((t, i) => i % 2 && t.remove());
  s._hit = px => { const m = M[Math.max(0, Math.min(M.length - 1, Math.floor((px - 48) / g)))]; return `${mName(m.ym)}\nהכנסות: ${money(m.inc)}\nהוצאות: ${money(m.exp)}\nנשאר: ${money(m.inc - m.exp)}`; };
}
function week(s, w, h) {
  const v = Array(7).fill(0), k = Array(7).fill(0), T = today(), M = months(); let first = null;
  for (const m of M) for (const x of stats(B, m).tx) if (x.t === 'e' && !x.rid) { v[parseD(x.d).getDay()] += x.a; if (!first || x.d < first) first = x.d; }
  if (first) for (let d = parseD(first); ymd(d) <= T; d.setDate(d.getDate() + 1)) k[d.getDay()]++;
  const a = v.map((x, i) => k[i] ? x / k[i] : 0), mx = Math.max(1, ...a), g = w / 7, y = q => h - 28 - (h - 54) * q / mx, X = i => g * (6 - i + .5), bw = Math.min(38, g * .6);
  s.innerHTML = a.map((q, i) => rbar(X(i) - bw / 2, y(q), bw, y(0) - y(q), css('out')) + `<text x="${X(i)}" y="${y(q) - 7}" text-anchor="middle">${axis(q)}</text><text x="${X(i)}" y="${h - 6}" text-anchor="middle">${WD[i]}</text>`).join('');
  s._hit = px => { const i = 6 - Math.max(0, Math.min(6, Math.floor(px / g))); return `יום ${WD[i]}\n${money(a[i])} בממוצע`; };
}
const tip = $('#tip'); const hideTip = () => { tip.hidden = true; $$('.cx').forEach(c => c.setAttribute('visibility', 'hidden')); };
for (const ev of ['pointermove', 'pointerdown']) document.addEventListener(ev, e => { const s = e.target.closest?.('svg.ch'); if (!s?._hit) return hideTip(); const r = s.getBoundingClientRect(); tip.textContent = s._hit(e.clientX - r.left); tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 16) + 'px'; });
document.addEventListener('scroll', hideTip, true);

/* ---------- toast & dialog ---------- */
let tt; function toast(m, label, fn, ms = 6500) { const t = $('#toast'); t.textContent = m; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); } t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, ms); }
const dlg = $('#dlg'); let form = null; // form = open transaction draft, kept across a page update
function open(html, wide) { dlg.className = wide ? 'wide' : ''; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const close = () => dlg.open && dlg.close(); dlg.addEventListener('close', () => { form = null; dlg.innerHTML = ''; });
dlg.addEventListener('pointerdown', e => { if (e.target === dlg && !$('#amt') && !$('#imptable')) close(); });
const head = t => `<div class="row sp"><h2>${t}</h2><button type="button" class="ib" data-x aria-label="סגירה" style="margin:-8px">${ic('x')}</button></div>`;
const val = id => $('#' + id).value.trim();
const needReady = () => demo || ready || (toast(dead || 'הנתונים עוד נטענים. נסה שוב בעוד רגע'), false);

/* ---------- transaction form ---------- */
const PAY = ['אשראי', 'מזומן', 'ביט / פייבוקס', 'העברה', 'הוראת קבע'];
function txForm(x) { // x: draft {id?,rid?,t,a,c,d,n,p,k,N}
  if (!needReady()) return; form = { t: 'e', a: '', c: '', d: ym === today().slice(0, 7) ? today() : ym + '-01', n: '', p: 'אשראי', k: '', N: 3, ...x }; const F = form, isR = !!F.rid;
  open(`<form id="txf" novalidate>${head(F.id ? 'עריכת תנועה' : 'תנועה חדשה')}<div class="seg" id="tt"><button type="button" data-v="e">הוצאה</button><button type="button" data-v="i">הכנסה</button></div>
<label><span class="mut sm">סכום בשקלים</span><input id="amt" inputmode="decimal" autocomplete="off" placeholder="0" dir="ltr" value="${esc(F.a)}"></label>
<label class="fld">תיאור<input id="tn" autocomplete="off" maxlength="120" placeholder="לדוגמה: רמי לוי" value="${esc(F.n)}" list="names"></label><datalist id="names">${[...new Set(Object.keys(B).filter(k => k[0] === 'm').sort().slice(-6).flatMap(k => Object.values(B[k].items || {}).filter(Boolean).map(y => y.n)).filter(Boolean))].slice(0, 200).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
<div class="fld"><span>קטגוריה</span><div class="chips" id="tc"></div></div>
<div class="f2"><label class="fld">תאריך<input id="td" type="date" value="${esc(F.d)}"></label><label class="fld">אמצעי תשלום<select id="tp"><option value="">לא צוין</option>${[...new Set([...PAY, F.p].filter(Boolean))].map(p => `<option ${p === F.p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label></div>
${isR ? `<div class="fld"><span>${F.k === 'inst' ? 'התשלום הזה הוא חלק מעסקה בתשלומים' : 'התנועה הזו חוזרת בכל חודש'}</span>${F.k === 'inst' ? '<span class="mut">שינוי כאן ישפיע על התשלום הזה בלבד.</span>' : `<select id="scope"><option value="one">לשנות רק את החודש הזה</option><option value="fwd">לשנות מהחודש הזה והלאה</option></select>`}</div>` : F.id ? '' : `<div class="fld"><span>חזרתיות</span><div class="seg" id="tk"><button type="button" data-v="">חד־פעמי</button><button type="button" data-v="m">כל חודש</button><button type="button" data-v="inst">תשלומים</button></div></div><label class="fld" id="nbox">מספר תשלומים<input id="tN" type="number" min="2" max="120" inputmode="numeric" value="${+F.N}"><span class="mut" id="nhint"></span></label>`}
<p class="err" id="ferr" role="alert"></p><div class="row"><button class="btn" style="flex:1">שמירה</button>${F.id ? `<button type="button" class="btn bad" id="tdel">${ic('trash')}מחיקה</button>` : ''}</div></form>`);
  let manual = !!F.c;
  const chips = () => { $('#tc').innerHTML = catList(F.t).map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${F.c === c}">${ic(catOf(c)[1])}${cn(c)}</button>`).join(''); };
  const paint = () => { $$('#tt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === F.t)); $$('#tk button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === F.k)); if ($('#nbox')) { $('#nbox').hidden = F.k !== 'inst'; $('#nbox').style.display = F.k === 'inst' ? '' : 'none'; const a = toNum(F.a), N = +F.N; $('#nhint').textContent = a > 0 && N > 1 ? `הסכום למעלה הוא הסכום הכולל. כ־${money(a / N, 1)} בכל חודש` : 'הסכום למעלה הוא הסכום הכולל של העסקה'; } };
  chips(); paint(); if (!F.id && matchMedia('(min-width:861px)').matches) $('#amt').focus();
  $('#txf').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.parentNode.id === 'tt') { F.t = b.dataset.v; if (!F.id) $('#tp').value = F.p = F.t === 'i' ? '' : 'אשראי'; if (catOf(F.c)[2] !== F.t || !F.c) { F.c = ''; manual = false; } chips(); paint(); }
    if (b.parentNode.id === 'tk') { F.k = b.dataset.v; paint(); }
    if (b.dataset.c) { F.c = b.dataset.c; manual = true; $$('#tc button').forEach(q => q.setAttribute('aria-pressed', q === b)); }
    if (b.id === 'tdel') delTx(F); });
  $('#txf').addEventListener('input', e => { const m = { amt: 'a', tn: 'n', td: 'd', tp: 'p', tN: 'N' }[e.target.id]; if (m) F[m] = e.target.value; $('#ferr').textContent = '';
    if (m === 'n' && !manual) { const g = learned()[F.t + F.n.trim()] || guess(F.n, F.t); F.c = /^other/.test(g) ? '' : g; chips(); } paint(); });
  $('#txf').addEventListener('submit', e => { e.preventDefault(); const a = toNum(F.a), N = Math.round(+F.N), bad = m => { $('#ferr').textContent = m; };
    if (!(a > 0)) return bad('צריך להזין סכום גדול מאפס'); if (!toDate(F.d)) return bad('צריך לבחור תאריך'); if (F.k === 'inst' && !isR && !(N >= 2 && N <= 120)) return bad('מספר התשלומים צריך להיות בין 2 ל־120');
    saveTx({ ...F, a, N, n: F.n.trim(), c: F.c || (F.t === 'e' ? 'other' : 'otherin') }, $('#scope')?.value); });
}
const body = F => ({ t: F.t, a: F.a, c: F.c, d: F.d, n: F.n, p: F.p, ts: F.ts || Date.now() });
const mk = d => 'm-' + d.slice(0, 7);
function put(ch, doc, id, v) { ch[doc] = merge(ch[doc] || {}, { items: { [id]: v } }); return ch; }
function saveTx(F, scope) {
  const ch = {}, orig = F.id && find(F.id);
  if (F.rid) { const m = F.id.split(':')[2], R = B.rules.items[F.rid];
    if (scope === 'fwd') { const nr = { t: F.t, a: F.a, c: F.c, n: F.n, p: F.p, day: +F.d.slice(8), s: F.d.slice(0, 7), e: null, k: 'm' }; put(ch, 'rules', F.rid, m === R.s ? null : { e: addM(m, -1) }); put(ch, 'rules', uid(), nr); }
    else { put(ch, 'rules', F.rid, { skip: { [m]: 1 } }); put(ch, mk(F.d), uid(), body(F)); } }
  else if (F.k) put(ch, 'rules', uid(), { t: F.t, a: F.a, c: F.c, n: F.n, p: F.p, day: +F.d.slice(8), s: F.d.slice(0, 7), e: null, k: F.k, ...(F.k === 'inst' ? { N: F.N } : {}) });
  else { const id = F.id || uid(); if (orig && mk(orig.d) !== mk(F.d)) put(ch, mk(orig.d), id, null); put(ch, mk(F.d), id, body(F)); }
  close(); ym = F.d.slice(0, 7); write(ch); toast(demo ? 'נוסף להדגמה בלבד' : 'נשמר');
}
const find = id => { if (id.startsWith('r:')) { const [, r, m] = id.split(':'), R = B.rules?.items?.[r]; return R && ruleAt(R, r, m); } for (const k in B) if (k[0] === 'm' && B[k].items?.[id]) return { id, ...B[k].items[id] }; };
function delTx(F) {
  if (!F.rid) { const o = find(F.id), { id, ...b } = o; close(); write(put({}, mk(o.d), id, null)); return toast('התנועה נמחקה', 'ביטול', () => write(put({}, mk(o.d), id, b))); }
  const m = F.id.split(':')[2], R = B.rules.items[F.rid], inst = F.k === 'inst';
  open(`<div class="pane">${head('מה למחוק?')}<button class="btn alt" data-k="one">רק את ${mName(m)}</button><button class="btn alt" data-k="fwd">את ${mName(m)} וכל מה שאחריו</button><button class="btn alt" data-k="all">${inst ? 'את כל התשלומים' : 'את כל החזרות, גם מהעבר'}</button></div>`);
  dlg.querySelector('.pane').onclick = e => { const k = e.target.dataset.k; if (!k) return; const undo = put({}, 'rules', F.rid, k === 'one' ? { skip: { [m]: 0 } } : k === 'all' || m === R.s ? { ...R } : { e: R.e ?? null });
    close(); write(put({}, 'rules', F.rid, k === 'one' ? { skip: { [m]: 1 } } : k === 'all' || m === R.s ? null : { e: addM(m, -1) })); toast('נמחק', 'ביטול', () => write(undo)); };
}
function learned() { const o = {}; for (const k of Object.keys(B).filter(k => k[0] === 'm').sort()) for (const x of Object.values(B[k].items || {})) if (x?.n) o[x.t + x.n] = x.c; return o; }

/* ---------- goals, deposits, budget ---------- */
function goalForm(id) {
  if (!needReady()) return; const g = id ? goalsOf(B).find(x => x.id === id) : { n: '', target: '', due: '' };
  open(`<form id="gf" novalidate>${head(id ? 'עריכת יעד' : 'יעד חיסכון חדש')}<label class="fld">למה חוסכים?<input id="gn" maxlength="60" placeholder="לדוגמה: קרן חירום" value="${esc(g.n)}"></label><div class="f2"><label class="fld">סכום היעד<input id="gt" inputmode="decimal" dir="ltr" value="${esc(g.target)}"></label><label class="fld">עד מתי (לא חובה)<input id="gd" type="date" value="${esc(g.due)}"></label></div>${id ? '' : '<label class="fld">כמה כבר חסכת? (לא חובה)<input id="gh" inputmode="decimal" dir="ltr"><span class="mut">לא ייספר כהפקדה של החודש</span></label>'}<p class="err" id="ferr" role="alert"></p><div class="row"><button class="btn" style="flex:1">שמירה</button>${id ? `<button type="button" class="btn bad" id="gdel">${ic('trash')}מחיקה</button>` : ''}</div></form>`);
  $('#gf').onsubmit = e => { e.preventDefault(); const t = toNum(val('gt')), n = val('gn'); if (!n || !(t > 0)) return $('#ferr').textContent = 'צריך שם ליעד וסכום גדול מאפס';
    const v = { n, target: t, due: val('gd') || '' }, h = !id && toNum(val('gh')); if (h > 0) v.dep = { [uid()]: { d: ymd(new Date(parseD(today().slice(0, 7) + '-01') - 432e5)), a: h } }; close(); write(put({}, 'goals', id || uid(), v)); toast('היעד נשמר'); };
  if (id) $('#gdel').onclick = () => { const o = B.goals.items[id]; close(); write(put({}, 'goals', id, null)); toast('היעד נמחק', 'ביטול', () => write(put({}, 'goals', id, o))); };
}
function depForm(id) {
  if (!needReady()) return; const g = goalsOf(B).find(x => x.id === id); let k = 1;
  open(`<form id="df" novalidate>${head(esc(g.n))}<div class="seg" id="dk"><button type="button" data-v="1" aria-pressed="true">הפקדה</button><button type="button" data-v="-1" aria-pressed="false">משיכה</button></div><label><span class="mut sm">סכום בשקלים</span><input id="amt" inputmode="decimal" dir="ltr" placeholder="0"></label><label class="fld">תאריך<input id="dd" type="date" value="${today()}"></label><p class="err" id="ferr" role="alert"></p><button class="btn">שמירה</button></form>`);
  $('#dk').onclick = e => { if (e.target.dataset.v) { k = +e.target.dataset.v; $$('#dk button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === k)); } };
  $('#df').onsubmit = e => { e.preventDefault(); const a = toNum(val('amt')), d = toDate(val('dd')); if (!(a > 0) || !d) return $('#ferr').textContent = 'צריך סכום גדול מאפס ותאריך'; if (k < 0 && a > g.have) return $('#ferr').textContent = `ביעד הזה יש ${money(g.have, 1)}`; close(); write(put({}, 'goals', id, { dep: { [uid()]: { d, a: a * k } } })); toast(k > 0 ? 'ההפקדה נרשמה' : 'המשיכה נרשמה'); };
}
function budForm(c) {
  if (!needReady()) return; const av = prevAvg(B, ym).by[c];
  open(`<form id="bf" novalidate>${head('תקציב: ' + cn(c))}<label><span class="mut sm">תקרה חודשית בשקלים</span><input id="amt" inputmode="decimal" dir="ltr" placeholder="0" value="${esc(budgets()[c] || '')}"></label>${av ? `<p class="mut">בחודשים האחרונים הוצאת כאן ${money(av)} בממוצע.</p>` : ''}<p class="err" id="ferr" role="alert"></p><div class="row"><button class="btn" style="flex:1">שמירה</button>${budgets()[c] ? '<button type="button" class="btn bad" id="bdel">הסרת התקציב</button>' : ''}</div></form>`);
  $('#amt').focus(); const set = v => { close(); write({ settings: { budgets: { [c]: v } } }); };
  $('#bf').onsubmit = e => { e.preventDefault(); const a = toNum(val('amt')); a > 0 ? set(a) : $('#ferr').textContent = 'צריך סכום גדול מאפס'; }; if ($('#bdel')) $('#bdel').onclick = () => set(0);
}

/* ---------- import ---------- */
let lib; const loadXLSX = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('lib')); }; document.head.append(s); });
async function readFile(f) {
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf), bin = (u[0] === 0x50 && u[1] === 0x4b) || (u[0] === 0xd0 && u[1] === 0xcf);
  let t = ''; if (!bin) { try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder(u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : 'windows-1255').decode(buf); } }
  if (!bin && !/<table/i.test(t)) return [parseCSV(t)];
  if (!bin) { const d = new DOMParser().parseFromString(t, 'text/html'); return [$$('tr', d).map(r => $$('td,th', r).map(c => c.textContent.trim()))]; }
  await loadXLSX(); const wb = XLSX.read(buf, { type: 'array' }); return wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }).filter(r => r.some(x => x !== '')));
}
function importForm() {
  if (!needReady()) return;
  open(`<div class="pane">${head('ייבוא קובץ')}<p>מורידים מאתר הבנק או חברת האשראי קובץ Excel או CSV ומעלים אותו כאן. לפני השמירה תראה הכול ותוכל לתקן.</p><label class="drop" id="drop">${ic('upload')}<b>בחירת קובץ</b><span class="mut sm">או גרירה לכאן. xlsx, xls, csv</span><input type="file" id="file" accept=".csv,.txt,.xls,.xlsx,.tsv,text/csv" hidden></label><details><summary>אפשר גם להדביק טבלה</summary><label class="fld">שורות מועתקות מ־Excel או מהאתר<textarea id="paste" rows="5"></textarea></label><button class="btn alt" id="pgo" style="margin-top:10px">המשך</button></details><p class="err" id="ferr" role="alert"></p></div>`);
  const err = m => { if ($('#ferr')) $('#ferr').textContent = m; }, go = async p => { err(''); try { const S = (await p).filter(r => r.length); const c = S.map(rows => { const det = detect(rows); return { rows, det, n: rowsToTx(rows, det).list.length }; }).sort((a, b) => b.n - a.n)[0]; if (!c) return err('הקובץ ריק'); if (dlg.open) preview(c.rows, c.det); } catch (e) { console.error(e); err(e.message === 'lib' ? 'לא הצלחתי לטעון את קורא ה־Excel. בדוק את החיבור, או שמור את הקובץ כ־CSV ונסה שוב.' : 'לא הצלחתי לקרוא את הקובץ. נסה לשמור אותו כ־CSV או xlsx.'); } };
  $('#file').onchange = e => e.target.files[0] && go(readFile(e.target.files[0])); $('#pgo').onclick = () => { const t = val('paste'); t ? go(Promise.resolve([parseCSV(t)])) : err('אין מה לייבא עדיין'); };
  const D = $('#drop'); D.ondragover = e => { e.preventDefault(); D.classList.add('on'); }; D.ondragleave = () => D.classList.remove('on'); D.ondrop = e => { e.preventDefault(); D.classList.remove('on'); e.dataTransfer.files[0] && go(readFile(e.dataTransfer.files[0])); };
}
function preview(rows, det) {
  const W = Math.min(40, Math.max(...rows.map(r => r.length))), H = det.row >= 0 ? rows[det.row] : [], name = c => esc(String(H[c] || rows[det.row + 1]?.[c] || '').slice(0, 24) || 'עמודה ' + (c + 1)), L0 = learned(); let sign = '', L = [];
  open(`<div class="pane"><div id="imptable" hidden></div>${head('בדיקה לפני שמירה')}<details ${det.map.d == null || (det.map.a == null && det.map.o == null) ? 'open' : ''}><summary>התאמת עמודות</summary><div class="f2" id="maps">${[['d', 'תאריך'], ['n', 'תיאור'], ['a', 'סכום'], ['o', 'חובה (יצא)'], ['i', 'זכות (נכנס)']].map(m => `<label class="fld">${m[1]}<select data-m="${m[0]}"><option value="">אין</option>${Array.from({ length: W }, (_, c) => `<option value="${c}" ${det.map[m[0]] === c ? 'selected' : ''}>${name(c)}</option>`).join('')}</select></label>`).join('')}<label class="fld">סכום חיובי הוא<select id="sign"><option value="">זיהוי אוטומטי</option><option value="e">הוצאה</option><option value="i">הכנסה</option></select></label></div></details><p id="isum"></p><div class="scroll"><table><thead><tr><th><th>תנועה<th>קטגוריה<th class="n">סכום</tr></thead><tbody id="irows"></tbody></table></div><p class="err" id="ferr" role="alert"></p><button class="btn" id="isave"></button></div>`, true);
  const head2 = () => { const on = L.filter(x => x.on), dup = L.filter(x => x.dup).length, card = L.filter(x => x.card).length; $('#isum').innerHTML = `<b>${on.length} תנועות נבחרו</b> · הוצאות ${money(sum(on.filter(x => x.t === 'e'), x => x.a))} · הכנסות ${money(sum(on.filter(x => x.t === 'i'), x => x.a))}${dup ? `<br><span class="mut">${dup} כבר קיימות אצלך ולכן לא סומנו.</span>` : ''}${card ? `<br><span class="mut">${card} נראות כמו חיוב כולל של כרטיס אשראי ולא סומנו, כדי שלא ייספרו פעמיים אם תעלה גם את פירוט הכרטיס.</span>` : ''}`; $('#isave').textContent = on.length ? `שמירת ${on.length} תנועות` : 'לא נבחרו תנועות'; $('#isave').disabled = !on.length; };
  const calc = () => { const R = rowsToTx(rows, det, sign, L0), seen = {}; L = R.list; for (const k in B) if (k[0] === 'm') for (const x of Object.values(B[k].items || {})) if (x) { const q = [x.d, x.t, x.a, x.n].join('|'); seen[q] = (seen[q] || 0) + 1; }
    for (const x of L) { const q = [x.d, x.t, x.a, x.n].join('|'); x.dup = seen[q] > 0; if (x.dup) seen[q]--; x.on = !x.dup && !x.card; }
    $('#ferr').textContent = L.length ? '' : 'לא נמצאו שורות עם תאריך וסכום. נסה לשנות את התאמת העמודות.';
    $('#irows').innerHTML = L.slice(0, 300).map((x, i) => `<tr><td><input type="checkbox" data-i="${i}" ${x.on ? 'checked' : ''} aria-label="לכלול"><td>${esc(x.n) || 'ללא תיאור'}<br><span class="mut sm">${dShort(x.d)}.${x.d.slice(2, 4)}</span><td><select class="ctl" data-ic="${i}" aria-label="קטגוריה" style="min-width:108px;padding:4px 6px">${catList(x.t).map(c => `<option value="${esc(c)}" ${c === x.c ? 'selected' : ''}>${cn(c)}</option>`).join('')}</select><td class="n ${x.t === 'i' ? 'inc' : ''}">${x.t === 'i' ? '\u2066+\u2069' : ''}${money(x.a, 1)}</tr>`).join('') + (L.length > 300 ? `<tr><td><td colspan="3" class="mut">ועוד ${L.length - 300} תנועות שיישמרו עם הסיווג האוטומטי</tr>` : ''); head2(); };
  dlg.querySelector('.pane').onchange = e => { const t = e.target; if (t.dataset.m) { if (t.value === '') delete det.map[t.dataset.m]; else det.map[t.dataset.m] = +t.value; if (t.value !== '' && t.dataset.m === 'a') { for (const k of ['o', 'i']) { delete det.map[k]; $(`[data-m=${k}]`).value = ''; } } if (t.value !== '' && 'oi'.includes(t.dataset.m)) { delete det.map.a; $('[data-m=a]').value = ''; } calc(); } else if (t.id === 'sign') { sign = t.value; calc(); } else if (t.dataset.i) { L[t.dataset.i].on = t.checked; head2(); } else if (t.dataset.ic) { const x = L[t.dataset.ic]; x.c = t.value; L.forEach((y, j) => { if (y.n && y.n === x.n && y.t === x.t) { y.c = x.c; const s = $(`[data-ic="${j}"]`); if (s) s.value = x.c; } }); } };
  $('#isave').onclick = () => { const ch = {}, un = {}, on = L.filter(x => x.on); on.forEach((x, i) => { const id = uid() + i.toString(36), k = mk(x.d); (ch[k] ??= { items: {} }).items[id] = { d: x.d, t: x.t, a: x.a, n: x.n, c: x.c, p: '', ts: Date.now() + i }; (un[k] ??= { items: {} }).items[id] = null; });
    ym = on.map(x => x.d).sort().at(-1).slice(0, 7); close(); write(ch); toast(`${on.length} תנועות נוספו`, 'ביטול', () => write(un), 12000); };
  calc();
}

/* ---------- settings & backup ---------- */
let dl = null; window.claude?.use?.('downloads').then(d => dl = d).catch(() => {});
async function save(filename, data) { try { await dl.save({ filename, data }); } catch (e) { console.error(e); if ($('#ferr')) $('#ferr').textContent = 'הקובץ לא נשמר'; } }
function settingsForm() {
  const rules = Object.entries(B.rules?.items || {}).filter(x => x[1] && !(x[1].e && x[1].e < today().slice(0, 7)) && !(x[1].k === 'inst' && diffM(x[1].s, today().slice(0, 7)) >= x[1].N)), own = Object.entries(B.settings?.cats || {}).filter(x => x[1]);
  open(`<div class="pane">${head('הגדרות וגיבוי')}<h3>תשלומים קבועים ותשלומים פעילים</h3><div>${rules.map(([id, r]) => `<div class="row" style="min-height:52px;border-bottom:1px solid var(--line)"><span style="flex:1">${esc(r.n) || cn(r.c)}<br><span class="mut sm">${r.k === 'inst' ? `${+r.N} תשלומים מ${mName(r.s)}` : `ב־${+r.day} לכל חודש`}</span></span><b class="${r.t === 'i' ? 'inc' : ''}">${money(r.k === 'inst' ? r.a / r.N : r.a)}</b><button class="btn bad" data-stop="${esc(id)}" style="padding:0 6px">סיום</button></div>`).join('') || '<p class="mut">אין כרגע. מוסיפים דרך "תנועה חדשה" ובוחרים "כל חודש" או "תשלומים".</p>'}</div>
<h3>קטגוריות משלך</h3><div>${own.map(([id, c]) => `<div class="row" style="min-height:48px"><span style="flex:1">${esc(c.n)} <span class="mut sm">${c.t === 'e' ? 'הוצאה' : 'הכנסה'}</span></span></div>`).join('')}<form id="cf" style="padding:0;grid-template-columns:minmax(0,1fr) auto auto;gap:8px"><input class="ctl" id="cname" maxlength="24" placeholder="שם קטגוריה" aria-label="שם קטגוריה"><select class="ctl" id="ctype" aria-label="סוג"><option value="e">הוצאה</option><option value="i">הכנסה</option></select><button class="btn alt">הוספה</button></form></div>
<h3>גיבוי</h3><div class="row wrap">${dl ? `<button class="btn alt" id="xcsv">${ic('down')}הורדה ל־Excel</button><button class="btn alt" id="xjson">${ic('down')}קובץ גיבוי</button>` : ''}<label class="btn alt" style="cursor:pointer">${ic('upload')}שחזור מגיבוי<input type="file" id="xres" accept=".json" hidden></label></div><p class="err" id="ferr" role="alert"></p><p class="mut sm">הנתונים נשמרים בחשבון שלך ומופיעים בכל מכשיר שבו נכנסת לאתר.</p><button class="btn bad" id="logout" style="justify-self:start">יציאה מהחשבון</button>${demo ? '' : '<button class="btn alt" data-act="demo">הצצה עם נתוני דוגמה</button>'}</div>`);
  $('#logout').onclick = () => window.kupaLogout();
  $('#cf').onsubmit = e => { e.preventDefault(); const n = val('cname'); if (!n || !needReady()) return; write({ settings: { cats: { ['c' + uid()]: { n, t: val('ctype') } } } }); settingsForm(); };
  $$('[data-stop]').forEach(b => b.onclick = () => { if (!needReady()) return; const id = b.dataset.stop, o = B.rules.items[id], c = today().slice(0, 7), done = ruleAt(o, id, c)?.d <= today(), e = done ? c : addM(c, -1); close(); write(put({}, 'rules', id, e < o.s ? null : { e })); toast('לא יחזור יותר. מה שכבר נרשם נשאר', 'ביטול', () => write(put({}, 'rules', id, e < o.s ? o : { e: o.e ?? null }))); });
  if (dl) { $('#xjson').onclick = () => save(`kupa-${today()}.json`, JSON.stringify({ app: 'kupa', v: 1, docs: B }));
    $('#xcsv').onclick = () => { const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, R = ['תאריך,סוג,קטגוריה,תיאור,סכום,אמצעי תשלום']; const f = firstMonth(B); for (let m = f; f && m <= addM(today().slice(0, 7), 0); m = addM(m, 1)) for (const x of monthTx(B, m).reverse()) if (!x.pl) R.push([x.d, x.t === 'e' ? 'הוצאה' : 'הכנסה', q(catOf(x.c)[0]), q(x.n), x.a, q(x.p)].join(',')); save(`kupa-${today()}.csv`, '\ufeff' + R.join('\r\n')); }; }
  $('#xres').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'kupa' || !j.docs) throw 0; if (!needReady()) return; const ok = {}; for (const k in j.docs) if (/^(m-\d{4}-\d\d|rules|goals|settings)$/.test(k)) ok[k] = j.docs[k]; close(); write(ok); toast('הגיבוי שוחזר ומוזג עם הנתונים הקיימים'); } catch { $('#ferr').textContent = 'זה לא קובץ גיבוי של הקופה'; } };
}

/* ---------- demo: invented data, in memory only ---------- */
function startDemo() {
  close(); let z = 7; const R = (a, b) => { z = (z * 16807) % 2147483647; return a + z / 2147483647 * (b - a); }, cur = today().slice(0, 7), D = { rules: { items: {} }, goals: { items: {} }, settings: { budgets: { food: 2600, eat: 900, car: 1100, fun: 500, shop: 700 } } };
  if (!demo) held = base; demo = true; const s = addM(cur, -7), rule = (t, a, c, n, day, x) => D.rules.items[uid()] = { t, a, c, n, day, s, e: null, k: 'm', p: 'הוראת קבע', ...x };
  rule('i', 14800, 'salary', 'משכורת', 1); rule('e', 4600, 'home', 'שכר דירה', 2); rule('e', 189, 'phone', 'אינטרנט וטלוויזיה', 12); rule('e', 55, 'phone', 'מנוי סטרימינג', 25); rule('e', 320, 'ins', 'ביטוח רכב', 27); rule('e', 3600, 'shop', 'מחשב נייד', 10, { s: addM(cur, -2), k: 'inst', N: 10, p: 'אשראי' });
  const P = [['food', ['סופר שכונתי', 'ירקנייה', 'קניות לשבת'], 95, 420, 9], ['eat', ['בית קפה', 'פיצה', 'מסעדה'], 28, 210, 7], ['car', ['דלק', 'חניה', 'רכבת'], 20, 290, 5], ['fun', ['קולנוע', 'חדר כושר', 'הופעה'], 45, 220, 2], ['shop', ['בגדים', 'ציוד לבית'], 90, 380, 2], ['health', ['בית מרקחת'], 30, 160, 1], ['bills', ['חשמל', 'ארנונה'], 280, 520, 1], ['gift', ['מתנת יום הולדת'], 100, 250, 1]];
  for (let i = 0; i < 8; i++) { const m = addM(s, i), it = {}; for (const [c, N, a, b, k] of P) for (let j = 0; j < k; j++) { const d = `${m}-${pad(Math.ceil(R(0, dim(m))))}`; if (d <= today()) it[uid() + j + c] = { d, t: 'e', a: Math.round(R(a, b)), c, n: N[Math.floor(R(0, N.length))], p: 'אשראי', ts: j }; } if (i % 3 === 1) it[uid() + 'x'] = { d: m + '-15', t: 'i', a: 1800, c: 'free', n: 'פרויקט צד', p: 'העברה', ts: 1 }; D['m-' + m] = { items: it }; }
  const deps = a => Object.fromEntries(Array.from({ length: 8 }, (_, i) => [uid() + i, { d: addM(s, i) + '-03', a }])); D.goals.items = { g1: { n: 'קרן חירום', target: 30000, due: '', dep: deps(1200) }, g2: { n: 'טיול ליפן', target: 16000, due: addM(cur, 9) + '-01', dep: deps(700) } };
  base = D; ym = cur; rebuild(); render(); scrollTo(0, 0);
}
function endDemo() { demo = false; base = held || {}; held = null; ym = today().slice(0, 7); rebuild(); shown = shown || ready; render(); scrollTo(0, 0); }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if ('x' in d) close(); else if (d.mv) { ym = addM(ym, +d.mv); lim = 150; render(); $(`[data-mv="${d.mv}"]`)?.focus({ preventScroll: true }); }
  else if (d.range) { range = +d.range; render(); } else if (d.tx) { const x = find(d.tx); x && txForm(x); } else if (d.cat) { flt = { q: '', t: 'e', c: d.cat, all: view === 'analysis' }; location.hash = 'transactions'; }
  else if (d.bud) budForm(d.bud); else if (d.dep) depForm(d.dep); else if (d.gedit) goalForm(d.gedit);
  else if (d.ddel) { const [g, k] = d.ddel.split('|'), o = B.goals.items[g].dep[k]; write(put({}, 'goals', g, { dep: { [k]: null } })); toast('ההפקדה נמחקה', 'ביטול', () => write(put({}, 'goals', g, { dep: { [k]: o } }))); }
  else if (b.id === 'hadd' || b.id === 'fab' || d.act === 'add') txForm(); else if (b.id === 'imp' || d.act === 'import') importForm(); else if (b.id === 'gear') settingsForm(); else if (d.act === 'goal') goalForm(); else if (d.act === 'demo') startDemo(); else if (b.id === 'undemo') endDemo();
  else if (d.act === 'more') { lim += 150; $('#list').innerHTML = listHTML(); } else if (d.act === 'clear') { flt = { q: '', t: '', c: '', all: false }; render(); }
  else if (d.act === 'autob') { const a = prevAvg(B, ym).by, o = {}; for (const c in a) o[c] = Math.ceil(a[c] / 50) * 50; write({ settings: { budgets: o } }); toast('התקציב מולא לפי הממוצע'); }
});
document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { flt.q = t.value; lim = 150; $('#list').innerHTML = listHTML(); } else if (t.dataset.sim) { sim[t.dataset.sim] = +t.value; charts(); } });
document.addEventListener('change', e => { const t = e.target; if (['ft', 'fc', 'fa'].includes(t.id)) { t.id === 'fa' ? flt.all = t.checked : flt[t.id[1]] = t.value; lim = 150; $('#list').innerHTML = listHTML(); } });
let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; charts(); guilloche(); } });
let lastDay = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { if (ym === lastDay.slice(0, 7)) ym = today().slice(0, 7); lastDay = today(); render(); } });
document.fonts?.ready.then(guilloche);
addEventListener('claude:export', e => { if (view === 'transactions') e.detail.setRows('#list', filtered().map(x => ({ 'תאריך': x.d, 'סוג': x.t === 'e' ? 'הוצאה' : 'הכנסה', 'קטגוריה': catOf(x.c)[0], 'תיאור': x.n, 'סכום': String(x.a) }))); });
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ym, demo, form: form && { ...form } }));
const start = s => { if (s?.ym) ym = s.ym; render(); if (s?.demo) startDemo(); connect(); if (s?.form) { const w = setInterval(() => { if (ready || demo) { clearInterval(w); txForm(s.form); } }, 300); } };
hot?.ready ? hot.ready(start) : start(hot?.data);
}
