// TWIN CROWNS — original 2-player card-drafting civilization duel.
// Take cards from a shared layout over 3 ages. Win by military, by science, or on points.
import { esc, delegate, rulesBox, openSheet, closeSheet } from '../ui.js';

export const meta = { id: 'crowns', name: 'Twin Crowns', icon: '♛', blurb: 'Draft cards over 3 ages, raise monuments. Win by army, science or glory.' };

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
const COL = { brown: '#8b5a2b', grey: '#8a8a8a', blue: '#2f6fdb', green: '#2e9e5b', yellow: '#d39a12', red: '#d0403a', purple: '#7d4cc2' };
const COLN = { brown: 'Raw', grey: 'Crafted', blue: 'Civic', green: 'Science', yellow: 'Trade', red: 'Military', purple: 'Guild' };
const costTxt = c => { const s = RES.map(r => r.toUpperCase().repeat(c.r[r])).join(''); return (c.coins ? `${c.coins}$ ` : '') + s || 'free'; };
function effTxt(e) {
  const t = [];
  if (e.p) t.push(`Produces ${[...e.p].map(r => RES_N[r]).join(' + ')}`);
  if (e.any) t.push(`Produces one of ${[...e.any].map(r => RES_N[r]).join('/')} each turn`);
  if (e.tr) t.push(`Buy ${[...e.tr].map(r => RES_N[r]).join('/')} for 1 coin`);
  if (e.sci) t.push(`Science ${SYM[e.sci]} ${e.sci}`);
  if (e.sh) t.push(`${e.sh} shield${e.sh > 1 ? 's' : ''}`);
  if (e.$) t.push(`+${e.$} coins`);
  if (e.per) t.push(`+${e.per.$} coin per ${COLN[e.per.col]} card you own`);
  if (e.guild) t.push({ mon: '2 VP per monument in the city with most', coins: '1 VP per 3 coins in the richest city', raw: 'Coin now + 1 VP per Raw/Crafted card in the city with most' }[e.guild] || `Coin now + 1 VP per ${COLN[e.guild]} card in the city with most`);
  if (e.oppLose) t.push(`Rival loses ${e.oppLose} coins`);
  if (e.destroy) t.push(`Destroy a rival ${COLN[e.destroy]} card`);
  if (e.revive) t.push('Build a discarded card for free');
  if (e.again) t.push('Take another turn');
  if (e.vp) t.push(`${e.vp} VP`);
  if (e.fr) t.push(`Free if you own the “${e.fr}” chain`);
  if (e.ch) t.push(`Gives chain “${e.ch}”`);
  return t.join(' · ');
}
const ui = { tab: 0 };

function playerPanel(v, s, name, me) {
  const P = v.pl[s], fx = fixedProd(P), ch = choices(P);
  const counts = Object.keys(COL).map(k => { const n = cnt(P, k); return n ? `<span class="cc" style="background:${COL[k]}">${n}</span>` : ''; }).join('');
  return `<div class="pp ${me ? 'me' : ''}">
    <div class="row"><b class="seat${s} grow">${esc(name)}${me ? ' (you)' : ''}</b><span>🪙 <b>${P.coins}</b></span><span class="mut">VP≈${v.live[s].total}</span></div>
    <div class="row sm-t">${RES.map(r => `<span class="rs r-${r}">${r.toUpperCase()}${fx[r]}</span>`).join('')}${ch.map(x => `<span class="rs">${x.toUpperCase().split('').join('/')}</span>`).join('')}</div>
    <div class="row sm-t">${counts}<span class="grow"></span>${Object.entries(P.sci).map(([k, n]) => `<span title="${k}">${SYM[k]}${n > 1 ? '²' : ''}</span>`).join('')}${P.disc.includes('charter') ? SYM.charter : ''}</div>
    <div class="sm-t mut">${P.mons.map(m => `<span class="${m.built ? '' : 'unb'}" data-a="mon" data-m="${m.id}">${m.built ? '▲' : '△'} ${MON[m.id].n}</span>`).join(' · ')}${P.disc.length ? ' · ' + P.disc.map(d => `<b data-a="dsc" data-d="${d}">${DISC[d][0]}</b>`).join(', ') : ''}</div>
  </div>`;
}

export function render(root, v, ctx) {
  const me = ctx.seat, opp = 1 - me, pn = ctx.names[opp];
  const q = v.q[0];
  const myTurn = v.phase === 'play' && !q && v.turn === me;
  let status;
  if (v.phase === 'draft') status = v.draft.order[v.draft.step] === me ? 'Draft: pick a monument.' : `${esc(pn)} is picking a monument…`;
  else if (v.phase === 'end') status = (v.winner === me ? 'You win! ' : 'You lose. ') + esc(v.why);
  else if (q) status = q.seat === me ? ({ disc: 'Choose a discovery.', destroy: 'Choose a rival card to destroy.', revive: 'Choose a discarded card to build.', start: `Choose who starts Age ${v.age + 1}.` })[q.type] : `${esc(pn)} is deciding…`;
  else status = myTurn ? `Age ${v.age}: your turn. Tap a highlighted card.` : `Age ${v.age}: ${esc(pn)}'s turn…`;
  const bcls = v.phase === 'end' ? (v.winner === me ? 'win' : 'lose') : (myTurn || q?.seat === me || (v.phase === 'draft' && v.draft.order[v.draft.step] === me)) ? 'turn' : '';

  // military track: positive favours seat 0; show from my perspective (my side left)
  const cells = []; for (let k = -MIL_WIN; k <= MIL_WIN; k++) cells.push(k);
  const pawn = me === 0 ? v.mil : -v.mil;
  const mil = `<div class="mil">${cells.map(k => `<span class="mc ${k === pawn ? 'on' : ''} ${Math.abs(k) === 3 || Math.abs(k) === 6 ? 'lt' : ''} ${Math.abs(k) === MIL_WIN ? 'end' : ''}"></span>`).join('')}</div>
    <div class="row sm-t mut" style="justify-content:space-between"><span>◀ your capital</span><span>⚔ military</span><span>${esc(pn)}'s capital ▶</span></div>`;

  let main = '';
  if (v.phase === 'draft') {
    main = `<div class="gridlist" style="margin-top:12px">${v.draft.pool.map(id => `<button class="mcard" data-a="pick" data-m="${id}" ${v.draft.order[v.draft.step] === me ? '' : 'disabled'}><b>${MON[id].n}</b><div class="sm-t mut">${costTxt(MON[id].cost)}</div><div class="sm-t">${effTxt(MON[id].e)}</div></button>`).join('')}</div>`;
  } else {
    const W = 54, H = 64, DY = 30;
    const maxN = Math.max(...ROWS[v.age]);
    const rows = ROWS[v.age].length;
    main = `<div class="stw"><div class="st" style="width:${maxN * (W + 4)}px; height:${(rows - 1) * DY + H}px">${v.struct.map(s => {
      if (s.taken) return '';
      const left = (s.x + (maxN - 1) / 2) * (W + 4);
      if (!s.up) return `<div class="cd dn" style="left:${left}px; top:${s.r * DY}px; z-index:${s.r}">${['I', 'II', 'III'][v.age - 1]}</div>`;
      const c = CARDS[s.id]; const aff = s.cost && s.cost.total <= v.pl[me].coins;
      return `<button class="cd ${s.free ? 'fr' : ''}" data-a="card" data-i="${s.i}" style="left:${left}px; top:${s.r * DY}px; z-index:${s.r}; border-top:6px solid ${COL[c.col]}">
        <span class="cn">${esc(c.n)}</span>${s.free ? `<span class="ck ${aff ? '' : 'no'}">${s.cost.chain ? '⛓' : s.cost.total + '$'}</span>` : ''}</button>`;
    }).join('')}</div></div>`;
  }

  let choose = '';
  if (q && q.seat === me) {
    if (q.type === 'disc') choose = v.tokens.map(d => `<button data-a="ch" data-v="${d}"><b>${DISC[d][0]}</b><div class="sm-t mut">${DISC[d][1]}</div></button>`).join('');
    if (q.type === 'destroy') choose = v.pl[opp].cards.filter(i => CARDS[i].col === q.col).map(i => `<button data-a="ch" data-v="${i}">${CARDS[i].n}</button>`).join('');
    if (q.type === 'revive') choose = v.discard.map(i => `<button data-a="ch" data-v="${i}" style="border-left:5px solid ${COL[CARDS[i].col]}">${CARDS[i].n}<div class="sm-t mut">${effTxt(CARDS[i].e)}</div></button>`).join('');
    if (q.type === 'start') choose = `<button data-a="ch" data-v="${me}">I start</button><button data-a="ch" data-v="${opp}">${esc(pn)} starts</button>`;
    choose = `<div class="gridlist" style="margin-top:10px">${choose}</div>`;
  }

  const end = v.phase === 'end' && v.scores ? `<table class="sc"><tr><th></th><th class="seat${me}">You</th><th class="seat${opp}">${esc(pn)}</th></tr>
    ${['cards', 'mons', 'disc', 'mil', 'coins', 'guild', 'total'].map(k => `<tr><td>${{ cards: 'Cards', mons: 'Monuments', disc: 'Discoveries', mil: 'Military', coins: 'Coins', guild: 'Guilds', total: '<b>Total</b>' }[k]}</td><td>${v.scores[me][k]}</td><td>${v.scores[opp][k]}</td></tr>`).join('')}</table>
    ${me === 0 ? '<button class="pri" data-a="again" style="width:100%; margin-top:8px">Rematch</button>' : ''}` : '';

  root.innerHTML = `
  <style>
    .pp{border:1px solid var(--line); border-radius:8px; padding:8px; background:var(--card); margin-top:8px}
    .pp .row{gap:6px; margin-top:3px}
    .rs{border:1px solid var(--line); border-radius:4px; padding:0 4px; font-family:ui-monospace,monospace; font-size:11px}
    .cc{color:#fff; border-radius:4px; padding:0 5px; font-size:11px}
    .unb{opacity:.7} [data-a=mon],[data-a=dsc]{cursor:pointer}
    .mil{display:flex; gap:2px; margin-top:10px} .mc{flex:1; height:12px; background:var(--line); border-radius:2px}
    .mc.lt{background:color-mix(in srgb,var(--warn) 45%,var(--line))} .mc.end{background:color-mix(in srgb,var(--bad) 45%,var(--line))} .mc.on{background:var(--fg)}
    .stw{overflow-x:auto; margin-top:12px; padding-bottom:4px} .st{position:relative; margin:0 auto}
    .cd{position:absolute; width:54px; height:64px; padding:3px; border-radius:6px; font-size:9.5px; line-height:1.15; text-align:left; display:flex; flex-direction:column; justify-content:space-between; background:var(--card); box-shadow:0 1px 2px rgba(0,0,0,.15)}
    .cd.dn{background:repeating-linear-gradient(45deg,var(--line) 0 4px,var(--card) 4px 8px); display:grid; place-items:center; color:var(--mut); font-weight:600; border:1px solid var(--line)}
    .cd:not(.fr){opacity:.75} .cd.fr{outline:2px solid var(--fg)}
    .ck{font-weight:700; font-size:11px; align-self:flex-end} .ck.no{color:var(--bad)}
    .mcard{text-align:left}
    .sc{width:100%; border-collapse:collapse; margin-top:12px} .sc td,.sc th{padding:4px; border-bottom:1px solid var(--line); text-align:right} .sc td:first-child{text-align:left}
    .disc{display:flex; gap:6px; flex-wrap:wrap; margin-top:8px}
  </style>
  <div class="banner ${bcls}">${status}</div>
  ${choose}${end}
  ${playerPanel(v, opp, pn, false)}
  ${mil}
  ${v.phase !== 'draft' ? `<div class="disc">${v.tokens.map(d => `<span class="pill" data-a="dsc" data-d="${d}">${DISC[d][0]}</span>`).join('')}</div>` : ''}
  ${main}
  ${playerPanel(v, me, ctx.names[me], true)}
  <div class="sm-t mut" style="margin-top:6px">Buy prices for you: ${RES.map(r => `${r.toUpperCase()} ${v.prices[r]}`).join(' · ')} · Discard = ${v.sell} coins</div>
  <div class="mut sm-t" style="margin-top:8px">${v.log.map(esc).join('<br>')}</div>
  ${rulesBox(`<ul>
    <li><b>Start:</b> draft 4 monuments each (picks go A, B, B, A, then B, A, A, B). You start with 6 coins.</li>
    <li><b>3 ages:</b> cards are laid out in overlapping rows. On your turn take one card that isn't covered (outlined) and either <b>build</b> it (pay its cost), <b>discard</b> it for 2 coins + 1 per Trade card you own, or use it to <b>raise one of your monuments</b>.</li>
    <li><b>Costs:</b> your Raw/Crafted cards produce resources each turn (they are never used up). Buy missing ones for 2 coins + 1 per copy your rival produces. Trade cards can fix the price at 1. If you own the card that gives a chain tag, the matching card is free.</li>
    <li><b>Military:</b> shields push the marker toward your rival's capital. Passing marks 3 and 6 makes them lose coins. Reaching the end wins instantly.</li>
    <li><b>Science:</b> collect 6 different symbols to win instantly. Getting a second copy of a symbol lets you take a discovery.</li>
    <li>After an age, the player behind on military chooses who starts the next one.</li>
    <li><b>Otherwise</b> after Age III the most VP wins: cards + monuments + discoveries + military (2/4/8) + 1 per 3 coins + guilds. Ties go to whoever has more Civic VP.</li></ul>`)}`;

  delegate(root, {
    pick: el => ctx.send({ type: 'pick', mon: +el.dataset.m }),
    ch: el => ctx.send({ type: 'choose', v: isNaN(+el.dataset.v) ? el.dataset.v : +el.dataset.v }),
    again: () => ctx.send({ type: 'again' }),
    mon: el => { const m = MON[+el.dataset.m]; openSheet(`<h2>${m.n}</h2><div class="mut">Monument · cost ${costTxt(m.cost)}</div><p>${effTxt(m.e)}</p>`); },
    dsc: el => { const d = DISC[el.dataset.d]; openSheet(`<h2>${d[0]}</h2><p>${d[1]}</p>`); },
    card: el => {
      const s = v.struct[+el.dataset.i], c = CARDS[s.id];
      const can = myTurn && s.free;
      const P = v.pl[me];
      const mons = P.mons.filter(m => !m.built).map(m => { const mc = v.monCosts[m.id]; return `<button data-x="mon" data-m="${m.id}" ${can && mc.total <= P.coins ? '' : 'disabled'}>Raise ${MON[m.id].n}: ${mc.total} coins<div class="sm-t mut">${effTxt(MON[m.id].e)}</div></button>`; }).join('');
      openSheet(`<div style="border-left:6px solid ${COL[c.col]}; padding-left:10px"><h2>${c.n}</h2><div class="mut sm-t">${COLN[c.col]} · Age ${c.age} · cost ${costTxt(c.cost)}</div><p>${effTxt(c.e)}</p></div>
        ${can ? `<div class="stack">
          <button class="pri" data-x="build" ${s.cost.total <= P.coins ? '' : 'disabled'} style="width:100%">Build: ${s.cost.chain ? 'free (chain)' : s.cost.total + ' coins'}${s.cost.trade ? ` (${s.cost.trade} for trade)` : ''}</button>
          <button data-x="sell" style="width:100%">Discard for ${v.sell} coins</button>
          ${mons}</div>` : `<p class="mut sm-t">${s.free ? 'Not your turn.' : 'Covered: take the cards on top first.'}</p>`}`, sh => {
        sh.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
          const x = b.dataset.x; closeSheet();
          if (x === 'build') ctx.send({ type: 'build', slot: s.i });
          if (x === 'sell') ctx.send({ type: 'sell', slot: s.i });
          if (x === 'mon') ctx.send({ type: 'mon', slot: s.i, mon: +b.dataset.m });
        });
      });
    },
  });
}
