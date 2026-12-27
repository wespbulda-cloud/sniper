import * as THREE from 'three';
import { Net } from './net.js';

const $ = id => document.getElementById(id);
const GAP = 17, XMAX = 17, ROW = 3, LINE = 4, THICK = .18, HIDE = 5, HOLE = .3;
const NESTS = [0], EYE = 1.55, SHOOT_D = .4;
const SPEED = [1.5, .8, .4], FOVS = [48, 14, 6.5];
const DMG = { head: 60, torso: 35, leg: 20, arm: 15 };
const PART = { head: 'Голова', torso: 'Корпус', leg: 'Нога', arm: 'Рука' };
const ITEM = { ammo: '+1 патрон', med: '+20 жизни', armor: 'Бронежилет' };
const sgn = s => s ? -1 : 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- сцена ---------- */
const fail = t => { $('err').hidden = false; $('err').textContent = t; };
addEventListener('error', e => fail('Ошибка: ' + e.message + '. Пришлите снимок экрана.'));
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); }
catch (e) { fail('Этот браузер не показывает 3D. Откройте ссылку в Chrome или Safari, не внутри мессенджера.'); renderer = { shadowMap: {}, setPixelRatio() { }, setSize() { }, render() { } }; }
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Графика остановилась. Обновите страницу.'); });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9b98a');
scene.fog = new THREE.Fog('#e3ae83', 55, 210);
const cam = new THREE.PerspectiveCamera(50, 1, .1, 400);
scene.add(new THREE.HemisphereLight('#ffe6c8', '#6a4a44', 1.7));
const sun = new THREE.DirectionalLight('#ffd9a0', 2.6);
sun.position.set(-38, 34, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 110 });
sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
scene.add(sun);
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .95, ...o });
const sides = [new THREE.Group(), new THREE.Group()];
sides[1].rotation.y = Math.PI; scene.add(...sides);

(function landscape() {
  const r = rng(7), rock = mat('#a5674a', { flatShading: true }), sand = mat('#c58f63', { flatShading: true });
  for (const g of sides) {
    const top = new THREE.PlaneGeometry(150, 60, 50, 20); top.rotateX(-Math.PI / 2);
    const p = top.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 30; if (z > 13 || Math.abs(x) > 21) p.setY(i, r() * 1.2 * Math.min(1, Math.max(z - 13, Math.abs(x) - 21) / 6)); }
    top.computeVertexNormals();
    const t = new THREE.Mesh(top, sand); t.position.set(0, 0, GAP + 30); t.receiveShadow = true; g.add(t);
    const cl = new THREE.PlaneGeometry(150, 30, 60, 10), q = cl.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) < 14.9) q.setZ(i, (r() - .25) * 2.6);
    cl.rotateY(Math.PI); cl.computeVertexNormals();
    const c = new THREE.Mesh(cl, rock); c.position.set(0, -15, GAP); g.add(c);
    for (let i = 0; i < 26; i++) {
      const h = 7 + r() * 20, m = new THREE.Mesh(new THREE.CylinderGeometry(3 + r() * 5, 7 + r() * 8, h, 7), rock);
      m.position.set(-95 + i * 7.6 + r() * 4, h / 2 - 1, GAP + 38 + r() * 30); m.rotation.y = r() * 3; g.add(m);
    }
    for (let i = 0; i < 22; i++) {
      const s = .3 + r() * .9, m = new THREE.Mesh(new THREE.DodecahedronGeometry(s), rock);
      m.position.set((r() - .5) * 60, s * .3, GAP + 12 + r() * 12); m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; g.add(m);
    }
    for (const n of NESTS) for (let i = -1; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .5, 3, 8), mat('#8d7a55')); b.rotation.z = Math.PI / 2;
      b.position.set(n + i * .66, .13, GAP + .25); g.add(b);
    }
  }
  const w = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), mat('#4f7f86', { roughness: .35 }));
  w.rotation.x = -Math.PI / 2; w.position.y = -24; scene.add(w);
  const s = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#fff0c9', fog: false }));
  s.position.set(-190, 52, 0); s.rotation.y = Math.PI / 2; scene.add(s);
})();

/* ---------- стены ---------- */
let walls = [[], []];
function makeWall(side, w, r) {
  const K = 72, cv = document.createElement('canvas'); cv.width = w.w * K; cv.height = w.h * K;
  const x = cv.getContext('2d'), base = ['#b9ab97', '#a8937c', '#b98768'][w.k];
  x.fillStyle = base; x.fillRect(0, 0, cv.width, cv.height);
  const bh = K * .24, bw = K * .52;
  for (let j = 0; j * bh < cv.height; j++) for (let i = -1; i * bw < cv.width; i++) {
    x.fillStyle = `rgba(${r() > .5 ? '255,235,205' : '40,20,15'},${r() * .16})`;
    x.fillRect(i * bw + (j % 2) * bw / 2 + 1.5, j * bh + 1.5, bw - 3, bh - 3);
  }
  x.strokeStyle = 'rgba(50,30,22,.35)'; x.lineWidth = 2;
  for (let j = 1; j * bh < cv.height; j++) { x.beginPath(); x.moveTo(0, j * bh); x.lineTo(cv.width, j * bh); x.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: 1, side: THREE.DoubleSide });
  const em = mat(base), g = new THREE.Group(), pg = new THREE.PlaneGeometry(w.w, w.h);
  for (const z of [-THICK / 2, THICK / 2]) { const p = new THREE.Mesh(pg, m); p.position.set(0, w.h / 2, z); p.castShadow = p.receiveShadow = true; g.add(p); }
  const e = (a, b, X, Y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, THICK), em); q.position.set(X, Y, 0); q.castShadow = true; g.add(q); };
  e(w.w + .06, .05, 0, w.h + .02); e(.05, w.h, -w.w / 2, w.h / 2); e(.05, w.h, w.w / 2, w.h / 2);
  g.position.set(w.x, 0, GAP + w.d); sides[side].add(g);
  Object.assign(w, { g, cv, x2: x, tex, m, em, holes: [], K });
}
function buildWalls(seed) {
  for (const l of walls) for (const w of l) { w.g.parent.remove(w.g); w.g.traverse(o => o.geometry && o.geometry.dispose()); w.tex.dispose(); w.m.dispose(); }
  const r = rng(seed), lay = [];
  for (const d of [ROW]) {
    let x = -XMAX + r() * 1.5, k = Math.floor(r() * 3);
    while (x < XMAX - 1.5) { const w = Math.min(2.1 + r() * 2.2, XMAX - x); lay.push({ x: x + w / 2, d, w, h: [2.25, 1.42, .85][k % 3], k: k % 3 }); x += w + 1.7 + r() * 1.7; k += 1 + Math.floor(r() * 2); }
  }
  walls = [0, 1].map(s => lay.map(o => { const w = { ...o }; makeWall(s, w, rng(seed + o.x * 99 | 0)); return w; }));
}
function punch(side, i, u, v) {
  const w = walls[side][i]; if (!w) return;
  w.holes.push({ u, v });
  const c = w.x2, K = w.K, px = (u + w.w / 2) * K, py = (w.h - v) * K, R = HOLE * K, r = rng((u * 1000 | 0) * 31 + (v * 1000 | 0));
  c.strokeStyle = 'rgba(30,18,14,.75)'; c.lineWidth = 2;
  for (let a = 0; a < 7; a++) { const t = a * .9 + r() * .6; let x = px + Math.cos(t) * R, y = py + Math.sin(t) * R; c.beginPath(); c.moveTo(x, y); for (let n = 0; n < 3; n++) { x += Math.cos(t + r() - .5) * R * .45; y += Math.sin(t + r() - .5) * R * .45; c.lineTo(x, y); } c.stroke(); }
  const blob = (R0, j) => { c.beginPath(); for (let a = 0; a < 14; a++) { const t = a / 14 * 6.283, q = R0 * (1 - j * r()); c.lineTo(px + Math.cos(t) * q, py + Math.sin(t) * q); } c.closePath(); c.fill(); };
  c.fillStyle = 'rgba(52,34,28,.8)'; blob(R * 1.25, .2);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; blob(R * 1.04, .1); c.globalCompositeOperation = 'source-over';
  w.tex.needsUpdate = true;
}

/* ---------- боец ---------- */
function makeMan(color) {
  const root = new THREE.Group(), hips = new THREE.Group(), cloth = mat(color), dark = mat('#38332f'), skin = mat('#d9a07c');
  root.add(hips); const meshes = [];
  const box = (p, a, b, c, m, y, part, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(0, y, z); q.castShadow = true; q.userData.part = part; p.add(q); meshes.push(q); return q; };
  const grp = (p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const torso = grp(hips, 0, 0);
  box(torso, .42, .56, .25, cloth, .3, 'torso'); box(torso, .36, .34, .13, dark, .34, 'torso', -.18);
  const head = grp(torso, 0, .6); box(head, .2, .24, .22, skin, .13, 'head'); box(head, .27, .12, .3, dark, .25, 'head');
  const limbs = [];
  for (const s of [-1, 1]) {
    const th = grp(hips, s * .12, 0); box(th, .17, .46, .19, cloth, -.21, 'leg');
    const sh = grp(th, 0, -.44); box(sh, .14, .46, .16, dark, -.22, 'leg');
    const ar = grp(torso, s * .28, .53); box(ar, .12, .32, .14, cloth, -.14, 'arm');
    const fo = grp(ar, 0, -.29); box(fo, .1, .3, .11, skin, -.13, 'arm');
    limbs.push({ th, sh, ar, fo, s });
  }
  const gun = grp(torso, .1, .44, .32);
  const g1 = new THREE.Mesh(new THREE.BoxGeometry(.05, .08, 1.05), dark), g2 = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, .26), dark);
  g1.position.z = .15; g2.position.set(0, .09, 0); gun.add(g1, g2);
  scene.add(root);
  return { root, hips, torso, head, limbs, gun, meshes, ph: 0, cur: { hy: .92, rx: 0, th: 0, sh: 0, tx: 0 } };
}
function poseMan(m, p, shooting, dt) {
  const st = shooting ? 1 : p.stance, k = 1 - Math.exp(-dt * 9), c = m.cur;
  const T = [{ hy: .92, rx: 0, th: 0, sh: 0, tx: .06 }, { hy: .48, rx: 0, th: -1.5, sh: 1.55, tx: .2 }, { hy: .15, rx: 1.5, th: 0, sh: 0, tx: 0 }][st];
  for (const q in c) c[q] += (T[q] - c[q]) * k;
  if (p.moving && !shooting) m.ph += dt * [7, 6, 5][st];
  const sw = p.moving && !shooting ? Math.sin(m.ph) * [.5, .3, .25][st] : 0;
  m.hips.position.y = c.hy; m.hips.rotation.x = c.rx; m.torso.rotation.x = c.tx; m.head.rotation.x = st === 2 ? -1.1 : 0;
  for (const l of m.limbs) {
    l.th.rotation.x = c.th + sw * l.s; l.sh.rotation.x = c.sh + Math.max(0, -sw * l.s) * .8;
    l.ar.rotation.x = shooting ? -1.35 : st === 2 ? -2.7 - sw * l.s : -.75 - sw * l.s * .3; l.fo.rotation.x = shooting ? -.2 : st === 2 ? 0 : -.9;
  }
  m.gun.visible = st !== 2;
}
const men = [makeMan('#5f7350'), makeMan('#7a4f3f')];

/* ---------- бонусы, эффекты ---------- */
let items = [];
function itemMesh(k) {
  const g = new THREE.Group(), add = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35 })); m.position.set(x, y, z); g.add(m); };
  if (k === 'ammo') { add(new THREE.CylinderGeometry(.08, .08, .3, 10), '#e2a93b'); add(new THREE.ConeGeometry(.08, .16, 10), '#c86f3a', 0, .23); }
  if (k === 'med') { add(new THREE.BoxGeometry(.42, .3, .2), '#f4f0e8'); add(new THREE.BoxGeometry(.08, .22, .22), '#d23b2f'); add(new THREE.BoxGeometry(.22, .08, .22), '#d23b2f'); }
  if (k === 'armor') { add(new THREE.BoxGeometry(.36, .42, .14), '#3f78a8'); add(new THREE.BoxGeometry(.2, .2, .17), '#79b2dd'); }
  return g;
}
function setItems(side, list) {
  for (const i of items) sides[i.side].remove(i.g);
  items = list.map(i => { const g = itemMesh(i.k); g.position.set(i.x, .45, GAP + i.d); sides[side].add(g); return { ...i, side, g }; });
}
const fx = [];
function burst(pos, color, n, sp = 3) {
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(.03 + Math.random() * .06), mat(color)); m.position.copy(pos); scene.add(m); fx.push({ m, v: new THREE.Vector3((Math.random() - .5) * sp, Math.random() * sp * .8, (Math.random() - .5) * sp), t: .9 }); }
}
function tracer(a, b) { const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: '#fff3c4', transparent: true })); scene.add(m); fx.push({ m, t: .3 }); }
const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: .55 }));
beam.frustumCulled = false; scene.add(beam);
const spot = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a1a', depthTest: false, transparent: true })); spot.renderOrder = 9; scene.add(spot);
const glint = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff', fog: false })); scene.add(glint);

/* ---------- звук ---------- */
let ac, nb;
function audio() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state !== 'running') ac.resume(); }
addEventListener('pointerup', audio);
function noise(f, dur, vol, type = 'lowpass') { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f / 8, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur); }
function tone(f, f2, dur, vol) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur); }

// попадание: стрелку звонкий сигнал (в голову тройной и выше), раненому глухой удар
function hitSound(mine, head) {
  if (mine) (head ? [1320, 1760, 2640] : [990, 1485]).forEach((f, i) => setTimeout(() => { tone(f, f * .995, .4, .4); tone(f * 2.76, f * 2.7, .16, .14); }, 200 + i * 100));
  else setTimeout(() => { tone(190, 45, .35, .8); noise(500, .25, .6); }, 120);
}

/* ---------- состояние ---------- */
let G = null, me = 0, bot = false, net = null, isHost = false, seed0 = 0, zoom = 1, lastRx = 0;
const joy = { x: 0, y: 0 }, keys = {};
const owns = s => bot || s === me;
const send = m => { if (net) net.send(G ? { ...m, s: G.seed } : m); };
const newP = () => ({ hp: 100, armor: false, ammo: 0, x: 0, d: LINE, yaw: Math.PI, stance: 0, moving: false, ay: 0, ap: 0, nest: 0, nx: 0, net: null });

function startMatch(seed) {
  buildWalls(seed);
  const P = [newP(), newP()];
  const w = walls[0].filter(w => w.h > 2).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] || walls[0][0];
  for (const p of P) { p.x = w.x; }
  G = { P, seed, n: -1, first: seed % 2, over: false, shots: 0, t: 0, pre: 0, cool: 0, endIn: -1 };
  $('menu').hidden = true; $('hud').hidden = false;
  try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }
  startTurn(0);
}
const shooter = () => (G.n + G.first) % 2;
function startTurn(n) {
  if (!G || G.over || n <= G.n) return;
  G.n = n; const s = shooter(), p = G.P[s], q = G.P[1 - s], base = Math.min(4, (n >> 1) + 1);
  G.shots = base + p.ammo; p.ammo = 0; G.t = 25 + G.shots * 8; G.pre = HIDE; G.cool = 0; G.endIn = -1;
  p.ay = p.ap = 0; p.nest = 0; p.nx = 0; p.net = q.net = null; p.moving = q.moving = false;
  joy.x = joy.y = 0; look.y = 0; look.h = 4.3; moveKnob(); setItems(1 - s, []); G.bot = { t: 0, tx: null };
  if (owns(1 - s)) { const l = spawnItems(1 - s); setItems(1 - s, l); send({ t: 'items', n, l }); }
  const mine = s === me; zoom = 1; setZoom(1);
  $('shootUI').hidden = !mine; $('defUI').hidden = mine; stanceUI();
  $('role').textContent = mine ? 'Вы стреляете' : 'Прячьтесь';
  say(mine ? 'Соперник прячется. Ваших патронов: ' + G.shots : 'Прячьтесь! ' + HIDE + ' секунд вас не видно', HIDE - .5);
  $('scope').hidden = $('dot').hidden = true;
}
function endTurn() { const n = G.n; send({ t: 'end', n }); startTurn(n + 1); }
function spawnItems(side) {
  const l = [], ks = ['ammo', Math.random() < .6 ? 'med' : 'armor', Math.random() < .5 ? 'ammo' : 'med'];
  for (let tries = 0; l.length < 3 && tries < 300; tries++) {
    const x = (Math.random() - .5) * 30, d = LINE;
    if (walls[side].some(w => Math.abs(d - w.d) < .6 && Math.abs(x - w.x) < w.w / 2 + .5)) continue;
    if (l.some(i => Math.abs(i.x - x) < 5) || Math.abs(x - G.P[side].x) < 2.5) continue;
    if (tries < 200 && !NESTS.some(n => clear(side, n, x, .4, d))) continue;
    l.push({ k: ks[l.length], x, d });
  }
  return l;
}
let sayT = 0;
function say(t, s = 1.6) { $('msg').textContent = t; $('msg').classList.add('on'); sayT = s; }

/* ---------- геометрия выстрела: координаты стороны защитника ---------- */
const eyeOf = p => ({ x: -p.nx, y: EYE, d: -(2 * GAP + SHOOT_D) });
function dirOf(ay, ap) { const c = Math.cos(ap); return { x: -Math.sin(ay) * c, y: Math.sin(ap), d: Math.cos(ay) * c }; }
function traceWalls(side, o, v, max) {
  let best = null;
  walls[side].forEach((w, i) => {
    for (const z of [w.d - THICK / 2, w.d + THICK / 2]) {
      const t = (z - o.d) / v.d; if (!(t > 0) || t > max || best && t >= best.t) continue;
      const u = o.x + v.x * t - w.x, y = o.y + v.y * t;
      if (Math.abs(u) > w.w / 2 || y < 0 || y > w.h) continue;
      if (w.holes.some(h => Math.hypot(h.u - u, h.v - y) < HOLE)) continue;
      best = { t, i, u, v: y };
    }
  });
  return best;
}
function clear(side, nestX, x, y, d) {
  const o = { x: -nestX, y: EYE, d: -(2 * GAP + SHOOT_D) }, a = x - o.x, b = y - o.y, c = d - o.d, L = Math.hypot(a, b, c);
  return !traceWalls(side, o, { x: a / L, y: b / L, d: c / L }, L);
}
const toWorld = (side, x, y, d) => new THREE.Vector3(x * sgn(side), y, (GAP + d) * sgn(side));
const ray = new THREE.Raycaster();
function trace(s, ay, ap) {
  const def = 1 - s, o = eyeOf(G.P[s]), v = dirOf(ay, ap); let t = 90, r = {};
  if (v.y < 0) { const g = -o.y / v.y; if (g < t && o.d + v.d * g > 0) { t = g; r = { ground: 1 }; } }
  const w = traceWalls(def, o, v, t);
  men[def].root.updateMatrixWorld(true);
  const O = toWorld(def, o.x, o.y, o.d); ray.set(O, new THREE.Vector3(v.x * sgn(def), v.y, v.d * sgn(def)).normalize());
  const h = ray.intersectObjects(men[def].meshes, false)[0];
  if (h && h.distance < t) { t = h.distance; r = { part: h.object.userData.part }; }
  const at = t => [o.x + v.x * t, o.y + v.y * t, o.d + v.d * t];
  if (w && w.t < t) Object.assign(r, { wall: w.i, u: w.u, v: w.v, c: at(w.t) });
  return { ...r, a: [o.x, o.y, o.d], b: at(t) };
}
function sway(t) { return [Math.sin(t * 1.1) * .0011 + Math.sin(t * 2.7) * .0004, Math.sin(t * 1.7 + 1) * .0009]; }
let recoil = 0, clock = 0;
function fire(s) {
  if (!G || G.over || shooter() !== s || G.pre > 0 || G.shots < 1 || G.cool > 0 || G.endIn >= 0) return;
  const p = G.P[s], w = s === me ? sway(clock) : [0, 0], m = { t: 'shot', n: G.n, ...trace(s, p.ay + w[0], p.ap + w[1]) };
  send(m); applyShot(m); if (s === me) recoil = 1;
}
function applyShot(m) {
  if (m.n !== G.n) return;
  const s = shooter(), def = 1 - s; G.shots--; G.cool = 1.4; if (G.shots < 1) G.endIn = 2.4;
  const a = toWorld(def, ...m.a), b = toWorld(def, ...m.b); a.y -= .08; tracer(a, b);
  noise(2600, .7, .7); tone(150, 40, .25, .5);
  if (m.wall != null) { punch(def, m.wall, m.u, m.v); burst(toWorld(def, ...m.c), '#a8937c', 16); setTimeout(() => noise(1200, .3, .35, 'bandpass'), 90); if (s === me && !m.part) say('В стену'); }
  if (m.part) {
    burst(b, '#b3342a', 8, 2); hitSound(s === me, m.part === 'head');
    if (s === me) say(PART[m.part] + (m.wall != null ? ' сквозь стену!' : '!'));
    if (owns(def)) hurt(def, m.part);
  } else if (m.wall == null) { burst(b, '#c58f63', 8, 2); if (s === me) say('Мимо'); }
}
function hurt(side, part) {
  const p = G.P[side]; let d = DMG[part]; if (p.armor) { d = Math.ceil(d / 2); p.armor = false; }
  p.hp = Math.max(0, p.hp - d);
  if (side === me) { say(PART[part] + ' −' + d); $('hurt').style.transition = 'none'; $('hurt').style.opacity = 1; setTimeout(() => { $('hurt').style.transition = ''; $('hurt').style.opacity = 0; }, 60); }
  if (p.hp <= 0) { send({ t: 'dead' }); finish(side); }
}
function finish(loser) {
  if (G.over) return; G.over = true; G.loser = loser; G.P[loser].hp = 0; G.P[loser].stance = 2;
  const g = G; setTimeout(() => { if (G !== g) return; $('hud').hidden = $('scope').hidden = $('dot').hidden = true; show('end', loser === me ? 'Поражение' : 'Победа'); $('endT').textContent = loser === me ? 'Соперник оказался точнее. Реванш?' : 'Соперник выбит на раунде ' + ((g.n >> 1) + 1) + '.'; }, 1800);
}
function pick(i) {
  const it = items[i], p = G.P[it.side]; sides[it.side].remove(it.g); it.gone = true;
  if (it.k === 'ammo') p.ammo++; if (it.k === 'med') p.hp = Math.min(100, p.hp + 20); if (it.k === 'armor') p.armor = true;
  tone(500, 1000, .18, .2); if (it.side === me) say(ITEM[it.k]);
}

/* ---------- движение ---------- */
function moveDef(side, jx, dt) {
  const p = G.P[side]; p.moving = Math.abs(jx) > .2; if (!p.moving) return;
  p.x = clamp(p.x + clamp(jx, -1, 1) * SPEED[p.stance] * (G.pre > 0 ? 2 : 1) * dt, -XMAX, XMAX);
  const ty = Math.atan2(jx, 0), df = Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)); p.yaw += df * Math.min(1, dt * 6);
  if (G.pre <= 0) items.forEach((it, i) => { if (!it.gone && it.side === side && Math.hypot(it.x - p.x, it.d - p.d) < .75) { pick(i); send({ t: 'pick', n: G.n, i }); } });
}

/* ---------- бот ---------- */
function botDefend(s, dt) {
  const p = G.P[s], b = G.bot; b.t -= dt;
  if (b.tx == null || b.t <= 0) {
    const it = G.pre <= 0 && items.filter(i => !i.gone && i.side === s)[0];
    if (it && Math.random() < .55) { b.tx = it.x; b.st = Math.random() < .5 ? 1 : 0; b.t = 14; }
    else { const c = walls[s].filter(w => Math.abs(w.x - p.x) < 11), w = c[Math.floor(Math.random() * c.length)]; b.tx = w.x + (Math.random() - .5) * w.w * .7; b.st = w.k; b.t = 7 + Math.random() * 6; }
  }
  const dx = b.tx - p.x;
  if (Math.abs(dx) > .2) { p.stance = b.st === 2 ? 1 : b.st; moveDef(s, Math.sign(dx), dt); }
  else { p.moving = false; p.stance = b.st; b.t = Math.min(b.t, 5); }
}
function botShoot(s, dt) {
  const p = G.P[s], q = G.P[1 - s], b = G.bot; b.t += dt; b.f = (b.f || 0) - dt;
  if (b.f <= 0) {
    b.f = .35; const hs = [[1.55, 1.2, .8], [1.1, .75, .4], [.2, .18, .15]][q.stance];
    const y = hs.find(y => clear(1 - s, p.nx, q.x, y, q.d)); b.see = y != null;
    const e = b.see ? .22 : 1.5, o = eyeOf(p), x = q.x + (Math.random() - .5) * 2 * e, Y = Math.max(.12, (y ?? hs[1]) + (Math.random() - .5) * e), D = q.d - o.d;
    b.ay = Math.atan2(-(x - o.x), D); b.ap = Math.atan2(Y - o.y, Math.hypot(D, x - o.x));
  }
  const k = Math.min(1, dt * 2.2); p.ay += (b.ay - p.ay) * k; p.ap += (b.ap - p.ap) * k;
  if (Math.abs(NESTS[p.nest] - p.nx) < .1 && Math.abs(b.ay - p.ay) + Math.abs(b.ap - p.ap) < .012 && b.t > (b.see ? 2.8 : 8)) { fire(s); b.t = 0; }
}

/* ---------- кадр ---------- */
let W = 0, H = 0, last = performance.now(), netT = 0, hudT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); clock += dt;
  if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; }
  camera(dt); cam.updateProjectionMatrix(); renderer.render(scene, cam);
}
function step(dt) {
  for (let i = fx.length; i--;) { const f = fx[i]; f.t -= dt; if (f.v) { f.v.y -= 7 * dt; f.m.position.addScaledVector(f.v, dt); } else f.m.material.opacity = Math.max(0, f.t / .3); if (f.t <= 0) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); fx.splice(i, 1); } }
  if (sayT > 0 && (sayT -= dt) <= 0) $('msg').classList.remove('on');
  recoil *= Math.exp(-dt * 6);
  if (!G) { men.forEach(m => m.root.visible = false); beam.visible = spot.visible = glint.visible = false; return; }
  const s = shooter(), def = 1 - s, S = G.P[s], D = G.P[def];
  if (!G.over) {
    if (def === me) { let x = joy.x, y = joy.y; if (keys.a || keys.arrowleft) x = -1; if (keys.d || keys.arrowright) x = 1; if (keys.w || keys.arrowup) y = -1; if (keys.s || keys.arrowdown) y = 1; moveDef(me, x * Math.cos(look.y) - y * Math.sin(look.y), dt); }
    else if (bot) botDefend(def, dt);
    if (G.pre > 0) { G.pre -= dt; if (G.pre <= 0) { if (s === me) setZoom(zoom); say(s === me ? 'Огонь!' : 'Вас видно!', 1.2); } }
    else {
      if (G.endIn < 0) G.t -= dt; G.cool -= dt;
      if (bot && s !== me) botShoot(s, dt);
      if (G.endIn >= 0) G.endIn = Math.max(0, G.endIn - dt);
      const done = G.endIn === 0 || G.endIn < 0 && G.t <= 0;
      if (done && owns(s)) endTurn();
      else if (G.t < -6) endTurn();
    }
  }
  if (!G) return;
  for (const i of [0, 1]) {
    const p = G.P[i];
    if (!owns(i) && p.net) { const k = 1 - Math.exp(-dt * 10), q = p.net; p.x += (q.x - p.x) * k; p.d += (q.d - p.d) * k; p.yaw += Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)) * k; p.ay += (q.ay - p.ay) * k * .6; p.ap += (q.ap - p.ap) * k * .6; p.stance = q.stance; p.moving = q.moving; p.nest = q.nest; }
    const tx = NESTS[p.nest], dx = tx - p.nx; p.nx += clamp(dx, -9 * dt, 9 * dt);
    const sh = i === shooter() && !(G.over && G.loser === i), m = men[i]; m.root.visible = !(sh && i === me) && !(!sh && i !== me && G.pre > 0 && !G.over);
    if (sh) { m.root.position.copy(toWorld(i, p.nx, 0, SHOOT_D + .3)); m.root.rotation.y = Math.PI - p.ay + (i ? Math.PI : 0); }
    else { m.root.position.copy(toWorld(i, p.x, 0, p.d)); m.root.rotation.y = p.yaw + (i ? Math.PI : 0); }
    poseMan(m, p, sh, dt);
  }
  items.forEach(i => { i.g.visible = G.pre <= 0; i.g.rotation.y += dt * 2; i.g.position.y = .45 + Math.sin(clock * 3 + i.x) * .06; });
  const seeBeam = !G.over && shooter() !== me && G.pre <= 0; beam.visible = spot.visible = glint.visible = seeBeam;
  if (seeBeam) { const p = G.P[shooter()], r = trace(shooter(), p.ay, p.ap), a = toWorld(me, ...r.a), b = toWorld(me, ...(r.c || r.b)); beam.geometry.setFromPoints([a, b]); spot.position.copy(b); glint.position.copy(a); glint.scale.setScalar(1 + Math.sin(clock * 9) * .35); }
  if (!bot && net && (netT += dt) > (net.slow ? .16 : .06)) { netT = 0; const p = G.P[me], r = v => Math.round(v * 1e4) / 1e4; send({ t: 'st', n: G.n, x: r(p.x), d: r(p.d), yaw: r(p.yaw), ay: r(p.ay), ap: r(p.ap), stance: p.stance, moving: p.moving, nest: p.nest, hp: p.hp, armor: p.armor }); }
  if ((hudT += dt) > .1) { hudT = 0; hud(); }
}
function hud() {
  const A = G.P[me], B = G.P[1 - me];
  for (const [id, p] of [['hpMe', A], ['hpEn', B]]) { $(id).style.width = p.hp + '%'; $(id).style.background = p.hp > 55 ? '#7fc97a' : p.hp > 25 ? '#f0b13f' : '#e2492f'; }
  const x = p => p.hp + (p.ammo ? ' · патроны +' + p.ammo : '') + (p.armor ? ' · броня' : '');
  $('exMe').textContent = x(A); $('exEn').textContent = x(B);
  $('time').textContent = G.pre > 0 ? Math.ceil(G.pre) : Math.max(0, Math.ceil(G.t));
  $('rnd').textContent = 'Раунд ' + ((G.n >> 1) + 1) + ' · выстрелов: ' + G.shots;
  $('fire').classList.toggle('wait', G.pre > 0 || G.cool > 0 || G.shots < 1);
}
const cl = new THREE.Vector3(), look = { y: 0, h: 4.3 }; let camX = 0, snap = true, menuA = 0;
function camera(dt) {
  if (!G) { menuA += dt * .05; cam.fov = 50; cam.position.set(-24 + Math.sin(menuA) * 3, 7, 9); cam.lookAt(12, -2, -14); snap = true; return; }
  const s = shooter(), p = G.P[me], g = sgn(me);
  if (s === me && !(G.over && G.loser === me)) {
    snap = true; const w = sway(clock), y = p.ay + w[0], a = p.ap + w[1] + recoil * .012;
    cam.position.copy(toWorld(me, p.nx, EYE, SHOOT_D)); const f = G.pre > 0 ? FOVS[0] : FOVS[zoom]; cam.fov += (f - cam.fov) * Math.min(1, dt * 14);
    cl.set(Math.sin(y) * Math.cos(a) * g, Math.sin(a), -Math.cos(y) * Math.cos(a) * g).add(cam.position); cam.lookAt(cl);
    for (const w of walls[me]) fade(w, 1);
  } else {
    cam.fov = W < H ? 68 : 54; if (snap) { camX = p.x; snap = false; } camX += (p.x - camX) * Math.min(1, dt * 6);
    const fx = Math.sin(look.y), fd = -Math.cos(look.y), cx = camX - fx * 6.2, cd = p.d - fd * 6.2;
    cam.position.copy(toWorld(me, cx, look.h, cd)); cam.lookAt(toWorld(me, camX + fx * 5, .6, p.d + fd * 5));
    for (const w of walls[me]) { const k = (w.d - p.d) / (cd - p.d), x = camX + (cx - camX) * k; fade(w, k > 0 && k < 1 && Math.abs(x - w.x) < w.w / 2 + 1 ? .3 : 1); }
  }
}
function fade(w, o) { if (w.m.opacity === o) return; for (const m of [w.m, w.em]) { m.opacity = o; m.transparent = o < 1; m.alphaTest = m === w.m ? .5 * o : 0; m.needsUpdate = true; } }

/* ---------- управление ---------- */
function setZoom(z) { zoom = z; document.querySelectorAll('#zoom .btn').forEach(b => b.classList.toggle('sel', +b.dataset.z === z)); const on = G && !G.over && shooter() === me && G.pre <= 0; $('scope').hidden = !(on && z > 0); $('dot').hidden = !(on && z === 0); }
function stanceUI() { document.querySelectorAll('#st .btn').forEach(b => b.classList.toggle('sel', +b.dataset.s === G.P[me].stance)); }
document.querySelectorAll('#zoom .btn').forEach(b => b.onpointerdown = () => setZoom(+b.dataset.z));
document.querySelectorAll('#st .btn').forEach(b => b.onpointerdown = () => { if (G && !G.over) { G.P[me].stance = +b.dataset.s; stanceUI(); } });
$('fire').onpointerdown = e => { e.preventDefault(); audio(); fire(me); };
let drag = null, sens = 1;
{ const S = $('sens'), set = v => { S.value = v; sens = Math.pow(1.22, S.value - 5); }; let v = 5; try { v = +localStorage.getItem('sniper-sens') || 5; } catch (e) { } set(v); S.oninput = () => { set(S.value); try { localStorage.setItem('sniper-sens', S.value); } catch (e) { } }; }
$('c').onpointerdown = e => { if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { $('c').setPointerCapture(e.pointerId); } catch (_) { } } };
$('c').onpointermove = e => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (!G || G.over) return;
  if (shooter() !== me) { look.y += dx * 3.4 / Math.max(W, 600); look.h = clamp(look.h + dy * .012, 1.2, 8); return; }
  if (G.pre > 0) return;
  const k = FOVS[zoom] * Math.PI / 180 / H * [1.3, 2.2, 2.6][zoom] * sens, p = G.P[me]; p.ay = clamp(p.ay + dx * k, -.95, .95); p.ap = clamp(p.ap - dy * k, -.35, .3);
};
$('c').onpointerup = $('c').onpointercancel = e => { if (drag && e.pointerId === drag.id) drag = null; };
const J = $('joy'); let jid = null;
function moveKnob() { J.firstElementChild.style.transform = `translate(${joy.x * 46}px,${joy.y * 46}px)`; }
function jm(e) { const r = J.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * .36), y = (e.clientY - r.top - r.height / 2) / (r.height * .36); const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } joy.x = x; joy.y = y; moveKnob(); }
J.onpointerdown = e => { jid = e.pointerId; try { J.setPointerCapture(jid); } catch (_) { } jm(e); };
J.onpointermove = e => { if (e.pointerId === jid) jm(e); };
J.onpointerup = J.onpointercancel = e => { if (e.pointerId === jid) { jid = null; joy.x = joy.y = 0; moveKnob(); } };
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.target.tagName === 'INPUT') return; keys[k] = true; if (k === ' ' && G) { e.preventDefault(); if (!e.repeat) fire(me); } });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => e.preventDefault());

/* ---------- меню и связь ---------- */
function show(id, title = 'Снайпер') { $('menu').hidden = false; for (const x of ['home', 'wait', 'end']) $(x).hidden = x !== id; $('ttl').textContent = title; $('stat').textContent = ''; }
const stat = t => $('stat').textContent = t;
function leave(msg) { if (net) { if (net.other) net.send({ t: 'bye' }); net.close(); } net = null; G = null; bot = false; $('hud').hidden = $('scope').hidden = $('dot').hidden = true; show('home'); stat(msg || ''); }
const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
let since = 0;
function host() {
  leave(); isHost = true; me = 0; lastRx = 0; since = Date.now(); const code = String(10000 + Math.floor(Math.random() * 90000)); stat('Создаю игру…');
  const n = net = new Net(code, 'h', { up() { if (net === n && !G) { show('wait', 'Код игры'); $('code').textContent = code; stat('Жду соперника…'); } }, data: rx });
}
function join(code) {
  if (!/^\d{5}$/.test(code)) return stat('Код состоит из 5 цифр.');
  leave(); isHost = false; me = 1; lastRx = 0; since = Date.now(); stat('Подключаюсь…');
  const n = net = new Net(code, 'j', { up() { if (net === n && !G) { stat('Ищу игру ' + code + '…'); n.send({ t: 'hello' }); } }, data: rx });
}
function begin() { seed0 = newSeed(); net.send({ t: 'go', seed: seed0 }); startMatch(seed0); }
function rx(m) {
  lastRx = Date.now();
  if (m.t === 'bye') return leave('Соперник вышел из игры.');
  if (m.t === 'hello' && isHost) return G ? send({ t: 'go', seed: seed0 }) : begin();
  if (m.t === 'go' && !isHost) { const s = m.seed >>> 0; if (!G || G.seed !== s) startMatch(s); return; }
  if (m.t === 'again' && isHost && G && G.over) return begin();
  if (!G || m.s !== G.seed) return; const en = 1 - me, P = G.P[en];
  if (m.t === 'st') {
    if (m.n > G.n) startTurn(m.n);
    if (m.n === G.n) { P.net = m; P.hp = clamp(+m.hp || 0, 0, 100); P.armor = !!m.armor; if (P.hp <= 0) finish(en); }
  }
  if (m.t === 'items' && Array.isArray(m.l)) { if (m.n > G.n) startTurn(m.n); if (m.n === G.n && shooter() === me && !items.length) setItems(en, m.l.filter(i => ITEM[i.k])); }
  if (m.t === 'pick' && m.n === G.n && items[m.i] && !items[m.i].gone) { const hp = P.hp; pick(m.i); P.hp = hp; }
  if (m.t === 'shot' && shooter() === en) applyShot(m);
  if (m.t === 'end') startTurn(m.n + 1);
  if (m.t === 'dead') finish(en);
}
setInterval(() => {
  if (!net) return; const now = Date.now();
  if (!G) {
    if (!net.open && now - since > 12000) stat('Нет связи с сервером. Проверьте интернет, я пробую снова…');
    else if (net.open && isHost) stat('Жду соперника…');
    else if (net.open) { net.send({ t: 'hello' }); if (now - since > 10000) stat('Пока не нашёл. Проверьте код и что у соперника открыт экран с кодом. Ищу дальше…'); }
    return;
  }
  send({ t: 'ping' });
  if (!G.over && shooter() !== me && items.length && items.every(i => !i.gone)) send({ t: 'items', n: G.n, l: items.map(i => ({ k: i.k, x: i.x, d: i.d })) });
  const q = now - lastRx; if (q > 60000) leave('Связь с соперником пропала.'); else if (q > 5000) say('Нет связи с соперником, жду…', 2.5);
}, 1500);
$('bHost').onclick = host;
$('bJoin').onclick = () => join($('inp').value.trim());
$('inp').onkeydown = e => { if (e.key === 'Enter') join($('inp').value.trim()); };
$('bBot').onclick = () => { leave(); bot = true; me = 0; startMatch(newSeed()); };
$('bCancel').onclick = $('bHome').onclick = () => leave();
$('bAgain').onclick = () => { if (bot) startMatch(newSeed()); else if (isHost) begin(); else { send({ t: 'again' }); stat('Начинаем…'); } };
$('bShare').onclick = async () => {
  const url = location.href.split('#')[0] + '#' + $('code').textContent;
  try { if (navigator.share) await navigator.share({ title: 'Снайпер', url }); else { await navigator.clipboard.writeText(url); stat('Ссылка скопирована. Жду соперника…'); } } catch (e) { if (e.name !== 'AbortError') stat('Ссылка: ' + url); }
};
buildWalls(20261227);
const h = location.hash.slice(1); if (/^\d{5}$/.test(h)) { $('inp').value = h; history.replaceState(null, '', location.pathname + location.search); join(h); }
if (window.__test) window.__t = { men, get G() { return G; }, get me() { return me; }, get walls() { return walls; }, get items() { return items; }, fire, clear, eyeOf, setZoom };
requestAnimationFrame(frame);
