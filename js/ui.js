// Small DOM helpers shared by all games.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let tt;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), ms);
}

export function openSheet(html, bind) {
  const s = document.getElementById('sheet');
  s.innerHTML = `<div class="in">${html}<div style="margin-top:14px"><button data-close style="width:100%">Close</button></div></div>`;
  s.hidden = false;
  s.onclick = e => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); };
  if (bind) bind(s);
}
export function closeSheet() {
  const s = document.getElementById('sheet');
  if (s) { s.hidden = true; s.innerHTML = ''; }
}

// Big centered pop-up that disappears on its own (battle results, landings…)
let ft;
export function flash(html, ms = 2200) {
  const fx = document.getElementById('fx'); if (!fx) return;
  fx.innerHTML = `<div class="fxcard">${html}</div>`;
  fx.firstChild.onclick = () => (fx.innerHTML = '');
  clearTimeout(ft); ft = setTimeout(() => (fx.innerHTML = ''), ms);
}

export function delegate(root, handlers) {
  root.onclick = e => {
    const el = e.target.closest('[data-a]');
    if (!el || !root.contains(el) || el.disabled) return;
    const fn = handlers[el.dataset.a];
    if (fn) fn(el, e);
  };
}

const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
// Die face. v=null draws a hidden die (back).
export function dieSVG(v, { size = 44, fill = '#fff', pip = '#111', stroke = 'none', hidden = false } = {}) {
  const pips = hidden || !v ? '' : PIPS[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5" fill="${pip}"/>`).join('');
  const back = hidden ? `<path d="M30 50h40M50 30v40" stroke="${pip}" stroke-width="5" stroke-linecap="round" opacity=".35"/>` : '';
  return `<span class="die"><svg width="${size}" height="${size}" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="20" fill="${fill}" stroke="${stroke}" stroke-width="4"/>${pips}${back}</svg></span>`;
}

export function status(text, cls = '') {
  return `<div class="status ${cls}">${cls === 'turn' ? '<span class="pulse"></span>' : ''}<span>${text}</span></div>`;
}

if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); const fx = document.getElementById('fx'); if (fx) fx.innerHTML = ''; } });
export const isDesk = () => window.matchMedia('(min-width: 900px)').matches;
