// Rooms over public MQTT relays (secure WebSockets on port 8884/8084), so it works
// on any network: wifi, mobile data, different countries. We connect to two brokers
// at once and de-duplicate, so if one relay is down the other carries the game.
// The host's browser keeps the authoritative game state; the guest sends actions.
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const base = code => `bgportal/v2/${code}`;

export function newCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ALPH[Math.floor(Math.random() * ALPH.length)];
  return s;
}
export function clientId() {
  let id = sessionStorage.getItem('bgp-client') || localStorage.getItem('bgp-client');
  if (!id) id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem('bgp-client', id); sessionStorage.setItem('bgp-client', id);
  return id;
}
const mid = () => Math.random().toString(36).slice(2, 10);

class Relay {
  constructor(subs, will, onMsg, onStatus) {
    if (typeof mqtt === 'undefined') throw new Error('Could not load the connection library. Check your internet.');
    this.onMsg = onMsg; this.onStatus = onStatus; this.seen = new Map(); this.up = new Set();
    this.clients = BROKERS.map((url, i) => {
      const c = mqtt.connect(url, {
        clientId: 'bgp_' + mid() + mid(), keepalive: 20, reconnectPeriod: 2000, connectTimeout: 10000, clean: true,
        will: will ? { topic: will.topic, payload: JSON.stringify(will.payload), retain: true, qos: 1 } : undefined,
      });
      c.on('connect', () => { this.up.add(i); c.subscribe(subs, { qos: 1 }); this.onStatus(this.online); this.onConnect && this.onConnect(i); });
      c.on('close', () => { this.up.delete(i); this.onStatus(this.online); });
      c.on('offline', () => { this.up.delete(i); this.onStatus(this.online); });
      c.on('error', () => {});
      c.on('message', (topic, buf) => {
        let m; try { m = buf.length ? JSON.parse(buf.toString()) : null; } catch { return; }
        if (m && m.mid) { if (this.seen.has(m.mid)) return; this.seen.set(m.mid, 1); if (this.seen.size > 500) this.seen.delete(this.seen.keys().next().value); }
        this.onMsg(topic, m);
      });
      return c;
    });
    this.onVis = () => { if (document.visibilityState === 'visible') this.clients.forEach(c => { if (!c.connected) c.reconnect(); }); };
    document.addEventListener('visibilitychange', this.onVis);
  }
  get online() { return this.up.size > 0; }
  pub(topic, obj, retain = false) {
    const payload = obj == null ? '' : JSON.stringify({ ...obj, mid: mid() });
    this.clients.forEach(c => { if (c.connected) c.publish(topic, payload, { qos: 1, retain }); });
  }
  end() { document.removeEventListener('visibilitychange', this.onVis); this.clients.forEach(c => c.end(true)); }
}

export class Host {
  constructor(code, h) {
    this.code = code; this.h = h; this.guestId = null; this.guestOn = false; this.last = null;
    const b = this.b = base(code);
    this.relay = new Relay([`${b}/g2h`, `${b}/pres/guest`], { topic: `${b}/pres/host`, payload: { on: 0 } },
      (t, m) => this.onMsg(t, m),
      on => this.h.onStatus(on ? 'online' : 'offline'));
    this.relay.onConnect = () => {
      this.relay.pub(`${b}/pres/host`, { on: 1 }, true);
      if (this.last) this.relay.pub(`${b}/state`, this.last, true);
    };
  }
  onMsg(t, m) {
    if (!m) return;
    if (t.endsWith('/pres/guest')) {
      if (this.guestId && m.cid !== this.guestId) return;
      const on = !!m.on;
      if (on !== this.guestOn) { this.guestOn = on; this.h.onGuest(on, m.name); }
      return;
    }
    if (m.t === 'hello') {
      if (this.guestId && this.guestId !== m.cid && this.guestOn) { this.relay.pub(`${this.b}/h2g`, { t: 'full', to: m.cid }); return; }
      this.guestId = m.cid;
      if (!this.guestOn) { this.guestOn = true; this.h.onGuest(true, String(m.name || 'Guest').slice(0, 20)); }
      else this.h.onGuest(true, String(m.name || 'Guest').slice(0, 20), true);
      return;
    }
    if (m.cid !== this.guestId) return;
    this.h.onMessage(m);
  }
  send(msg) {
    if (msg.t === 'state') { this.last = msg; this.relay.pub(`${this.b}/state`, msg, true); }
    else this.relay.pub(`${this.b}/h2g`, msg);
  }
  get guestOnline() { return this.guestOn; }
  destroy() { this.relay.pub(`${this.b}/pres/host`, { on: 0 }, true); setTimeout(() => this.relay.end(), 300); }
  close() { // clear retained room data
    this.relay.pub(`${this.b}/state`, null, true); this.relay.pub(`${this.b}/pres/guest`, null, true);
  }
}

export class Guest {
  constructor(code, name, h) {
    this.code = code; this.h = h; this.cid = clientId(); this.hostOn = false; this.rev = -1;
    const b = this.b = base(code);
    this.relay = new Relay([`${b}/state`, `${b}/h2g`, `${b}/pres/host`], { topic: `${b}/pres/guest`, payload: { on: 0, cid: this.cid } },
      (t, m) => this.onMsg(t, m), () => this.status());
    this.relay.onConnect = () => {
      this.relay.pub(`${b}/pres/guest`, { on: 1, cid: this.cid, name }, true);
      this.relay.pub(`${b}/g2h`, { t: 'hello', cid: this.cid, name });
    };
    this.name = name;
  }
  status() { this.h.onStatus(!this.relay.online ? 'offline' : this.hostOn ? 'online' : 'nohost'); }
  onMsg(t, m) {
    if (t.endsWith('/pres/host')) { this.hostOn = !!(m && m.on); this.status(); if (this.hostOn) this.relay.pub(`${this.b}/g2h`, { t: 'hello', cid: this.cid, name: this.name }); return; }
    if (!m) return;
    if (m.t === 'full') { if (m.to === this.cid) this.h.onMessage(m); return; }
    if (m.t === 'state') { if (typeof m.rev === 'number' && m.rev < this.rev) return; this.rev = m.rev ?? this.rev; }
    this.h.onMessage(m);
  }
  send(msg) { if (!this.relay.online) return false; this.relay.pub(`${this.b}/g2h`, { ...msg, cid: this.cid }); return true; }
  destroy() { this.relay.pub(`${this.b}/pres/guest`, { on: 0, cid: this.cid }, true); setTimeout(() => this.relay.end(), 300); }
}
