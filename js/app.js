import { Host, Guest, newCode } from './net.js?v=5';
import * as sky from './games/sky.js?v=5';
import * as ranks from './games/ranks.js?v=5';
import * as crowns from './games/crowns.js?v=5';
import { esc, toast, openSheet, closeSheet } from './ui.js?v=5';

const GAMES = { [sky.meta.id]: sky, [ranks.meta.id]: ranks, [crowns.meta.id]: crowns };
const app = document.getElementById('app');
const bar = document.getElementById('room-bar');
let session = null;
const getName = () => localStorage.getItem('bgp-name') || '';

function route() {
  if (session) { session.destroy(); session = null; }
  closeSheet();
  document.body.dataset.game = '';
  const p = new URLSearchParams(location.hash.slice(1));
  try {
    if (p.get('host') && GAMES[p.get('g')]) return hostSession(p.get('host').toUpperCase(), p.get('g'));
    if (p.get('join')) return guestSession(p.get('join').toUpperCase());
  } catch (e) { app.innerHTML = `<div class="banner lose">${esc(e.message)}</div>`; return; }
  home();
}
window.addEventListener('hashchange', route);

/* ---------------- Home ---------------- */
function home() {
  bar.innerHTML = '';
  const tiles = Object.values(GAMES).map(g => `
    <button class="tile" data-create="${g.meta.id}" style="--tc:${g.meta.color}">
      <div class="tile-art">${g.meta.art}</div>
      <div class="tile-txt"><b>${g.meta.name}</b><span>${g.meta.blurb}</span></div>
      <span class="tile-go">Create ›</span>
    </button>`).join('');
  app.innerHTML = `<div class="home">
    <section class="hero">
      <h1>Play together,<br>anywhere.</h1>
      <p class="mut">Two computers (or phones), one room code. Works on any network.</p>
    </section>
    <div class="stack">
      <div class="ctl">
        <div class="namebox"><span>👤</span><input id="nm" maxlength="20" placeholder="Your name" value="${esc(getName())}"></div>
        <div class="joinbox">
          <input id="jc" maxlength="5" placeholder="ROOM CODE" autocapitalize="characters" autocomplete="off">
          <button id="jb" class="pri">Join room</button>
        </div>
      </div>
      <div class="games">${tiles}</div>
    </div></div>`;
  const nm = document.getElementById('nm');
  const saveName = () => localStorage.setItem('bgp-name', nm.value.trim());
  nm.oninput = saveName;
  const needName = () => { if (!nm.value.trim()) { nm.focus(); toast('Enter your name first'); return true; } saveName(); return false; };
  app.querySelectorAll('[data-create]').forEach(b => b.onclick = () => { if (!needName()) location.hash = `host=${newCode()}&g=${b.dataset.create}`; });
  const join = () => {
    const c = document.getElementById('jc').value.trim().toUpperCase();
    if (needName()) return;
    if (c.length !== 5) return toast('Room codes have 5 characters');
    location.hash = `join=${c}`;
  };
  document.getElementById('jb').onclick = join;
  document.getElementById('jc').onkeydown = e => { if (e.key === 'Enter') join(); };
}

/* ---------------- Room shell ---------------- */
let chatLog = [], unread = 0, chatLocked = null, chatSend = null;
function shell(code, game) {
  chatLog = []; unread = 0; chatLocked = null;
  document.body.dataset.game = game ? game.meta.id : '';
  app.innerHTML = `<div id="pre"></div><div id="board"></div>`;
  bar.innerHTML = `
    <span class="dot" id="dot"></span>
    <button class="chip" id="share" title="Invite">${code} ⤴</button>
    <button class="chip ico" id="rules" title="How to play">?</button>
    <button class="chip ico" id="chat" title="Chat">💬<i id="unread" hidden></i></button>
    <a class="chip ico" href="#" title="Leave">✕</a>`;
  document.getElementById('share').onclick = () => {
    const url = `${location.origin}${location.pathname}#join=${code}`;
    if (navigator.share) navigator.share({ title: 'Join my game', text: `Join my game. Room ${code}`, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast('Invite link copied'), () => toast(url));
  };
  document.getElementById('chat').onclick = openChat;
  document.getElementById('rules').onclick = () => { const g = session?.game(); if (g) openSheet(`<div class="rules">${g.rules()}</div>`); };
}
function setDot(state) { const d = document.getElementById('dot'); if (d) d.className = 'dot ' + state; }
function openChat() {
  unread = 0; badge();
  openSheet(`<h2>Chat</h2><div class="chat-log" id="chat-log">${chatLog.map(chatLine).join('') || '<div class="mut">No messages yet</div>'}</div>
    <form class="row" id="chat-f" style="margin-top:10px"><input id="chat-i" class="grow" maxlength="200" autocomplete="off" style="width:auto" ${chatLocked ? 'disabled placeholder="' + esc(chatLocked) + '"' : 'placeholder="Message"'}><button class="pri" ${chatLocked ? 'disabled' : ''}>Send</button></form>`, s => {
    const log = s.querySelector('#chat-log'); log.scrollTop = log.scrollHeight;
    s.querySelector('#chat-f').onsubmit = e => { e.preventDefault(); const i = s.querySelector('#chat-i'); const t = i.value.trim(); if (t && chatSend) { chatSend(t); i.value = ''; } };
    if (!chatLocked) s.querySelector('#chat-i').focus();
  });
}
const chatLine = c => `<div><b class="seat${c.seat}">${esc(c.name)}</b> ${esc(c.text)}</div>`;
function addChat(seat, name, text, mine) {
  chatLog.push({ seat, name, text });
  const log = document.getElementById('chat-log');
  if (log) { log.insertAdjacentHTML('beforeend', chatLine({ seat, name, text })); log.scrollTop = log.scrollHeight; }
  else if (!mine) { unread++; badge(); toast(`💬 ${name}: ${text}`); }
}
function badge() { const u = document.getElementById('unread'); if (u) { u.hidden = !unread; u.textContent = unread; } }

function renderGame(game, view, seat, names, send, online) {
  const pre = document.getElementById('pre');
  if (pre) pre.innerHTML = online ? '' : `<div class="waiting">${seat === 0 ? `<b>Waiting for your friend</b><span>Share the code <b class="code">${session?.code}</b> with the ⤴ button</span>` : '<b>Connecting…</b><span>Looking for the host’s room</span>'}</div>`;
  const root = document.getElementById('board');
  game.render(root, view, { seat, names, send, online });
  chatLocked = game.chatLock ? game.chatLock(view) : null;
}

/* ---------------- Host ---------------- */
function hostSession(code, gid) {
  const game = GAMES[gid];
  const key = `bgp-room-${code}`;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  let state = saved && saved.g === gid ? saved.state : game.create();
  let rev = saved?.rev || 0;
  const names = [getName() || 'Host', saved?.names?.[1] || 'Friend'];
  let online = false;
  shell(code, game);
  const persist = () => localStorage.setItem(key, JSON.stringify({ g: gid, state, names, rev, t: Date.now() }));
  const push = () => {
    rev++; persist();
    host.send({ t: 'state', g: gid, rev, view: game.view(state, 1), names });
    renderGame(game, game.view(state, 0), 0, names, a => act(0, a), online);
  };
  const act = (seat, action) => {
    try {
      if (action && action.type === '__restart') state = game.create(state);
      else { const next = structuredClone(state); game.apply(next, seat, action); state = next; }
      push();
    } catch (e) {
      if (seat === 0) toast(e.message); else host.send({ t: 'err', msg: e.message });
    }
  };
  let alive = true;
  const host = new Host(code, {
    onStatus: s => alive && setDot(s === 'online' ? (online ? 'on' : 'wait') : 'off'),
    onGuest: (on, name) => {
      if (!alive) return;
      online = on; setDot(on ? 'on' : 'wait');
      if (name) names[1] = name;
      toast(on ? `${names[1]} is here` : `${names[1]} lost connection`);
      push();
    },
    onHello: (name, changed) => {
      if (!alive) return;
      names[1] = name;
      if (changed) toast(`${name} joined`);
      push();
    },
    onMessage: m => {
      if (!alive) return;
      if (m.t === 'action') act(1, m.action);
      else if (m.t === 'chat') {
        if (game.chatLock && game.chatLock(state)) return;
        const txt = String(m.text).slice(0, 200);
        addChat(1, names[1], txt); host.send({ t: 'chat', seat: 1, text: txt });
      }
    },
  });
  chatSend = text => { addChat(0, names[0], text, true); host.send({ t: 'chat', seat: 0, text }); };
  session = { code, game: () => game, destroy: () => { alive = false; host.destroy(); } };
  push();
}

/* ---------------- Guest ---------------- */
function guestSession(code) {
  if (!getName()) localStorage.setItem('bgp-name', (prompt('Your name?') || 'Friend').trim().slice(0, 20));
  shell(code, null);
  let game = null, view = null, names = ['Host', getName()], online = false;
  document.getElementById('pre').innerHTML = `<div class="waiting"><b>Connecting…</b><span>Room ${code}</span></div>`;
  const draw = () => { if (game && view) renderGame(game, view, 1, names, send, online); };
  let alive = true;
  const guest = new Guest(code, getName(), {
    onStatus: s => {
      if (!alive) return;
      online = s === 'online'; setDot(online ? 'on' : s === 'nohost' ? 'wait' : 'off');
      if (!view) document.getElementById('pre').innerHTML = `<div class="waiting"><b>${s === 'offline' ? 'Connecting…' : s === 'nohost' ? 'Waiting for host' : 'Connected'}</b><span>Room ${code}${s === 'nohost' ? ' · the host must have the game open' : ''}</span></div>`;
      else draw();
    },
    onMessage: m => {
      if (!alive) return;
      if (m.t === 'state') {
        game = GAMES[m.g]; view = m.view; names = m.names;
        document.body.dataset.game = m.g;
        draw();
      } else if (m.t === 'chat') {
        if (m.seat === 1) return; // our own echo is added locally
        addChat(0, names[0], m.text);
      } else if (m.t === 'err') toast(m.msg);
      else if (m.t === 'full') { toast('That room already has two players'); location.hash = ''; }
    },
  });
  const send = action => { if (!guest.send({ t: 'action', action })) toast('Not connected, retrying…'); };
  chatSend = text => { if (guest.send({ t: 'chat', text })) addChat(1, names[1], text, true); else toast('Not connected'); };
  session = { code, game: () => game, destroy: () => { alive = false; guest.destroy(); } };
}

route();
