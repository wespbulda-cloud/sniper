// Связь через общие MQTT-серверы (wss). Подключаемся ко всем сразу: достаточно одного общего у обоих игроков.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) { const l = []; let n = body.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; l.push(b); } while (n); return new Uint8Array([type, ...l, ...body]); }

export class Net {
  // role: 'h' создал игру, 'j' вошёл по коду
  constructor(code, role, on) {
    Object.assign(this, { on, id: Math.random().toString(36).slice(2, 12), other: null, seq: 0, got: 0, dead: false, up: false });
    const base = 'snajper-duel-v3/' + code + '/'; this.inT = base + role; this.outT = base + (role === 'h' ? 'j' : 'h');
    this.links = (window.__brokers || BROKERS).map(url => ({ url, ws: null, ok: false, rx: 0 }));
    this.links.forEach(l => this.dial(l));
    this.timer = setInterval(() => this.tick(), 2500);
    this.wake = () => { if (!document.hidden) this.tick(); }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
  }
  get open() { return this.links.some(l => l.ok); }
  dial(l) {
    if (this.dead) return; let ws; try { ws = new WebSocket(l.url, 'mqtt'); } catch (e) { return; }
    ws.binaryType = 'arraybuffer'; l.ws = ws; l.ok = false; l.rx = Date.now(); let buf = new Uint8Array(0);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('sn' + this.id + Math.random().toString(36).slice(2, 7))]));
    ws.onmessage = e => {
      if (l.ws !== ws) return; l.rx = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        let n = 0, m = 1, i = 1, c; do { if (i >= buf.length) return; c = buf[i++]; n += (c & 127) * m; m *= 128; } while (c & 128);
        if (buf.length < i + n) return; const type = buf[0] >> 4, p = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (type === 2 && p[1] === 0) ws.send(packet(0x82, [0, 1, ...str(this.inT), 0]));
        if (type === 9) { l.ok = true; if (!this.up) { this.up = true; this.on.up(); } }
        if (type === 3) { const t = p[0] << 8 | p[1]; try { this.recv(JSON.parse(dec.decode(p.subarray(2 + t)))); } catch (err) { console.error(err); } }
      }
    };
    ws.onclose = () => { if (l.ws === ws) { l.ok = false; l.ws = null; } };
  }
  tick() { for (const l of this.links) { if (!l.ws || Date.now() - l.rx > 9000) { const w = l.ws; l.ws = null; l.ok = false; if (w) w.close(); this.dial(l); } else if (l.ok) l.ws.send(packet(0xC0, [])); } }
  recv(m) {
    if (this.dead || !m || typeof m.d !== 'object' || !m.d || typeof m.i !== 'string') return;
    if (this.other && m.i !== this.other) return;
    if (!this.other) { if (m.to && m.to !== this.id) return; this.other = m.i; }
    if (!(m.q > this.got)) return; this.got = m.q; this.on.data(m.d);
  }
  send(d) { const b = packet(0x30, [...str(this.outT), ...enc.encode(JSON.stringify({ i: this.id, to: this.other, q: ++this.seq, d }))]); for (const l of this.links) if (l.ok && l.ws.readyState === 1) l.ws.send(b); }
  close() { this.dead = true; clearInterval(this.timer); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); for (const l of this.links) if (l.ws) l.ws.close(); }
}
