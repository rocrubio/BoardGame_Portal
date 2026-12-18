// Peer-to-peer rooms over WebRTC (PeerJS public broker for the handshake only).
// The host's browser holds the authoritative game state; the guest sends actions.
const PREFIX = 'bgportal-v1-';
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ALPH[Math.floor(Math.random() * ALPH.length)];
  return s;
}

export function clientId() {
  let id = localStorage.getItem('bgp-client');
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    localStorage.setItem('bgp-client', id);
  }
  return id;
}

function peerOk() {
  if (typeof Peer === 'undefined') throw new Error('Could not load the connection library. Check your internet connection.');
}

export class Host {
  constructor(code, h) {
    peerOk();
    this.code = code; this.h = h; this.conn = null; this.tries = 0; this.dead = false;
    this.open();
  }
  open() {
    if (this.dead) return;
    const peer = this.peer = new Peer(PREFIX + this.code, { debug: 0 });
    peer.on('open', () => { this.tries = 0; this.h.onStatus('online'); });
    peer.on('connection', conn => {
      conn.on('data', msg => this.onData(conn, msg));
      conn.on('close', () => { if (conn === this.conn) { this.conn = null; this.h.onGuest(false); } });
      conn.on('error', () => {});
    });
    peer.on('disconnected', () => {
      this.h.onStatus('offline');
      setTimeout(() => { if (!this.dead && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch {} }, 2000);
    });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') {
        // Our old id is still registered (e.g. after a reload). Wait and retry.
        this.h.onStatus('claiming');
        peer.destroy();
        if (++this.tries > 20) { this.h.onError('This room code is in use on another device.'); return; }
        setTimeout(() => this.open(), 3000);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        this.h.onStatus('offline');
      } else if (err.type === 'browser-incompatible') {
        this.h.onError('This browser does not support WebRTC.');
      }
    });
  }
  onData(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') {
      if (this.conn && this.conn !== conn && this.conn.open && this.guestId !== msg.clientId) {
        conn.send({ t: 'full' });
        setTimeout(() => conn.close(), 400);
        return;
      }
      if (this.conn && this.conn !== conn) try { this.conn.close(); } catch {}
      this.conn = conn; this.guestId = msg.clientId;
      this.h.onGuest(true, String(msg.name || 'Guest').slice(0, 20));
      return;
    }
    if (conn !== this.conn) return;
    this.h.onMessage(msg);
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  get guestOnline() { return !!(this.conn && this.conn.open); }
  destroy() { this.dead = true; try { this.peer.destroy(); } catch {} }
}

export class Guest {
  constructor(code, name, h) {
    peerOk();
    this.code = code; this.name = name; this.h = h; this.dead = false; this.conn = null;
    this.peer = new Peer({ debug: 0 });
    this.peer.on('open', () => this.connect());
    this.peer.on('disconnected', () => { this.h.onStatus('offline'); this.retry(); });
    this.peer.on('error', err => {
      if (err.type === 'peer-unavailable') { this.h.onStatus('nohost'); this.retry(); }
      else if (err.type === 'browser-incompatible') this.h.onError('This browser does not support WebRTC.');
      else { this.h.onStatus('offline'); this.retry(); }
    });
    this.onVis = () => { if (document.visibilityState === 'visible' && !(this.conn && this.conn.open)) this.retry(10); };
    document.addEventListener('visibilitychange', this.onVis);
  }
  connect() {
    if (this.dead) return;
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true });
    this.conn = conn;
    const timer = setTimeout(() => { if (!conn.open && conn === this.conn) { try { conn.close(); } catch {} this.retry(); } }, 9000);
    conn.on('open', () => {
      clearTimeout(timer);
      conn.send({ t: 'hello', clientId: clientId(), name: this.name });
      this.h.onStatus('online');
    });
    conn.on('data', m => this.h.onMessage(m));
    conn.on('close', () => { if (conn === this.conn && !this.dead) { this.h.onStatus('offline'); this.retry(); } });
    conn.on('error', () => {});
  }
  retry(ms = 2500) {
    if (this.dead) return;
    clearTimeout(this.rt);
    this.rt = setTimeout(() => {
      if (this.dead) return;
      if (this.peer.destroyed) return;
      if (this.peer.disconnected) { try { this.peer.reconnect(); } catch {} this.retry(); return; }
      this.connect();
    }, ms);
  }
  send(msg) { if (this.conn && this.conn.open) { this.conn.send(msg); return true; } return false; }
  destroy() { this.dead = true; clearTimeout(this.rt); document.removeEventListener('visibilitychange', this.onVis); try { this.peer.destroy(); } catch {} }
}
