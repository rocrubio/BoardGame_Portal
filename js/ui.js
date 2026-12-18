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

// Event delegation: elements with data-a="name" call handlers[name](el, event)
export function delegate(root, handlers) {
  root.onclick = e => {
    const el = e.target.closest('[data-a]');
    if (!el || !root.contains(el) || el.disabled) return;
    const fn = handlers[el.dataset.a];
    if (fn) fn(el, e);
  };
}

export function rulesBox(html) {
  return `<details class="card rules" style="margin-top:12px"><summary>How to play</summary>${html}</details>`;
}
