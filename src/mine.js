// Mingoose Chess, GPL-3.0-or-later (see LICENSE)
// "My lines": openings the user builds from pasted moves/PGN or from Game review. A record is
//   {id:'u-xxxxxx', name, side:'white'|'black', base:[], rows:[[san,...],...], u:<ms>, del?:1, o:<opening graph>}
// kept in localStorage ('mine') and synced by cloud.js. The graph `o` has the same shape build.py writes for the curated
// openings; positions are analysed in the browser with the bundled Stockfish (depth DEPTH, top MPV moves, plus the line's moves).
// Moves outside the engine's top MPV get a default loss of at least 1 pawn. The opponent's moves in your lines are never tagged as mistakes: they are the replies you chose to prepare for.
(function () {
const LS = 'mine', DEPTH = 11, MPV = 8, BASE = () => window.MG_BASE || '';
const K = f => f.split(' ').slice(0, 4).join(' ');
let CHc = null;
const chess = async () => CHc || (CHc = (await import(BASE() + '/engine/chess.js')).Chess);
const read = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
const write = o => { try { localStorage.setItem(LS, JSON.stringify(o)); return true; } catch (e) { return false; } };
const changed = ids => window.dispatchEvent(new CustomEvent('mine-changed', { detail: { ids } }));
const newId = () => 'u-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');

// ---------- engine
let W = null, cb = null, ready = null, cancelled = false;
const worker = () => W || (W = Object.assign(new Worker(BASE() + '/engine/stockfish-19-lite-single.js'), { onmessage: e => cb && cb(String(e.data)) }));
const run = (cmds, done) => new Promise(res => { const out = []; cb = l => { out.push(l); if (done(l)) { cb = null; res(out); } }; cmds.forEach(c => worker().postMessage(c)); });
const init = () => ready || (ready = (async () => { await run(['uci'], l => l == 'uciok'); await run(['isready'], l => l == 'readyok'); })());
async function search(fen, mpv, moves) {
  await init();
  const lines = await run([`setoption name MultiPV value ${mpv}`, `position fen ${fen}`, `go depth ${DEPTH}` + (moves ? ` searchmoves ${moves}` : '')], l => l.startsWith('bestmove'));
  const best = {};
  for (const l of lines) {
    const m = l.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (\S+)/);
    if (!m) continue;
    const [, d, i, t, v, u] = m;
    if (!best[i] || +d >= best[i].d) best[i] = { d: +d, u, s: t == 'cp' ? +v : (+v > 0 ? 10000 - +v : -10000 - +v) };
  }
  return Object.entries(best).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}
// -> {eval (White's view, pawns), legal {uci:[san, loss in pawns for the mover]}}
async function analyse(Chess, fen, wantUcis) {
  const c = new Chess(fen), mv = c.moves({ verbose: true });
  if (!mv.length) return { legal: {}, eval: c.isCheckmate() ? (c.turn() == 'w' ? -100 : 100) : 0 };
  const top = await search(fen, Math.min(MPV, mv.length));
  const sc = Object.fromEntries(top.map(t => [t.u, t.s]));
  for (const u of wantUcis) if (!(u in sc)) { const r = await search(fen, 1, u); if (r[0]) sc[u] = r[0].s; }
  const best = top[0].s, worst = Math.min(...top.map(t => t.s)), dflt = Math.max(1, (best - worst) / 100 + .3);
  const legal = {};
  for (const m of mv) {
    const u = m.from + m.to + (m.promotion || '');
    legal[u] = [m.san, u in sc ? Math.min(99, Math.max(0, Math.round((best - sc[u]) / 1) / 100)) : Math.round(dflt * 100) / 100];
  }
  return { legal, eval: Math.round(best * (c.turn() == 'w' ? 1 : -1)) / 100 };
}

// ---------- text -> lines
function tokens(text) {
  let t = String(text).replace(/…/g, '...').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/\[[^\]]*\]/g, ' '), p;
  do { p = t; t = t.replace(/\([^()]*\)/g, ' '); } while (t !== p);
  return t.replace(/\$\d+/g, ' ').replace(/\b\d+\s*\.(\s*\.\.)?/g, ' ').replace(/(^|\s)(1-0|0-1|1\/2-1\/2|\*)(?=\s|$)/g, ' ').replace(/[!?]+/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').split(/\s+/).filter(Boolean);
}
// chunks separated by a blank line, or one PGN game each; returns [[san...]] normalised, or throws Error(message)
async function parse(text, base) {
  const Chess = await chess(), chunks = String(text).split(/\n\s*\n(?=\s*(?:\[|1\s*\.|[a-hNBRQKO]))/).map(s => s.trim()).filter(Boolean), rows = [];
  for (const ch of chunks) {
    const toks = tokens(ch);
    if (!toks.length) continue;
    const c = new Chess(); base.forEach(m => c.move(m));
    const out = [];
    for (const t of toks) {
      let mv = null;
      try { mv = c.move(t); } catch (e) { /* illegal */ }
      if (!mv) throw new Error(`"${t}" is not a legal move${out.length ? ' after ' + out.slice(-4).join(' ') : ' at the start'}.`);
      out.push(mv.san);
    }
    rows.push(out);
  }
  if (!rows.length) throw new Error('No moves found. Paste moves like 1. e4 e5 2. Nf3 Nc6.');
  return rows;
}

// ---------- graph
async function buildGraph(rec, progress, seed) {
  const Chess = await chess(), b0 = new Chess(); rec.base.forEach(m => b0.move(m));
  const user = rec.side == 'black' ? 'b' : 'w', start = K(b0.fen()), old = Object.assign({}, seed || {}, rec.o && rec.o.positions || {});  // seed: analysed positions the page already has, reused instead of re-analysed
  const P = {}, fen = {}, want = {}, path = {}; P[start] = { moves: {} }; fen[start] = b0.fen(); path[start] = [];
  for (const row of rec.rows) {
    const c = new Chess(b0.fen()); let k = start;
    for (const san of row) {
      const mv = c.move(san), nk = K(c.fen()), uci = mv.from + mv.to + (mv.promotion || '');
      const e = P[k].moves[mv.san] || (P[k].moves[mv.san] = { w: 0, next: nk, uci });
      if (!P[nk]) { P[nk] = { moves: {} }; fen[nk] = c.fen(); path[nk] = [...path[k], mv.san]; }
      (want[k] = want[k] || new Set()).add(e.uci); k = nk;
    }
  }
  const keys = Object.keys(P);
  if (keys.length > 1500) throw new Error('That would make more than 1500 positions in one opening. Split it into several openings.');
  const todo = keys.filter(k => !(old[k] && old[k].legal && [...(want[k] || [])].every(u => u in old[k].legal)));
  let n = 0;
  for (const k of keys) {
    if (cancelled) throw new Error('Cancelled.');
    if (todo.includes(k)) { Object.assign(P[k], await analyse(Chess, fen[k], [...(want[k] || [])])); progress && progress(++n, todo.length); }
    else { P[k].legal = old[k].legal; P[k].eval = old[k].eval; }
  }
  const checks = [];
  for (const k of keys) {
    const lg = P[k].legal, turn = fen[k].split(' ')[1], mine = turn == user;
    const bestLoss = Object.entries(lg).sort((a, b) => a[1][1] - b[1][1])[0];
    for (const [san, m] of Object.entries(P[k].moves)) {
      const loss = lg[m.uci] ? lg[m.uci][1] : 0;
      if (mine && loss > .3) checks.push({ at: path[k].length, path: path[k], san, loss, best: bestLoss ? bestLoss[1][0] : '' });
    }
  }
  return { o: { id: rec.id, name: rec.name, side: rec.side, start, base: rec.base, positions: P, mine: 1 }, checks };
}

// ---------- records
const live = () => Object.values(read()).filter(r => !r.del);
const rowKey = r => r.join(' ');
function mergeRows(rows, add) {
  const out = rows.map(r => r.slice()), added = [];
  for (const r of add) {
    if (out.some(x => rowKey(x) == rowKey(r) || rowKey(x).startsWith(rowKey(r) + ' '))) continue;
    for (let i = out.length - 1; i >= 0; i--) if (rowKey(r).startsWith(rowKey(out[i]) + ' ')) out.splice(i, 1);
    out.push(r); added.push(r);
  }
  return { rows: out, added };
}
function commit(rec) {
  const all = read(); rec.u = Date.now(); all[rec.id] = rec;
  if (!write(all)) throw new Error('Could not save: the browser storage is full.');
  return rec;
}
function publish(rec, added) {
  if (window.registerOpening) window.registerOpening(rec.o, added);
  changed([rec.id]);
}

// a one-off opening for practising a single line (not saved anywhere)
async function temp({ side, moves, seed, progress }) {
  cancelled = false;
  const g = await buildGraph({ id: 't-game', name: 'Game line', side, base: [], rows: [moves], o: null }, progress, seed);
  g.o.temp = 1; return g.o;
}
// add lines (SAN rows from the start of the game) to an existing custom opening, or create one
async function addRows({ id, name, side, rows, progress }) {
  const all = read(); let rec = id && all[id] && !all[id].del ? all[id] : null;
  if (!rec) {
    const mine = live().filter(r => r.side == side).length;
    rec = { id: newId(), name: (name || '').trim().slice(0, 80) || `My ${side == 'white' ? 'White' : 'Black'} lines${mine ? ' ' + (mine + 1) : ''}`, side, base: [], rows: [], o: null };
  }
  const m = mergeRows(rec.rows, rows);
  if (!m.added.length) return { rec, added: [], checks: [], same: true };
  cancelled = false;
  const next = { ...rec, rows: m.rows }, g = await buildGraph(next, progress);
  next.o = g.o; commit(next); publish(next, m.added);
  return { rec: next, added: m.added, checks: g.checks };
}
async function addText({ id, name, side, text, progress }) {
  const rec = id && read()[id], rows = await parse(text, rec && !rec.del ? rec.base : []);
  return addRows({ id, name, side, rows, progress });
}
async function removeLine(id, q) {
  const rec = read()[id]; if (!rec) return;
  const rows = rec.rows.filter(r => !(rowKey(r) == q || rowKey(r).startsWith(q + ' ')));
  if (!rows.length) return remove(id);
  const next = { ...rec, rows }, g = await buildGraph(next);
  next.o = g.o; commit(next); publish(next, []);
}
function remove(id) {
  const all = read(), rec = all[id]; if (!rec) return;
  all[id] = { id, name: rec.name, side: rec.side, base: [], rows: [], u: Date.now(), del: 1 };  // tombstone so other devices drop it
  write(all); if (window.unregisterOpening) window.unregisterOpening(id); changed([id]);
}
function rename(id, name) {
  const all = read(), rec = all[id]; name = String(name).trim().slice(0, 80); if (!rec || !name) return;
  rec.name = name; rec.u = Date.now(); if (rec.o) rec.o.name = name; write(all);
  if (window.registerOpening && rec.o) window.registerOpening(rec.o, []); changed([id]);
}
// called once by app.js before it reads D.openings
function boot(D) {
  for (const r of live()) { if (r.o && r.o.positions) { r.o.name = r.name; r.o.mine = 1; D.openings[r.id] = r.o; } }
}
// cloud.js: merge records from the server (newer u wins); returns ids that changed locally
function merge(remote) {
  const all = read(), ids = [];
  for (const r of remote) {
    const l = all[r.id];
    if (l && (l.u || 0) >= (r.u || 0)) continue;
    all[r.id] = r; ids.push(r.id);
  }
  if (ids.length) write(all);
  return ids;
}

window.MINE = { temp, boot, parse, tokens, addRows, addText, removeLine, remove, rename, merge, all: read, live, cancel: () => { cancelled = true; }, chess, DEPTH, MPV };
})();
