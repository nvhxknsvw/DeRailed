// Rooms. Free public relays introduce the players, then everyone talks to the host directly over WebRTC.
// If a network blocks direct links, the same messages keep flowing through the relays, only slower.
const Q = new URLSearchParams(location.search);
const RELAYS = (Q.get('relay') || 'wss://broker.emqx.io:8084/mqtt,wss://broker.hivemq.com:8884/mqtt,wss://test.mosquitto.org:8081/mqtt').split(',');
const ICE = Q.has('relay') ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const NODIRECT = Q.has('nodirect');
const enc = new TextEncoder, dec = new TextDecoder, uid = () => Math.random().toString(36).slice(2, 10);

class Relay { // a tiny MQTT 3.1.1 client, QoS 0
  constructor(url, sub, onmsg, onstate) { Object.assign(this, { url, sub, onmsg, onstate, up: false, dead: false, back: 1000 }); this.open(); }
  open() {
    if (this.dead) return; clearTimeout(this.rt); let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.retry(); }
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); const kill = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
    ws.onopen = () => this.tx(0x10, [...this.str('MQTT'), 4, 2, 0, 50, ...this.str('hs' + uid())]);
    ws.onmessage = e => this.feed(new Uint8Array(e.data));
    ws.onclose = () => { clearTimeout(kill); if (this.ws !== ws) return; clearInterval(this.pt); this.up = false; this.onstate(); this.retry(); };
  }
  retry() { clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.back); this.back = Math.min(this.back * 1.7, 12000); }
  str(t) { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; }
  tx(h, body) { let n = body.length; const l = []; do { let d = n % 128; n = n >> 7; if (n) d |= 128; l.push(d); } while (n); const o = new Uint8Array(1 + l.length + body.length); o[0] = h; o.set(l, 1); o.set(body, 1 + l.length); if (this.ws?.readyState === 1) this.ws.send(o); }
  feed(d) {
    const b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); this.buf = b;
    for (;;) { const a = this.buf; if (a.length < 2) return; let i = 1, m = 1, n = 0, c; do { if (i >= a.length) return; c = a[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (a.length < i + n) return; this.pkt(a[0] >> 4, a.subarray(i, i + n)); this.buf = a.slice(i + n); }
  }
  pkt(t, p) {
    if (t === 2) { if (p[1]) return this.ws.close(); this.up = true; this.back = 1000; this.tx(0x82, [0, 1, ...this.str(this.sub), 0]); clearInterval(this.pt); this.pt = setInterval(() => this.tx(0xC0, []), 25000); this.onstate(); }
    else if (t === 3) this.onmsg(dec.decode(p.subarray(2 + (p[0] << 8 | p[1]))));
  }
  pub(topic, text) { if (!this.up) return; const a = this.str(topic), b = enc.encode(text), o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); this.tx(0x30, o); }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.pt); this.ws?.close(); }
}
class Relays {
  constructor(sub, onmsg, onstate) {
    this.seen = new Set; const got = t => { let o; try { o = JSON.parse(t); } catch { return; } if (!o || typeof o !== 'object' || this.seen.has(o._)) return; this.seen.add(o._); if (this.seen.size > 800) this.seen.delete(this.seen.values().next().value); onmsg(o); };
    this.r = RELAYS.map(u => new Relay(u, sub, got, () => onstate?.(this.up)));
  }
  get up() { return this.r.filter(r => r.up).length; }
  pub(topic, o) { o._ = uid(); const t = JSON.stringify(o); this.r.forEach(r => r.pub(topic, t)); }
  close() { this.r.forEach(r => r.close()); }
}
const topic = code => 'haul-the-sun/v1/' + code;

// One friend's connection, direct when possible.
class Link {
  constructor(via, onmsg, onup) { Object.assign(this, { via, onmsg, onup, mode: '', q: [], outN: 0, inN: 0, hold: new Map, last: Date.now() }); this.flush = setInterval(() => this.push(), 110); }
  channels(a, b) { this.a = a; this.b = b; const got = e => { this.last = Date.now(); let o; try { o = JSON.parse(e.data); } catch { return; } this.onmsg(o); }; a.onmessage = b.onmessage = got; a.onopen = () => { this.mode = 'direct'; this.onup(); for (const m of this.q.splice(0)) a.send(JSON.stringify(m)); }; }
  relay() { if (this.mode) return; this.mode = 'relay'; this.onup(); }
  send(o, lossy) {
    if (this.mode === 'direct') { const c = lossy ? this.b : this.a; if (c.readyState === 'open' && !(lossy && c.bufferedAmount > 20000)) c.send(JSON.stringify(o)); }
    else { if (lossy) this.q = this.q.filter(m => m.t !== o.t); this.q.push(o); if (this.q.length > 400) this.q.splice(0, 200); }
  }
  push() { if (this.mode === 'relay' && this.q.length) this.via({ k: 'g', n: this.outN++, d: this.q.splice(0) }); }
  got(m) { // put relay messages back in order, and skip a lost one after a moment
    this.last = Date.now(); if (m.n < this.inN) return; this.hold.set(m.n, m.d);
    const run = () => { while (this.hold.has(this.inN)) { const d = this.hold.get(this.inN); this.hold.delete(this.inN++); d.forEach(x => this.onmsg(x)); } };
    run(); clearTimeout(this.gap); if (this.hold.size) this.gap = setTimeout(() => { this.inN = Math.min(...this.hold.keys()); run(); this.onmsg({ t: 'gap' }); }, 700);
  }
  close() { clearInterval(this.flush); clearTimeout(this.gap); this.pc?.close(); }
}
const gathered = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 1800); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });

export class Host {
  constructor(code, { join, msg, leave, state }) {
    this.links = new Map; this.cb = { join, msg, leave }; this.code = code;
    this.rel = new Relays(topic(code) + '/h', m => this.signal(m), n => state?.(n));
    this.beat = setInterval(() => { for (const [id, l] of this.links) if (Date.now() - l.last > 9000) this.drop(id); }, 1500);
  }
  async signal(m) {
    const id = String(m.from || '').slice(0, 24); if (!id) return; let l = this.links.get(id);
    if (m.k === 'hi') {
      if (l && l.sid === m.sid) { if (l.offer && !l.mode) l.via({ k: 'offer', sdp: l.offer, sid: m.sid }); return; }
      if (l) this.drop(id); if (this.links.size >= 7) return this.rel.pub(topic(this.code) + '/c/' + id, { k: 'full', sid: m.sid });
      l = new Link(o => this.rel.pub(topic(this.code) + '/c/' + id, { ...o, sid: l.sid }), o => this.cb.msg(id, o), () => this.cb.join(id, l.mode)); l.sid = m.sid; this.links.set(id, l);
      if (NODIRECT || typeof RTCPeerConnection === 'undefined') { l.offer = 'none'; return l.via({ k: 'offer', sdp: 'none' }); }
      const pc = l.pc = new RTCPeerConnection({ iceServers: ICE }); l.channels(pc.createDataChannel('a'), pc.createDataChannel('b', { ordered: false, maxRetransmits: 0 }));
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && l.mode === 'direct') this.drop(id); };
      try { await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); l.offer = pc.localDescription.sdp; l.via({ k: 'offer', sdp: l.offer }); } catch (e) { console.warn(e); }
    } else if (l && m.sid === l.sid) {
      l.last = Date.now();
      if (m.k === 'answer' && l.pc?.signalingState === 'have-local-offer') l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => {});
      else if (m.k === 'relay') l.relay();
      else if (m.k === 'g') { l.relay(); if (l.mode === 'relay') l.got(m); }
      else if (m.k === 'bye') this.drop(id);
    }
  }
  drop(id) { const l = this.links.get(id); if (!l) return; l.close(); this.links.delete(id); this.cb.leave(id); }
  send(id, o, lossy) { this.links.get(id)?.send(o, lossy); }
  all(o, lossy) { for (const l of this.links.values()) if (l.mode) l.send(o, lossy); }
  close() { this.all({ t: 'bye' }); clearInterval(this.beat); setTimeout(() => { for (const l of this.links.values()) l.close(); this.rel.close(); }, 300); }
}

export class Guest {
  constructor(code, me, { up, msg, down, state }) {
    this.sid = uid(); this.me = me; this.cb = { up, msg, down }; const T = topic(code); this.done = false;
    const pub = o => this.rel.pub(T + '/h', { ...o, from: me, sid: this.sid });
    this.l = new Link(pub, o => msg(o), () => { clearInterval(this.hi); up(this.l.mode); });
    this.rel = new Relays(T + '/c/' + me, m => this.signal(m, pub), n => { state?.(n); if (n && !this.l.mode) pub({ k: 'hi' }); });
    this.hi = setInterval(() => pub({ k: 'hi' }), 1500);
    this.beat = setInterval(() => { if (this.l.mode && Date.now() - this.l.last > 7000) this.fail('lost'); }, 1000);
    this.wait = setTimeout(() => { if (!this.l.mode && !this.met) this.fail(this.rel.up ? 'noroom' : 'offline'); }, 14000);
  }
  async signal(m, pub) {
    if (m.sid !== this.sid) return; const l = this.l; l.last = Date.now();
    if (m.k === 'full') return this.fail('full');
    if (m.k === 'offer' && !this.met) {
      this.met = true; clearInterval(this.hi); const toRelay = () => { if (!l.mode && !this.done) { l.relay(); pub({ k: 'relay' }); } };
      if (m.sdp === 'none' || NODIRECT || typeof RTCPeerConnection === 'undefined') return toRelay();
      setTimeout(toRelay, 9000);
      try {
        const pc = l.pc = new RTCPeerConnection({ iceServers: ICE }), ch = {}; pc.ondatachannel = e => { ch[e.channel.label] = e.channel; if (ch.a && ch.b) { l.channels(ch.a, ch.b); if (ch.a.readyState === 'open') ch.a.onopen(); } };
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); pub({ k: 'answer', sdp: pc.localDescription.sdp });
      } catch { toRelay(); }
    } else if (m.k === 'g') { if (!l.mode) l.relay(); l.got(m); }
  }
  send(o, lossy) { this.l.send(o, lossy); }
  fail(why) { if (this.done) return; this.close(); this.cb.down(why); }
  close() { if (this.done) return; this.done = true; clearInterval(this.hi); clearInterval(this.beat); clearTimeout(this.wait); try { this.l.via({ k: 'bye' }); } catch {} setTimeout(() => { this.l.close(); this.rel.close(); }, 200); }
}
export const newCode = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
