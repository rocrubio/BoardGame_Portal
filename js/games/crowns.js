// TWIN CROWNS — original 2-player card-drafting civilization duel.
// Take cards from a shared layout over 3 ages. Win by military, by science, or on points.
import { esc, delegate, openSheet, closeSheet, status, flash, isDesk } from '../ui.js?v=6';

export const meta = {
  id: 'crowns', name: 'Twin Crowns', color: '#b07cff',
  blurb: 'Draft cards over 3 ages. Win by army, science or glory.',
  art: `<svg viewBox="0 0 80 80" preserveAspectRatio="xMidYMid slice"><rect width="80" height="80" fill="#2a1d3a"/>${[[22,14],[40,14],[58,14],[13,32],[31,32],[49,32],[67,32]].map(([x,y],i)=>`<rect x="${x-8}" y="${y}" width="16" height="22" rx="3" fill="${['#2f6fdb','#2e9e5b','#d0403a','#8b5a2b','#d39a12','#8a8a8a','#7d4cc2'][i]}" stroke="#0006"/>`).join('')}<path d="M24 66 l6 -10 6 6 4 -9 4 9 6 -6 6 10z" fill="#ffd166"/></svg>`,
};

/* ---------------- Data (original cards) ---------------- */
// cost string: letters = resources (w wood, s stone, c clay, g glass, p paper), digits = coins
// effects: p produce, vp, sh shields, sci symbol, $ coins, ch chain tag given, fr free if you own tag,
//          tr fixed trade price 1 for letters, any produce one of letters, per {col,$}, guild type
const A1 = [
  ['Woodcutter', 'brown', '', { p: 'w' }], ['Sawpit', 'brown', '1', { p: 'w' }], ['Mud Pit', 'brown', '', { p: 'c' }],
  ['Kiln Yard', 'brown', '1', { p: 'c' }], ['Rock Face', 'brown', '', { p: 's' }], ['Stone Pit', 'brown', '1', { p: 's' }],
  ['Glassworks', 'grey', '1', { p: 'g' }], ['Reed Press', 'grey', '1', { p: 'p' }],
  ['Altar', 'blue', 'p', { vp: 3, ch: 'moon' }], ['Well', 'blue', 's', { vp: 3, ch: 'drop' }], ['Square', 'blue', '', { vp: 2, ch: 'mask' }],
  ['Herb Garden', 'green', 'g', { sci: 'flask', vp: 1, ch: 'leaf' }], ['Scribe Hall', 'green', '2', { sci: 'quill', ch: 'book' }],
  ['Tinker', 'green', 'p', { sci: 'gear', vp: 1, ch: 'cog' }], ['Star Hut', 'green', 'w', { sci: 'astro', ch: 'scope' }],
  ['Lookout', 'red', '', { sh: 1 }], ['Barracks', 'red', '3', { sh: 1, ch: 'sword' }], ['Stockade', 'red', 'w', { sh: 1, ch: 'horse' }],
  ['Tavern', 'yellow', '', { $: 4, ch: 'barrel' }], ['Stone Broker', 'yellow', '3', { tr: 's' }], ['Timber Broker', 'yellow', '3', { tr: 'wc' }],
];
const A2 = [
  ['Lumber Mill', 'brown', '2', { p: 'ww' }], ['Brick Kiln', 'brown', '2', { p: 'cc' }], ['Deep Quarry', 'brown', '2', { p: 'ss' }],
  ['Glass Furnace', 'grey', '', { p: 'g' }], ['Paper Works', 'grey', '', { p: 'p' }],
  ['Courthouse', 'blue', 'wwg', { vp: 5 }], ['Aqueduct', 'blue', 'sss', { vp: 5, fr: 'drop' }],
  ['Temple', 'blue', 'wp', { vp: 4, fr: 'moon', ch: 'sun' }], ['Statue Park', 'blue', 'cc', { vp: 4, fr: 'mask', ch: 'column' }],
  ['Library', 'green', 'swg', { sci: 'quill', vp: 2, fr: 'book' }], ['Infirmary', 'green', 'ccw', { sci: 'flask', vp: 2, fr: 'leaf' }],
  ['Academy', 'green', 'wgg', { sci: 'lens', vp: 2, fr: 'scope', ch: 'eye' }], ['School', 'green', 'wpp', { sci: 'abacus', vp: 1, fr: 'cog', ch: 'lamp' }],
  ['Clockmaker', 'green', 'sgp', { sci: 'sundial', vp: 1, ch: 'wheel' }],
  ['Ramparts', 'red', 'ss', { sh: 2, ch: 'tower' }], ['Stables', 'red', 'cw', { sh: 1, fr: 'horse' }], ['Garrison', 'red', 'ccp', { sh: 2, fr: 'sword', ch: 'helmet' }],
  ['Market Hall', 'yellow', '2', { any: 'wsc' }], ['Trade Post', 'yellow', '2', { any: 'gp' }], ['Customs', 'yellow', '4', { tr: 'gp' }],
  ['Brewery', 'yellow', '', { $: 6, fr: 'barrel' }],
];
const A3 = [
  ['Senate', 'blue', 'ccsp', { vp: 5 }], ['Palace', 'blue', 'cswgg', { vp: 7 }], ['Town Hall', 'blue', 'sssww', { vp: 7 }],
  ['Obelisk', 'blue', 'ssg', { vp: 5 }], ['Pantheon', 'blue', 'cwpp', { vp: 6, fr: 'sun' }], ['Gardens', 'blue', 'ccww', { vp: 6, fr: 'column' }],
  ['Observatory', 'green', 'sgpp', { sci: 'astro', vp: 3, fr: 'eye' }], ['University', 'green', 'cgp', { sci: 'lens', vp: 2, fr: 'lamp' }],
  ['Foundry Lab', 'green', 'wwgp', { sci: 'gear', vp: 3 }], ['Study', 'green', 'wwsp', { sci: 'abacus', vp: 3 }],
  ['Clocktower', 'green', 'ssg', { sci: 'sundial', vp: 3, fr: 'wheel' }],
  ['Fortress', 'red', 'sscp', { sh: 2 }], ['Arsenal', 'red', 'cccww', { sh: 3 }], ['Siege Works', 'red', 'wwwg', { sh: 2, fr: 'tower' }],
  ['Arena', 'red', 'ccss', { sh: 2, fr: 'helmet' }],
  ['Harbor', 'yellow', 'wgp', { per: { col: 'brown', $: 2 }, vp: 3 }], ['Lighthouse', 'yellow', 'ccg', { per: { col: 'yellow', $: 1 }, vp: 3 }],
];
const GUILDS = [
  ['Builders Guild', 'purple', 'ssccg', { guild: 'mon' }], ['Merchants Guild', 'purple', 'cwgp', { guild: 'yellow' }],
  ['Craftsmen Guild', 'purple', 'ccsww', { guild: 'raw' }], ['Magistrates Guild', 'purple', 'wwcp', { guild: 'blue' }],
  ['Scholars Guild', 'purple', 'ccwg', { guild: 'green' }], ['Tacticians Guild', 'purple', 'sscp', { guild: 'red' }],
  ['Bankers Guild', 'purple', 'wwsg', { guild: 'coins' }],
];
const MONS = [
  ['Lantern Tower', 'ggcw', { vp: 3, again: 1 }], ['Great Bazaar', 'sswp', { $: 6, vp: 2, again: 1 }],
  ['Iron Colossus', 'cccg', { sh: 2, vp: 3 }], ['Sky Temple', 'wcpp', { vp: 6 }],
  ['Sunken Archive', 'wwgp', { revive: 1, vp: 3 }], ['Twin Statues', 'wscg', { again: 1, oppLose: 3, vp: 3 }],
  ['Wind Gate', 'wspp', { any: 'wsc', vp: 3 }], ['Glass Spire', 'sccg', { any: 'gp', vp: 3 }],
  ['Ember Forge', 'sswg', { destroy: 'grey', sh: 1, vp: 2 }], ['Stone Crown', 'sssp', { destroy: 'brown', vp: 3 }],
  ['Pyramid of Ash', 'ssssp', { vp: 9 }], ['Moon Palace', 'swggp', { $: 12, vp: 3 }],
];
export const DISC = {
  harvest: ['Harvest', '+5 coins now and 4 VP.'], masons: ['Masons', 'Blue cards cost 2 fewer resources.'],
  engineers: ['Engineers', 'Monuments cost 2 fewer resources.'], tolls: ['Tolls', 'Coins your rival pays to trade go to you.'],
  tactics: ['Tactics', 'Each red card you build gives +1 shield.'], rituals: ['Rituals', 'Every monument you build gives another turn.'],
  planners: ['Planners', '+5 coins now; +3 coins each time you build for free through a chain.'],
  charter: ['Charter', 'Counts as an extra science symbol.'], scholars: ['Scholars', '3 VP per discovery you own.'], sages: ['Sages', '7 VP.'],
};
const SYM = { astro: '✶', gear: '⚙', flask: '⚗', quill: '✒', lens: '◎', abacus: '⁂', sundial: '◷', charter: '✪' };
const RES = ['w', 's', 'c', 'g', 'p'];
const RES_N = { w: 'Wood', s: 'Stone', c: 'Clay', g: 'Glass', p: 'Paper' };
const ROWS = { 1: [3, 4, 5, 6], 2: [6, 5, 4, 3], 3: [2, 4, 6, 4, 2] };
const MIL_WIN = 8;

function parseCost(s) { const r = { w: 0, s: 0, c: 0, g: 0, p: 0 }; let coins = 0; for (const ch of s) if (/\d/.test(ch)) coins = coins * 10 + +ch; else r[ch]++; return { r, coins }; }
export const CARDS = [];
[[1, A1], [2, A2], [3, A3], [3, GUILDS]].forEach(([age, list]) => list.forEach(([n, col, cost, e]) => CARDS.push({ id: CARDS.length, n, col, age, cost: parseCost(cost), e })));
export const MON = MONS.map(([n, cost, e], id) => ({ id, n, cost: parseCost(cost), e }));

/* ---------------- Helpers ---------------- */
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ids = (age, guild = false) => CARDS.filter(c => c.age === age && (c.col === 'purple') === guild).map(c => c.id);
const cnt = (P, col) => P.cards.filter(i => (col === 'raw' ? ['brown', 'grey'].includes(CARDS[i].col) : CARDS[i].col === col)).length;
const has = (P, d) => P.disc.includes(d);
const builtMons = P => P.mons.filter(m => m.built).length;

function fixedProd(P) {
  const r = { w: 0, s: 0, c: 0, g: 0, p: 0 };
  for (const i of P.cards) { const p = CARDS[i].e.p; if (p) for (const ch of p) r[ch]++; }
  return r;
}
function choices(P) {
  const out = [];
  for (const i of P.cards) if (CARDS[i].e.any) out.push(CARDS[i].e.any);
  for (const m of P.mons) if (m.built && MON[m.id].e.any) out.push(MON[m.id].e.any);
  return out;
}
const tradeFix = P => new Set(P.cards.flatMap(i => [...(CARDS[i].e.tr || '')]));
export function price(st, seat, r) {
  const P = st.pl[seat], O = st.pl[1 - seat];
  return tradeFix(P).has(r) ? 1 : 2 + fixedProd(O)[r];
}
// Minimal coins to pay for a cost, considering choice production and discounts.
export function payFor(st, seat, cost, waive = 0) {
  const P = st.pl[seat], fx = fixedProd(P), ch = choices(P);
  const need0 = {}; for (const r of RES) need0[r] = Math.max(0, cost.r[r] - fx[r]);
  const pr = {}; for (const r of RES) pr[r] = price(st, seat, r);
  let best = Infinity;
  const rec = (k, need) => {
    if (k === ch.length) {
      const units = []; for (const r of RES) for (let i = 0; i < need[r]; i++) units.push(pr[r]);
      units.sort((a, b) => b - a); units.splice(0, waive);
      best = Math.min(best, units.reduce((a, b) => a + b, 0)); return;
    }
    rec(k + 1, need);
    for (const r of ch[k]) if (need[r] > 0) { need[r]--; rec(k + 1, need); need[r]++; }
  };
  rec(0, { ...need0 });
  return { trade: best, total: best + cost.coins };
}
export function cardCost(st, seat, id) {
  const c = CARDS[id], P = st.pl[seat];
  if (c.e.fr && P.cards.some(i => CARDS[i].e.ch === c.e.fr)) return { trade: 0, total: 0, chain: true };
  return payFor(st, seat, c.cost, c.col === 'blue' && has(P, 'masons') ? 2 : 0);
}
export const monCost = (st, seat, mid) => payFor(st, seat, MON[mid].cost, has(st.pl[seat], 'engineers') ? 2 : 0);
export const sellValue = (st, seat) => 2 + cnt(st.pl[seat], 'yellow');

function layout(age, deck) {
  const rows = ROWS[age], out = []; let k = 0;
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) out.push({ id: deck[k++], r, x: i - (n - 1) / 2, taken: false, up: (rows.length - 1 - r) % 2 === 0 }); });
  return out;
}
export const free = (st, s) => !s.taken && !st.struct.some(o => !o.taken && o.r === s.r + 1 && Math.abs(o.x - s.x) < 1);

/* ---------------- Setup ---------------- */
export function create() {
  const monPool = shuffle(MON.map(m => m.id)).slice(0, 8);
  const discs = shuffle(Object.keys(DISC));
  const st = {
    phase: 'draft', age: 1, turn: 0,
    pl: [0, 1].map(() => ({ coins: 6, cards: [], mons: [], disc: [], sci: {} })),
    struct: [], discard: [], tokens: discs.slice(0, 5), mil: 0, loot: {},
    draft: { pool: monPool.slice(0, 4), next: monPool.slice(4), order: [0, 1, 1, 0, 1, 0, 0, 1], step: 0 },
    q: [], qSeat: 0, qAgain: false, winner: null, why: '', scores: null, log: [],
  };
  const decks = {
    1: shuffle(ids(1)).slice(0, 18), 2: shuffle(ids(2)).slice(0, 18),
    3: shuffle([...shuffle(ids(3)).slice(0, 15), ...shuffle(ids(3, true)).slice(0, 3)]),
  };
  st.decks = decks;
  return st;
}
function startAge(st, age, first) {
  st.age = age; st.turn = first; st.struct = layout(age, st.decks[age]);
  for (const s of st.struct) if (free(st, s)) s.up = true;
  st.log.push(`— Age ${age} begins —`);
}

/* ---------------- Effects ---------------- */
function military(st, seat, n) {
  const dir = seat === 0 ? 1 : -1;
  for (let k = 0; k < n; k++) {
    st.mil = Math.max(-MIL_WIN, Math.min(MIL_WIN, st.mil + dir));
    const loser = st.mil > 0 ? 1 : 0, d = Math.abs(st.mil);
    for (const [at, amt] of [[3, 2], [6, 4]]) {
      const key = `${loser}-${at}`;
      if (d >= at && !st.loot[key]) { st.loot[key] = 1; st.pl[loser].coins = Math.max(0, st.pl[loser].coins - amt); st.log.push(`Raid! Rival loses ${amt} coins.`); }
    }
    if (d >= MIL_WIN) return win(st, seat, 'Military supremacy');
  }
}
const sciCount = P => Object.keys(P.sci).length + (has(P, 'charter') ? 1 : 0);
function win(st, seat, why) { if (st.phase === 'end') return; st.phase = 'end'; st.winner = seat; st.why = why; st.scores = score(st); st.log.push(`${why}!`); }

function gainCard(st, seat, id, chain) {
  const P = st.pl[seat], c = CARDS[id], e = c.e;
  P.cards.push(id);
  if (e.$) P.coins += e.$;
  if (e.per) P.coins += e.per.$ * cnt(P, e.per.col);
  if (e.guild && !['mon', 'coins'].includes(e.guild)) P.coins += Math.max(...st.pl.map(x => cnt(x, e.guild)));
  if (chain && has(P, 'planners')) P.coins += 3;
  if (e.sh) military(st, seat, e.sh + (c.col === 'red' && has(P, 'tactics') ? 1 : 0));
  if (e.sci) {
    P.sci[e.sci] = (P.sci[e.sci] || 0) + 1;
    if (sciCount(P) >= 6) return win(st, seat, 'Scientific supremacy');
    if (P.sci[e.sci] === 2 && st.tokens.length) st.q.push({ type: 'disc', seat });
  }
}
function gainMon(st, seat, mid) {
  const P = st.pl[seat], e = MON[mid].e, O = st.pl[1 - seat];
  P.mons.find(m => m.id === mid).built = true;
  if (e.$) P.coins += e.$;
  if (e.oppLose) O.coins = Math.max(0, O.coins - e.oppLose);
  if (e.sh) military(st, seat, e.sh);
  if (e.destroy && O.cards.some(i => CARDS[i].col === e.destroy)) st.q.push({ type: 'destroy', seat, col: e.destroy });
  if (e.revive && st.discard.length) st.q.push({ type: 'revive', seat });
  return !!(e.again || has(P, 'rituals'));
}

/* ---------------- Actions ---------------- */
export function apply(st, seat, a) {
  if (a.type === 'again') { if (st.phase !== 'end' || seat !== 0) throw new Error('Only the host can restart'); Object.assign(st, create()); return; }
  if (st.phase === 'end') throw new Error('Game over');
  if (st.phase === 'draft') {
    if (a.type !== 'pick') throw new Error('Pick a monument');
    const d = st.draft;
    if (d.order[d.step] !== seat) throw new Error("Rival's pick");
    const i = d.pool.indexOf(a.mon); if (i < 0) throw new Error('Not available');
    d.pool.splice(i, 1); st.pl[seat].mons.push({ id: a.mon, built: false });
    d.step++;
    if (d.step === 4) { d.pool = d.next; d.next = []; }
    if (d.step === 8) { st.phase = 'play'; startAge(st, 1, 0); }
    return;
  }
  if (st.q.length) {
    const p = st.q[0];
    if (a.type !== 'choose' || p.seat !== seat) throw new Error('Waiting for a decision');
    resolveChoice(st, seat, p, a.v);
    if (st.phase === 'end') return;
    st.q.shift();
    if (!st.q.length) advance(st, st.qSeat, st.qAgain);
    return;
  }
  if (st.turn !== seat) throw new Error('Not your turn');
  const slot = st.struct[a.slot];
  if (!slot || !free(st, slot)) throw new Error('That card is not available');
  const P = st.pl[seat], O = st.pl[1 - seat], c = CARDS[slot.id];
  let again = false;
  if (a.type === 'build') {
    const cost = cardCost(st, seat, slot.id);
    if (cost.total > P.coins) throw new Error('Not enough coins');
    P.coins -= cost.total; if (has(O, 'tolls')) O.coins += cost.trade;
    take(st, slot); st.log.push(`${who(seat)} built ${c.n}${cost.chain ? ' (chain)' : ''}.`);
    gainCard(st, seat, slot.id, cost.chain);
  } else if (a.type === 'sell') {
    take(st, slot); const v = sellValue(st, seat); P.coins += v; st.discard.push(slot.id);
    st.log.push(`${who(seat)} discarded a card for ${v} coins.`);
  } else if (a.type === 'mon') {
    const m = P.mons.find(m => m.id === a.mon && !m.built); if (!m) throw new Error('No such monument');
    const cost = monCost(st, seat, a.mon); if (cost.total > P.coins) throw new Error('Not enough coins');
    P.coins -= cost.total; if (has(O, 'tolls')) O.coins += cost.trade;
    take(st, slot); st.log.push(`${who(seat)} raised ${MON[a.mon].n}.`);
    again = gainMon(st, seat, a.mon);
  } else throw new Error('Unknown action');
  if (st.phase === 'end') return;
  if (st.q.length) { st.qSeat = seat; st.qAgain = again; return; }
  advance(st, seat, again);
}
const who = s => (s === 0 ? 'Host' : 'Guest');
function take(st, slot) {
  slot.taken = true;
  for (const s of st.struct) if (!s.up && free(st, s)) s.up = true;
}
function resolveChoice(st, seat, p, v) {
  const P = st.pl[seat], O = st.pl[1 - seat];
  if (p.type === 'disc') {
    const i = st.tokens.indexOf(v); if (i < 0) throw new Error('Pick a discovery');
    st.tokens.splice(i, 1); P.disc.push(v);
    if (v === 'harvest' || v === 'planners') P.coins += 5;
    if (v === 'charter' && sciCount(P) >= 6) win(st, seat, 'Scientific supremacy');
    st.log.push(`Discovery: ${DISC[v][0]}.`);
  } else if (p.type === 'destroy') {
    const i = O.cards.indexOf(v); if (i < 0 || CARDS[v].col !== p.col) throw new Error('Pick a rival card');
    O.cards.splice(i, 1); st.discard.push(v); st.log.push(`Destroyed rival ${CARDS[v].n}.`);
  } else if (p.type === 'revive') {
    const i = st.discard.indexOf(v); if (i < 0) throw new Error('Pick a discarded card');
    st.discard.splice(i, 1); st.log.push(`Rebuilt ${CARDS[v].n} for free.`);
    gainCard(st, seat, v, false);
  } else if (p.type === 'start') {
    if (v !== 0 && v !== 1) throw new Error('Pick who starts');
    startAge(st, st.age + 1, v);
  }
}
function advance(st, seat, again) {
  if (st.phase === 'end') return;
  if (st.struct.every(s => s.taken)) {
    if (st.age === 3) { const sc = st.scores = score(st); const w = sc[0].total === sc[1].total ? (sc[0].blue >= sc[1].blue ? 0 : 1) : sc[0].total > sc[1].total ? 0 : 1; st.phase = 'end'; st.winner = w; st.why = 'Most glory'; return; }
    const chooser = st.mil > 0 ? 1 : st.mil < 0 ? 0 : seat;
    st.q.push({ type: 'start', seat: chooser }); st.qSeat = seat; st.qAgain = false;
    return;
  }
  st.turn = again ? seat : 1 - seat;
}

export function score(st) {
  return st.pl.map((P, s) => {
    const cards = P.cards.reduce((a, i) => a + (CARDS[i].e.vp || 0), 0);
    const blue = P.cards.filter(i => CARDS[i].col === 'blue').reduce((a, i) => a + CARDS[i].e.vp, 0);
    const mons = P.mons.filter(m => m.built).reduce((a, m) => a + (MON[m.id].e.vp || 0), 0);
    let disc = 0; if (has(P, 'harvest')) disc += 4; if (has(P, 'sages')) disc += 7; if (has(P, 'scholars')) disc += 3 * P.disc.length;
    const d = s === 0 ? st.mil : -st.mil;
    const mil = d >= 6 ? 8 : d >= 3 ? 4 : d >= 1 ? 2 : 0;
    const coins = Math.floor(P.coins / 3);
    let guild = 0;
    for (const i of P.cards) {
      const g = CARDS[i].e.guild; if (!g) continue;
      if (g === 'mon') guild += 2 * Math.max(...st.pl.map(builtMons));
      else if (g === 'coins') guild += Math.max(...st.pl.map(x => Math.floor(x.coins / 3)));
      else guild += Math.max(...st.pl.map(x => cnt(x, g)));
    }
    return { cards, mons, disc, mil, coins, guild, blue, total: cards + mons + disc + mil + coins + guild };
  });
}

export function view(st, seat) {
  const v = structuredClone(st);
  delete v.decks;
  v.struct = st.struct.map((s, i) => ({ i, r: s.r, x: s.x, taken: s.taken, up: s.up, free: free(st, s), id: s.up ? s.id : null, cost: s.up && !s.taken ? cardCost(st, seat, s.id) : null }));
  v.monCosts = Object.fromEntries(st.pl[seat].mons.filter(m => !m.built).map(m => [m.id, monCost(st, seat, m.id)]));
  v.sell = sellValue(st, seat);
  v.prices = Object.fromEntries(RES.map(r => [r, price(st, seat, r)]));
  v.live = score(st);
  v.log = st.log.slice(-8);
  return v;
}

/* ---------------- Render ---------------- */
const COL = { brown: '#8b5a2b', grey: '#7d8590', blue: '#2f6fdb', green: '#2e9e5b', yellow: '#d39a12', red: '#d0403a', purple: '#7d4cc2' };
const COLN = { brown: 'Raw material', grey: 'Crafted good', blue: 'Civic', green: 'Science', yellow: 'Trade', red: 'Military', purple: 'Guild' };
const RI = { w: '🪵', s: '🪨', c: '🧱', g: '🔷', p: '📜' };
const SI = { astro: '🔭', gear: '⚙️', flask: '⚗️', quill: '🪶', lens: '🔍', abacus: '🧮', sundial: '⏳', charter: '🖋️' };
const DI = { harvest: '🌾', masons: '🏗️', engineers: '📐', tolls: '💰', tactics: '🎯', rituals: '🔁', planners: '🗺️', charter: '🖋️', scholars: '🎓', sages: '🦉' };
const GI = { mon: '🏛️', coins: '🪙', raw: '🪵', blue: '🟦', green: '🟩', yellow: '🟨', red: '🟥' };

const costChips = c => {
  const out = []; if (c.coins) out.push(`<i class="cc coin">${c.coins}</i>`);
  for (const r of RES) for (let k = 0; k < c.r[r]; k++) out.push(`<i class="cc">${RI[r]}</i>`);
  return out.join('');
};
function effIcons(e) {
  const t = [];
  if (e.p) t.push([...e.p].map(r => RI[r]).join(''));
  if (e.any) t.push([...e.any].map(r => RI[r]).join('<s>/</s>'));
  if (e.tr) t.push(`${[...e.tr].map(r => RI[r]).join('')}<b class="pr">=1🪙</b>`);
  if (e.sci) t.push(`<span class="sci">${SI[e.sci]}</span>`);
  if (e.sh) t.push('🛡️'.repeat(e.sh));
  if (e.$) t.push(`<b class="coinb">${e.$}</b>`);
  if (e.per) t.push(`<b class="coinb">${e.per.$}</b>/<i class="sq" style="background:${COL[e.per.col]}"></i>`);
  if (e.guild) t.push(`<span class="sci">${GI[e.guild]}</span>`);
  if (e.oppLose) t.push(`<b class="neg">−${e.oppLose}🪙</b>`);
  if (e.destroy) t.push(`✖<i class="sq" style="background:${COL[e.destroy]}"></i>`);
  if (e.revive) t.push('♻️');
  if (e.again) t.push('⟳');
  return t.join(' ');
}
const vpBadge = e => (e.vp ? `<b class="vp">${e.vp}</b>` : '');
function cardFace(c, { big = false, cost = null } = {}) {
  return `<div class="cardf ${big ? 'big' : ''}" style="--cc:${COL[c.col]}">
    <div class="cost">${costChips(c.cost)}</div>
    ${c.e.fr ? `<div class="chainin" title="Free with ${c.e.fr}">🔗</div>` : ''}
    <div class="eff">${effIcons(c.e)}</div>${vpBadge(c.e)}
    <div class="nm">${esc(c.n)}</div>
    ${cost ? `<div class="tag ${cost.ok ? '' : 'no'}">${cost.txt}</div>` : ''}
  </div>`;
}
function monFace(m, { built = false, dim = false } = {}) {
  return `<div class="monf ${built ? 'built' : ''} ${dim ? 'dim' : ''}"><div class="cost">${costChips(m.cost)}</div>
    <div class="meff">${effIcons(m.e)}${vpBadge(m.e)}</div><div class="nm">${esc(m.n)}${built ? ' ✓' : ''}</div></div>`;
}
function effTxt(e) {
  const t = [];
  if (e.p) t.push(`Produces ${[...e.p].map(r => RI[r] + ' ' + RES_N[r]).join(' + ')} every turn`);
  if (e.any) t.push(`Produces one of ${[...e.any].map(r => RI[r]).join(' / ')} every turn`);
  if (e.tr) t.push(`Buy ${[...e.tr].map(r => RI[r]).join(' ')} from the bank for 1🪙 each`);
  if (e.sci) t.push(`Science symbol ${SI[e.sci]}`);
  if (e.sh) t.push(`${'🛡️'.repeat(e.sh)} military`);
  if (e.$) t.push(`+${e.$} 🪙 now`);
  if (e.per) t.push(`+${e.per.$} 🪙 per ${COLN[e.per.col]} card you own`);
  if (e.guild) t.push({ mon: '2 ⭐ per monument in the city with the most', coins: '1 ⭐ per 3🪙 in the richest city', raw: '🪙 now + 1 ⭐ per Raw/Crafted card in the city with the most' }[e.guild] || `🪙 now + 1 ⭐ per ${COLN[e.guild]} card in the city with the most`);
  if (e.oppLose) t.push(`Rival loses ${e.oppLose} 🪙`);
  if (e.destroy) t.push(`Destroy one rival ${COLN[e.destroy]} card`);
  if (e.revive) t.push('Build any discarded card for free');
  if (e.again) t.push('⟳ Play another turn');
  if (e.vp) t.push(`${e.vp} ⭐`);
  if (e.fr) t.push(`🔗 Free if you own the card with chain “${e.fr}”`);
  if (e.ch) t.push(`Gives chain “${e.ch}” for a later card`);
  return t.map(x => `<li>${x}</li>`).join('');
}

const CSS = `
.tc .opp,.tc .mine{padding:10px; border-radius:16px; background:#ffffff08; border:1px solid #ffffff14; margin-top:10px}
.tc .mine{border-color:#ffffff26}
.tc .pb-h{display:flex; align-items:center; gap:8px} .tc .pb-h b{font-size:15px}
.tc .coins{margin-left:auto; display:flex; align-items:center; gap:4px; font-weight:800; font-size:16px}
.tc .vpl{font-size:12px; color:var(--mut); font-weight:600}
.tc .res{display:flex; gap:4px; flex-wrap:wrap; margin-top:7px}
.tc .res span{display:flex; align-items:center; gap:2px; padding:2px 6px; border-radius:8px; background:#0006; font-size:12px; font-weight:700}
.tc .res span.z{opacity:.35}
.tc .stacks{display:flex; gap:3px; margin-top:7px; align-items:flex-end; flex-wrap:wrap}
.tc .stk{min-width:20px; height:22px; border-radius:5px; color:#fff; font-size:11px; font-weight:800; display:grid; place-items:center; padding:0 4px; box-shadow:0 2px 0 #0007}
.tc .scis{display:flex; gap:2px; margin-left:auto; font-size:16px}
.tc .scis span{position:relative} .tc .scis sup{position:absolute; right:-4px; top:-4px; font-size:9px; background:#fff; color:#000; border-radius:6px; padding:0 3px}
.tc .mons{display:flex; gap:6px; margin-top:8px; overflow-x:auto; padding-bottom:2px}
.tc .monf{flex:none; width:108px; border-radius:10px; padding:5px 6px; background:linear-gradient(135deg,#4a3b14,#2b220c); border:1px solid #8a6d2a; position:relative; cursor:pointer}
.tc .monf.built{background:linear-gradient(135deg,#d9a93a,#8a6d2a); border-color:#ffd166; box-shadow:0 0 10px #ffd16655; color:#1a1405}
.tc .monf.dim{opacity:.55}
.tc .monf .cost{display:flex; gap:1px; flex-wrap:wrap; min-height:16px}
.tc .monf .meff{font-size:15px; margin-top:2px; display:flex; gap:4px; align-items:center; flex-wrap:wrap; min-height:22px}
.tc .monf .nm{font-size:10px; font-weight:700; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.tc .discs{display:flex; gap:6px; justify-content:center; margin-top:10px; flex-wrap:wrap}
.tc .disc{width:38px; height:38px; border-radius:50%; display:grid; place-items:center; font-size:19px; background:radial-gradient(circle at 35% 30%,#5fd39a,#1e7a4c); border:2px solid #9fe8c4; box-shadow:0 3px 8px #0007; padding:0}
.tc .disc.sm{width:26px; height:26px; font-size:13px; border-width:1px}
.tc .mil{margin-top:12px; position:relative}
.tc .track{display:flex; gap:2px}
.tc .track i{flex:1; height:22px; border-radius:4px; background:#2a2230; position:relative}
.tc .track i.z3{background:#3d2f20} .tc .track i.z6{background:#4a2a22} .tc .track i.end{background:#5c1f1f}
.tc .track i.c{background:#555}
.tc .pawn{position:absolute; top:-6px; width:calc(100%/17); display:grid; place-items:center; font-size:22px; transition:left .4s cubic-bezier(.3,1.4,.5,1); filter:drop-shadow(0 2px 3px #000)}
.tc .loot{position:absolute; top:24px; font-size:10px; font-weight:800; color:#ffd166; width:calc(100%/17); text-align:center}
.tc .caps{display:flex; justify-content:space-between; font-size:11px; color:var(--mut); margin-top:14px}
.tc .stage{margin-top:12px; overflow:hidden; display:flex; justify-content:center}
.tc .pyr{position:relative; transform-origin:top center}
.tc .slot{position:absolute; width:60px; height:84px; padding:0; border:0; background:none; border-radius:9px}
.tc .slot.fr{filter:drop-shadow(0 0 6px #fff8)}
.tc .slot.fr .cardf{outline:2px solid #fff}
.tc .back{width:60px; height:84px; border-radius:9px; background:repeating-linear-gradient(45deg,#3b2a52 0 6px,#2c1f3e 6px 12px); border:2px solid #6b5291; display:grid; place-items:center; color:#b9a3dc; font-weight:800; font-size:13px; box-shadow:0 3px 6px #0008}
.tc .cardf{width:60px; height:84px; border-radius:9px; position:relative; overflow:hidden; text-align:left;
  background:linear-gradient(180deg,var(--cc) 0%, color-mix(in srgb,var(--cc) 55%,#000) 100%); border:1px solid #0008; box-shadow:0 3px 6px #0008; color:#fff}
.tc .cardf .cost{position:absolute; left:2px; top:2px; display:flex; flex-direction:column; gap:1px}
.tc .cc{font-style:normal; width:15px; height:15px; border-radius:50%; background:#fffffff0; display:grid; place-items:center; font-size:9px; color:#000; font-weight:800}
.tc .cc.coin{background:#ffd166}
.tc .cardf .eff{position:absolute; left:16px; right:2px; top:14px; text-align:center; font-size:15px; line-height:1.15; word-break:break-all}
.tc .cardf .eff s{text-decoration:none; opacity:.6; font-size:10px}
.tc .sci{font-size:22px} .tc .pr{font-size:9px; display:block}
.tc .coinb{display:inline-grid; place-items:center; width:20px; height:20px; border-radius:50%; background:#ffd166; color:#4a3500; font-size:11px; font-weight:900}
.tc .neg{font-size:11px; color:#ffb3b3}
.tc .sq{display:inline-block; width:11px; height:11px; border-radius:2px; border:1px solid #fff8; vertical-align:middle}
.tc .vp{position:absolute; right:3px; top:3px; width:18px; height:18px; border-radius:50%; background:#fff; color:#2f6fdb; font-size:10px; font-weight:900; display:grid; place-items:center; box-shadow:0 0 0 2px #2f6fdb}
.tc .monf .vp{position:static; width:18px; height:18px}
.tc .chainin{position:absolute; right:2px; bottom:15px; font-size:9px}
.tc .cardf .nm{position:absolute; left:0; right:0; bottom:0; background:#0009; font-size:8px; font-weight:700; padding:2px 3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:center}
.tc .cardf .tag{position:absolute; right:-1px; bottom:14px; background:#fff; color:#000; font-size:10px; font-weight:900; padding:1px 4px; border-radius:6px 0 0 6px}
.tc .cardf .tag.no{background:#ff5d5d; color:#fff}
.tc .cardf.big{width:150px; height:210px; border-radius:16px; margin:0 auto}
.tc .cardf.big .cc{width:26px; height:26px; font-size:15px}
.tc .cardf.big .cost{left:6px; top:6px; gap:3px}
.tc .cardf.big .eff{left:36px; top:40px; font-size:34px} .tc .cardf.big .sci{font-size:54px} .tc .cardf.big .coinb{width:40px; height:40px; font-size:20px}
.tc .cardf.big .vp{width:34px; height:34px; font-size:17px; right:8px; top:8px; box-shadow:0 0 0 3px #2f6fdb}
.tc .cardf.big .nm{font-size:14px; padding:6px}
.tc .cardf.big .chainin{font-size:16px; bottom:34px; right:8px}
.tc .draft{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px}
.tc .draft button{padding:0; border:0; background:none} .tc .draft .monf{width:100%; padding:10px} .tc .draft .monf .meff{font-size:22px} .tc .draft .monf .nm{font-size:13px}
.tc .choices{display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:10px}
.tc .acts{display:flex; flex-direction:column; gap:8px; margin-top:14px}
.tc .acts button{display:flex; align-items:center; gap:10px; text-align:left}
.tc .sc{width:100%; border-collapse:collapse; margin-top:10px; font-size:14px}
.tc .sc td,.tc .sc th{padding:6px; border-bottom:1px solid #ffffff14; text-align:center} .tc .sc td:first-child{text-align:left}
.tc .tr-row{display:flex; justify-content:center; gap:10px; font-size:12px; color:var(--mut); margin-top:6px; flex-wrap:wrap}
`;
const BOARD = `
.tc .opp,.tc .mine{padding:14px; border-radius:16px; border:1px solid #000;
  background:var(--noise), linear-gradient(170deg,#3d2c1c,#24180e);
  box-shadow:inset 0 0 0 2px #7a5a34, inset 0 0 0 6px #24180e, inset 0 0 0 7px #d8b45a50, 0 12px 26px #000a}
.tc .mine{box-shadow:inset 0 0 0 2px #b08646, inset 0 0 0 6px #24180e, inset 0 0 0 7px #ffd16680, 0 12px 26px #000a}
.tc .res span{background:#0007; box-shadow:inset 0 1px 0 #ffffff14}
.tc .stk{box-shadow:inset 0 1px 0 #ffffff50, 0 2px 0 #0008}
.tc .coins{background:#0005; padding:3px 10px; border-radius:99px}
.tc .cardf{border:0; box-shadow:inset 0 0 0 2px #ffffff38, inset 0 0 0 3px #0003, 0 3px 0 #0006, 0 7px 12px #000a;
  background:var(--noise), linear-gradient(180deg,color-mix(in srgb,var(--cc) 92%,#fff) 0%,var(--cc) 35%,color-mix(in srgb,var(--cc) 55%,#000) 100%)}
.tc .back{border:0; background:radial-gradient(circle at 50% 50%,#d8b45a 0 9px,#0000 10px), radial-gradient(circle at 50% 50%,#0000 0 15px,#d8b45a88 16px 17px,#0000 18px), repeating-linear-gradient(45deg,#3b2a52 0 5px,#2e2042 5px 10px);
  box-shadow:inset 0 0 0 3px #1d1430, inset 0 0 0 4px #d8b45a66, 0 3px 0 #0006, 0 7px 12px #000a; color:transparent}
.tc .monf{box-shadow:inset 0 0 0 1px #ffffff20, 0 3px 0 #0007, 0 6px 10px #0008}
.tc .disc{box-shadow:inset 0 2px 0 #ffffff50, 0 3px 0 #0f4a2c, 0 7px 12px #000a}
.tc .track{padding:5px; border-radius:10px; background:var(--noise), linear-gradient(#6b4423,#4a2d15); box-shadow:inset 0 1px 0 #ffffff30, 0 3px 0 #2a190a, 0 8px 16px #0008}
.tc .track i{border-radius:3px; box-shadow:inset 0 2px 3px #0008}
.tc .tc-insp{background:var(--noise), linear-gradient(#1a2a24,#101b17) !important; border:1px solid #000 !important; box-shadow:inset 0 0 0 1px #ffffff14, 0 14px 30px #000a}
.tc .tr-row span{background:#0004; padding:2px 8px; border-radius:99px}
`;
const DESK = `
.tc .tc-grid{display:flex; flex-direction:column}
.tc .tc-opp{order:0} .tc .tc-mid{order:1} .tc .tc-me{order:2}
.tc .slot{cursor:default; transition:transform .15s} .tc .slot.fr{cursor:pointer} .tc .slot.fr:hover{transform:translateY(-6px); z-index:50 !important}
.tc .slot.picked .cardf{outline:3px solid #ffd166; box-shadow:0 0 18px #ffd166}
.tc .slot.picked{transform:translateY(-6px); z-index:50 !important}
.tc .monf:hover{filter:brightness(1.15)} .tc .disc{cursor:pointer}
.tc .efl{font-size:14px; padding-left:18px} .tc .efl li{margin:4px 0}
.tc .insp-h{font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; color:var(--mut); margin-bottom:12px; display:flex; justify-content:space-between; align-items:center}
.tc .legendc{display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:13px; margin-top:12px}
.tc .bigmon .monf{width:100%; padding:14px} .tc .bigmon .meff{font-size:26px} .tc .bigmon .nm{font-size:15px} .tc .bigmon .cc{width:22px; height:22px; font-size:13px}
@media (min-width:900px){
  .tc .tc-head{max-width:900px; margin:0 auto 14px}
  .tc .tc-grid{display:grid; grid-template-columns:290px minmax(0,1fr) 330px; grid-template-areas:"opp mid insp" "me mid insp"; grid-template-rows:auto 1fr; gap:14px 20px; align-items:start}
  .tc .tc-opp{grid-area:opp} .tc .tc-me{grid-area:me} .tc .tc-mid{grid-area:mid} .tc .tc-insp{grid-area:insp; position:sticky; top:84px; padding:16px; border-radius:18px; background:#ffffff08; border:1px solid #ffffff14; min-height:300px}
  .tc .opp,.tc .mine{margin-top:0}
  .tc .mons{flex-wrap:wrap; overflow:visible} .tc .mons>div{flex:1 1 120px} .tc .mons .monf{width:100%}
  .tc .mil{margin-top:4px} .tc .track i{height:28px} .tc .pawn{font-size:28px; top:-6px}
  .tc .disc{width:46px; height:46px; font-size:23px}
  .tc .draft{grid-template-columns:1fr 1fr; gap:16px} .tc .draft .monf{padding:18px} .tc .draft .monf .meff{font-size:30px} .tc .draft .monf .nm{font-size:16px} .tc .draft .cc{width:22px; height:22px; font-size:13px}
  .tc .tr-row{font-size:13px}
  .tc .cardf.big{width:180px; height:252px}
}`;
function ensureStyle() {
  for (const [id, txt] of [['tc-css', CSS], ['tc-css2', DESK], ['tc-css3', BOARD]]) if (!document.getElementById(id)) { const el = document.createElement('style'); el.id = id; el.textContent = txt; document.head.appendChild(el); }
}

function board(v, s, name, me) {
  const P = v.pl[s], fx = fixedProd(P), ch = choices(P);
  const stacks = Object.keys(COL).map(k => { const n = cnt(P, k); return n ? `<span class="stk" style="background:${COL[k]}">${n}</span>` : ''; }).join('');
  const scis = Object.entries(P.sci).map(([k, n]) => `<span>${SI[k]}${n > 1 ? '<sup>2</sup>' : ''}</span>`).join('') + (P.disc.includes('charter') ? `<span>${SI.charter}</span>` : '');
  return `<div class="${me ? 'mine' : 'opp'}">
    <div class="pb-h"><b class="seat${s}">${esc(name)}</b><span class="vpl">⭐ ${v.live[s].total}</span>${P.disc.map(d => `<button class="disc sm" data-a="dsc" data-d="${d}" data-hov="d${d}">${DI[d]}</button>`).join('')}<span class="coins">🪙 ${P.coins}</span></div>
    <div class="res">${RES.map(r => `<span class="${fx[r] ? '' : 'z'}">${RI[r]}${fx[r]}</span>`).join('')}${ch.map(x => `<span>${[...x].map(r => RI[r]).join('/')}</span>`).join('')}</div>
    <div class="stacks">${stacks || '<span class="mut sm-t">no cards yet</span>'}<span class="scis">${scis}</span></div>
    <div class="mons">${P.mons.map(m => `<div data-a="mon" data-m="${m.id}" data-hov="m${m.id}">${monFace(MON[m.id], { built: m.built })}</div>`).join('')}</div>
  </div>`;
}

export function render(root, v, ctx) {
  ensureStyle();
  const me = ctx.seat, opp = 1 - me, pn = ctx.names[opp];
  const q = v.q[0];
  const myTurn = v.phase === 'play' && !q && v.turn === me;
  const myDraft = v.phase === 'draft' && v.draft.order[v.draft.step] === me;
  let st, cls = '';
  if (v.phase === 'draft') { st = myDraft ? 'Pick a monument for your city' : `${esc(pn)} is picking a monument…`; cls = myDraft ? 'turn' : ''; }
  else if (v.phase === 'end') { st = (v.winner === me ? '👑 You win! ' : '🏳️ You lose. ') + esc(v.why); cls = v.winner === me ? 'win' : 'lose'; }
  else if (q) { st = q.seat === me ? ({ disc: '🧪 Pair! Choose a discovery', destroy: '🔥 Choose a rival card to destroy', revive: '♻️ Choose a discarded card to build', start: `Choose who starts Age ${v.age + 1}` })[q.type] : `${esc(pn)} is deciding…`; cls = q.seat === me ? 'turn' : ''; }
  else { st = myTurn ? `Age ${['I', 'II', 'III'][v.age - 1]}: your turn, tap a glowing card` : `Age ${['I', 'II', 'III'][v.age - 1]}: ${esc(pn)}'s turn…`; cls = myTurn ? 'turn' : ''; }

  // military (my side on the left)
  const pawn = me === 0 ? v.mil : -v.mil;
  const loots = [];
  for (const [at, amt] of [[3, 2], [6, 4]]) {
    // loot on my rival's side (right) is taken from them when pawn reaches +at; on my side from me
    const rivalKey = `${opp}-${at}`, myKey = `${me}-${at}`;
    if (!v.loot[rivalKey]) loots.push([at, amt]);
    if (!v.loot[myKey]) loots.push([-at, amt]);
  }
  const mil = `<div class="mil"><div class="track">${Array.from({ length: 17 }, (_, k) => k - 8).map(k => `<i class="${k === 0 ? 'c' : Math.abs(k) === 8 ? 'end' : Math.abs(k) >= 6 ? 'z6' : Math.abs(k) >= 3 ? 'z3' : ''}"></i>`).join('')}</div>
    <div class="pawn" style="left:calc(${pawn + 8} * 100% / 17)">⚔️</div>
    ${loots.map(([k, a]) => `<div class="loot" style="left:calc(${k + 8} * 100% / 17)">−${a}</div>`).join('')}
    <div class="caps"><span>🏰 you</span><span>${esc(pn)} 🏰</span></div></div>`;

  let main = '';
  if (v.phase === 'draft') {
    main = `<div class="draft">${v.draft.pool.map(id => `<button data-a="pick" data-m="${id}" data-hov="m${id}" ${myDraft ? '' : 'disabled'}>${monFace(MON[id])}</button>`).join('')}</div>
      <div class="mut sm-t" style="text-align:center; margin-top:8px">Each player drafts 4 monuments. Tap a monument in a city to see what it does.</div>`;
  } else {
    const W = 60, H = 84, GAP = 4, DY = 38;
    const rowsN = ROWS[v.age], maxN = Math.max(...rowsN);
    const PW = maxN * (W + GAP), PH = (rowsN.length - 1) * DY + H;
    const sc = 1;
    const slots = v.struct.map(s => {
      if (s.taken) return '';
      const left = (s.x + (maxN - 1) / 2) * (W + GAP), top = s.r * DY;
      if (!s.up) return `<div class="slot" style="left:${left}px; top:${top}px; z-index:${s.r}"><div class="back">${['I', 'II', 'III'][v.age - 1]}</div></div>`;
      const c = CARDS[s.id];
      const cost = s.free ? { ok: s.cost.total <= v.pl[me].coins, txt: s.cost.chain ? '🔗' : s.cost.total ? s.cost.total + '🪙' : 'free' } : null;
      return `<button class="slot ${s.free ? 'fr' : ''} ${ui.sel === s.i ? 'picked' : ''}" data-a="card" data-hov="c${s.i}" data-i="${s.i}" style="left:${left}px; top:${top}px; z-index:${s.r}">${cardFace(c, { cost })}</button>`;
    }).join('');
    main = `<div class="stage" style="height:${PH + 4}px"><div class="pyr" data-pw="${PW}" data-ph="${PH}" style="width:${PW}px; height:${PH}px">${slots}</div></div>`;
  }

  let choose = '';
  if (q && q.seat === me) {
    if (q.type === 'disc') choose = v.tokens.map(d => `<button class="disc" data-a="ch" data-v="${d}" title="${DISC[d][0]}">${DI[d]}</button>`).join('') + `<div class="mut sm-t" style="width:100%; text-align:center">Tap ⓘ tokens above to read them first</div>`;
    if (q.type === 'destroy') choose = v.pl[opp].cards.filter(i => CARDS[i].col === q.col).map(i => `<button data-a="ch" data-v="${i}" style="padding:0;border:0;background:none">${cardFace(CARDS[i])}</button>`).join('');
    if (q.type === 'revive') choose = v.discard.map(i => `<button data-a="ch" data-v="${i}" style="padding:0;border:0;background:none">${cardFace(CARDS[i])}</button>`).join('');
    if (q.type === 'start') choose = `<button class="pri" data-a="ch" data-v="${me}">I start</button><button data-a="ch" data-v="${opp}">${esc(pn)} starts</button>`;
    choose = `<div class="choices">${choose}</div>`;
  }

  const end = v.phase === 'end' && v.scores ? `<table class="sc"><tr><th></th><th class="seat${me}">You</th><th class="seat${opp}">${esc(pn)}</th></tr>
    ${[['cards', '🃏 Cards'], ['mons', '🏛️ Monuments'], ['disc', '🧪 Discoveries'], ['mil', '⚔️ Military'], ['coins', '🪙 Coins'], ['guild', '🟪 Guilds'], ['total', '⭐ Total']].map(([k, l]) => `<tr><td>${l}</td><td>${v.scores[me][k]}</td><td>${v.scores[opp][k]}</td></tr>`).join('')}</table>
    ${me === 0 ? '<div class="btnbar"><button class="pri big" data-a="again">👑 Rematch</button></div>' : ''}` : '';

  if (v.phase === 'end') {
    const key = 'tc-end-' + v.why + v.winner;
    if (ui.lastEnd !== key) { ui.lastEnd = key; flash(`<div style="font-size:54px">${v.winner === me ? '👑' : '🏳️'}</div><h2>${v.winner === me ? 'Victory' : 'Defeat'}</h2><div class="mut">${esc(v.why)}</div>`, 3500); }
  } else ui.lastEnd = null;

  if (ui.sel != null && (v.phase !== 'play' || !v.struct[ui.sel] || v.struct[ui.sel].taken)) ui.sel = null;
  ui.args = [root, v, ctx];

  root.innerHTML = `<div class="tc">
  <div class="tc-head">${status(st, cls)}${choose}${end}</div>
  <div class="tc-grid">
    <aside class="tc-opp">${board(v, opp, pn, false)}</aside>
    <section class="tc-mid">
      ${v.phase !== 'draft' ? mil : ''}
      ${v.phase !== 'draft' ? `<div class="discs">${v.tokens.map(d => `<button class="disc" data-a="dsc" data-d="${d}" data-hov="d${d}" title="${DISC[d][0]}">${DI[d]}</button>`).join('')}</div>` : ''}
      ${main}
      ${v.phase === 'play' ? `<div class="tr-row"><span>Your buy prices:</span>${RES.map(r => `<span>${RI[r]} ${v.prices[r]}🪙</span>`).join('')}<span>· discard ${v.sell}🪙</span></div>` : ''}
    </section>
    <aside class="tc-me">${board(v, me, ctx.names[me], true)}</aside>
    <aside class="tc-insp desk">${inspHTML(v, ctx, myTurn)}</aside>
  </div></div>`;

  // fit the card pyramid to its column
  const stage = root.querySelector('.stage'), pyr = root.querySelector('.pyr');
  if (stage && pyr) {
    const sc = Math.min(isDesk() ? 2.2 : 1.25, (stage.clientWidth - 8) / +pyr.dataset.pw);
    pyr.style.transform = `scale(${sc})`; stage.style.height = (+pyr.dataset.ph * sc + 8) + 'px';
  }

  root.onmouseover = e => {
    if (!isDesk() || ui.sel != null) return;
    const el = e.target.closest('[data-hov]'); if (!el) return;
    if (ui.hover === el.dataset.hov) return;
    ui.hover = el.dataset.hov;
    const ins = root.querySelector('.tc-insp'); if (ins) ins.innerHTML = inspHTML(v, ctx, myTurn);
  };

  const doAct = (x, slot, mon) => {
    ui.sel = null; ui.hover = null; closeSheet();
    if (x === 'build') ctx.send({ type: 'build', slot });
    if (x === 'sell') ctx.send({ type: 'sell', slot });
    if (x === 'mon') ctx.send({ type: 'mon', slot, mon });
  };
  delegate(root, {
    pick: el => ctx.send({ type: 'pick', mon: +el.dataset.m }),
    ch: el => ctx.send({ type: 'choose', v: isNaN(+el.dataset.v) ? el.dataset.v : +el.dataset.v }),
    again: () => ctx.send({ type: 'again' }),
    act: el => doAct(el.dataset.x, ui.sel, +el.dataset.m),
    unsel: () => { ui.sel = null; render(root, v, ctx); },
    mon: el => { if (isDesk()) return; const m = MON[+el.dataset.m]; openSheet(`<div class="tc">${monFace(m)}</div><h2 style="margin-top:12px">${m.n}</h2><ul>${effTxt(m.e)}</ul>`); },
    dsc: el => { if (isDesk()) return; const d = el.dataset.d; openSheet(`<div style="text-align:center"><div class="tc"><span class="disc" style="margin:0 auto; width:64px; height:64px; font-size:32px">${DI[d]}</span></div><h2 style="margin-top:10px">${DISC[d][0]}</h2><p>${DISC[d][1]}</p></div>`); },
    card: el => {
      const i = +el.dataset.i;
      if (isDesk()) { ui.sel = ui.sel === i ? null : i; ui.hover = null; return render(root, v, ctx); }
      const s = v.struct[i], c = CARDS[s.id];
      openSheet(`<div class="tc">${cardDetail(v, ctx, myTurn, s, c)}</div>`, sh => {
        sh.querySelectorAll('[data-a=act]').forEach(b => b.onclick = () => doAct(b.dataset.x, s.i, +b.dataset.m));
      });
    },
  });
}

function cardDetail(v, ctx, myTurn, s, c) {
  const me = ctx.seat, P = v.pl[me], can = myTurn && s.free;
  const mons = P.mons.filter(m => !m.built).map(m => { const mc = v.monCosts[m.id]; return `<button data-a="act" data-x="mon" data-m="${m.id}" ${can && mc.total <= P.coins ? '' : 'disabled'}>🏛️ <span class="grow">Raise <b>${MON[m.id].n}</b><br><span class="mut sm-t">${effIcons(MON[m.id].e)}</span></span><b>${mc.total}🪙</b></button>`; }).join('');
  return `${cardFace(c, { big: true })}
    <div style="text-align:center; margin-top:10px"><span class="pill" style="background:${COL[c.col]}; color:#fff; border:0">${COLN[c.col]} · Age ${c.age}</span></div>
    <ul class="efl">${effTxt(c.e)}</ul>
    ${can ? `<div class="acts">
      <button class="pri" data-a="act" data-x="build" ${s.cost.total <= P.coins ? '' : 'disabled'}>🔨 <span class="grow">Build</span><b>${s.cost.chain ? '🔗 free' : s.cost.total ? s.cost.total + '🪙' : 'free'}</b></button>
      <button data-a="act" data-x="sell">💰 <span class="grow">Discard for coins</span><b>+${v.sell}🪙</b></button>
      ${mons}</div>` : `<p class="mut" style="text-align:center">${!s.free ? 'Covered: take the cards on top first.' : v.phase === 'play' ? 'Wait for your turn.' : ''}</p>`}`;
}

function inspHTML(v, ctx, myTurn) {
  const key = ui.sel != null ? 'c' + ui.sel : ui.hover;
  if (key && key[0] === 'c') {
    const s = v.struct[+key.slice(1)];
    if (s && !s.taken && s.id != null) return `<div class="insp-h">${ui.sel != null ? 'Selected card <button class="chip" data-a="unsel">✕</button>' : 'Card preview · click to select'}</div>${cardDetail(v, ctx, myTurn && ui.sel != null, s, CARDS[s.id])}`;
    if (s && !s.taken) return `<div class="insp-h">Face-down card</div><p class="mut">It will be revealed when the cards covering it are taken.</p>`;
  }
  if (key && key[0] === 'm') { const m = MON[+key.slice(1)]; return `<div class="insp-h">Monument</div><div class="bigmon">${monFace(m)}</div><ul class="efl">${effTxt(m.e)}</ul>`; }
  if (key && key[0] === 'd') { const d = key.slice(1); return `<div class="insp-h">Discovery</div><div style="text-align:center"><span class="disc" style="display:inline-grid; width:80px; height:80px; font-size:40px">${DI[d]}</span><h2 style="margin-top:12px">${DISC[d][0]}</h2><p>${DISC[d][1]}</p></div>`; }
  return `<div class="insp-h">Inspector</div>
    <p class="mut" style="font-size:14px">${v.phase === 'draft' ? 'Hover a monument to read it, click to draft it.' : 'Hover any card, monument or discovery to read it. <b>Click a glowing card</b> to select it and choose an action here.'}</p>
    <div class="legendc">${RES.map(r => `<span>${RI[r]} ${RES_N[r]}</span>`).join('')}<span>🪙 Coins</span><span>🛡️ Shield</span><span>⭐ Victory point</span><span>🔗 Free via chain</span><span>⟳ Extra turn</span></div>`;
}
const ui = { lastEnd: null, sel: null, hover: null, args: null };
if (typeof window !== 'undefined') {
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (ui.args && document.querySelector('.tc')) render(...ui.args); }, 150); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sel != null && ui.args) { ui.sel = null; render(...ui.args); } });
}

export function rules() {
  return `<h2>👑 Twin Crowns</h2>
  <p>Two rival cities over 3 ages. Win instantly by ⚔️ military or 🧪 science, or have the most ⭐ after Age III.</p>
  <h3>Start</h3><ul><li>Draft 4 🏛️ monuments each (pick order A · B B · A, then B · A A · B). You start with 6🪙.</li></ul>
  <h3>Your turn</h3><ul>
  <li>Take one <b>glowing</b> card (not covered by others) and either:</li>
  <li>🔨 <b>Build it:</b> pay its cost (left icons).</li>
  <li>💰 <b>Discard it:</b> gain 2🪙 + 1 per 🟨 Trade card you own.</li>
  <li>🏛️ <b>Raise a monument:</b> pay the monument's cost; the card is tucked under it.</li></ul>
  <h3>Paying</h3><ul>
  <li>🟫 Raw and ⬜ Crafted cards produce resources every turn. They are never spent.</li>
  <li>Missing resources are bought from the bank: 2🪙 + 1 per copy your rival produces. 🟨 Trade cards can fix the price at 1🪙.</li>
  <li>🔗 If you own the card with the matching chain, the card is free.</li></ul>
  <h3>Winning</h3><ul>
  <li>⚔️ <b>Military:</b> 🛡️ shields push the marker toward your rival. At 3 and 6 they lose coins. At the end you win.</li>
  <li>🧪 <b>Science:</b> 6 different symbols wins. A matching pair lets you take a 🟢 discovery token.</li>
  <li>⭐ <b>Points:</b> cards, monuments, discoveries, military (2/4/8), 1 per 3🪙, and guilds. A tie goes to more 🟦 Civic points.</li>
  <li>Between ages, the player behind on military picks who starts.</li></ul>`;
}
