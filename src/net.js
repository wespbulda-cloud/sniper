// Связь через общие MQTT-серверы (wss). Подключаемся ко всем сразу: достаточно одного общего у обоих игроков.
// Третий, «peer:», это запасной путь через порт 443: сервер знакомств PeerJS тоже умеет передавать сообщения.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'peer:wss://0.peerjs.com/peerjs?key=peerjs'];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) { const l = []; let n = body.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; l.push(b); } while (n); return new Uint8Array([type, ...l, ...body]); }

export class Net {
  // role: 'h' создал игру, 'j' вошёл по коду
  constructor(code, role, on) {
    Object.assign(this, { on, id: Math.random().toString(36).slice(2, 12), other: null, seq: 0, got: 0, dead: false, up: false });
    this.role = role; this.code = code; const base = 'snajper-duel-v3/' + code + '/'; this.inT = base + role; this.outT = base + (role === 'h' ? 'j' : 'h');
    this.links = (window.__brokers || BROKERS).map(url => ({ url, ws: null, ok: false, rx: 0 }));
    this.links.forEach(l => this.dial(l));
    this.timer = setInterval(() => this.tick(), 2500);
    let hid = 0; this.wake = () => { if (document.hidden) { hid = Date.now(); return; } if (hid && Date.now() - hid > 4000) for (const l of this.links) if (l.peer) l.rx = -1e13; hid = 0; this.tick(); }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
  }
  get open() { return this.links.some(l => l.ok); }
  ready(l) { l.ok = true; if (!this.up) { this.up = true; this.on.up(); } }
  get slow() { return !this.links.some(l => l.ok && !l.peer); }
  dialPeer(l) {
    const pre = 'snajper-v3-' + this.code + '-'; l.peer = true; l.dst = l.dst || (this.role === 'j' ? pre + 'h' : null);
    let ws; try { ws = new WebSocket(l.url.slice(5) + '&id=' + pre + (this.role === 'h' ? 'h' : 'j' + this.id) + '&token=' + this.id + '&version=1.5.5'); } catch (e) { return; }
    l.ws = ws; l.ok = false; l.rx = Date.now();
    ws.onmessage = e => {
      if (l.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.type === 'OPEN') this.ready(l);
      if (m.type === 'ID-TAKEN') ws.close();
      if (m.type === 'OFFER' && m.payload) { if (this.role === 'h' && (!this.other || m.payload.i === this.other)) l.dst = m.src; try { this.recv(m.payload); } catch (err) { console.error(err); } }
    };
    ws.onclose = () => { if (l.ws === ws) { l.ok = false; l.ws = null; } };
  }
  dial(l) {
    if (this.dead) return; if (l.url.startsWith('peer:')) return this.dialPeer(l); let ws; try { ws = new WebSocket(l.url, 'mqtt'); } catch (e) { return; }
    ws.binaryType = 'arraybuffer'; l.ws = ws; l.ok = false; l.rx = Date.now(); let buf = new Uint8Array(0);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('sn' + this.id + Math.random().toString(36).slice(2, 7))]));
    ws.onmessage = e => {
      if (l.ws !== ws) return; l.rx = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        let n = 0, m = 1, i = 1, c; do { if (i >= buf.length) return; c = buf[i++]; n += (c & 127) * m; m *= 128; } while (c & 128);
        if (buf.length < i + n) return; const type = buf[0] >> 4, p = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (type === 2 && p[1] === 0) ws.send(packet(0x82, [0, 1, ...str(this.inT), 0]));
        if (type === 9) this.ready(l);
        if (type === 3) { const t = p[0] << 8 | p[1]; try { this.recv(JSON.parse(dec.decode(p.subarray(2 + t)))); } catch (err) { console.error(err); } }
      }
    };
    ws.onclose = () => { if (l.ws === ws) { l.ok = false; l.ws = null; } };
  }
  tick() { for (const l of this.links) { if (!l.ws || Date.now() - l.rx > (l.peer && l.ok ? 1e12 : 9000)) { const w = l.ws; l.ws = null; l.ok = false; if (w) w.close(); this.dial(l); } else if (l.ok) l.ws.send(l.peer ? '{"type":"HEARTBEAT"}' : packet(0xC0, [])); } }
  recv(m) {
    if (this.dead || !m || typeof m.d !== 'object' || !m.d || typeof m.i !== 'string') return;
    if (this.other && m.i !== this.other) return;
    if (!this.other) { if (m.to && m.to !== this.id) return; this.other = m.i; }
    if (!(m.q > this.got)) return; this.got = m.q; this.on.data(m.d);
  }
  send(d) {
    const m = { i: this.id, to: this.other, q: ++this.seq, d }, b = packet(0x30, [...str(this.outT), ...enc.encode(JSON.stringify(m))]), slow = this.slow;
    for (const l of this.links) {
      if (!l.ok || !l.ws || l.ws.readyState !== 1) continue;
      if (!l.peer) l.ws.send(b);
      else if (l.dst && (slow || d.t !== 'st')) l.ws.send(JSON.stringify({ type: 'OFFER', dst: l.dst, payload: m }));
    }
  }
  close() { this.dead = true; clearInterval(this.timer); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); for (const l of this.links) if (l.ws) l.ws.close(); }
}
