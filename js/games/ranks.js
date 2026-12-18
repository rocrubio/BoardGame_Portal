// HIDDEN RANKS — original 2-player hidden-information battle game.
// Secretly deploy your army; ranks are revealed only in combat. Capture the enemy Banner.
import { esc, delegate, rulesBox } from '../ui.js';

export const meta = { id: 'ranks', name: 'Hidden Ranks', icon: '⚑', blurb: 'Hidden armies on a 10×10 field. Bluff, scout and capture the Banner.' };

export const N = 10;
export const PIECES = {
  10: { n: 'Warlord', c: 1 }, 9: { n: 'Champion', c: 1 }, 8: { n: 'Knight', c: 2 }, 7: { n: 'Vanguard', c: 2 },
  6: { n: 'Ranger', c: 3 }, 5: { n: 'Guard', c: 6 }, 4: { n: 'Sentry', c: 5 }, 3: { n: 'Sapper', c: 5 },
  2: { n: 'Runner', c: 7 }, 1: { n: 'Assassin', c: 1 }, M: { n: 'Mine', c: 6 }, B: { n: 'Banner', c: 1 },
};
const LAKES = new Set(['4,1', '5,1', '4,4', '4,5', '5,4', '5,5', '4,8', '5,8']);
export const isLake = (r, c) => LAKES.has(`${r},${c}`);
const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
const zone = seat => (seat === 0 ? [6, 7, 8, 9] : [0, 1, 2, 3]);
const movable = k => k !== 'M' && k !== 'B';

function army() { const a = []; for (const [k, p] of Object.entries(PIECES)) for (let i = 0; i < p.c; i++) a.push(isNaN(+k) ? k : +k); return a; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function deploy(board, seat) {
  const a = shuffle(army()); let i = 0;
  for (const r of zone(seat)) for (let c = 0; c < N; c++) board[r][c] = { o: seat, k: a[i++], rev: false };
}

export function create() {
  const board = Array.from({ length: N }, () => Array(N).fill(null));
  deploy(board, 0); deploy(board, 1);
  return { phase: 'setup', board, ready: [false, false], turn: 0, last: null, battle: null, winner: null, why: '', hist: [[], []], lost: [[], []] };
}

export function legalTargets(st, seat, r, c) {
  const p = st.board[r][c]; const out = [];
  if (!p || p.o !== seat || !movable(p.k)) return out;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let k = 1; k < N; k++) {
      const rr = r + dr * k, cc = c + dc * k;
      if (!inB(rr, cc) || isLake(rr, cc)) break;
      const t = st.board[rr][cc];
      if (t && t.o === seat) break;
      if (!bouncing(st, seat, [r, c], [rr, cc])) out.push([rr, cc]);
      if (t || p.k !== 2) break; // only Runners move more than one, and stop at any piece
    }
  }
  return out;
}
// No shuttling the same piece between the same two squares more than 3 times in a row.
function bouncing(st, seat, from, to) {
  const h = st.hist[seat]; if (h.length < 3) return false;
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  const [m1, m2, m3] = h.slice(-3);
  return eq(m3.to, from) && eq(m3.from, to) && eq(m2.from, from) && eq(m2.to, to) && eq(m1.to, from) && eq(m1.from, to);
}
function hasMoves(st, seat) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (legalTargets(st, seat, r, c).length) return true;
  return false;
}

export function apply(st, seat, a) {
  if (a.type === 'again') { if (st.phase !== 'end' || seat !== 0) throw new Error('Only the host can restart'); Object.assign(st, create()); return; }
  if (st.phase === 'setup') {
    if (st.ready[seat] && a.type !== 'unready') throw new Error('You are ready. Tap “Edit” to change.');
    if (a.type === 'shuffle') { for (const r of zone(seat)) st.board[r].fill(null); deploy(st.board, seat); return; }
    if (a.type === 'swap') {
      const [r1, c1] = a.a, [r2, c2] = a.b;
      if (!zone(seat).includes(r1) || !zone(seat).includes(r2)) throw new Error('Only inside your deployment area');
      [st.board[r1][c1], st.board[r2][c2]] = [st.board[r2][c2], st.board[r1][c1]];
      return;
    }
    if (a.type === 'ready') { st.ready[seat] = true; if (st.ready[0] && st.ready[1]) st.phase = 'play'; return; }
    if (a.type === 'unready') { st.ready[seat] = false; return; }
    throw new Error('Not now');
  }
  if (st.phase !== 'play') throw new Error('Game over');
  if (a.type !== 'move') throw new Error('Unknown action');
  if (st.turn !== seat) throw new Error('Not your turn');
  const [r, c] = a.from, [rr, cc] = a.to;
  if (!inB(r, c) || !inB(rr, cc)) throw new Error('Off the board');
  if (!legalTargets(st, seat, r, c).some(([x, y]) => x === rr && y === cc)) throw new Error('Illegal move');
  const p = st.board[r][c], t = st.board[rr][cc];
  st.hist[seat].push({ from: [r, c], to: [rr, cc] }); if (st.hist[seat].length > 6) st.hist[seat].shift();
  st.battle = null;
  st.board[r][c] = null;
  if (!t) st.board[rr][cc] = p;
  else {
    let res;
    if (t.k === 'B') res = 'win';
    else if (t.k === 'M') res = p.k === 3 ? 'win' : 'lose';
    else if (p.k === 1 && t.k === 10) res = 'win';
    else res = p.k > t.k ? 'win' : p.k < t.k ? 'lose' : 'tie';
    st.battle = { at: [rr, cc], att: { o: seat, k: p.k }, def: { o: t.o, k: t.k }, res };
    if (res === 'win') { p.rev = true; st.board[rr][cc] = p; st.lost[t.o].push(t.k); }
    else if (res === 'lose') { t.rev = true; st.lost[seat].push(p.k); }
    else { st.board[rr][cc] = null; st.lost[seat].push(p.k); st.lost[t.o].push(t.k); }
    if (t.k === 'B' && res === 'win') { st.phase = 'end'; st.winner = seat; st.why = 'Banner captured!'; }
  }
  st.last = { from: [r, c], to: [rr, cc] };
  if (st.phase === 'end') return;
  st.turn = 1 - seat;
  if (!hasMoves(st, st.turn)) { st.phase = 'end'; st.winner = seat; st.why = 'The enemy has no pieces that can move.'; }
}

export function view(st, seat) {
  const v = structuredClone(st);
  if (st.phase !== 'end') for (const row of v.board) for (const p of row) if (p && p.o !== seat && !p.rev) p.k = null;
  v.hist = null;
  if (v.phase === 'play' && v.turn === seat) {
    v.moves = {};
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = legalTargets(st, seat, r, c); if (t.length) v.moves[`${r},${c}`] = t; }
  }
  return v;
}

/* ---------------- Render ---------------- */
const ui = { sel: null };
const lbl = k => (k === 'M' ? '✹' : k === 'B' ? '⚑' : k);

export function render(root, v, ctx) {
  const me = ctx.seat, opp = 1 - me, flip = me === 1;
  const pn = ctx.names[opp];
  const targets = new Set(ui.sel && v.moves?.[ui.sel] ? v.moves[ui.sel].map(t => t.join(',')) : []);
  if (ui.sel && v.phase === 'play' && !v.moves?.[ui.sel]) ui.sel = null;
  const myTurn = v.phase === 'play' && v.turn === me;
  let status;
  if (v.phase === 'setup') status = v.ready[me] ? `Ready. Waiting for ${esc(pn)}…` : 'Deploy your army: tap two of your pieces to swap them. Your Banner is ⚑.';
  else if (v.phase === 'play') status = myTurn ? 'Your move.' : `${esc(pn)} is moving…`;
  else status = (v.winner === me ? 'You win! ' : 'You lose. ') + esc(v.why);
  const bcls = v.phase === 'end' ? (v.winner === me ? 'win' : 'lose') : myTurn ? 'turn' : '';

  let cells = '';
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const r = flip ? N - 1 - i : i, c = flip ? N - 1 - j : j, key = `${r},${c}`;
    if (isLake(r, c)) { cells += `<div class="cl lake"></div>`; continue; }
    const p = v.board[r][c];
    const cls = ['cl'];
    if (ui.sel === key) cls.push('sel');
    if (targets.has(key)) cls.push('tg');
    if (v.last && ((v.last.from[0] === r && v.last.from[1] === c) || (v.last.to[0] === r && v.last.to[1] === c))) cls.push('lm');
    if (v.phase === 'setup' && zone(me).includes(r)) cls.push('zn');
    const inner = p ? `<span class="pc o${p.o} ${p.rev ? 'rev' : ''}">${p.k == null ? '' : lbl(p.k)}</span>` : '';
    cells += `<button class="${cls.join(' ')}" data-a="cell" data-k="${key}">${inner}</button>`;
  }
  const b = v.battle;
  const battle = b ? `<div class="mut sm-t" style="margin-top:6px">Last battle: <b class="seat${b.att.o}">${PIECES[b.att.k].n} ${lbl(b.att.k)}</b> attacked <b class="seat${b.def.o}">${PIECES[b.def.k].n} ${lbl(b.def.k)}</b>: ${b.res === 'win' ? 'attacker won' : b.res === 'lose' ? 'defender won' : 'both fell'}.</div>` : '';
  const lostList = s => {
    const m = {}; v.lost[s].forEach(k => (m[k] = (m[k] || 0) + 1));
    return Object.keys(PIECES).filter(k => m[k]).map(k => `${lbl(k)}×${m[k]}`).join(' ') || '–';
  };

  root.innerHTML = `
  <style>
    .bd{display:grid; grid-template-columns:repeat(${N},1fr); gap:2px; margin-top:10px; touch-action:manipulation}
    .cl{aspect-ratio:1; padding:0; border-radius:4px; border:1px solid var(--line); background:var(--card); display:grid; place-items:center; min-width:0}
    .cl.lake{background:color-mix(in srgb,var(--acc) 18%,transparent); border-color:transparent}
    .cl.zn{background:color-mix(in srgb,var(--fg) 4%,var(--card))}
    .cl.lm{outline:1px dashed var(--mut)}
    .cl.sel{outline:2px solid var(--fg)} .cl.tg{background:color-mix(in srgb,var(--ok) 25%,var(--card))}
    .pc{width:82%; height:82%; border-radius:4px; display:grid; place-items:center; font-weight:700; font-size:clamp(10px,3.4vw,16px); color:#fff}
    .pc.o0{background:var(--p0)} .pc.o1{background:var(--p1)}
    .pc.rev{box-shadow:inset 0 0 0 2px rgba(255,255,255,.7)}
    .leg{font-size:12px; color:var(--mut); display:flex; flex-wrap:wrap; gap:4px 10px; margin-top:8px}
  </style>
  <div class="banner ${bcls}">${status}</div>
  ${v.phase === 'setup' ? `<div class="row" style="margin-top:10px">
      ${v.ready[me] ? `<button data-a="unready">Edit</button>` : `<button data-a="shuffle">Shuffle</button><button class="pri" data-a="ready" ${ctx.online ? '' : 'disabled'}>Ready</button>`}
      <span class="mut sm-t">${esc(pn)}: ${v.ready[opp] ? 'ready' : 'deploying'}</span></div>` : ''}
  ${v.phase === 'end' && me === 0 ? `<button class="pri" data-a="again" style="margin-top:10px; width:100%">Rematch</button>` : ''}
  <div class="bd">${cells}</div>
  ${battle}
  <div class="leg">${Object.entries(PIECES).map(([k, p]) => `<span><b>${lbl(k)}</b> ${p.n} ×${p.c}</span>`).join('')}</div>
  <div class="mut sm-t" style="margin-top:6px">Fallen: <span class="seat${me}">you ${lostList(me)}</span> · <span class="seat${opp}">${esc(pn)} ${lostList(opp)}</span></div>
  ${rulesBox(`<ul>
    <li>Each player secretly deploys 40 pieces in their 4 home rows. You see only your own ranks.</li>
    <li>On your turn move one piece one square (no diagonals, no water). <b>Runners (2)</b> move any distance in a straight line and may attack at the end.</li>
    <li><b>Mines ✹</b> and the <b>Banner ⚑</b> never move.</li>
    <li>Moving onto an enemy starts a battle: both ranks are revealed, the higher rank wins, equal ranks both fall. The winner stays revealed.</li>
    <li>Specials: the <b>Assassin (1)</b> defeats the Warlord (10) if it attacks first. Only <b>Sappers (3)</b> survive attacking a Mine; anything else is destroyed.</li>
    <li>You may not shuttle a piece between the same two squares more than three times in a row.</li>
    <li>Win by capturing the Banner, or when your opponent cannot move.</li></ul>`)}`;

  delegate(root, {
    cell: el => {
      const k = el.dataset.k; const [r, c] = k.split(',').map(Number);
      if (v.phase === 'setup') {
        if (v.ready[me] || !zone(me).includes(r)) return;
        if (!ui.sel) { ui.sel = k; return render(root, v, ctx); }
        if (ui.sel !== k) ctx.send({ type: 'swap', a: ui.sel.split(',').map(Number), b: [r, c] });
        ui.sel = null; return render(root, v, ctx);
      }
      if (!myTurn) return;
      if (ui.sel && targets.has(k)) { ctx.send({ type: 'move', from: ui.sel.split(',').map(Number), to: [r, c] }); ui.sel = null; return; }
      ui.sel = v.moves?.[k] ? (ui.sel === k ? null : k) : null;
      render(root, v, ctx);
    },
    shuffle: () => ctx.send({ type: 'shuffle' }),
    ready: () => { ui.sel = null; ctx.send({ type: 'ready' }); },
    unready: () => ctx.send({ type: 'unready' }),
    again: () => ctx.send({ type: 'again' }),
  });
}
