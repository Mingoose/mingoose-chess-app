// Mingoose Chess, GPL-3.0-or-later (see LICENSE)
// Google sign-in and sync through Supabase. Without config.json at build time the site works as before (progress stays in this browser).
// Synced: 'sel' (selected lines), progress per opening (key = opening id), and the user's own openings (window.MINE records).
// Each key carries a timestamp in localStorage 'mg_u'; on sign-in the newest side wins per key, except that a device that has never
// synced merges its progress into the account instead of being overwritten.
(function () {
const cfg = window.MG_SB, $ = i => document.getElementById(i);
if (!cfg || !window.supabase) return;
const BASE = window.MG_BASE || '', ls = localStorage;
const rawSet = Storage.prototype.setItem, rawGet = k => ls.getItem(k);
const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const J = (k, d) => { try { return JSON.parse(rawGet(k)) || d; } catch (e) { return d; } };
const known = new Set(Object.keys(window.MG || {}));
const synced = k => k == 'sel' || known.has(k) || /^u-[a-z0-9]{6}$/.test(k);
let stamps = J('mg_u', {}), pushed = J('mg_p', {}), user = null, timer = null, busy = false, status = '';
const save = () => { rawSet.call(ls, 'mg_u', JSON.stringify(stamps)); rawSet.call(ls, 'mg_p', JSON.stringify(pushed)); };
// every write of a synced key stamps it and schedules a push
Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === ls) { if (synced(k)) { stamps[k] = Date.now(); save(); later(); } else if (k == 'mine') later(); } };
window.addEventListener('mine-changed', later);
function later() { if (!user) return; clearTimeout(timer); timer = setTimeout(push, 1500); }
addEventListener('visibilitychange', () => { if (document.visibilityState == 'hidden' && timer) { clearTimeout(timer); push(); } });

function setStatus(s) { status = s; menu(); }
async function push() {
  timer = null; if (!user || busy) return; busy = true;
  try {
    const st = [], rp = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (synced(k) && (stamps[k] || 0) > (pushed[k] || 0)) st.push({ user_id: user.id, k, v: rawGet(k), u: stamps[k] }); }
    for (const r of Object.values(window.MINE.all())) if ((r.u || 0) > (pushed['r:' + r.id] || 0)) rp.push({ user_id: user.id, id: r.id, data: r, u: r.u });
    if (st.length) { const { error } = await sb.from('state').upsert(st); if (error) throw error; st.forEach(x => pushed[x.k] = x.u); }
    if (rp.length) { const { error } = await sb.from('repertoires').upsert(rp); if (error) throw error; rp.forEach(x => pushed['r:' + x.id] = x.u); }
    save(); setStatus('Synced');
  } catch (e) { setStatus('Sync failed: ' + (e.message || e)); } finally { busy = false; }
}
// a device that never synced merges instead of being overwritten
function mergeVals(k, a, b) {
  if (k == 'sel') { const o = {}; for (const id of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) o[id] = [...new Set([...(a[id] || []), ...(b[id] || [])])]; return o; }
  const m = (x, y) => { const o = { ...x }; for (const q in y) o[q] = Math.max(o[q] || 0, y[q]); return o; };
  return { ...a, ...b, done: m(a.done, b.done), misses: m(a.misses, b.misses), right: Math.max(a.right || 0, b.right || 0), tried: Math.max(a.tried || 0, b.tried || 0) };
}
async function pull() {
  setStatus('Syncing…'); let changed = false;
  const [s, r] = await Promise.all([sb.from('state').select('k,v,u'), sb.from('repertoires').select('id,data,u')]);
  if (s.error || r.error) throw (s.error || r.error);
  for (const row of s.data) {
    if (!synced(row.k)) continue;
    const lu = stamps[row.k] || 0, has = rawGet(row.k) != null;
    if (!has || (lu && row.u > lu)) { rawSet.call(ls, row.k, row.v); stamps[row.k] = row.u; pushed[row.k] = row.u; changed = true; }
    else if (!lu && has) {                      // never synced here: merge, then push the result
      let a = {}, b = {}; try { a = JSON.parse(rawGet(row.k)) || {}; b = JSON.parse(row.v) || {}; } catch (e) { /* keep empty */ }
      rawSet.call(ls, row.k, JSON.stringify(mergeVals(row.k, a, b))); stamps[row.k] = Date.now(); changed = true;
    }
  }
  for (const r2 of r.data) pushed['r:' + r2.id] = Math.max(pushed['r:' + r2.id] || 0, 0);
  const ids = window.MINE.merge(r.data.map(x => x.data)); ids.forEach(id => { const x = r.data.find(y => y.id == id); if (x) pushed['r:' + id] = x.u; });
  if (ids.length) changed = true;
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (synced(k) && !stamps[k]) stamps[k] = Date.now(); }  // local-only keys: push them
  save(); return changed;
}
async function start() {
  try { const changed = await pull(); await push(); if (changed) location.reload(); }
  catch (e) { setStatus('Sync failed: ' + (e.message || e)); }
}

// ---- account button
const btn = $('acct'), pop = $('am');
function menu() {
  if (!btn) return;
  btn.hidden = false; $('acw').hidden = false;
  if (!user) { btn.textContent = 'Sign in'; btn.title = 'Sign in with Google to keep your progress and lines on every device'; pop.hidden = true; return; }
  const nm = (user.user_metadata && (user.user_metadata.name || user.user_metadata.full_name)) || user.email || 'Account';
  btn.textContent = nm.split(' ')[0]; btn.title = user.email || '';
  pop.innerHTML = `<div class="ae">${(user.email || '').replace(/[<&]/g, '')}</div><div class="as">${status.replace(/[<&]/g, '')}</div><button data-a="sync">Sync now</button><button data-a="out">Sign out</button>`;
}
if (btn) {
  btn.onclick = async () => {
    if (!user) { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + BASE + '/' } }); if (error) alert('Could not start sign-in: ' + error.message); return; }
    pop.hidden = !pop.hidden;
  };
  pop.onclick = async e => {
    const a = e.target.dataset.a;
    if (a == 'sync') { stamps = stamps; await start(); }
    if (a == 'out') { await sb.auth.signOut(); pop.hidden = true; }
  };
  document.addEventListener('click', e => { if (!e.target.closest('#acw')) pop.hidden = true; });
}
let first = true;
sb.auth.onAuthStateChange((ev, session) => {
  user = session ? session.user : null; menu();
  if (user && (ev == 'INITIAL_SESSION' || ev == 'SIGNED_IN') && first) { first = false; setTimeout(start, 0); }
  if (!user) first = true;
});
menu();
})();
