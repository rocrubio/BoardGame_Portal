import { Host, Guest, newCode } from './net.js';
import * as sky from './games/sky.js';
import * as ranks from './games/ranks.js';
import * as crowns from './games/crowns.js';
import { esc, toast, closeSheet } from './ui.js';

const GAMES = { [sky.meta.id]: sky, [ranks.meta.id]: ranks, [crowns.meta.id]: crowns };
const app = document.getElementById('app');
const bar = document.getElementById('room-bar');
let session = null;

const getName = () => localStorage.getItem('bgp-name') || '';

function route() {
  if (session) { session.destroy(); session = null; }
  closeSheet();
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('host') && GAMES[p.get('g')]) return hostSession(p.get('host').toUpperCase(), p.get('g'));
  if (p.get('join')) return guestSession(p.get('join').toUpperCase());
  home();
}
window.addEventListener('hashchange', route);

/* ---------------- Home ---------------- */
function home() {
  bar.innerHTML = '';
  const tiles = Object.values(GAMES).map(g => `
    <div class="card game-tile">
      <div class="ico">${g.meta.icon}</div>
      <div class="grow">
        <h2>${g.meta.name}</h2>
        <div class="mut sm-t">${g.meta.blurb}</div>
      </div>
      <button class="pri" data-create="${g.meta.id}">Create</button>
    </div>`).join('');
  app.innerHTML = `
    <div class="stack">
      <div class="card stack">
        <label class="mut sm-t" for="nm">Your name</label>
        <input id="nm" maxlength="20" placeholder="e.g. Alex" value="${esc(getName())}">
      </div>
      <div class="card stack">
        <h2>Join a friend</h2>
        <div class="row">
          <input id="jc" class="grow" maxlength="5" placeholder="ROOM CODE" style="text-transform:uppercase; letter-spacing:.15em; width:auto">
          <button id="jb" class="pri">Join</button>
        </div>
      </div>
      <h3 style="margin-top:20px">Games · 2 players</h3>
      <div class="games">${tiles}</div>
      <p class="mut sm-t">Rooms connect phone to phone directly. Works on any network: share the code or link.</p>
    </div>`;
  const nm = document.getElementById('nm');
  const saveName = () => localStorage.setItem('bgp-name', nm.value.trim());
  nm.oninput = saveName;
  const needName = () => { if (!nm.value.trim()) { nm.focus(); toast('Enter your name first'); return true; } saveName(); return false; };
  app.querySelectorAll('[data-create]').forEach(b => b.onclick = () => {
    if (needName()) return;
    location.hash = `host=${newCode()}&g=${b.dataset.create}`;
  });
  const join = () => {
    const c = document.getElementById('jc').value.trim().toUpperCase();
    if (needName()) return;
    if (c.length !== 5) return toast('Room codes have 5 characters');
    location.hash = `join=${c}`;
  };
  document.getElementById('jb').onclick = join;
  document.getElementById('jc').onkeydown = e => { if (e.key === 'Enter') join(); };
}

/* ---------------- Shared room shell ---------------- */
function shell(code, isHost) {
  app.innerHTML = `
    <div id="pre"></div>
    <div id="board"></div>
    <div class="chat card">
      <div class="row"><h3 class="grow" style="margin:0">Chat</h3><span id="chat-note" class="mut sm-t"></span></div>
      <div class="chat-log" id="chat-log"></div>
      <form class="row" id="chat-f"><input id="chat-i" class="grow" maxlength="200" placeholder="Message" autocomplete="off" style="width:auto"><button>Send</button></form>
    </div>
    <p style="margin-top:16px"><a href="#" class="mut sm-t">← Leave room</a></p>`;
  bar.innerHTML = `<span class="dot" id="dot"></span><span class="code" style="font-size:15px">${code}</span><button class="sm" id="share">Invite</button>`;
  document.getElementById('share').onclick = () => {
    const url = `${location.origin}${location.pathname}#join=${code}`;
    if (navigator.share) navigator.share({ title: 'Join my game', text: `Room ${code}`, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => toast(url));
  };
}
function setDot(state) {
  const d = document.getElementById('dot');
  if (d) d.className = 'dot ' + (state === 'on' ? 'on' : state === 'off' ? 'off' : '');
}
function chatUI(onSend) {
  const f = document.getElementById('chat-f'), i = document.getElementById('chat-i');
  f.onsubmit = e => { e.preventDefault(); const t = i.value.trim(); if (!t || i.disabled) return; onSend(t); i.value = ''; };
}
function addChat(seat, name, text) {
  const log = document.getElementById('chat-log'); if (!log) return;
  const d = document.createElement('div');
  d.innerHTML = `<b class="seat${seat}">${esc(name)}:</b> ${esc(text)}`;
  log.appendChild(d); log.scrollTop = log.scrollHeight;
}
function lockChat(locked, note) {
  const i = document.getElementById('chat-i'); if (!i) return;
  i.disabled = !!locked; i.placeholder = locked ? 'Chat closed' : 'Message';
  document.getElementById('chat-note').textContent = note || '';
}

function renderGame(game, view, seat, names, send, online) {
  const pre = document.getElementById('pre');
  pre.innerHTML = online ? '' : `<div class="banner" style="margin-bottom:12px">${seat === 0 ? 'Waiting for your friend to join…' : 'Connecting to host…'}</div>`;
  const root = document.getElementById('board');
  game.render(root, view, { seat, names, send, online });
  const lock = game.chatLock ? game.chatLock(view) : null;
  lockChat(!!lock, lock || '');
}

/* ---------------- Host ---------------- */
function hostSession(code, gid) {
  const game = GAMES[gid];
  const key = `bgp-room-${code}`;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  let state = saved && saved.g === gid ? saved.state : game.create();
  const names = [getName() || 'Host', saved?.names?.[1] || 'Guest'];
  let online = false;
  shell(code, true);
  document.getElementById('pre').innerHTML = `
    <div class="card stack" id="invite" style="text-align:center; margin-bottom:12px">
      <div class="mut sm-t">Share this code with your friend</div>
      <div class="code">${code}</div>
      <div class="mut sm-t">They open this site and tap Join, or use the Invite button.</div>
    </div>`;

  const persist = () => localStorage.setItem(key, JSON.stringify({ g: gid, state, names, t: Date.now() }));
  const push = () => {
    persist();
    host.send({ t: 'state', g: gid, view: game.view(state, 1), names });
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
  const host = new Host(code, {
    onStatus: s => setDot(s === 'online' ? (online ? 'on' : '') : 'off'),
    onGuest: (on, name) => {
      online = on; setDot(on ? 'on' : '');
      if (on) { names[1] = name; toast(`${name} joined`); } else toast('Your friend disconnected');
      push();
    },
    onMessage: m => {
      if (m.t === 'action') act(1, m.action);
      else if (m.t === 'chat') { const txt = String(m.text).slice(0, 200); if (game.chatLock && game.chatLock(state)) return; addChat(1, names[1], txt); host.send({ t: 'chat', seat: 1, text: txt }); }
    },
    onError: msg => toast(msg),
  });
  chatUI(text => { addChat(0, names[0], text); host.send({ t: 'chat', seat: 0, text }); });
  session = { destroy: () => host.destroy() };
  renderGame(game, game.view(state, 0), 0, names, a => act(0, a), false);
}

/* ---------------- Guest ---------------- */
function guestSession(code) {
  shell(code, false);
  let game = null, view = null, names = ['Host', 'You'], online = false;
  if (!getName()) {
    const n = prompt('Your name?') || 'Guest';
    localStorage.setItem('bgp-name', n.trim().slice(0, 20));
  }
  document.getElementById('pre').innerHTML = `<div class="banner">Connecting to room ${code}…</div>`;
  const guest = new Guest(code, getName(), {
    onStatus: s => {
      online = s === 'online'; setDot(online ? 'on' : 'off');
      if (s === 'nohost') document.getElementById('pre').innerHTML = `<div class="banner">Room ${code} not found yet. Retrying… (the host must keep the game open)</div>`;
      if (game && view) renderGame(game, view, 1, names, send, online);
    },
    onMessage: m => {
      if (m.t === 'state') {
        game = GAMES[m.g]; view = m.view; names = m.names;
        if (game) renderGame(game, view, 1, names, send, online);
      } else if (m.t === 'chat') {
        if (m.seat === 0) addChat(0, names[0], m.text); else addChat(1, names[1], m.text);
      } else if (m.t === 'err') toast(m.msg);
      else if (m.t === 'full') { toast('That room already has two players'); location.hash = ''; }
    },
    onError: msg => toast(msg),
  });
  const send = action => { if (!guest.send({ t: 'action', action })) toast('Not connected'); };
  chatUI(text => { if (guest.send({ t: 'chat', text })) {} else toast('Not connected'); });
  session = { destroy: () => guest.destroy() };
}

try { route(); } catch (e) { app.innerHTML = `<div class="banner lose">${esc(e.message)}</div>`; }
