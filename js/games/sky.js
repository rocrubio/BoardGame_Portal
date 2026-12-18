// SILENT APPROACH — original co-operative dice-placement game for 2.
// Both crew roll 4 secret dice per round and, without talking, take turns placing
// them on a shared control panel to bring the craft in safely over 7 rounds.
import { esc, delegate, dieSVG, status, flash } from '../ui.js?v=6';

export const meta = {
  id: 'sky', name: 'Silent Approach', color: '#3aa0ff',
  blurb: 'Co-op · secret dice · no talking. Land it together.',
  art: `<svg viewBox="0 0 80 80" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5fa8"/><stop offset="1" stop-color="#0b2240"/></linearGradient></defs><rect width="80" height="80" fill="url(#sa)"/><path d="M8 18 Q40 30 70 64" stroke="#9fd0ff" stroke-width="2" stroke-dasharray="3 4" fill="none"/><rect x="50" y="62" width="26" height="6" rx="2" fill="#e8eef6" opacity=".9"/><path d="M28 28 l10 3 -2 -7 3 1 3 8 8 2 -1 3 -7 -1 -2 7 -3 -1 1 -7 -10 -2z" fill="#fff"/></svg>`,
};

export const ROUNDS = 7, LAST = 6, BASE_LOW = 5, BASE_HIGH = 8;
export const LEVELS = {
  calm:  { name: 'Calm',  traffic: [0, 0, 1, 1, 1, 0, 0], tilt: 3, note: '3 traffic, tilt limit 3' },
  busy:  { name: 'Busy',  traffic: [0, 1, 1, 2, 1, 1, 0], tilt: 3, note: '6 traffic, tilt limit 3' },
  storm: { name: 'Storm', traffic: [0, 1, 2, 2, 2, 1, 0], tilt: 2, note: '8 traffic, tilt limit 2' },
};

// Slots: owner C = Captain, F = First Officer, S = shared. persist = stays filled all game.
export const SLOTS = [
  { id: 'balC', kind: 'balance', owner: 'C' }, { id: 'balF', kind: 'balance', owner: 'F' },
  { id: 'thrC', kind: 'thrust', owner: 'C' }, { id: 'thrF', kind: 'thrust', owner: 'F' },
  { id: 'gear0', kind: 'gear', owner: 'C', vals: [1, 2], persist: true },
  { id: 'gear1', kind: 'gear', owner: 'C', vals: [3, 4], persist: true },
  { id: 'gear2', kind: 'gear', owner: 'C', vals: [5, 6], persist: true },
  { id: 'flap0', kind: 'flaps', owner: 'F', vals: [1, 2], persist: true, order: 0 },
  { id: 'flap1', kind: 'flaps', owner: 'F', vals: [2, 3], persist: true, order: 1 },
  { id: 'flap2', kind: 'flaps', owner: 'F', vals: [4, 5], persist: true, order: 2 },
  { id: 'flap3', kind: 'flaps', owner: 'F', vals: [5, 6], persist: true, order: 3 },
  { id: 'brake0', kind: 'brakes', owner: 'F', vals: [2, 3, 4, 5, 6], persist: true, order: 0 },
  { id: 'brake1', kind: 'brakes', owner: 'F', vals: [4, 5, 6], persist: true, order: 1 },
  { id: 'brake2', kind: 'brakes', owner: 'F', vals: [6], persist: true, order: 2 },
  { id: 'radC', kind: 'radio', owner: 'C' },
  { id: 'radF1', kind: 'radio', owner: 'F' }, { id: 'radF2', kind: 'radio', owner: 'F' },
  { id: 'foc0', kind: 'focus', owner: 'S' }, { id: 'foc1', kind: 'focus', owner: 'S' }, { id: 'foc2', kind: 'focus', owner: 'S' },
];
const SLOT = Object.fromEntries(SLOTS.map(s => [s.id, s]));
const roll = () => 1 + Math.floor(Math.random() * 6);

/* ---------------- Logic ---------------- */
export function create(prev) {
  const level = prev?.level || 'calm';
  const roles = prev?.roles || ['C', 'F'];
  return { phase: 'config', level, roles, ...freshRun(level) };
}
function freshRun(level) {
  return {
    round: 1, pos: 0, tilt: 0, traffic: [...LEVELS[level].traffic], focus: 0,
    deployed: {}, placed: {}, dice: [[], []], turn: 0, ready: [false, false],
    result: null, reason: '', log: [], lastThrust: null,
  };
}
export const counts = st => {
  const n = k => SLOTS.filter(s => s.kind === k && st.deployed[s.id] != null).length;
  return { gear: n('gear'), flaps: n('flaps'), brakes: n('brakes') };
};
export const drag = st => { const c = counts(st); return { low: BASE_LOW + c.flaps, high: BASE_HIGH + c.gear }; };
export const brakePower = st => 3 + 2 * counts(st).brakes;
const seatOf = (st, role) => st.roles.indexOf(role);
const filled = (st, id) => (SLOT[id].persist ? st.deployed[id] != null : st.placed[id] != null);
const isFinal = st => st.round === ROUNDS;

export function canPlace(st, seat, value, slotId, diceLeft) {
  const s = SLOT[slotId]; if (!s) return 'No such control';
  const role = st.roles[seat];
  if (s.owner !== 'S' && s.owner !== role) return 'That control belongs to your partner';
  if (filled(st, slotId)) return 'Already used';
  if (value < 1 || value > 6) return 'Value must be 1–6';
  if (s.vals && !s.vals.includes(value)) return `Needs ${s.vals.join(' or ')}`;
  if (s.order) {
    const prev = SLOTS.find(x => x.kind === s.kind && x.order === s.order - 1);
    if (!filled(st, prev.id)) return `Fill the ${s.kind} in order`;
  }
  const mand = ['bal', 'thr'].map(p => p + role).filter(id => !st.placed[id]);
  if (!mand.includes(slotId) && diceLeft <= mand.length) return 'You must use your remaining dice on Balance and Thrust';
  return null;
}
function legalMoves(st, seat) {
  const out = [], dice = st.dice[seat];
  dice.forEach((v, i) => {
    for (let sh = -st.focus; sh <= st.focus; sh++) {
      const val = v + sh; if (val < 1 || val > 6) continue;
      for (const s of SLOTS) if (!canPlace(st, seat, val, s.id, dice.length)) out.push({ die: i, slot: s.id, shift: sh });
    }
  });
  return out;
}
const crash = (st, why) => { st.result = 'crash'; st.reason = why; st.phase = 'end'; st.log.push('✖ ' + why); };

export function apply(st, seat, a) {
  const host = seat === 0;
  if (a.type === 'config') {
    if (st.phase !== 'config' || !host) throw new Error('Only the host can change settings');
    if (a.level && LEVELS[a.level]) { st.level = a.level; Object.assign(st, freshRun(a.level)); }
    if (a.swap) st.roles = [st.roles[1], st.roles[0]];
    return;
  }
  if (a.type === 'start') {
    if (st.phase !== 'config' || !host) throw new Error('Only the host can start');
    Object.assign(st, freshRun(st.level)); st.phase = 'brief'; return;
  }
  if (a.type === 'ready') {
    if (st.phase !== 'brief') throw new Error('Not now');
    st.ready[seat] = true;
    if (st.ready[0] && st.ready[1]) {
      st.dice = [[roll(), roll(), roll(), roll()], [roll(), roll(), roll(), roll()]].map(d => d.sort((x, y) => x - y));
      st.phase = 'place'; st.turn = seatOf(st, 'C');
      st.log.push(`Round ${st.round}: dice rolled. Silence on the flight deck.`);
    }
    return;
  }
  if (a.type === 'place' || a.type === 'discard') {
    if (st.phase !== 'place') throw new Error('Not placing now');
    if (st.turn !== seat) throw new Error("It's your partner's turn");
    const dice = st.dice[seat];
    const i = a.die | 0; if (i < 0 || i >= dice.length) throw new Error('No such die');
    if (a.type === 'discard') {
      if (legalMoves(st, seat).length) throw new Error('You still have a legal placement');
      st.log.push(`{${st.roles[seat]}} had to discard a ${dice[i]}.`);
      dice.splice(i, 1);
    } else {
      const shift = a.shift | 0;
      if (Math.abs(shift) > st.focus) throw new Error('Not enough focus tokens');
      const val = dice[i] + shift;
      const why = canPlace(st, seat, val, a.slot, dice.length); if (why) throw new Error(why);
      st.focus -= Math.abs(shift);
      dice.splice(i, 1);
      resolve(st, seat, a.slot, val, shift);
      if (st.phase === 'end') return;
    }
    const other = 1 - seat;
    if (st.dice[other].length) st.turn = other;
    else if (!st.dice[seat].length) endRound(st);
    return;
  }
  if (a.type === 'again') {
    if (st.phase !== 'end' || !host) throw new Error('Only the host can restart');
    Object.assign(st, freshRun(st.level)); st.phase = 'config'; return;
  }
  throw new Error('Unknown action');
}

function resolve(st, seat, id, v, shift) {
  const s = SLOT[id];
  const who = `{${st.roles[seat]}}`;
  if (s.persist) st.deployed[id] = v; else st.placed[id] = { v, seat };
  const sh = shift ? ` (focus ${shift > 0 ? '+' : ''}${shift})` : '';
  st.log.push(`${who}: ${v} → {${s.kind}}${sh}`);
  if (s.kind === 'focus') { st.focus = Math.min(3, st.focus + 1); return; }
  if (s.kind === 'radio') {
    const at = st.pos + v - 1;
    if (at <= LAST && st.traffic[at] > 0) { st.traffic[at]--; st.log.push(`  cleared {traffic} ${v - 1 ? `${v - 1} ahead` : 'here'}`); }
    else st.log.push('  no {traffic} there');
    return;
  }
  if (s.kind === 'balance' && st.placed.balC && st.placed.balF) {
    st.tilt += st.placed.balF.v - st.placed.balC.v;
    const lim = LEVELS[st.level].tilt;
    if (Math.abs(st.tilt) >= lim) return crash(st, `Tilted too far (${st.tilt}) and lost control.`);
  }
  if (s.kind === 'thrust' && st.placed.thrC && st.placed.thrF) {
    const sum = st.placed.thrC.v + st.placed.thrF.v;
    if (isFinal(st)) {
      const bp = brakePower(st);
      st.lastThrust = { sum, adv: 0 };
      if (sum > bp) return crash(st, `Touched down at speed ${sum}, brakes only stop ${bp}. Ran off the end.`);
      st.log.push(`  touchdown speed ${sum} ≤ brakes ${bp}`);
      return;
    }
    const d = drag(st);
    const adv = sum > d.high ? 2 : sum >= d.low ? 1 : 0;
    st.lastThrust = { sum, adv };
    st.log.push(`  thrust ${sum}: advance ${adv}`);
    for (let k = 0; k < adv; k++) {
      if (st.traffic[st.pos] > 0) return crash(st, 'Flew into {traffic} that was still on our path.');
      st.pos++;
      if (st.pos > LAST) return crash(st, 'Overshot the runway.');
    }
  }
}

function endRound(st) {
  for (const id of ['balC', 'balF', 'thrC', 'thrF']) if (!st.placed[id]) return crash(st, 'Balance and Thrust must be set every round.');
  if (isFinal(st)) {
    const c = counts(st);
    if (Math.abs(st.tilt) !== 0) return crash(st, `Landed tilted (${st.tilt}). Must be level.`);
    if (c.gear < 3) return crash(st, 'Landed without full gear.');
    if (c.flaps < 4) return crash(st, 'Landed without full flaps.');
    if (st.traffic.some(t => t > 0)) return crash(st, '{traffic} still on the approach.');
    st.result = 'landed'; st.phase = 'end'; st.reason = 'Perfect landing!'; st.log.push('✔ Landed safely.');
    return;
  }
  if (st.round === ROUNDS - 1 && st.pos !== LAST) return crash(st, 'Not lined up with the runway before the final round.');
  st.round++; st.placed = {}; st.ready = [false, false]; st.phase = 'brief'; st.lastThrust = null;
}

export function view(st, seat) {
  const v = structuredClone(st);
  v.myDice = st.dice[seat]; v.partnerDice = st.dice[1 - seat].length; delete v.dice;
  v.seat = seat; v.myRole = st.roles[seat];
  v.legal = st.phase === 'place' && st.turn === seat ? legalMoves(st, seat) : [];
  v.log = st.log.slice(-12);
  return v;
}
export const chatLock = st => (st.phase === 'place' ? 'Silence until the round ends' : null);


/* ---------------- Theme (per-device setting) ---------------- */
const CRAFT_AIR = `<path d="M2 13 L9 12 L14 3 L17 3 L15 12 L21 12 L23 9 L25 9 L24 13 L25 17 L23 17 L21 14 L15 14 L17 23 L14 23 L9 14 L2 13Z" fill="currentColor"/>`;
const CRAFT_SPACE = `<path d="M3 13 L10 9 L18 9 L25 13 L18 17 L10 17Z M10 9 L6 4 L12 9 M10 17 L6 22 L12 17" fill="currentColor"/><circle cx="18" cy="13" r="2" fill="#0a1018"/>`;
const THEMES = {
  air: {
    C: 'Captain', F: 'First Officer', balance: 'Balance', thrust: 'Thrust', gear: 'Gear', flaps: 'Flaps',
    brakes: 'Brakes', radio: 'Radio', focus: 'Focus', traffic: 'traffic', goal: 'Runway', craft: CRAFT_AIR, toggle: '🚀',
  },
  space: {
    C: 'Commander', F: 'Engineer', balance: 'Attitude', thrust: 'Thrusters', gear: 'Clamps', flaps: 'Shields',
    brakes: 'Retro', radio: 'Laser', focus: 'Focus', traffic: 'debris', goal: 'Dock', craft: CRAFT_SPACE, toggle: '✈️',
  },
};
const theme = () => THEMES[localStorage.getItem('bgp-sky-theme') || 'air'];
const tx = (T, s) => String(s).replace(/\{(\w+)\}/g, (_, k) => T[k] ?? k);
const RC = { C: '#4ea3ff', F: '#ff8a4c' };
const ICON = { balance: '⚖️', thrust: '⚡', gear: '⚙️', flaps: '🪽', brakes: '🛑', radio: '📡', focus: '✨' };

/* ---------------- Render ---------------- */
const ui = { die: null, shift: 0, lastEnd: null };
const CSS = `
.sa .hdr{display:flex; align-items:center; gap:10px; margin:12px 2px}
.sa .rounds{display:flex; gap:5px} .sa .rounds i{width:10px; height:10px; border-radius:50%; background:#24364c} .sa .rounds i.done{background:#4ea3ff80} .sa .rounds i.now{background:#fff; box-shadow:0 0 8px #9fd0ff}
.sa .lvl{font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.1em; color:#9fd0ff}
.sa .rolechip{margin-left:auto; font-size:12px; font-weight:700; padding:4px 10px; border-radius:99px; color:#0a1018}
.sa .strip{display:grid; grid-template-columns:repeat(7,1fr); gap:5px; padding:10px; border-radius:18px; background:linear-gradient(#0f2238,#0a1626); border:1px solid #1d3550}
.sa .cell{position:relative; height:66px; border-radius:10px; background:#12273f; border:1px solid #1e3a5a; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:4px 0}
.sa .cell.goal{background:repeating-linear-gradient(90deg,#d9e3ef 0 4px,#9aa9ba 4px 8px); border-color:#d9e3ef}
.sa .cell.goal.space{background:radial-gradient(circle,#2d4a6b 0 35%,#12273f 36%); border-color:#7fb6ee}
.sa .cell .n{font-size:9px; color:#6f8aa8; font-weight:700}
.sa .cell.goal .n{color:#0a1018}
.sa .cell .tr{display:flex; flex-wrap:wrap; justify-content:center; gap:1px; color:#ff6b6b}
.sa .cell .cr{color:#fff; filter:drop-shadow(0 0 6px #6fc0ff)}
.sa .cell.here{border-color:#9fd0ff; box-shadow:inset 0 0 12px #3a7cc0}
.sa .inst{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px}
.sa .gauge{border-radius:18px; background:#0c1a2b; border:1px solid #1d3550; padding:8px 8px 6px; text-align:center}
.sa .gauge svg{width:100%; height:auto; display:block}
.sa .gauge .cap{font-size:11px; color:#8fb0d3; font-weight:600; margin-top:2px}
.sa .panel{margin-top:10px; padding:12px; border-radius:20px; background:linear-gradient(160deg,#1b2636,#121a26); border:1px solid #2a3a50; box-shadow:inset 0 1px 0 #ffffff10; display:grid; grid-template-columns:1fr 1fr; gap:12px 10px}
.sa .grp .gl{font-size:11px; color:#8fa3bd; font-weight:700; margin-bottom:5px; display:flex; gap:4px; align-items:center; text-transform:uppercase; letter-spacing:.06em}
.sa .grp .gl b{margin-left:auto; color:#cfe3ff; letter-spacing:0}
.sa .socks{display:flex; gap:6px; flex-wrap:wrap}
.sa .sock{width:42px; height:42px; padding:0; border-radius:11px; background:#0b121c; border:2px solid #263447; display:grid; place-items:center; position:relative}
.sa .sock .h{font-size:10px; font-weight:700; color:#56677d}
.sa .sock.oC{border-color:#4ea3ff55} .sa .sock.oF{border-color:#ff8a4c55} .sa .sock.oS{border-color:#c9a2ff55}
.sa .sock.can{border-color:#fff; box-shadow:0 0 0 3px #ffffff30, 0 0 14px #9fd0ff; animation:glow 1s infinite alternate}
@keyframes glow{to{box-shadow:0 0 0 3px #ffffff10, 0 0 4px #9fd0ff}}
.sa .sock:disabled{opacity:1}
.sa .sock .lt{position:absolute; top:-4px; right:-4px; width:9px; height:9px; border-radius:50%; background:#38d39f; box-shadow:0 0 6px #38d39f}
.sa .wide{grid-column:1/-1}
.sa .tray{margin-top:12px; padding:14px 10px; border-radius:20px; background:#0c1520; border:1px solid #1d2d40; display:flex; flex-direction:column; align-items:center; gap:10px}
.sa .mydice{display:flex; gap:12px; justify-content:center; min-height:62px; align-items:center}
.sa .dbtn{padding:0; border:0; background:none; border-radius:14px; transition:transform .15s}
.sa .dbtn.sel{transform:translateY(-8px) scale(1.08); filter:drop-shadow(0 6px 10px #0009)}
.sa .dbtn:disabled{opacity:.55}
.sa .partner{display:flex; gap:5px; align-items:center; font-size:12px; color:#8fa3bd}
.sa .focusrow{display:flex; gap:10px; align-items:center}
.sa .round{width:40px; height:40px; border-radius:50%; padding:0; font-size:20px; font-weight:700}
.sa .last{font-size:12px; color:#8fa3bd; text-align:center; margin-top:8px; min-height:16px}
.sa .cfg{margin-top:12px; padding:14px; border-radius:20px; background:#0c1520; border:1px solid #1d2d40}
.sa .seg{display:flex; background:#0a1119; border-radius:12px; padding:4px; gap:4px} .sa .seg button{flex:1; border:0; background:none; padding:10px 4px; border-radius:9px; font-weight:600}
.sa .seg button.on{background:#fff; color:#0a1018}
.sa .tok{display:inline-block; width:12px; height:12px; border-radius:3px; transform:rotate(45deg); background:#24364c; margin:0 3px}
.sa .tok.on{background:#c9a2ff; box-shadow:0 0 8px #c9a2ff}
`;
const BOARD = `
.sa .sa-grid{padding:16px; border-radius:30px; position:relative;
  background:var(--noise), radial-gradient(140% 90% at 50% 0%,#223a58 0%,#13233a 55%,#0c1726 100%);
  box-shadow:inset 0 0 0 2px #4b6a8e, inset 0 0 0 10px #101d2e, inset 0 0 0 11px #d8b45a55, inset 0 2px 30px #0008, 0 3px 0 #2b3f57, 0 9px 0 #0a121c, 0 40px 80px #000c}
.sa .sa-grid::before,.sa .sa-grid::after{content:''; position:absolute; width:10px; height:10px; border-radius:50%; top:9px; background:radial-gradient(circle at 35% 35%,#c7d3e0,#5a6b80); box-shadow:0 1px 2px #000}
.sa .sa-grid::before{left:9px} .sa .sa-grid::after{right:9px}
.sa .strip,.sa .gauge,.sa .panel,.sa .tray{background:#06101c88; border:1px solid #ffffff12; box-shadow:inset 0 3px 14px #000a, 0 1px 0 #ffffff10}
.sa .cell{background:linear-gradient(#183150,#10233a); border:1px solid #2b4d74; box-shadow:inset 0 1px 0 #ffffff14}
.sa .cell.goal{box-shadow:inset 0 0 0 3px #0003}
.sa .sock{background:radial-gradient(circle at 50% 40%,#03070c,#0f1a27); box-shadow:inset 0 4px 8px #000, inset 0 -1px 0 #ffffff14, 0 1px 0 #ffffff18}
.sa .sock .die svg,.sa .dbtn svg{filter:drop-shadow(0 3px 0 #0007) drop-shadow(0 6px 8px #0009)}
.sa .grp .gl{color:#d8b45a; text-shadow:0 1px 0 #000}
.sa .gauge .cap{color:#d8b45a}
.sa .tray{background:var(--noise), linear-gradient(#1b2a3c,#0f1825); border-radius:22px}
.sa .round{background:radial-gradient(circle at 40% 35%,#3a4c63,#1a2636); border:1px solid #5a7090; box-shadow:0 3px 0 #0a121c, 0 6px 10px #0008}
.sa .hdr{padding:8px 14px; border-radius:14px; background:#0b1320cc; box-shadow:inset 0 0 0 1px #ffffff10}
`;
const DESK = `
.sa .sock{cursor:pointer} .sa .sock:not(:disabled):hover{transform:scale(1.06)}
.sa .dbtn:not(:disabled){cursor:pointer} .sa .dbtn:not(:disabled):not(.sel):hover{transform:translateY(-4px)}
.sa .keys{margin-top:10px; font-size:12px; color:#8fa3bd; text-align:center}
@media (min-width:900px){
  .sa .sa-grid{display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:22px; align-items:stretch; padding:24px}
  .sa .strip{padding:14px; gap:8px} .sa .cell{height:96px; border-radius:16px} .sa .cell .n{font-size:11px}
  .sa .cell .cr svg{width:48px; height:48px} .sa .cell .tr svg{width:20px; height:20px}
  .sa .inst{gap:14px; margin-top:14px} .sa .gauge{padding:14px 14px 10px} .sa .gauge .cap{font-size:13px}
  .sa .panel{margin-top:0; padding:24px; gap:26px 22px; height:100%; align-content:space-between} .sa .sa-r{display:flex; flex-direction:column; height:100%} .sa .sa-r .panel{flex:1}
  .sa .grp .gl{font-size:13px; margin-bottom:10px}
  .sa .sock{width:72px; height:72px; border-radius:16px} .sa .sock svg{width:58px; height:58px} .sa .sock .h{font-size:12px}
  .sa .socks{gap:9px}
  .sa .tray{margin-top:14px; padding:16px} .sa .mydice{gap:22px; min-height:88px} .sa .dbtn svg{width:84px; height:84px}
  .sa .hdr{margin:16px 2px}
}`;
function ensureStyle() {
  for (const [id, txt] of [['sa-css', CSS], ['sa-css2', DESK], ['sa-css3', BOARD]]) if (!document.getElementById(id)) { const el = document.createElement('style'); el.id = id; el.textContent = txt; document.head.appendChild(el); }
}

function attitude(tilt, lim) {
  const ang = (tilt / lim) * 50;
  const ticks = [-lim, lim].map(t => { const a = (t / lim) * 50 * Math.PI / 180; return `<line x1="${60 + Math.sin(a) * 46}" y1="${60 - Math.cos(a) * 46}" x2="${60 + Math.sin(a) * 56}" y2="${60 - Math.cos(a) * 56}" stroke="#ff5d5d" stroke-width="4" stroke-linecap="round"/>`; }).join('');
  const marks = Array.from({ length: lim * 2 - 1 }, (_, k) => k - lim + 1).map(t => { const a = (t / lim) * 50 * Math.PI / 180; return `<circle cx="${60 + Math.sin(a) * 51}" cy="${60 - Math.cos(a) * 51}" r="2" fill="#8fb0d3"/>`; }).join('');
  return `<svg viewBox="0 0 120 92"><defs><clipPath id="ac"><circle cx="60" cy="60" r="40"/></clipPath></defs>
    <g clip-path="url(#ac)"><g transform="rotate(${ang} 60 60)"><rect x="0" y="-20" width="120" height="80" fill="#2d6fb8"/><rect x="0" y="60" width="120" height="80" fill="#7a5230"/><line x1="0" y1="60" x2="120" y2="60" stroke="#fff" stroke-width="2"/></g></g>
    <circle cx="60" cy="60" r="40" fill="none" stroke="#2a3f58" stroke-width="3"/>
    <path d="M38 62 h14 l8 6 8 -6 h14" stroke="#ffd24a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${ticks}${marks}
    <text x="60" y="14" text-anchor="middle" font-size="13" font-weight="700" fill="${Math.abs(tilt) >= lim - 1 && tilt ? '#ff5d5d' : '#fff'}">${tilt > 0 ? '+' : ''}${tilt}</text></svg>`;
}
function speedo(v, final) {
  const min = 2, max = 12, A = s => Math.PI * (1 - (s - min) / (max - min));
  const pt = (s, r) => [60 + Math.cos(A(s)) * r, 62 - Math.sin(A(s)) * r];
  const arc = (a, b, col) => { const [x1, y1] = pt(a, 44), [x2, y2] = pt(b, 44); return `<path d="M${x1} ${y1} A44 44 0 0 1 ${x2} ${y2}" stroke="${col}" stroke-width="10" fill="none"/>`; };
  let zones, cap;
  if (final) { const bp = brakePower(v); zones = arc(min, Math.min(bp + .5, max), '#38d39f') + (bp < max ? arc(bp + .5, max, '#ff5d5d') : ''); cap = `Stop ≤ ${bp}`; }
  else { const d = drag(v); zones = arc(min, d.low - .5, '#3b4a5e') + arc(d.low - .5, Math.min(d.high + .5, max), '#38d39f') + (d.high < max ? arc(d.high + .5, max, '#ffb648') : ''); cap = `<span style="color:#9aa">◼0</span> <span style="color:#38d39f">◼+1 ${d.low}–${d.high}</span> <span style="color:#ffb648">◼+2</span>`; }
  const s = v.placed.thrC && v.placed.thrF ? v.placed.thrC.v + v.placed.thrF.v : v.lastThrust?.sum;
  const needle = s ? (() => { const [x, y] = pt(Math.min(max, Math.max(min, s)), 36); return `<line x1="60" y1="62" x2="${x}" y2="${y}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="62" r="5" fill="#fff"/>`; })() : '<circle cx="60" cy="62" r="5" fill="#56677d"/>';
  return { svg: `<svg viewBox="0 0 120 92">${zones}${needle}<text x="60" y="86" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${s ?? '–'}</text></svg>`, cap };
}

export function render(root, v, ctx) {
  ensureStyle();
  const T = theme();
  const me = v.myRole;
  const pname = ctx.names[1 - ctx.seat];
  const myTurn = v.phase === 'place' && v.turn === ctx.seat;
  if (!myTurn) { ui.die = null; ui.shift = 0; }
  if (ui.die != null && ui.die >= v.myDice.length) ui.die = null;
  const c = counts(v), lim = LEVELS[v.level].tilt, final = v.round === ROUNDS;
  const legalSlots = new Set(ui.die != null ? v.legal.filter(m => m.die === ui.die && m.shift === ui.shift).map(m => m.slot) : []);
  const roleOf = seat => v.roles[seat];

  const sock = id => {
    const s = SLOT[id];
    const val = s.persist ? v.deployed[id] : v.placed[id]?.v;
    const by = s.persist ? (val != null ? s.owner : null) : v.placed[id] ? roleOf(v.placed[id].seat) : null;
    const hint = s.vals ? (s.vals.length > 2 ? `${s.vals[0]}+` : s.vals.join('·')) : '';
    const can = legalSlots.has(id);
    const inner = val != null ? dieSVG(val, { size: 34, fill: RC[by] || '#ddd', pip: '#0a1018' }) : `<span class="h">${hint}</span>`;
    return `<button class="sock o${s.owner} ${can ? 'can' : ''}" data-a="slot" data-id="${id}" ${can ? '' : 'disabled'}>${inner}${s.persist && val != null ? '<span class="lt"></span>' : ''}</button>`;
  };
  const grp = (kind, ids, extra = '', wide = false) => `<div class="grp ${wide ? 'wide' : ''}"><div class="gl">${ICON[kind]} ${T[kind]}<b>${extra}</b></div><div class="socks">${ids.map(sock).join('')}</div></div>`;

  // approach strip
  const cells = Array.from({ length: LAST + 1 }, (_, i) => {
    const goal = i === LAST;
    const tr = Array.from({ length: v.traffic[i] }, () => `<svg width="14" height="14" viewBox="0 0 26 26" style="transform:rotate(180deg)">${T.craft}</svg>`).join('');
    return `<div class="cell ${goal ? 'goal' : ''} ${goal && T === THEMES.space ? 'space' : ''} ${i === v.pos ? 'here' : ''}">
      <span class="n">${goal ? T.goal.toUpperCase() : i}</span><span class="tr">${tr}</span>
      <span class="cr">${i === v.pos ? `<svg width="26" height="26" viewBox="0 0 26 26">${T.craft}</svg>` : ''}</span></div>`;
  }).join('');
  const sp = speedo(v, final);

  // status
  let st, cls = '';
  if (v.phase === 'config') st = ctx.seat === 0 ? 'Pick a level & roles, then take off' : 'Waiting for the host to take off…';
  else if (v.phase === 'brief') { st = v.ready[ctx.seat] ? `Waiting for ${esc(pname)}…` : `Round ${v.round} briefing: talk now, then roll`; cls = v.ready[ctx.seat] ? '' : 'turn'; }
  else if (v.phase === 'place') { st = myTurn ? (ui.die == null ? 'Your turn: pick a die' : 'Now tap a glowing socket') : `🤫 ${esc(pname)} is placing…`; cls = myTurn ? 'turn' : ''; }
  else { st = (v.result === 'landed' ? '🎉 ' : '💥 ') + esc(tx(T, v.reason)); cls = v.result === 'landed' ? 'win' : 'lose'; }

  // end flash (once per result)
  const endKey = v.phase === 'end' ? `${v.result}-${v.round}-${v.reason}` : null;
  if (endKey && ui.lastEnd !== endKey) { ui.lastEnd = endKey; flash(`<div style="font-size:54px">${v.result === 'landed' ? '🛬' : '💥'}</div><h2>${v.result === 'landed' ? (T === THEMES.space ? 'Docked!' : 'Landed!') : 'Crash'}</h2><div class="mut">${esc(tx(T, v.reason))}</div>`, 3500); }
  if (!endKey) ui.lastEnd = null;

  const curVal = ui.die != null ? v.myDice[ui.die] + ui.shift : null;
  const last = v.log.length ? tx(T, v.log[v.log.length - 1]) : '';

  root.innerHTML = `<div class="sa">
  ${status(st, cls)}
  <div class="hdr">
    <div class="rounds">${Array.from({ length: ROUNDS }, (_, k) => `<i class="${k + 1 < v.round ? 'done' : k + 1 === v.round ? 'now' : ''}"></i>`).join('')}</div>
    <span class="lvl">${LEVELS[v.level].name}${final ? ' · final' : ''}</span>
    <span class="rolechip" style="background:${RC[me]}">${T[me]}</span>
    <button class="chip ico" data-a="theme" title="Switch theme">${T.toggle}</button>
  </div>
  <div class="sa-grid"><div class="sa-l">
  <div class="strip">${cells}</div>
  <div class="inst">
    <div class="gauge">${attitude(v.tilt, lim)}<div class="cap">${T.balance} · crash ±${lim}</div></div>
    <div class="gauge">${sp.svg}<div class="cap">${sp.cap}</div></div>
  </div>
  ${v.phase === 'config' ? configHTML(v, ctx, T) : ''}
  ${v.phase === 'brief' && !v.ready[ctx.seat] ? `<div class="btnbar"><button class="pri big" data-a="ready">🎲 Ready, roll</button></div>` : ''}
  ${v.phase === 'end' ? `<div class="btnbar">${ctx.seat === 0 ? '<button class="pri big" data-a="again">New flight</button>' : '<span class="mut" style="text-align:center">Host can start a new flight</span>'}</div>` : ''}
  ${v.phase === 'place' ? `<div class="tray">
    <div class="mydice">${v.myDice.map((x, i) => `<button class="dbtn ${ui.die === i ? 'sel' : ''}" data-a="die" data-i="${i}" title="Die ${i + 1} (key ${i + 1})" ${myTurn ? '' : 'disabled'}>${dieSVG(ui.die === i ? x + ui.shift : x, { size: 56, fill: RC[me], pip: '#0a1018' })}</button>`).join('') || '<span class="mut">All your dice are placed</span>'}</div>
    ${myTurn && ui.die != null && v.focus ? `<div class="focusrow"><button class="round" data-a="sh" data-d="-1">−</button><span class="mut sm-t">✨ ${Math.abs(ui.shift)}/${v.focus} focus → <b style="color:#fff">${curVal}</b></span><button class="round" data-a="sh" data-d="1">+</button></div>` : ''}
    ${myTurn && !v.legal.length ? `<button data-a="discard">${ui.die == null ? 'No legal moves: pick a die to discard' : 'Discard this die'}</button>` : ''}
    <div class="partner">${esc(pname)}: ${Array.from({ length: v.partnerDice }, () => dieSVG(null, { size: 20, fill: '#2a3a50', pip: '#fff', hidden: true })).join('') || 'done'}</div>
  </div>` : ''}
  <div class="last">${esc(last)}</div>
  </div><div class="sa-r">
  <div class="panel">
    ${grp('balance', ['balC', 'balF'])}
    ${grp('thrust', ['thrC', 'thrF'])}
    ${grp('gear', ['gear0', 'gear1', 'gear2'], `${c.gear}/3`)}
    ${grp('radio', ['radC', 'radF1', 'radF2'])}
    ${grp('flaps', ['flap0', 'flap1', 'flap2', 'flap3'], `${c.flaps}/4`, true)}
    ${grp('brakes', ['brake0', 'brake1', 'brake2'], `stop ≤${brakePower(v)}`)}
    ${grp('focus', ['foc0', 'foc1', 'foc2'], `${'<i class="tok on"></i>'.repeat(v.focus)}${'<i class="tok"></i>'.repeat(3 - v.focus)}`)}
  </div>
  <div class="keys desk">Keys: <span class="kbd">1</span>–<span class="kbd">4</span> pick die · <span class="kbd">←</span><span class="kbd">→</span> focus ±1 · <span class="kbd">Esc</span> cancel · <span class="kbd">R</span> ready</div>
  </div></div>
  </div>`;

  ui.args = [root, v, ctx];
  delegate(root, {
    die: el => { const i = +el.dataset.i; ui.die = ui.die === i ? null : i; ui.shift = 0; render(root, v, ctx); },
    sh: el => { if (ui.die == null) return; const n = ui.shift + +el.dataset.d; const val = v.myDice[ui.die] + n; if (Math.abs(n) <= v.focus && val >= 1 && val <= 6) ui.shift = n; render(root, v, ctx); },
    slot: el => { if (ui.die == null) return; ctx.send({ type: 'place', die: ui.die, slot: el.dataset.id, shift: ui.shift }); ui.die = null; ui.shift = 0; },
    discard: () => { if (ui.die == null) return; ctx.send({ type: 'discard', die: ui.die }); ui.die = null; },
    ready: () => ctx.send({ type: 'ready' }),
    again: () => ctx.send({ type: 'again' }),
    level: el => ctx.send({ type: 'config', level: el.dataset.l }),
    swap: () => ctx.send({ type: 'config', swap: true }),
    start: () => ctx.send({ type: 'start' }),
    theme: () => { localStorage.setItem('bgp-sky-theme', T === THEMES.air ? 'space' : 'air'); render(root, v, ctx); },
  });
}

function configHTML(v, ctx, T) {
  const host = ctx.seat === 0;
  return `<div class="cfg stack">
    <div class="seg">${Object.entries(LEVELS).map(([k, L]) => `<button class="${v.level === k ? 'on' : ''}" data-a="level" data-l="${k}" ${host ? '' : 'disabled'}>${L.name}</button>`).join('')}</div>
    <div class="row" style="justify-content:center; gap:14px">
      <span class="rolechip" style="background:${RC[v.roles[0]]}; color:#0a1018; padding:4px 10px; border-radius:99px; font-weight:700; font-size:12px">${esc(ctx.names[0])} · ${T[v.roles[0]]}</span>
      ${host ? '<button class="chip ico" data-a="swap">⇄</button>' : '⇄'}
      <span class="rolechip" style="background:${RC[v.roles[1]]}; color:#0a1018; padding:4px 10px; border-radius:99px; font-weight:700; font-size:12px">${esc(ctx.names[1])} · ${T[v.roles[1]]}</span>
    </div>
    ${host ? `<button class="pri big" style="width:100%" data-a="start" ${ctx.online ? '' : 'disabled'}>${ctx.online ? '🛫 Take off' : 'Waiting for your friend…'}</button>` : ''}
  </div>`;
}

export function rules() {
  const T = theme(); const lim = 3;
  return `<h2>${T === THEMES.space ? '🚀' : '✈️'} Silent Approach</h2>
  <p>Co-operative. Both of you win or lose together. Bring the craft to the ${T.goal.toLowerCase()} and land in round 7.</p>
  <h3>Each round</h3><ul>
  <li><b>Briefing:</b> talk and plan. When both tap Ready, each gets 4 secret dice.</li>
  <li><b>🤫 Silence:</b> no talking (chat locks) until all 8 dice are placed. ${T.C} places first, then alternate.</li>
  <li>Every round both must put one die on <b>${T.balance}</b> and one on <b>${T.thrust}</b>.</li></ul>
  <h3>Controls</h3><ul>
  <li>⚖️ <b>${T.balance}:</b> tilt changes by ${T.F} die − ${T.C} die. Crash at ±${lim} (±2 in Storm). Land at 0.</li>
  <li>⚡ <b>${T.thrust}:</b> sum in the green zone moves 1, above it moves 2, below stays. ${T.flaps} push the low mark up, ${T.gear} push the high mark up. You can't leave a space with ${T.traffic}, or overshoot. Be on the ${T.goal.toLowerCase()} after round 6.</li>
  <li>📡 <b>${T.radio}:</b> a die N clears one ${T.traffic} N−1 spaces ahead (1 = your space).</li>
  <li>⚙️ <b>${T.gear}</b> (${T.C}, any order) and 🪽 <b>${T.flaps}</b> (${T.F}, left to right) need the shown values and stay out.</li>
  <li>🛑 <b>${T.brakes}</b> (${T.F}, in order): stopping power 3 → 5 → 7 → 9.</li>
  <li>✨ <b>Focus:</b> any die there gives a token (max 3). Spend tokens to change a die ±1 each.</li></ul>
  <h3>Landing (round 7)</h3><ul><li>Thrust doesn't move you: the sum must be ≤ stopping power. Tilt 0, all ${T.gear} and ${T.flaps} out, no ${T.traffic} left.</li></ul>
  <p class="mut">Tap 🚀/✈️ in the game to switch between airliner and space dock. Only your phone changes.</p>`;
}

if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
  if (!ui.args || !document.querySelector('.sa') || e.target.closest('input,textarea')) return;
  const [root, v, ctx] = ui.args;
  const myTurn = v.phase === 'place' && v.turn === ctx.seat;
  if (/^[1-4]$/.test(e.key) && myTurn && +e.key <= v.myDice.length) { ui.die = +e.key - 1; ui.shift = 0; render(root, v, ctx); }
  else if (e.key === 'Escape' && ui.die != null) { ui.die = null; ui.shift = 0; render(root, v, ctx); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === '-' || e.key === '+') && ui.die != null) {
    const n = ui.shift + (e.key === 'ArrowLeft' || e.key === '-' ? -1 : 1), val = v.myDice[ui.die] + n;
    if (Math.abs(n) <= v.focus && val >= 1 && val <= 6) { ui.shift = n; render(root, v, ctx); }
  }
  else if ((e.key === 'r' || e.key === 'R') && v.phase === 'brief' && !v.ready[ctx.seat]) ctx.send({ type: 'ready' });
});
