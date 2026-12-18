// Rooms over public MQTT relays (secure WebSockets), so it works on any network:
// wifi, mobile data, different countries. We connect to two brokers at once and
// de-duplicate, so if one relay is down the other carries the game.
// Presence uses heartbeats (not MQTT "last will"), which tolerates phones that
// briefly sleep or switch networks. The host's browser keeps the game state.
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BEAT = 4000, ALIVE = 15000, STALE = 90000;
const base = code => `bgportal/v2/${code}`;

export function newCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ALPH[Math.floor(Math.random() * ALPH.length)];
  return s;
}
// Per-tab id so two tabs on one computer act as two players (handy for testing).
export function clientId() {
  let id = sessionStorage.getItem('bgp-client');
  if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('bgp-client', id); }
  return id;
}
const mid = () => Math.random().toString(36).slice(2, 10);

class Relay {
  constructor(subs, onMsg, onConnect, onStatus) {
    if (typeof mqtt === 'undefined') throw new Error('Could not load the connection library. Check your internet.');
    this.seen = new Map(); this.up = new Set();
    this.clients = BROKERS.map((url, i) => {
      const c = mqtt.connect(url, { clientId: 'bgp_' + mid() + mid(), keepalive: 30, reconnectPeriod: 2000, connectTimeout: 10000, clean: true });
      c.on('connect', () => { this.up.add(i); c.subscribe(subs, { qos: 1 }); onStatus(); onConnect(); });
      c.on('close', () => { this.up.delete(i); onStatus(); });
      c.on('offline', () => { this.up.delete(i); onStatus(); });
      c.on('error', () => {});
      c.on('message', (topic, buf) => {
        let m; try { m = buf.length ? JSON.parse(buf.toString()) : null; } catch { return; }
        if (m && m.mid) { if (this.seen.has(m.mid)) return; this.seen.set(m.mid, 1); if (this.seen.size > 800) this.seen.delete(this.seen.keys().next().value); }
        onMsg(topic, m);
      });
      return c;
    });
    this.onVis = () => { if (document.visibilityState === 'visible') this.clients.forEach(c => { if (!c.connected) c.reconnect(); }); onConnect(); };
    document.addEventListener('visibilitychange', this.onVis);
  }
  get online() { return this.up.size > 0; }
  pub(topic, obj, retain = false) {
    const payload = obj == null ? '' : JSON.stringify({ ...obj, mid: mid() });
    this.clients.forEach(c => { if (c.connected) c.publish(topic, payload, { qos: 1, retain }); });
  }
  end() { document.removeEventListener('visibilitychange', this.onVis); this.clients.forEach(c => c.end(true)); }
}

// Tracks whether the other side is alive from heartbeats.
class Presence {
  constructor(onChange) { this.last = 0; this.on = false; this.onChange = onChange; this.iv = setInterval(() => this.check(), 2000); }
  beat(m) {
    if (m && m.t && Date.now() - m.t > STALE) return; // old retained heartbeat
    if (m && m.on === 0) { this.last = 0; return this.check(); }
    this.last = Date.now(); this.check();
  }
  check() { const on = Date.now() - this.last < ALIVE; if (on !== this.on) { this.on = on; this.onChange(on); } }
  stop() { clearInterval(this.iv); }
}

export class Host {
  constructor(code, h) {
    this.code = code; this.h = h; this.guestId = null; this.last = null; this.guestName = null;
    const b = this.b = base(code);
    this.pres = new Presence(on => this.h.onGuest(on, this.guestName));
    const beat = () => this.relay.pub(`${b}/pres/host`, { on: 1, t: Date.now() }, true);
    this.relay = new Relay([`${b}/g2h`, `${b}/pres/guest`], (t, m) => this.onMsg(t, m),
      () => { beat(); if (this.last) this.relay.pub(`${b}/state`, this.last, true); },
      () => this.h.onStatus(this.relay.online ? 'online' : 'offline'));
    this.hb = setInterval(beat, BEAT);
  }
  onMsg(t, m) {
    if (!m) return;
    if (m.cid && this.guestId && m.cid !== this.guestId && this.pres.on) {
      if (m.t === 'hello') this.relay.pub(`${this.b}/h2g`, { t: 'full', to: m.cid });
      return;
    }
    if (t.endsWith('/pres/guest')) {
      if (!m.cid) return;
      if (!this.guestId && m.on !== 0) this.guestId = m.cid;
      if (m.cid !== this.guestId) return;
      if (m.name) this.guestName = String(m.name).slice(0, 20);
      this.pres.beat(m);
      return;
    }
    if (m.t === 'hello') {
      const changed = this.guestId !== m.cid;
      this.guestId = m.cid; this.guestName = String(m.name || 'Friend').slice(0, 20);
      this.pres.beat(m);
      this.h.onHello(this.guestName, changed);
      return;
    }
    if (m.cid !== this.guestId) return;
    this.pres.beat(m);
    this.h.onMessage(m);
  }
  send(msg) {
    if (msg.t === 'state') { this.last = msg; this.relay.pub(`${this.b}/state`, msg, true); }
    else this.relay.pub(`${this.b}/h2g`, msg);
  }
  get guestOnline() { return this.pres.on; }
  destroy() {
    clearInterval(this.hb); this.pres.stop();
    this.relay.pub(`${this.b}/pres/host`, { on: 0, t: Date.now() }, true);
    setTimeout(() => this.relay.end(), 400);
  }
}

export class Guest {
  constructor(code, name, h) {
    this.code = code; this.h = h; this.cid = clientId(); this.rev = -1; this.name = name;
    const b = this.b = base(code);
    this.pres = new Presence(() => this.status());
    const beat = () => this.relay.pub(`${b}/pres/guest`, { on: 1, cid: this.cid, name, t: Date.now() }, true);
    this.relay = new Relay([`${b}/state`, `${b}/h2g`, `${b}/pres/host`], (t, m) => this.onMsg(t, m),
      () => { beat(); this.relay.pub(`${b}/g2h`, { t: 'hello', cid: this.cid, name }); },
      () => this.status());
    this.hb = setInterval(beat, BEAT);
  }
  status() { this.h.onStatus(!this.relay.online ? 'offline' : this.pres.on ? 'online' : 'nohost'); }
  onMsg(t, m) {
    if (t.endsWith('/pres/host')) {
      const was = this.pres.on; this.pres.beat(m);
      if (!was && this.pres.on) this.relay.pub(`${this.b}/g2h`, { t: 'hello', cid: this.cid, name: this.name });
      return;
    }
    if (!m) return;
    if (m.t === 'full') { if (m.to === this.cid) this.h.onMessage(m); return; }
    if (m.t === 'state') {
      if (typeof m.rev === 'number' && m.rev < this.rev && this.rev - m.rev < 1000) return;
      this.rev = m.rev ?? this.rev;
    }
    this.h.onMessage(m);
  }
  send(msg) { if (!this.relay.online) return false; this.relay.pub(`${this.b}/g2h`, { ...msg, cid: this.cid }); return true; }
  destroy() {
    clearInterval(this.hb); this.pres.stop();
    this.relay.pub(`${this.b}/pres/guest`, { on: 0, cid: this.cid, t: Date.now() }, true);
    setTimeout(() => this.relay.end(), 400);
  }
}
