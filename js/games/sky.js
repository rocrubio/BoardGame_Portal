// SILENT APPROACH — original co-operative dice-placement game for 2.
// Both crew roll 4 secret dice per round and, without talking, take turns placing
// them on a shared control panel to bring the craft in safely over 7 rounds.
import { esc, delegate, rulesBox } from '../ui.js';

export const meta = { id: 'sky', name: 'Silent Approach', icon: '✈', blurb: 'Co-op · secret dice · no talking while placing. Bring the craft in together.' };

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
const THEMES = {
  air: {
    C: 'Captain', F: 'First Officer', balance: 'Balance', thrust: 'Thrust', gear: 'Landing gear', flaps: 'Flaps',
    brakes: 'Brakes', radio: 'Radio', focus: 'Focus', traffic: 'traffic', track: 'Approach', goal: 'Runway', icon: '✈', tr: '●',
  },
  space: {
    C: 'Commander', F: 'Engineer', balance: 'Attitude', thrust: 'Thrusters', gear: 'Docking clamps', flaps: 'Heat shields',
    brakes: 'Retro burn', radio: 'Debris laser', focus: 'Focus', traffic: 'debris', track: 'Approach', goal: 'Dock', icon: '▲', tr: '◆',
  },
};
const theme = () => THEMES[localStorage.getItem('bgp-sky-theme') || 'air'];
const tx = (T, s) => String(s).replace(/\{(\w+)\}/g, (_, k) => T[k] ?? k);

/* ---------------- Render ---------------- */
const ui = { die: null, shift: 0 };

export function render(root, v, ctx) {
  const T = theme();
  const me = v.myRole, partner = me === 'C' ? 'F' : 'C';
  const pname = ctx.names[1 - ctx.seat];
  const myTurn = v.phase === 'place' && v.turn === ctx.seat;
  if (!myTurn) { ui.die = null; ui.shift = 0; }
  if (ui.die != null && ui.die >= v.myDice.length) ui.die = null;
  const d = drag(v), bp = brakePower(v), c = counts(v), lim = LEVELS[v.level].tilt;
  const curVal = ui.die != null ? v.myDice[ui.die] + ui.shift : null;
  const legalSlots = new Set(ui.die != null ? v.legal.filter(m => m.die === ui.die && m.shift === ui.shift).map(m => m.slot) : []);

  const slotBtn = (id, extra = '') => {
    const s = SLOT[id];
    const val = s.persist ? v.deployed[id] : v.placed[id]?.v;
    const who = s.persist ? null : v.placed[id]?.seat;
    const mine = s.owner === 'S' || s.owner === me;
    const hint = s.vals ? s.vals.length > 2 ? `${s.vals[0]}+` : s.vals.join('/') : '';
    const can = legalSlots.has(id);
    return `<button class="slot ${val != null ? 'full' : ''} ${can ? 'can' : ''} ${mine ? '' : 'theirs'}" data-a="slot" data-id="${id}" ${can ? '' : 'disabled'} ${extra}>
      <span class="sv ${who != null ? 'seat' + who : ''}">${val ?? (hint || '·')}</span></button>`;
  };
  const group = (title, ids, sub = '') => `<div class="sg"><div class="sgt">${title}${sub ? ` <span class="mut">${sub}</span>` : ''}</div><div class="row">${ids.map(i => slotBtn(i)).join('')}</div></div>`;

  // Approach track
  const track = Array.from({ length: LAST + 1 }, (_, i) => `
    <div class="tc ${i === v.pos ? 'here' : ''} ${i === LAST ? 'goal' : ''}">
      <div class="tt">${i === LAST ? T.goal : i}</div>
      <div class="tr">${T.tr.repeat(v.traffic[i])}</div>
      <div class="tp">${i === v.pos ? T.icon : ''}</div>
    </div>`).join('');
  const tiltCells = Array.from({ length: lim * 2 + 1 }, (_, k) => k - lim).map(t => `<span class="tl ${t === v.tilt ? 'on' : ''} ${Math.abs(t) === lim ? 'edge' : ''}">${t === 0 ? '0' : ''}</span>`).join('');

  let status = '';
  if (v.phase === 'config') status = ctx.seat === 0 ? 'Choose a level and roles, then start.' : 'Waiting for the host to start…';
  else if (v.phase === 'brief') status = v.ready[ctx.seat] ? `Waiting for ${esc(pname)}…` : `Round ${v.round} briefing. You can talk now. Tap “Ready” to roll.`;
  else if (v.phase === 'place') status = myTurn ? 'Your turn. Pick a die, then a control.' : `${esc(pname)} is placing…`;
  else status = (v.result === 'landed' ? '✔ ' : '✖ ') + esc(tx(T, v.reason));
  const bcls = v.phase === 'end' ? (v.result === 'landed' ? 'win' : 'lose') : myTurn ? 'turn' : '';

  root.innerHTML = `
  <style>
    .sk-h{display:flex; justify-content:space-between; align-items:center; margin:8px 0}
    .trk{display:grid; grid-template-columns:repeat(${LAST + 1},1fr); gap:4px}
    .tc{border:1px solid var(--line); border-radius:8px; text-align:center; padding:4px 0; min-height:58px; background:var(--card)}
    .tc.here{border-color:var(--fg)} .tc.goal{background:transparent; border-style:dashed}
    .tt{font-size:10px; color:var(--mut)} .tr{color:var(--bad); font-size:12px; min-height:16px; letter-spacing:-1px} .tp{font-size:16px; min-height:20px}
    .gauges{display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px}
    .g{border:1px solid var(--line); border-radius:8px; padding:8px; background:var(--card); font-size:13px}
    .tilt{display:flex; gap:2px; margin-top:4px} .tl{flex:1; height:16px; border-radius:3px; background:var(--line); font-size:9px; text-align:center; color:var(--mut)}
    .tl.edge{background:color-mix(in srgb,var(--bad) 30%,transparent)} .tl.on{background:var(--fg); color:var(--bg)}
    .panel{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px}
    .sg{border:1px solid var(--line); border-radius:8px; padding:8px; background:var(--card)}
    .sgt{font-size:12px; margin-bottom:6px}
    .slot{width:38px; height:38px; padding:0; border-radius:8px; display:grid; place-items:center}
    .slot .sv{font-weight:600; font-size:15px} .slot:not(.full) .sv{color:var(--mut); font-weight:400; font-size:11px}
    .slot.full{background:var(--bg)} .slot.theirs{border-style:dashed}
    .slot.can{border:2px solid var(--fg); opacity:1} .slot:disabled{opacity:1}
    .dice{display:flex; gap:8px; justify-content:center; margin:12px 0}
    .die{width:50px; height:50px; font-size:22px; font-weight:600; border-radius:10px; padding:0}
    .die.sel{background:var(--fg); color:var(--bg)}
    .log{font-size:12px; color:var(--mut); margin-top:10px; max-height:110px; overflow:auto}
    .wide{grid-column:1/-1}
  </style>
  <div class="banner ${bcls}">${status}</div>
  <div class="sk-h">
    <div><b>Round ${Math.min(v.round, ROUNDS)}/${ROUNDS}</b> <span class="mut sm-t">${LEVELS[v.level].name}${v.round === ROUNDS ? ' · final round' : ''}</span></div>
    <div class="row sm-t">You: <b class="seat${ctx.seat}">${T[me]}</b></div>
  </div>
  <div class="trk">${track}</div>
  <div class="gauges">
    <div class="g">${T.balance} <span class="mut">(crash at ±${lim})</span><div class="tilt">${tiltCells}</div></div>
    <div class="g">${v.round === ROUNDS ? `${T.thrust}: stop if ≤ <b>${bp}</b>` : `${T.thrust}: &lt;${d.low} → 0 · ${d.low}–${d.high} → 1 · &gt;${d.high} → 2`}
      <div class="mut" style="margin-top:4px">${T.focus}: ${'●'.repeat(v.focus)}${'○'.repeat(3 - v.focus)}${v.lastThrust ? ` · last ${v.lastThrust.sum}` : ''}</div></div>
  </div>
  ${v.phase === 'config' ? configHTML(v, ctx, T) : ''}
  ${v.phase === 'brief' && !v.ready[ctx.seat] ? `<div style="margin-top:12px"><button class="pri" data-a="ready" style="width:100%">Ready, roll dice</button></div>` : ''}
  ${v.phase === 'place' ? `
    <div class="dice">${v.myDice.map((x, i) => `<button class="die ${ui.die === i ? 'sel' : ''}" data-a="die" data-i="${i}" ${myTurn ? '' : 'disabled'}>${ui.die === i && ui.shift ? x + ui.shift : x}</button>`).join('') || '<span class="mut">No dice left</span>'}</div>
    <div class="row" style="justify-content:center">
      <span class="mut sm-t">${esc(pname)}: ${v.partnerDice} hidden dice</span>
      ${myTurn && ui.die != null && v.focus ? `<button class="sm" data-a="sh" data-d="-1">−1</button><b>${curVal}</b><button class="sm" data-a="sh" data-d="1">+1</button><span class="mut sm-t">uses ${Math.abs(ui.shift)} focus</span>` : ''}
      ${myTurn && !v.legal.length ? `<button class="sm" data-a="discard">Discard a die (no legal moves)</button>` : ''}
    </div>` : ''}
  ${v.phase === 'end' ? `<div style="margin-top:12px">${ctx.seat === 0 ? `<button class="pri" data-a="again" style="width:100%">New flight</button>` : '<span class="mut">The host can start a new flight.</span>'}</div>` : ''}
  <div class="panel">
    ${group(T.balance, ['balC', 'balF'], `${T.C[0]} | ${T.F[0]}`)}
    ${group(T.thrust, ['thrC', 'thrF'], `${T.C[0]} | ${T.F[0]}`)}
    ${group(T.gear, ['gear0', 'gear1', 'gear2'], `${T.C} · ${c.gear}/3`)}
    ${group(T.flaps, ['flap0', 'flap1', 'flap2', 'flap3'], `${T.F} · ${c.flaps}/4`)}
    ${group(T.brakes, ['brake0', 'brake1', 'brake2'], `${T.F} · stop ≤${bp}`)}
    ${group(T.radio, ['radC', 'radF1', 'radF2'], `${T.C[0]} | ${T.F[0]} ${T.F[0]}`)}
    <div class="wide">${group(T.focus, ['foc0', 'foc1', 'foc2'], 'shared · any die → +1 token')}</div>
  </div>
  <div class="log">${v.log.map(l => esc(tx(T, l))).join('<br>')}</div>
  <div class="row" style="margin-top:10px"><span class="mut sm-t">Theme (this phone):</span>
    <button class="sm" data-a="theme" data-t="air">Airliner</button><button class="sm" data-a="theme" data-t="space">Space dock</button></div>
  ${rulesBox(rulesHTML(T, lim))}`;

  delegate(root, {
    die: el => { const i = +el.dataset.i; ui.die = ui.die === i ? null : i; ui.shift = 0; render(root, v, ctx); },
    sh: el => { if (ui.die == null) return; const n = ui.shift + +el.dataset.d; const val = v.myDice[ui.die] + n; if (Math.abs(n) <= v.focus && val >= 1 && val <= 6) ui.shift = n; render(root, v, ctx); },
    slot: el => { if (ui.die == null) return; ctx.send({ type: 'place', die: ui.die, slot: el.dataset.id, shift: ui.shift }); ui.die = null; ui.shift = 0; },
    discard: () => { if (ui.die == null) return alert('Select the die to discard first'); ctx.send({ type: 'discard', die: ui.die }); ui.die = null; },
    ready: () => ctx.send({ type: 'ready' }),
    again: () => ctx.send({ type: 'again' }),
    level: el => ctx.send({ type: 'config', level: el.dataset.l }),
    swap: () => ctx.send({ type: 'config', swap: true }),
    start: () => ctx.send({ type: 'start' }),
    theme: el => { localStorage.setItem('bgp-sky-theme', el.dataset.t); render(root, v, ctx); },
  });
}

function configHTML(v, ctx, T) {
  if (ctx.seat !== 0) return `<div class="card" style="margin-top:12px">Level: <b>${LEVELS[v.level].name}</b>. You are the <b>${T[v.roles[1]]}</b>.</div>`;
  return `<div class="card stack" style="margin-top:12px">
    <div class="row">${Object.entries(LEVELS).map(([k, L]) => `<button class="${v.level === k ? 'pri' : ''}" data-a="level" data-l="${k}">${L.name}</button>`).join('')}</div>
    <div class="mut sm-t">${LEVELS[v.level].note}</div>
    <div class="row">You: <b>${T[v.roles[0]]}</b> · ${esc(ctx.names[1])}: <b>${T[v.roles[1]]}</b> <button class="sm" data-a="swap">Swap roles</button></div>
    <button class="pri" data-a="start" ${ctx.online ? '' : 'disabled'}>${ctx.online ? 'Start' : 'Waiting for your friend…'}</button>
  </div>`;
}

function rulesHTML(T, lim) {
  return `<p><b>Goal:</b> together, reach the ${T.goal.toLowerCase()} and land on round 7: level, gear and flaps fully out, no ${T.traffic} left, and touchdown speed within your brakes.</p>
  <ul>
    <li><b>Briefing:</b> talk freely and plan. When both tap Ready, each rolls 4 secret dice. <b>No talking until all 8 are placed.</b></li>
    <li>${T.C} places first, then you alternate one die at a time.</li>
    <li><b>${T.balance}</b> and <b>${T.thrust}</b> must each get one die from both players every round.</li>
    <li><b>${T.balance}:</b> tilt changes by (${T.F} die − ${T.C} die). Reaching ±${lim} is a crash. You must land at 0.</li>
    <li><b>${T.thrust}:</b> sum below the low mark = stay; between the marks = advance 1; above the high mark = advance 2. ${T.flaps} raise the low mark, ${T.gear} raise the high mark. You can't leave a space with ${T.traffic} on it or pass the ${T.goal.toLowerCase()}. Be on the ${T.goal.toLowerCase()} by the end of round 6.</li>
    <li><b>${T.radio}:</b> a die of value N removes one ${T.traffic} N−1 spaces ahead (1 = your current space).</li>
    <li><b>${T.gear}</b> (any order) and <b>${T.flaps}</b> (in order) need the shown values and stay deployed.</li>
    <li><b>${T.brakes}</b> (in order) raise stopping power: 3 / 5 / 7 / 9. In round 7, thrust doesn't move you: the sum must be ≤ your stopping power.</li>
    <li><b>${T.focus}:</b> put any die there for a token (max 3). Spend tokens to change a die by ±1 each before placing.</li>
  </ul>`;
}
