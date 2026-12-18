// HIDDEN RANKS — original 2-player hidden-information battle game.
// Secretly deploy your army; ranks are revealed only in combat. Capture the enemy Banner.
import { esc, delegate, status, flash } from '../ui.js?v=6';

export const meta = {
  id: 'ranks', name: 'Hidden Ranks', color: '#e0a93b',
  blurb: 'Secret armies. Bluff, scout, capture the Banner.',
  art: `<svg viewBox="0 0 80 80" preserveAspectRatio="xMidYMid slice"><rect width="80" height="80" fill="#3d5a2a"/><g stroke="#2f4720" stroke-width="1">${[16,32,48,64].map(x=>`<line x1="${x}" y1="0" x2="${x}" y2="80"/><line x1="0" y1="${x}" x2="80" y2="${x}"/>`).join('')}</g><rect x="34" y="34" width="12" height="12" fill="#3f7fb0"/><rect x="18" y="50" width="12" height="13" rx="3" fill="#2b8a8a"/><rect x="50" y="18" width="12" height="13" rx="3" fill="#c9842b"/><text x="24" y="60" font-size="9" font-weight="700" text-anchor="middle" fill="#fff">9</text><path d="M56 21v8M56 21h5l-1.5 2 1.5 2h-5" stroke="#fff" stroke-width="1.6" fill="none"/></svg>`,
};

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
export const ICONS = { 10: '👑', 9: '🦅', 8: '🐺', 7: '🐻', 6: '🏹', 5: '🛡️', 4: '🔦', 3: '⛏️', 2: '🐎', 1: '🗡️', M: '💣', B: '🚩' };
const TEAM = [{ n: 'Tide', c: '#2b9c9c', d: '#1b6b6b' }, { n: 'Ember', c: '#d68a2e', d: '#94591a' }];
const ui = { sel: null, battleKey: null };
const CSS = `
.hr .board{margin-top:12px; padding:8px; border-radius:18px; background:linear-gradient(#5a7a3a,#3f5c28); box-shadow:inset 0 0 0 2px #2d421c, 0 10px 30px #0008}
.hr .grid{display:grid; grid-template-columns:repeat(10,1fr); gap:3px; touch-action:manipulation}
.hr .sq{aspect-ratio:1; padding:0; border:0; border-radius:5px; background:#6b8c45; display:grid; place-items:center; position:relative; min-width:0}
.hr .sq:nth-child(odd){background:#668741}
.hr .sq.lake{background:radial-gradient(circle at 30% 30%,#6db3e0,#2f6f9e); box-shadow:inset 0 0 6px #0005}
.hr .sq.zn{background:#7d9c55}
.hr .sq.tg::after{content:''; position:absolute; inset:28%; border-radius:50%; background:#fff9; box-shadow:0 0 8px #fff}
.hr .sq.tg.atk::after{inset:8%; background:none; border:3px solid #ff5d5d; box-shadow:0 0 8px #ff5d5d}
.hr .sq.lm{box-shadow:inset 0 0 0 2px #ffe08a}
.hr .pc{width:90%; height:90%; border-radius:6px; display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1; position:relative;
  box-shadow:0 3px 0 var(--d), 0 4px 6px #0006; transform:translateY(-2px); transition:transform .15s}
.hr .pc .ic{font-size:clamp(11px,3.6vw,19px)} .hr .pc .rk{font-size:clamp(8px,2.4vw,11px); font-weight:800; color:#fff; margin-top:1px}
.hr .pc.back .emb{width:45%; height:45%; border-radius:50%; border:2px solid #ffffff70}
.hr .pc.rev::before{content:''; position:absolute; top:2px; right:2px; width:5px; height:5px; border-radius:50%; background:#fff}
.hr .sq.sel .pc{transform:translateY(-6px) scale(1.08); box-shadow:0 7px 0 var(--d), 0 10px 14px #0008; outline:2px solid #fff}
.hr .bar{display:flex; gap:8px; margin-top:10px}
.hr .bar>*{flex:1}
.hr .lost{display:flex; flex-wrap:wrap; gap:3px; margin-top:4px; min-height:24px}
.hr .mini{width:24px; height:24px; border-radius:5px; display:grid; place-items:center; font-size:13px; opacity:.85}
.hr .side{margin-top:10px; padding:10px 12px; border-radius:14px; background:#ffffff08; border:1px solid #ffffff12}
.hr .side .t{font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em}
.hr .legend{display:grid; grid-template-columns:repeat(3,1fr); gap:4px 10px; font-size:12px; color:var(--mut); margin-top:10px}
.clash{display:flex; align-items:center; gap:18px; justify-content:center; margin:6px 0 10px}
.clash .pcb{width:64px; height:64px; border-radius:12px; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:28px; color:#fff; font-weight:800; position:relative}
.clash .pcb small{font-size:13px} .clash .pcb.dead{filter:grayscale(1) brightness(.6)} .clash .pcb.dead::after{content:'✕'; position:absolute; font-size:48px; color:#ff5d5d}
`;
const BOARD = `
.hr .board{padding:14px; border-radius:18px;
  background:var(--noise), repeating-linear-gradient(90deg,#8a5a32 0 6px,#96653a 6px 15px,#7e5029 15px 18px,#9b6a3f 18px 33px);
  box-shadow:inset 0 0 0 2px #c08a55, inset 0 2px 0 #e0ae7a, inset 0 -3px 0 #5a3518, 0 5px 0 #4a2b12, 0 12px 0 #2c190a, 0 50px 90px #000d}
.hr .grid{padding:6px; border-radius:8px; background:#2c4419; box-shadow:inset 0 0 0 2px #1d2e10, inset 0 4px 14px #000a}
.hr .sq{background:var(--noise), #6e9446; border-radius:3px; box-shadow:inset 0 0 0 1px #ffffff10}
.hr .sq:nth-child(odd){background:var(--noise), #688d42}
.hr .sq.zn{background:var(--noise), #81a65a}
.hr .sq.lake{background:radial-gradient(circle at 30% 25%,#ffffff55 0 6%,#0000 7%), radial-gradient(circle at 70% 75%,#ffffff22 0 10%,#0000 11%), linear-gradient(160deg,#5fb0e3,#245f8e); box-shadow:inset 0 3px 8px #0007; border-radius:6px}
.hr .pc{border-radius:7px; background-image:linear-gradient(160deg,#ffffff55 0%,#ffffff10 35%,#0000 55%,#00000040 100%) !important;
  box-shadow:inset 0 1px 0 #ffffff80, inset 0 -2px 0 #0003, 0 4px 0 var(--d), 0 6px 0 #0005, 0 9px 10px #0008}
.hr .pc .ic{filter:drop-shadow(0 1px 0 #0006)} .hr .pc .rk{text-shadow:0 1px 0 #0008}
.hr .pc.back .emb{border:2px solid #ffffff60; box-shadow:inset 0 0 0 4px #ffffff18}
.hr .side{background:var(--noise), linear-gradient(#2a1d12,#1c130b); border:1px solid #000; box-shadow:inset 0 0 0 1px #c08a5540, 0 10px 24px #0008}
.hr .legend{padding:12px; border-radius:14px; background:#00000040}
.hr .mini{box-shadow:inset 0 1px 0 #ffffff50, 0 2px 0 #0006}
`;
const DESK = `
.hr .hr-grid{display:flex; flex-direction:column}
.hr .hr-s{display:contents} .hr .hr-top{order:0} .hr .hr-b{order:1} .hr .hr-bot{order:2}
.hr .board{container-type:inline-size}
.hr .pc .ic{font-size:clamp(11px,3.7cqw,34px)} .hr .pc .rk{font-size:clamp(8px,2.3cqw,17px)}
.hr .sq.mv{cursor:pointer} .hr .sq.mv:hover .pc{transform:translateY(-5px)} .hr .sq.tg{cursor:pointer}
.hr .lb{display:flex; align-items:center; gap:8px; margin-top:6px}
@media (min-width:900px){
  .hr .hr-grid{display:grid; grid-template-columns:minmax(0,auto) 320px; grid-template-areas:"b s" "b bot"; grid-template-rows:auto 1fr; gap:0 22px; justify-content:center; align-items:start}
  .hr .hr-s{display:block; grid-area:s} .hr .hr-bot{grid-area:bot} .hr .hr-b{grid-area:b; width:min(calc(100vw - 420px), calc(100dvh - 120px), 980px)}
  .hr .board{margin-top:0; padding:20px; border-radius:22px} .hr .grid{gap:4px} .hr .sq{border-radius:7px}
  .hr .pc{border-radius:9px}
  .hr .legend{grid-template-columns:1fr 1fr}
  .hr .mini{width:30px; height:30px; font-size:16px}
}`;
function ensureStyle() {
  for (const [id, txt] of [['hr-css', CSS], ['hr-css2', DESK], ['hr-css3', BOARD]]) if (!document.getElementById(id)) { const el = document.createElement('style'); el.id = id; el.textContent = txt; document.head.appendChild(el); }
}
const piece = (p, { big = false } = {}) => {
  const t = TEAM[p.o];
  if (p.k == null) return `<span class="pc back" style="background:${t.c}; --d:${t.d}"><span class="emb"></span></span>`;
  return `<span class="pc ${p.rev ? 'rev' : ''}" style="background:${t.c}; --d:${t.d}"><span class="ic">${ICONS[p.k]}</span>${typeof p.k === 'number' ? `<span class="rk">${p.k}</span>` : ''}</span>`;
};

export function render(root, v, ctx) {
  ensureStyle();
  const me = ctx.seat, opp = 1 - me, flip = me === 1;
  const pn = ctx.names[opp];
  if (ui.sel && v.phase === 'play' && !v.moves?.[ui.sel]) ui.sel = null;
  const targets = new Set(ui.sel && v.moves?.[ui.sel] ? v.moves[ui.sel].map(t => t.join(',')) : []);
  const myTurn = v.phase === 'play' && v.turn === me;

  // battle pop-up once per battle
  const b = v.battle;
  const bk = b ? `${b.at}-${b.att.k}-${b.def.k}-${JSON.stringify(v.last)}-${v.lost[0].length + v.lost[1].length}` : null;
  if (b && bk !== ui.battleKey) {
    ui.battleKey = bk;
    const box = (x, dead) => `<div class="pcb ${dead ? 'dead' : ''}" style="background:${TEAM[x.o].c}">${ICONS[x.k]}<small>${typeof x.k === 'number' ? x.k : ''}</small></div>`;
    const res = b.res;
    flash(`<div class="clash">${box(b.att, res !== 'win')}<span style="font-size:26px">⚔️</span>${box(b.def, res !== 'lose' || b.def.k === 'M' && res === 'win')}</div>
      <b>${PIECES[b.att.k].n} attacks ${PIECES[b.def.k].n}</b><div class="mut sm-t">${res === 'win' ? 'Attacker wins' : res === 'lose' ? 'Defender holds' : 'Both fall'}</div>`, 2400);
  }

  let st, cls = '';
  if (v.phase === 'setup') { st = v.ready[me] ? `Deployed. Waiting for ${esc(pn)}…` : 'Deploy: tap two of your pieces to swap them'; cls = v.ready[me] ? '' : 'turn'; }
  else if (v.phase === 'play') { st = myTurn ? (ui.sel ? 'Tap a target square' : 'Your move: pick a piece') : `${esc(pn)} is moving…`; cls = myTurn ? 'turn' : ''; }
  else { st = (v.winner === me ? '🏆 Victory! ' : '🏳️ Defeat. ') + esc(v.why); cls = v.winner === me ? 'win' : 'lose'; }

  let cells = '';
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const r = flip ? N - 1 - i : i, c = flip ? N - 1 - j : j, key = `${r},${c}`;
    if (isLake(r, c)) { cells += `<div class="sq lake"></div>`; continue; }
    const p = v.board[r][c];
    const cl = ['sq'];
    if (ui.sel === key) cl.push('sel');
    if (targets.has(key)) cl.push('tg', p ? 'atk' : '');
    if (v.last && ((v.last.from[0] === r && v.last.from[1] === c) || (v.last.to[0] === r && v.last.to[1] === c))) cl.push('lm');
    if (v.phase === 'setup' && zone(me).includes(r)) cl.push('zn', 'mv');
    if (myTurn && v.moves?.[key]) cl.push('mv');
    cells += `<button class="${cl.join(' ')}" data-a="cell" data-k="${key}">${p ? piece(p) : ''}</button>`;
  }
  const lost = s => v.lost[s].slice().sort((a, b) => (typeof b === 'number' ? b : 0) - (typeof a === 'number' ? a : 0)).map(k => `<span class="mini" style="background:${TEAM[s].c}">${ICONS[k]}</span>`).join('') || '<span class="mut sm-t">none yet</span>';

  const bt = v.battle;
  const lastBattle = bt ? `<div class="side"><div class="t">Last battle</div><div class="lb"><span class="mini" style="background:${TEAM[bt.att.o].c}">${ICONS[bt.att.k]}</span> ⚔️ <span class="mini" style="background:${TEAM[bt.def.o].c}">${ICONS[bt.def.k]}</span>
    <span class="mut sm-t">${bt.res === 'win' ? 'attacker won' : bt.res === 'lose' ? 'defender held' : 'both fell'}</span></div></div>` : '';
  root.innerHTML = `<div class="hr"><div class="hr-grid">
  <div class="hr-s"><div class="hr-top">
    ${status(st, cls)}
    ${v.phase === 'setup' ? `<div class="bar">${v.ready[me] ? '<button data-a="unready">✏️ Edit</button>' : `<button data-a="shuffle">🔀 Shuffle</button><button class="pri" data-a="ready" ${ctx.online ? '' : 'disabled'}>✔ Ready</button>`}</div>
      <div class="mut sm-t" style="text-align:center; margin-top:6px">${esc(pn)}: ${v.ready[opp] ? '✔ ready' : 'deploying…'}</div>` : ''}
    ${v.phase === 'end' && me === 0 ? '<div class="bar"><button class="pri big" data-a="again">⚔️ Rematch</button></div>' : ''}
  </div></div>
  <div class="hr-b"><div class="board"><div class="grid">${cells}</div></div></div>
  <div class="hr-bot">
    ${lastBattle}
    <div class="side"><div class="t" style="color:${TEAM[opp].c}">${esc(pn)} lost</div><div class="lost">${lost(opp)}</div>
      <div class="t" style="color:${TEAM[me].c}; margin-top:8px">You lost</div><div class="lost">${lost(me)}</div></div>
    <div class="legend">${Object.entries(PIECES).sort((a, b) => (isNaN(b[0]) ? -1 : +b[0]) - (isNaN(a[0]) ? -1 : +a[0])).map(([k, p]) => `<span>${ICONS[k]} ${!isNaN(+k) ? `<b>${k}</b> ` : ''}${p.n} ×${p.c}</span>`).join('')}</div>
  </div>
  </div></div>`;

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

export function rules() {
  return `<h2>🚩 Hidden Ranks</h2>
  <p>Two secret armies of 40. You see only your own ranks. Capture the enemy 🚩 Banner.</p>
  <h3>Setup</h3><ul><li>Your army starts in your 4 home rows. Tap two pieces to swap them, or 🔀 Shuffle. Hide your Banner well, maybe behind 💣 Mines.</li></ul>
  <h3>Moving</h3><ul>
  <li>Move one piece one square up, down, left or right. Never diagonally, never into water.</li>
  <li>🐎 <b>Scouts (2)</b> move any distance in a straight line and can attack at the end.</li>
  <li>💣 Mines and 🚩 the Banner never move.</li>
  <li>You can't shuttle the same piece back and forth more than 3 times in a row.</li></ul>
  <h3>Battle</h3><ul>
  <li>Move onto an enemy to attack. Both ranks are revealed: the higher one wins, equal ones both fall. The winner stays revealed (white dot).</li>
  <li>🗡️ <b>Assassin (1)</b> kills the 👑 Warlord (10) if it attacks first.</li>
  <li>💣 <b>Mines</b> destroy any attacker except ⛏️ <b>Sappers (3)</b>, who defuse them.</li></ul>
  <h3>Winning</h3><ul><li>Capture the 🚩 Banner, or leave your opponent with no piece that can move.</li></ul>`;
}
