// Sign-in and storage for the standalone site. The key below is Supabase's publishable key: it is meant to be public,
// and row level security in the database lets each signed-in person reach only their own rows.
{
const sb = supabase.createClient('https://ltdbhnjvllkjyvkbvakv.supabase.co', 'sb_publishable_bWBZIo6C57H3ezxvDd3oUQ__O8vYGTg');
const $ = s => document.querySelector(s), here = location.origin + location.pathname;
const authErr = new URLSearchParams(location.hash.slice(1)).get('error_code');
let started = false, uid = null;

const listeners = []; let writes = 0;
async function load(f) {
  const w = writes, { data, error } = await sb.from('kupa_docs').select('doc,data');
  if (error) { console.error(error); return false; }
  if (w !== writes) return load(f); // a write landed while reading: read again rather than show an older copy
  f({ docs: data.map(r => ({ id: r.doc, data: () => r.data })), metadata: { fromCache: false } }); return true;
}
const merge = async (id, patch) => {
  writes++; const { error, status } = await sb.rpc('kupa_merge', { p_doc: id, p_patch: patch }); writes++;
  if (error) { console.error(error); throw { code: !status || status >= 500 ? 'unavailable' : error.code || 'failed' }; }
};
const db = { collection: () => ({
  doc: id => ({ set: d => merge(id, d), update: d => merge(id, d) }),
  onSnapshot(f) { listeners.push(f); const first = async () => { if (!await load(f)) setTimeout(first, 4000); }; first(); }
}) };
const refresh = () => !document.hidden && listeners.forEach(load);
document.addEventListener('visibilitychange', refresh); addEventListener('online', refresh); setInterval(refresh, 60000);
const downloads = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); } };
window.claude = { use: async n => ({ db, downloads, user: { id: async () => uid } })[n] || null };
window.kupaLogout = async () => { await sb.auth.signOut({ scope: 'local' }); location.replace(here); };

function run(session) {
  if (started) return; started = true; uid = session.user.id; document.body.classList.remove('out');
  const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
}
const MSG = { invalid_credentials: 'המייל או הסיסמה לא נכונים', email_not_confirmed: 'צריך קודם ללחוץ על הקישור שנשלח אליך במייל', user_already_exists: 'כבר יש חשבון עם המייל הזה. אפשר להיכנס', weak_password: 'הסיסמה חלשה מדי. צריך לפחות 8 תווים', over_email_send_rate_limit: 'נשלחו יותר מדי מיילים. נסה שוב בעוד שעה', signup_disabled: 'ההרשמה לאתר סגורה', email_address_not_authorized: 'אי אפשר לשלוח מייל לכתובת הזו. הירשם עם המייל של חשבון Supabase', same_password: 'צריך לבחור סיסמה שונה מהקודמת', otp_expired: 'הקישור מהמייל כבר לא תקף. נסה להיכנס, ואם צריך בקש קישור חדש' };
const say = (m, ok) => { const e = $('#amsg'); if (e) { e.textContent = m; e.className = ok ? '' : 'err'; } };
function screen(mode) { // in | up | forgot | reset
  document.body.classList.add('out');
  const T = { in: ['כניסה', 'כניסה'], up: ['פתיחת חשבון', 'פתיחת חשבון'], forgot: ['איפוס סיסמה', 'שליחת קישור למייל'], reset: ['בחירת סיסמה חדשה', 'שמירת הסיסמה'] }[mode];
  $('#hero').innerHTML = '<h1 class="vtitle">כמה נשאר לך החודש?</h1><p>הכנסות, הוצאות, תקציב וחיסכון במקום אחד.</p>';
  $('#view').innerHTML = `<form id="af" style="max-width:420px;display:grid;gap:16px"><h2>${T[0]}</h2>${mode === 'reset' ? '' : '<label class="fld">מייל<input id="aem" type="email" autocomplete="username" dir="ltr" required></label>'}${mode === 'forgot' ? '' : `<label class="fld">סיסמה<input id="apw" type="password" dir="ltr" required minlength="${mode === 'in' ? 1 : 8}" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}">${mode === 'in' ? '' : '<span class="mut">לפחות 8 תווים</span>'}</label>`}<p id="amsg" role="alert"></p><button class="btn">${T[1]}</button><div class="row wrap">${mode === 'in' ? '<button type="button" class="lk" data-go="up">אין לי עדיין חשבון</button><button type="button" class="lk" data-go="forgot">שכחתי סיסמה</button>' : mode === 'reset' ? '' : '<button type="button" class="lk" data-go="in">חזרה לכניסה</button>'}</div></form>`;
  $('#af').onclick = e => e.target.dataset.go && screen(e.target.dataset.go);
  $('#af').onsubmit = async e => {
    e.preventDefault(); const b = $('#af .btn'), email = $('#aem')?.value.trim(), password = $('#apw')?.value; b.disabled = true; say('');
    const r = mode === 'in' ? await sb.auth.signInWithPassword({ email, password }) : mode === 'up' ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: here } }) : mode === 'forgot' ? await sb.auth.resetPasswordForEmail(email, { redirectTo: here }) : await sb.auth.updateUser({ password });
    b.disabled = false;
    if (r.error) { console.error(r.error); return say(MSG[r.error.code] || (r.error.status ? 'משהו השתבש. נסה שוב' : 'אין חיבור לשרת. בדוק את האינטרנט ונסה שוב')); }
    if (mode === 'reset') return location.replace(here);
    if (r.data?.session) return run(r.data.session);
    if (mode === 'up') say('שלחנו לך מייל. לחץ על הקישור שבו, ואז חזור לכאן והיכנס.', 1); if (mode === 'forgot') say('אם יש חשבון עם המייל הזה, נשלח אליו קישור.', 1);
  };
}
let recovery = false;
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') { recovery = true; screen('reset'); }
  else if (ev === 'SIGNED_OUT' && started) location.replace(here);
  else if (ev === 'INITIAL_SESSION') setTimeout(() => { if (recovery) return; if (session) run(session); else { screen('in'); if (authErr) say(MSG[authErr] || 'הקישור מהמייל לא עבד. נסה להיכנס'); } }, 0);
});
}
