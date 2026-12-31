import * as THREE from 'three';
import { Net } from './net.js';
import { Music } from './music.js';
import { Scenery } from './scenery.js';
import { makeBody } from './man.js';

const $ = id => document.getElementById(id);
const GAP = 17, ROW = 3, LINE = 4.15, THICK = .18, HIDE = 8, RUSH = 2, HOLE = .3;
const NESTS = [0], EYE = 1.55, SHOOT_D = .4;
const FOVS = [48, 14, 6.5];
const DMG = { head: 60, torso: 35, leg: 20, arm: 15 };
// Карты: gap и w — просветы и ширина стенок, h — высоты по кругу, move — стенки ездят
const MAPS = [
  { name: 'Пляж', cloth: ['#c8352b', '#2b5fa6'], level: 'простая', xmax: 13, gap: [1.2, .8], w: [3.4, 1.6], h: [2.3, 2.3, 1.45], order: [0, 2, 1], sky: '#8fd3ee', fog: '#c4e6ee', far: 260, hemi: ['#ffffff', '#c9a877', 2.1], sun: ['#fff3d6', 2.8], ground: '#ecd59a', rock: '#cdb48a', water: '#2fa7b8', wy: -7, decor: 'palm', style: 'wood', wall: ['#b98a55', '#a87848', '#c79a63'] },
  { name: 'Каньон', cloth: ['#2f62a8', '#6a35a0'], level: 'простая', xmax: 17, gap: [1.7, 1.7], w: [2.1, 2.2], h: [2.25, 1.42, .85], sky: '#e9b98a', fog: '#dcae84', far: 230, scenic: true, hemi: ['#ffe6c8', '#6a4a44', 1.7], sun: ['#ffd9a0', 2.6], ground: '#c58f63', rock: '#a5674a', water: '#4f7f86', wy: -21, decor: 'mesa', style: 'brick', wall: ['#b9ab97', '#a8937c', '#b98768'] },
  { name: 'Зима', level: 'средняя', xmax: 17, gap: [2.2, 1.8], w: [1.8, 1.7], h: [2.2, 1.35, .85], sky: '#c9d7e2', fog: '#d3dee6', far: 120, hemi: ['#eef5ff', '#8d9bb0', 2.1], sun: ['#fff1e0', 1.7], ground: '#eef3f7', rock: '#8794a3', water: '#7fa3b8', wy: -16, decor: 'pine', style: 'brick', cap: '#ffffff', snow: true, wall: ['#8b97a5', '#9a8f88', '#7f8fa3'] },
  { name: 'Логово дракона', level: 'сложная', note: 'дракон жжёт', xmax: 16.4, wx: 13.4, gap: [1.9, 1.5], w: [1.7, 1.5], h: [2.3, 1.45, 2.3], sky: '#b7cbe0', fog: '#c9d3d8', far: 190, cloth: ['#e0b11f', '#a3203a'], hemi: ['#ffffff', '#8a8f7a', 1.9], sun: ['#ffe2b0', 2.3], ground: '#8fae62', rock: '#9298a3', water: '#ff5a14', lava: true, wy: -13, decor: 'dragon', style: 'brick', dragon: true, burrow: 15.9, wall: ['#a9a89f', '#8d8c86', '#bdb7a3'] },
  { name: 'Завод', cloth: ['#1d8a58', '#7a2fa0'], level: 'сложная', note: 'стенки ездят', xmax: 17, gap: [3.2, 1.2], w: [1.7, 1.2], h: [2.3, 1.45, 2.3], sky: '#b8b79f', fog: '#b5b39c', far: 150, hemi: ['#f2efdc', '#5b5a52', 1.7], sun: ['#ffe9b8', 2.1], ground: '#8b8b84', rock: '#6f6d68', water: '#59684a', wy: -14, decor: 'plant', style: 'metal', move: true, wall: ['#c2503a', '#2f7ea1', '#d39a2d'] },
  { name: 'Новый год', level: 'средняя', note: 'гаснет свет', xmax: 17, sky: '#a9c8f2', fog: '#cfe0f7', far: 135, cloth: ['#1f3fae', '#d3261f'], hemi: ['#ffffff', '#a9b8dc', 1.9], sun: ['#fff0d6', 1.9], ground: '#dde6f6', rock: '#8fa3cc', water: '#5f93c4', wy: -18, decor: 'newyear', style: 'gift', snow: true, chimes: true, steps: [[11.5, .4], [7, .4], [2.6, .4]], wall: ['#c8322f', '#a9d8ee', '#f4f7ff'] },
];
// Куранты: через 13 секунд стрельбы свет гаснет на 5 секунд, и так каждые 18
const CHIME = { every: 18, dark: 13 };
const STEP_D = 3.12, STEP_END = 7.2;
const WX = () => M().wx || XMAX;
// Дракон: рёв за 2,5 секунды до огня, огонь 2 секунды, первый налёт на 9-й секунде стрельбы, дальше каждые 16
const DRAGON = { first: 9, every: 16, warn: 2.5, burn: 2, half: 3, dmg: 15 };
// Нора: 4 секунды полной безопасности в каждой за ход
const BURROW = { time: 4, edge: 14.6, rx: 1.75, ry: 1.95, rd: 1.5 };
const hAt = x => { let h = 0; for (const [e, dh] of M().steps || []) h += dh * clamp((e + .2 - Math.abs(x)) / .4, 0, 1); return h; };
let mapId = 1, XMAX = 17;
// Настройки боя: лазер и сколько бонусов выпадает за ход
const DROP = { 1: { n: 1, gap: 5 }, 2: { n: 3, gap: 5 }, 3: { n: 6, gap: 3 } };
const cleanOpt = o => ({ laser: !(o && o.laser === false), drop: o && DROP[o.drop] ? +o.drop : 2, kinds: o && Array.isArray(o.kinds) ? KINDS.filter(k => o.kinds.includes(k)) : KINDS });
let opt = cleanOpt();
const M = () => MAPS[mapId];
// Позы. th, sh, ar, fo: [наклон вперёд, в сторону] для левой и правой; rx, rz — наклон таза, tx, tz — корпуса, hx, hz — головы.
// side — боком к стрелку, long — вытянута вдоль стены (не разворачиваемся), mir — зеркалится по направлению ходьбы, pts — куда целится бот.
// Высоту таза и середину позы игра подбирает сама в fitPoses()
const both = (x, z = 0) => [[x, z], [x, z]];
const POSES = [
  { name: 'Стоя', v: 1.5, walk: .5, hy: .92, tx: .06, th: both(0), sh: both(0), ar: both(-.35, .1), fo: both(-.9), gun: 1, pts: [1.55, 1.2, .8] },
  { name: 'Присесть', v: .8, walk: .3, hy: .48, tx: .2, th: both(-1.5), sh: both(1.55), ar: both(-.75), fo: both(-.9), gun: 1, pts: [1.1, .75, .4] },
  { name: 'Лечь', v: .4, walk: .25, side: 1, long: 1, hy: .15, rx: 1.5, hx: -1.1, th: both(0), sh: both(0), ar: both(-2.9, .5), fo: both(0, -1.6), gun: 1, pts: [.2, .18, .15] },
  { name: 'Цапля', v: .9, fun: 1, hop: .16, hy: .92, th: [[-1.55, .1], [0, 0]], sh: [[2.2, 0], [0, 0]], ar: both(0, 1.6), fo: both(0, .25), flap: .3, pts: [1.65, 1.2, .9] },
  { name: 'Цветочек', v: .7, fun: 1, sway: .16, hy: .92, th: both(0, -.09), sh: both(0), ar: both(0, 2.35), fo: both(0, .95), petals: 1, pts: [1.65, 1.2, .8] },
  { name: 'Звезда', v: .9, fun: 1, sway: .1, hy: .78, th: both(0, .56), sh: both(0), ar: both(0, 2.05), fo: both(0), pts: [1.5, 1.1, .8] },
  { name: 'Шпагат', v: .3, fun: 1, hy: .17, th: both(0, 1.47), sh: both(0), ar: both(0, 1.55), fo: both(0), flap: .12, pts: [.9, .5, .3] },
  { name: 'Йога', v: .4, fun: 1, float: .05, hy: .24, th: both(-1.45, .8), sh: both(0, -2.25), ar: both(-.35, .45), fo: both(-.75, -.2), pts: [1, .6, .35] },
  { name: 'Буква «зю»', v: .7, side: 1, walk: .16, mid: 1, tx: 1.95, hx: -1.15, th: both(-1.05, .05), sh: both(1.75), ar: both(.7, .3), fo: both(.1), pts: [.75, .55, .3] },
  { name: 'Мостик', v: .3, side: 1, long: 1, walk: .08, mid: 1, rx: -1.57, tx: -.12, hx: -.75, th: both(.42, .1), sh: both(1.05), ar: both(1.8, .08), fo: both(-.2), pts: [.75, .6, .3] },
  { name: 'Бублик', v: .5, fun: 1, mir: 1, mid: 1, rz: -.42, tz: 1.2, hz: .3, th: both(0, .02), sh: both(0), ar: [[0, -3.7], [0, 3.7]], fo: [[0, -.95], [0, .95]], sway: .04, pts: [1.4, 1, .5] },
  { name: 'Струнка', v: 1.2, side: 1, walk: .14, th: both(0), sh: both(0), ar: both(.06, .02), fo: both(-.08), pts: [1.65, 1.2, .7] },
  { name: 'Уголок', v: .35, side: 1, long: 1, walk: .06, mid: 1, tx: -.1, th: both(-1.52, .04), sh: both(0), ar: both(-.5, .1), fo: both(-.45), pts: [.8, .5, .12] },
  { name: 'Берёзка', v: .25, side: 1, long: 1, mid: 1, rx: -2.98, tx: -.12, hx: 1.35, th: both(.1, .03), sh: both(0), ar: both(.55, .5), fo: both(-1.75, -.3), sway: .05, pts: [1.2, .7, .25] },
  { name: 'Ласточка', v: .5, side: 1, long: 1, mid: 1, rx: 1.4, hx: -.95, th: [[-1.4, 0], [.1, 0]], sh: both(0), ar: both(0, 1.45), fo: both(0, .1), flap: .14, pts: [1, .85, .5] },
];
const pose = i => POSES[i] || POSES[0];
const PART = { head: 'Голова', torso: 'Корпус', leg: 'Нога', arm: 'Рука' };
// Бонусы: n — название, t — что делает (для меню), say — надпись при подборе
const ITEM = {
  ammo: { n: 'Патрон', t: '+1 выстрел на ваш ход', say: '+1 патрон' },
  med: { n: 'Аптечка', t: '+20 жизни', say: '+20 жизни' },
  armor: { n: 'Бронежилет', t: 'первое попадание вдвое слабее', say: 'Бронежилет' },
  smoke: { n: 'Дым', t: 'облако закрывает вас 5 секунд', say: 'Дым на 5 секунд' },
  shoes: { n: 'Кроссовки', t: 'вдвое быстрее до конца хода', say: 'Вы вдвое быстрее' },
  ghost: { n: 'Невидимка', t: 'вас не видно 3 секунды', say: 'Вы невидимы 3 секунды' },
  fix: { n: 'Ремонт', t: 'заделывает 2 случайные дыры', say: 'Две дыры заделаны' },
  decoy: { n: 'Двойник', t: 'выбегает из вас в другую сторону', say: 'Двойник побежал' },
  less: { n: 'Минус патрон', t: 'сразу забирает у врага один патрон', say: 'У врага минус патрон' },
  power: { n: 'Разрывная пуля', t: 'ваш следующий выстрел в 1,5 раза сильнее', say: 'Разрывная пуля' },
  thermal: { n: 'Тепловизор', t: 'в свой ход 3 секунды видите сквозь стены', say: 'Тепловизор на ваш ход' },
  steady: { n: 'Твёрдая рука', t: 'в свой ход прицел не качается', say: 'Твёрдая рука на ваш ход' },
  rush: { n: 'Спешка', t: 'враг в свою очередь прячется всего 2 секунды', say: 'Врагу на прятки всего 2 секунды' },
  box: { n: 'Сюрприз', t: 'хорошее или плохое, как повезёт', say: 'Сюрприз' },
};
const KINDS = Object.keys(ITEM);
const BOX = { ammo: '+1 патрон', med: '+20 жизни', armor: 'бронежилет', shoes: 'кроссовки', flower: 'вы Цветочек на 5 секунд!', slow: 'ноги прилипли на 5 секунд!' };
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
// Графика: «Красиво» или «Быстро», у каждого планшета своя
let gfx = 'hi'; try { if (localStorage.getItem('sniper-gfx') === 'lo') gfx = 'lo'; } catch (e) { }
let sharp = 1; const applyGfx = () => renderer.setPixelRatio(Math.min(devicePixelRatio || 1, gfx === 'hi' ? 1.75 : 1.1) * sharp); applyGfx();
// если кадры идут реже 33 в секунду, понемногу снижаем чёткость картинки
let slowT = 0, slowN = 0;
function watchFps(ms) {
  if (ms > 400 || document.hidden) { slowT = slowN = 0; return; } slowT += ms; slowN++;
  if (slowT < 2500) return; const avg = slowT / slowN; slowT = slowN = 0; if (avg > 30 && sharp > .56) { sharp = Math.max(.55, sharp * .82); applyGfx(); W = 0; }
}
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog('#fff', 55, 210);
const cam = new THREE.PerspectiveCamera(50, 1, .1, 400);
const hemi = new THREE.HemisphereLight(); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd9a0', 2.6);
sun.position.set(-38, 34, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 110 });
sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
scene.add(sun);
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .95, ...o });
const sides = [new THREE.Group(), new THREE.Group()];
sides[1].rotation.y = Math.PI; scene.add(...sides);

let land = [], snow = null, blink = [], night = 0, burrowWin = [];
function windowsTex(r) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#05070d'; x.fillRect(0, 0, 64, 128);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) if (r() < .42) { x.fillStyle = ['#ffd58a', '#ffe9b8', '#9fc4ff'][r() * 3 | 0]; x.fillRect(i * 8 + 2, j * 8 + 2, 4, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
const DECOR = {
  palm(g, r, rock) {
    const tr = mat('#9a7347'), lf = mat('#3f9a4b', { side: THREE.DoubleSide, flatShading: true }), leaf = new THREE.ConeGeometry(.5, 3.4, 4); leaf.scale(1, 1, .25); leaf.translate(0, 1.7, 0);
    for (let i = 0; i < 20; i++) {
      const h = 5 + r() * 4, p = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, h, 6), tr); t.position.y = h / 2; t.castShadow = true; p.add(t);
      for (let k = 0; k < 7; k++) { const q = new THREE.Group(), m = new THREE.Mesh(leaf, lf); m.rotation.x = 1.75 + r() * .3; q.rotation.y = k * .9; q.position.y = h; q.add(m); p.add(q); }
      p.position.set(-62 + i * 6.5 + r() * 3, 0, GAP + 15 + r() * 22); p.rotation.z = (r() - .5) * .25; g.add(p);
    }
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(9 + r() * 9, 9, 6), mat('#6fae63', { flatShading: true })); m.scale.y = .6; m.position.set(-90 + i * 22, -1, GAP + 62 + r() * 12); g.add(m); }
  },
  pine(g, r, rock) {
    const gr = mat('#3f6357', { flatShading: true }), wh = mat('#f4f8fb', { flatShading: true }), tr = mat('#5d4634');
    for (let i = 0; i < 46; i++) {
      const p = new THREE.Group(), h = 3 + r() * 4, t = new THREE.Mesh(new THREE.CylinderGeometry(.15, .22, 1, 5), tr); t.position.y = .4; p.add(t);
      for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(new THREE.ConeGeometry(1.5 - k * .38, h * .45, 7), gr), b = new THREE.Mesh(new THREE.ConeGeometry(1.05 - k * .3, h * .27, 7), wh); a.position.y = .9 + h * (.2 + k * .25); b.position.y = a.position.y + h * .095; p.add(a, b); }
      p.position.set((r() - .5) * 120, 0, GAP + 14 + r() * 34); g.add(p);
    }
    for (let i = 0; i < 12; i++) { const h = 18 + r() * 24, m = new THREE.Mesh(new THREE.ConeGeometry(h * .8, h, 6), wh); m.position.set(-100 + i * 18, h / 2 - 2, GAP + 72 + r() * 14); m.rotation.y = r() * 3; g.add(m); }
  },
  dragon(g, r, rock) {
    const dk = mat('#5b5f69', { flatShading: true }), gl = c => new THREE.MeshBasicMaterial({ color: c, fog: false }), snowM = mat('#eef2f7', { flatShading: true });
    // горы и вулкан
    for (let i = 0; i < 15; i++) { const h = 22 + r() * 26, x = -112 + i * 16, z = GAP + 72 + r() * 14; if (Math.abs(x - 38) < 14) continue; const a = new THREE.Mesh(new THREE.ConeGeometry(h * .62, h, 6), rock), b = new THREE.Mesh(new THREE.ConeGeometry(h * .2, h * .32, 6), snowM); a.position.set(x, h / 2 - 2, z); b.position.set(x, h * .84 - 1.9, z); a.rotation.y = b.rotation.y = r() * 3; g.add(a, b); }
    const v = new THREE.Mesh(new THREE.CylinderGeometry(6, 30, 38, 9), mat('#5a4a48', { flatShading: true })); v.position.set(38, 17, GAP + 76); const lv = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.3, 1.4, 9), gl('#ff7a1f')); lv.position.set(38, 36.4, GAP + 76); g.add(v, lv);
    for (const q of [-.5, .1, .6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 24, .6), gl('#ff5a14')); m.position.set(38 + q * 14, 24, GAP + 76 - 17 + Math.abs(q) * 4); m.rotation.set(.56, 0, -q * .7); g.add(m); }
    // разрушенная крепость
    for (const [x, h, R] of [[-26, 17, 3], [-14, 11, 2.3], [-37, 12, 2.6]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.12, h, 10), dk); t.position.set(x, h / 2, GAP + 34); g.add(t); for (let k = 0; k < 8; k++) if (r() < .75) { const a = k / 8 * 6.283, m = new THREE.Mesh(new THREE.BoxGeometry(R * .5, 1.2, R * .4), dk); m.position.set(x + Math.cos(a) * R * .9, h + .5, GAP + 34 + Math.sin(a) * R * .9); m.rotation.y = -a; g.add(m); } const w = new THREE.Mesh(new THREE.PlaneGeometry(.7, 1.5), gl('#ffcf6b')); w.position.set(x, h * .68, GAP + 34 - R * 1.08); w.rotation.y = Math.PI; g.add(w); }
    for (const [x, w, h] of [[-20, 8, 7], [-31.5, 7, 6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.6), dk); m.position.set(x, h / 2, GAP + 34); g.add(m); }
    // деревья
    const tr = mat('#6b4c32'), lf = [mat('#5c8a45', { flatShading: true }), mat('#7a9c3d', { flatShading: true }), mat('#b58a35', { flatShading: true })];
    for (let i = 0; i < 22; i++) { const h = 3 + r() * 3, x = -60 + i * 5.6 + r() * 3, z = GAP + 18 + r() * 14, t = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, h, 6), tr), c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + r() * 1.2, 0), lf[i % 3]); t.position.set(x, h / 2, z); c.position.set(x, h + .8, z); g.add(t, c); }
    // норы на краях: круглая дверь, окошко светится, когда внутри кто-то есть
    const B = M().burrow, hill = mat('#6f9a49', { flatShading: true }), door = mat('#2f7d52'), rim = mat('#8a6238'), wins = [];
    for (const q of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), hill); h.scale.set(BURROW.rx, BURROW.ry, BURROW.rd); h.position.set(q * B, 0, GAP + LINE); h.castShadow = true;
      const z = GAP + LINE - BURROW.rd - .06, d = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .14, 24), door), o = new THREE.Mesh(new THREE.TorusGeometry(.66, .09, 8, 26), rim), kn = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), mat('#ffd23f')), w = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .1, 16), gl('#4a5a55')), wo = new THREE.Mesh(new THREE.TorusGeometry(.25, .05, 6, 18), rim), ch = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .8, 7), dk);
      d.rotation.x = w.rotation.x = Math.PI / 2; d.position.set(q * B - q * .1, .66, z); o.position.copy(d.position); kn.position.set(q * B - q * .1, .66, z - .1); w.position.set(q * B - q * 1.02, 1.05, z + .3); wo.position.copy(w.position); ch.position.set(q * B + q * .7, 1.95, GAP + LINE); g.add(h, d, o, kn, w, wo, ch); wins.push(w.material);
    }
    burrowWin.push(wins);
  },
  newyear(g, r, rock) {
    const wh = mat('#f6f9ff', { flatShading: true }), gr = mat('#4fa677', { flatShading: true }), glow = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
    // ступеньки
    const hs = M().steps; let y = 0; const st = mat('#8ea3d6'), top = mat('#e9f0fc');
    for (const [e, dh] of hs) { const D = STEP_END - STEP_D, b = new THREE.Mesh(new THREE.BoxGeometry(e * 2, dh, D), st), t = new THREE.Mesh(new THREE.BoxGeometry(e * 2 + .06, .05, D), top); b.position.set(0, y + dh / 2, GAP + (STEP_D + STEP_END) / 2); y += dh; t.position.set(0, y - .024, b.position.z + .01); for (const q of [b, t]) { q.receiveShadow = true; g.add(q); } }
    // ёлка с гирляндой
    const tree = new THREE.Group(), cs = ['#ff4b3e', '#ffd23f', '#4fd1ff', '#7dff7a', '#ff8ad8'], bulbs = [new THREE.Group(), new THREE.Group()];
    for (let k = 0; k < 5; k++) { const R = 4.3 - k * .8, h = 4.2, yy = 1.6 + k * 2.3, c = new THREE.Mesh(new THREE.ConeGeometry(R, h, 12), gr); c.position.y = yy + h / 2; tree.add(c); const n = 15 - k * 2; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k, b = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), glow(cs[(i + k) % 5])); b.position.set(Math.cos(a) * R * .93, yy + .3, Math.sin(a) * R * .93); bulbs[i % 2].add(b); } }
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, 2, 8), mat('#5d4634')); tr.position.y = 1; tree.add(tr, ...bulbs);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.75), glow('#ffe66b')); star.position.y = 15.7; tree.add(star); tree.position.set(0, 0, GAP + 18); g.add(tree); blink.push(bulbs);
    // домики
    const ts = [0, 1].map(() => windowsTex(r)), wc = ['#e8b9a6', '#cbbde6', '#b5d6e4', '#eed6a8'];
    for (let i = 0; i < 14; i++) { const x = -78 + i * 12, w = 8, h = 6 + r() * 4, tx = ts[i % 2]; if (Math.abs(x) < 7) continue; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 7), new THREE.MeshStandardMaterial({ color: wc[i % 4], emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .45 })), f = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4, 4), wh); const z = GAP + 25 + r() * 8; b.position.set(x, h / 2 - .3, z); f.position.set(x, h + 1.7, z); f.rotation.y = Math.PI / 4; g.add(b, f); }
    // башня с часами
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#3a2a1c'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.moveTo(64 + Math.cos(a) * 45, 64 + Math.sin(a) * 45); x.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); x.stroke(); }
    x.lineWidth = 7; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 34); x.moveTo(64, 64); x.lineTo(56, 24); x.stroke();
    const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace;
    const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 19, 6), mat('#d99a86')), tf = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), new THREE.MeshBasicMaterial({ map: ct, fog: false })), tt = new THREE.Mesh(new THREE.ConeGeometry(4.8, 6, 4), wh);
    tw.position.set(-15, 9.5, GAP + 27); tf.position.set(-15, 15, GAP + 23.95); tf.rotation.y = Math.PI; tt.position.set(-15, 22, GAP + 27); tt.rotation.y = Math.PI / 4; g.add(tw, tf, tt);
    // гирлянда над площадью
    for (let i = 0; i < 40; i++) { const u = i / 39, b = new THREE.Mesh(new THREE.SphereGeometry(.12, 6, 5), glow(cs[i % 5])); b.position.set(-20 + u * 40, 6.4 - Math.abs(Math.sin(u * Math.PI * 4)) * 1.3, GAP + 10.8); g.add(b); }
  },
  plant(g, r, rock) {
    const cs = ['#8f6f5a', '#76828a', '#a08c63'].map(c => mat(c)), red = mat('#b8462f'), wh = mat('#e6e2d6');
    for (let i = 0; i < 16; i++) { const w = 10 + r() * 8, h = 6 + r() * 8, m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 9), cs[i % 3]); m.position.set(-100 + i * 13, h / 2, GAP + 34 + r() * 14); g.add(m); }
    for (let i = 0; i < 6; i++) { const h = 24 + r() * 12, x = -60 + i * 24 + r() * 8, z = GAP + 40 + r() * 10; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - k * .12, 1.62 - k * .12, h / 5, 12), k % 2 ? wh : red); m.position.set(x, h / 5 * (k + .5), z); g.add(m); } }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(38, .06, .5), mat('#3c3b38')); rail.position.set(0, .02, GAP + ROW); g.add(rail);
  },
};
function landscape() {
  for (const o of land) { o.parent.remove(o); o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { const t = q.material.emissiveMap; if (t) t.dispose(); q.material.dispose(); } if (q.isInstancedMesh) q.dispose(); }); }
  Scenery.clear(scene); renderer.toneMapping = THREE.NoToneMapping;
  land = []; snow = null; blink = []; burrowWin = []; night = 0; const m = M(), r = rng(7), rock = mat(m.rock, { flatShading: true }), sand = mat(m.ground, { flatShading: true });
  XMAX = m.xmax; scene.background.set(m.sky); scene.fog.color.set(m.fog); scene.fog.far = m.far; scene.fog.near = m.far * .27;
  hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; sun.color.set(m.sun[0]); sun.intensity = m.sun[1];
  if (m.scenic) {
    land = Scenery.canyon({ scene, renderer, sides, hi: gfx === 'hi', GAP, wy: m.wy }); hemi.intensity = .35; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    for (const l of land.slice(0, 2)) for (let i = -1; i < 2; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .5, 4, 10), mat('#8d7a55')); b.rotation.z = Math.PI / 2; b.position.set(i * .66, .13, GAP + .25); b.castShadow = b.receiveShadow = true; l.add(b); }
    return;
  }
  for (const side of sides) {
    const g = new THREE.Group(); side.add(g); land.push(g);
    const top = new THREE.PlaneGeometry(150, 60, 50, 20); top.rotateX(-Math.PI / 2);
    const p = top.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 30; if (z > 13 || Math.abs(x) > 21) p.setY(i, r() * 1.2 * Math.min(1, Math.max(z - 13, Math.abs(x) - 21) / 6)); }
    top.computeVertexNormals();
    const t = new THREE.Mesh(top, sand); t.position.set(0, 0, GAP + 30); t.receiveShadow = true; g.add(t);
    const cl = new THREE.PlaneGeometry(150, 30, 60, 10), q = cl.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) < 14.9) q.setZ(i, (r() - .25) * 2.6);
    cl.rotateY(Math.PI); cl.computeVertexNormals();
    const c = new THREE.Mesh(cl, rock); c.position.set(0, -15, GAP); g.add(c);
    DECOR[m.decor](g, r, rock);
    for (let i = 0; i < 22; i++) {
      const s = .3 + r() * .9, b = new THREE.Mesh(new THREE.DodecahedronGeometry(s), rock);
      b.position.set((r() - .5) * 60, s * .3, GAP + 12 + r() * 12); b.rotation.set(r() * 3, r() * 3, 0); b.castShadow = true; g.add(b);
    }
    for (const n of NESTS) for (let i = -1; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .5, 3, 8), mat('#8d7a55')); b.rotation.z = Math.PI / 2;
      b.position.set(n + i * .66, .13, GAP + .25); g.add(b);
    }
  }
  const g = new THREE.Group(); scene.add(g); land.push(g);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), m.lava ? new THREE.MeshBasicMaterial({ color: m.water }) : mat(m.water, { roughness: .35 }));
  w.rotation.x = -Math.PI / 2; w.position.y = m.wy; g.add(w);
  const sb = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#fff0c9', fog: false }));
  sb.position.set(-190, 52, 0); sb.rotation.y = Math.PI / 2; g.add(sb);
  if (m.snow) {
    const a = new Float32Array(2400 * 3); for (let i = 0; i < 2400; i++) { a[i * 3] = (Math.random() - .5) * 60; a[i * 3 + 1] = Math.random() * 16; a[i * 3 + 2] = (Math.random() - .5) * 64; }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(a, 3));
    snow = new THREE.Points(bg, new THREE.PointsMaterial({ color: '#ffffff', size: .06, transparent: true, opacity: .85 })); snow.frustumCulled = false; g.add(snow);
  }
}
const black = new THREE.Color('#04050b'), tmpC = new THREE.Color();
const chimePhase = () => (G.tau - G.hide) % CHIME.every;
const isDark = () => !!(M().chimes && G && !G.over && G.pre <= 0 && G.tau > G.hide && chimePhase() >= CHIME.dark);
let bellAt = -1;
function chimes(dt) {
  if (!M().chimes) return;
  for (const [a, b] of blink) { const on = Math.floor(clock * 1.6) % 2; a.visible = !!on; b.visible = !on; }
  const d = isDark(); night += ((d ? (shooter() === me ? 1 : .86) : 0) - night) * Math.min(1, dt * 7); const m = M(), k = 1 - night * .97;
  hemi.intensity = m.hemi[2] * k; sun.intensity = m.sun[1] * k; scene.background.set(m.sky).lerp(black, night * .93); scene.fog.color.set(m.fog).lerp(black, night * .93);
  if (G && !G.over && G.pre <= 0 && G.tau > G.hide) {
    const q = Math.floor((chimePhase() - CHIME.dark + 1) / .5);
    if (q !== bellAt) { bellAt = q; if (q >= 0 && q <= 2) { tone(392, 388, 1.7, .4); tone(784, 780, 1.1, .16); tone(1080, 1070, .7, .08); if (q === 0) say('Бьют куранты! Сейчас погаснет свет', 1.4); } }
  }
}
// ---------- дракон ----------
const dragon = (() => {
  const g = new THREE.Group(), sk = mat('#b3382c', { flatShading: true }), be = mat('#e0a24a', { flatShading: true }), wm = mat('#8c2430', { side: THREE.DoubleSide, flatShading: true }), hn = mat('#f0e6cf');
  const add = (p, geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); p.add(q); return q; };
  // смотрит вдоль +z
  add(g, new THREE.SphereGeometry(1, 10, 8), sk, 0, 0, 0).scale.set(1.15, 1.05, 2.3); add(g, new THREE.SphereGeometry(.9, 9, 7), be, 0, -.35, .2).scale.set(.95, .85, 1.95);
  const neck = new THREE.Group(); neck.position.set(0, .4, 1.9); g.add(neck);
  for (let i = 0; i < 5; i++) { add(neck, new THREE.SphereGeometry(.56 - i * .05, 8, 6), sk, 0, i * .3, i * .52); add(neck, new THREE.ConeGeometry(.13, .5, 4), hn, 0, i * .3 + .62, i * .52 - .1, -.3); }
  const head = new THREE.Group(); head.position.set(0, 1.45, 2.9); neck.add(head);
  add(head, new THREE.BoxGeometry(.85, .62, 1), sk, 0, 0, 0); add(head, new THREE.BoxGeometry(.62, .3, 1), sk, 0, .02, .85); const jaw = add(head, new THREE.BoxGeometry(.56, .16, .95), be, 0, -.26, .75, .3);
  for (const q of [-1, 1]) { add(head, new THREE.ConeGeometry(.13, .95, 6), hn, q * .32, .5, -.5, -1); add(head, new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe23f' }), q * .4, .16, .32); add(g, new THREE.CylinderGeometry(.2, .3, 1, 6), sk, q * .7, -1, -.6, .7); }
  const tail = []; for (let i = 0; i < 8; i++) tail.push(add(g, new THREE.SphereGeometry(.62 - i * .065, 7, 5), sk, 0, .1, -2 - i * .72)); add(tail[7], new THREE.ConeGeometry(.45, .9, 4), hn, 0, 0, -.5, -Math.PI / 2);
  for (let i = 0; i < 5; i++) add(g, new THREE.ConeGeometry(.17, .6, 4), hn, 0, 1.15 - Math.abs(i - 2) * .06, 1.4 - i * .75, -.35);
  const wings = [-1, 1].map(q => {
    const a = new THREE.Group(), b = new THREE.Group(), tri = v => { const x = new THREE.BufferGeometry(); x.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); x.computeVertexNormals(); return new THREE.Mesh(x, wm); };
    a.position.set(q * .8, .6, .5); a.add(tri([0, 0, .9, q * 3.4, 0, 1.2, 0, 0, -1.7, q * 3.4, 0, 1.2, q * 3.2, 0, -2.2, 0, 0, -1.7])); b.position.set(q * 3.4, 0, 0); b.add(tri([0, 0, 1.2, q * 3.6, 0, -.6, q * -.2, 0, -2.2, q * 3.6, 0, -.6, q * 1.7, 0, -2.8, q * -.2, 0, -2.2])); add(a, new THREE.CylinderGeometry(.1, .15, 3.4, 5), sk, q * 1.7, 0, 1.05, 0, Math.PI / 2); a.add(b); g.add(a); return { a, b, q };
  });
  g.scale.setScalar(1.25); g.visible = false; scene.add(g);
  const flame = new THREE.Group(), fm = ['#ff5a14', '#ff9a24', '#ffd84a'].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, fog: false })), breath = [], fire = [];
  for (let i = 0; i < 26; i++) { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), fm[i % 3]); flame.add(q); breath.push(q); }
  for (let i = 0; i < 30; i++) { const q = new THREE.Mesh(new THREE.ConeGeometry(.34, 1.5, 6), fm[i % 3]); flame.add(q); fire.push(q); }
  scene.add(flame); flame.visible = false;
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(DRAGON.half * 2, 4.6), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: .4, depthWrite: false, fog: false })); zone.rotation.x = -Math.PI / 2; zone.visible = false; scene.add(zone);
  return { g, neck, head, jaw, tail, wings, flame, breath, fire, zone };
})();
// налёт: k — номер, phi — секунды от начала огня (до нуля предупреждение)
function raid() {
  if (!M().dragon || !G || G.over || G.pre > 0) return null; const f = G.tau - G.hide; if (f < DRAGON.first - 1.5) return null;
  const k = Math.max(0, Math.floor((f - DRAGON.first + 1.5) / DRAGON.every)), q = rng(G.seed + G.n * 131 + k * 17); q();
  return { k, phi: f - DRAGON.first - k * DRAGON.every - DRAGON.warn, x: (q() - .5) * 20, dir: q() < .5 ? -1 : 1 };
}
let roared = -1, dragPos = new THREE.Vector3(0, 40, 90), dragPrev = new THREE.Vector3(), dragTo = new THREE.Vector3();
function dragonStep(dt) {
  const D = dragon, on = !!M().dragon; D.g.visible = on; if (!on) { D.zone.visible = D.flame.visible = false; return; }
  const R = raid(), att = R && R.phi < 4.5, def = G ? 1 - shooter() : 0, warn = R && R.phi > -DRAGON.warn && R.phi < 0, burn = R && R.phi >= 0 && R.phi < DRAGON.burn;
  if (att) { const p = R.phi - .8; dragTo.copy(toWorld(def, R.x + p * 8 * R.dir, 5.4 + p * p * 1.2, -10)); }
  else { const a = clock * .28; dragTo.set(Math.cos(a) * 55, 25 + Math.sin(a * 2.3) * 4, Math.sin(a) * 46); }
  dragPrev.copy(dragPos); dragPos.lerp(dragTo, Math.min(1, dt * (att ? 5 : 1.1))); D.g.position.copy(dragPos);
  const vx = dragPos.x - dragPrev.x, vz = dragPos.z - dragPrev.z; if (Math.hypot(vx, vz) > .001) { const y = Math.atan2(vx, vz); D.g.rotation.y += Math.atan2(Math.sin(y - D.g.rotation.y), Math.cos(y - D.g.rotation.y)) * Math.min(1, dt * 4); }
  const fl = Math.sin(clock * (att ? 7 : 3.4)); for (const w of D.wings) { w.a.rotation.z = w.q * (.15 + fl * .55); w.b.rotation.z = w.q * (-.1 + Math.sin(clock * (att ? 7 : 3.4) - .9) * .55); }
  D.tail.forEach((t, i) => { t.position.x = Math.sin(clock * 2.2 - i * .5) * i * .09; }); D.neck.rotation.x += ((burn ? .75 : 0) - D.neck.rotation.x) * Math.min(1, dt * 6); D.jaw.rotation.x = burn || warn ? .75 : .2;
  D.zone.visible = !!(warn || burn); if (D.zone.visible) { D.zone.position.copy(toWorld(def, R.x, .05, LINE)); D.zone.material.opacity = warn ? .62 + Math.sin(clock * 12) * .25 : .6; }
  D.flame.visible = !!burn;
  if (burn) {
    D.g.updateMatrixWorld(true); const m = D.head.localToWorld(new THREE.Vector3(0, -.1, 1.3)), z = toWorld(def, R.x, .4, LINE);
    D.breath.forEach((q, i) => { const u = (i / 26 + clock * 1.8) % 1; q.position.lerpVectors(m, z, u); q.position.x += Math.sin(i * 7 + clock * 9) * u * 1.7; q.position.y += Math.cos(i * 5 + clock * 8) * u * .5; q.scale.setScalar(.4 + u * 2.3); });
    D.fire.forEach((q, i) => { q.position.copy(toWorld(def, R.x + ((i * .618) % 1 - .5) * DRAGON.half * 1.9, .55, LINE - 1.1 + (i % 5) * .55)); q.scale.setScalar(.7 + Math.abs(Math.sin(clock * 11 + i * 2)) * .75); });
  }
  if (G) burrowWin.forEach((w, i) => w.forEach((m, j) => m.color.set(i === def && G.P[def].inB && (G.P[def].x > 0) === !!j ? '#ffd23f' : '#4a5a55')));
  if (!R) return;
  const id = G.n * 100 + R.k;
  if (warn && roared !== id) { roared = id; tone(210, 60, 1.3, .55); tone(150, 48, 1.5, .4); noise(900, 1.4, .5, 'bandpass'); say(def === me ? 'Дракон! Бегите из красной полосы!' : 'Дракон летит на соперника!', 2.3); }
  if (burn && G.burnSnd !== id) { G.burnSnd = id; noise(1400, 2, .6); }
  const p = G.P[def];
  if (R.phi > .25 && R.phi < DRAGON.burn && owns(def) && G.burnt !== id && !p.inB && Math.abs(p.x - R.x) < DRAGON.half) { G.burnt = id; const d = Math.min(DRAGON.dmg, p.hp - 1); p.hp -= d; if (def === me) { say('Огонь дракона −' + d, 1.8); hitSound(false); flash(); } }
}
let landOf = -1;
function setMap(i) { mapId = MAPS[i] ? i : 1; for (const l of [men, decoys]) l.forEach((m, k) => m.cloth.color.set((M().cloth || ['#5f7350', '#7a4f3f'])[k])); if (landOf !== mapId) { landOf = mapId; landscape(); } }

/* ---------- стены ---------- */
let walls = [[], []];
// круги снеговика: [высота центра, радиус]
const SNOWMAN = [[.6, .72], [1.4, .52], [1.95, .34]];
const inSnowman = (u, v) => SNOWMAN.some(([y, R]) => Math.hypot(u, v - y) < R);
function makeWall(side, w, r) {
  const K = 72, cv = document.createElement('canvas'); cv.width = w.w * K; cv.height = w.h * K;
  const x = cv.getContext('2d'), base = w.color || M().wall[w.k], st = w.style || M().style;
  x.fillStyle = base; x.fillRect(0, 0, cv.width, cv.height);
  if (st === 'wood') for (let i = 0; i * K * .3 < cv.width; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,235,205' : '40,20,10'},${.05 + r() * .16})`; x.fillRect(i * K * .3 + 2, 0, K * .3 - 3, cv.height); x.fillStyle = 'rgba(50,28,14,.5)'; x.fillRect(i * K * .3, 0, 2, cv.height); }
  if (st === 'metal') { for (let i = 0; i * K * .16 < cv.width; i++) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(i * K * .16, 0, K * .05, cv.height); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(i * K * .16 + K * .06, 0, K * .04, cv.height); } x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, 0, cv.width, K * .08); x.fillRect(0, cv.height - K * .08, cv.width, K * .08); }
  if (st === 'gift') {
    x.fillStyle = 'rgba(255,255,255,.22)'; for (let j = 0; j * K * .4 < cv.height; j++) for (let i = 0; i * K * .4 < cv.width; i++) { x.beginPath(); x.arc((i + (j % 2) * .5) * K * .4, j * K * .4 + K * .15, K * .06, 0, 7); x.fill(); }
    x.fillStyle = w.ribbon; x.fillRect(cv.width / 2 - K * .16, 0, K * .32, cv.height); x.fillRect(0, cv.height * .42, cv.width, K * .32);
  }
  if (st === 'ice') { for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,255,255,${.15 + r() * .5})`; x.lineWidth = 1 + r() * 5; const a = r() * cv.width, b = r() * cv.height; x.beginPath(); x.moveTo(a, b); x.lineTo(a + K * (.2 + r() * .5), b - K * (.2 + r() * .6)); x.stroke(); } x.strokeStyle = 'rgba(60,120,160,.55)'; x.lineWidth = 3; for (let j = 1; j * K * .74 < cv.height; j++) { x.beginPath(); x.moveTo(0, j * K * .74); x.lineTo(cv.width, j * K * .74); x.stroke(); } }
  if (st === 'snowman') {
    x.clearRect(0, 0, cv.width, cv.height); const Y = v => cv.height - v * K, X = cv.width / 2, disc = (v, R, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y(v), R * K, 0, 7); x.fill(); };
    for (const [v, R] of SNOWMAN) { disc(v, R, '#b9c6e2'); x.save(); x.beginPath(); x.arc(X, Y(v), R * K, 0, 7); x.clip(); disc(v + R * .12, R * .95, '#fbfdff'); x.restore(); }
    x.fillStyle = '#22252f'; for (const u of [-.11, .11]) { x.beginPath(); x.arc(X + u * K, Y(2), K * .04, 0, 7); x.fill(); } for (const v of [1.2, 1.4]) { x.beginPath(); x.arc(X, Y(v), K * .045, 0, 7); x.fill(); }
    x.fillStyle = '#ff8a2b'; x.beginPath(); x.moveTo(X, Y(1.95)); x.lineTo(X + K * .3, Y(1.88)); x.lineTo(X, Y(1.86)); x.fill(); x.fillStyle = '#c8322f'; x.fillRect(X - K * .3, Y(1.74), K * .6, K * .13);
  }
  const bh = K * .24, bw = K * .52;
  if (st === 'brick') for (let j = 0; j * bh < cv.height; j++) for (let i = -1; i * bw < cv.width; i++) {
    x.fillStyle = `rgba(${r() > .5 ? '255,235,205' : '40,20,15'},${r() * .16})`;
    x.fillRect(i * bw + (j % 2) * bw / 2 + 1.5, j * bh + 1.5, bw - 3, bh - 3);
  }
  x.strokeStyle = 'rgba(50,30,22,.35)'; x.lineWidth = 2;
  if (st === 'brick') for (let j = 1; j * bh < cv.height; j++) { x.beginPath(); x.moveTo(0, j * bh); x.lineTo(cv.width, j * bh); x.stroke(); }
  const clean = document.createElement('canvas'); clean.width = cv.width; clean.height = cv.height; clean.getContext('2d').drawImage(cv, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: 1, side: THREE.DoubleSide });
  const em = mat(base), g = new THREE.Group(), pg = new THREE.PlaneGeometry(w.w, w.h);
  for (const z of [-THICK / 2, THICK / 2]) { const p = new THREE.Mesh(pg, m); p.position.set(0, w.h / 2, z); p.castShadow = p.receiveShadow = true; g.add(p); }
  const e = (a, b, X, Y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, THICK), em); q.position.set(X, Y, 0); q.castShadow = true; g.add(q); };
  if (M().cap) { const q = new THREE.Mesh(new THREE.BoxGeometry(w.w + .16, .1, THICK + .14), mat(M().cap)); q.position.set(0, w.h + .07, 0); g.add(q); }
  if (st === 'gift') { const rm = mat(w.ribbon); for (const q of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(.17, .05, 8, 16), rm); o.position.set(q * .19, w.h + .14, 0); o.rotation.z = q * .5; o.scale.y = .75; g.add(o); } }
  if (st !== 'snowman') { e(w.w + .06, .05, 0, w.h + .02); e(.05, w.h, -w.w / 2, w.h / 2); e(.05, w.h, w.w / 2, w.h / 2); }
  g.position.set(w.x, 0, GAP + w.d); sides[side].add(g);
  Object.assign(w, { g, cv, clean, x2: x, tex, m, em, holes: [], K });
}
function buildWalls(seed) {
  for (const l of walls) for (const w of l) { w.g.parent.remove(w.g); w.g.traverse(o => o.geometry && o.geometry.dispose()); w.tex.dispose(); w.m.dispose(); if (w.idm) w.idm.dispose(); }
  const r = rng(seed), lay = [], m = M();
  let x = -WX() + r() * 1.5, k = Math.floor(r() * 3);
  if (m.steps) {
    const gifts = [['#c8322f', '#ffd23f'], ['#2f8f58', '#fff1f1'], ['#7a3fc0', '#ffd23f'], ['#2766c4', '#ffffff']], fl = r() < .5 ? -1 : 1; let gi = Math.floor(r() * 4);
    for (const [c, st, w, h] of [[-14.2, 'snowman', 1.5, 2.29], [-9.2, 'ice', 2.2, 2.3], [-4.8, 'gift', 2, 2.3], [0, 'gift', 2, 2.35], [4.8, 'ice', 2.1, 2.25], [9.2, 'gift', 2, 2.35], [14.2, 'gift', 2, 2.25]]) {
      const X = c * fl + (r() - .5) * .9, o = { x: X, x0: X, d: ROW, w, h, k: { gift: 0, ice: 1, snowman: 2 }[st], style: st, ph: 0 }; if (st === 'gift') { [o.color, o.ribbon] = gifts[gi++ % 4]; } lay.push(o);
    }
  } else while (x < WX() - 1.5) { const w = Math.min(m.w[0] + r() * m.w[1], WX() - x), t = k % 3; lay.push({ x: x + w / 2, x0: x + w / 2, d: ROW, w, h: m.h[t], k: t, ph: r() * 6.28 }); x += w + m.gap[0] + r() * m.gap[1]; k += 1 + Math.floor(r() * 2); }
  walls = [0, 1].map(s => lay.map(o => { const w = { ...o }; makeWall(s, w, rng(seed + o.x * 99 | 0)); return w; }));
}
// стенки на заводе ездят; время хода общее для обоих планшетов
function moveWalls(tau) { if (!M().move) return; for (const l of walls) for (const w of l) { w.x = w.x0 + Math.sin(tau * .55 + w.ph) * 1.25; w.g.position.x = w.x; } }
function wipe(w) { w.x2.globalCompositeOperation = 'copy'; w.x2.drawImage(w.clean, 0, 0); w.x2.globalCompositeOperation = 'source-over'; w.tex.needsUpdate = true; }
// список дыр выбирает защитник и передаёт сопернику, чтобы у обоих исчезли одни и те же
function chooseHoles(side) { const l = []; walls[side].forEach((w, i) => { if (!w.gone) w.holes.forEach(h => l.push([i, h.u, h.v])); }); const out = []; while (l.length && out.length < 2) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return out; }
function repair(side, list) {
  if (!Array.isArray(list)) return;
  for (const q of list.slice(0, 2)) { const w = Array.isArray(q) && walls[side][q[0]]; if (!w) continue; let b = -1, bd = .05; w.holes.forEach((h, i) => { const d = Math.hypot(h.u - q[1], h.v - q[2]); if (d < bd) { bd = d; b = i; } }); if (b < 0) continue; w.holes.splice(b, 1); wipe(w); for (const h of w.holes) paintHole(w, h.u, h.v); }
}
function punch(side, i, u, v) {
  const w = walls[side][i]; if (!w) return;
  w.holes.push({ u, v }); paintHole(w, u, v);
}
function paintHole(w, u, v) {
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
  const { cloth, root, hips, torso, head, limbs, meshes } = makeBody(color), dark = mat('#38332f');
  const grp = (p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const petals = new THREE.Group(); petals.position.set(0, .69, -.03); torso.add(petals);
  for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), mat(i % 2 ? '#f27aa8' : '#ffb3cf')), a = i / 9 * 6.283; q.scale.set(1, 1, .35); q.position.set(Math.cos(a) * .27, Math.sin(a) * .27, 0); petals.add(q); }
  petals.visible = false;
  const gun = grp(torso, .1, .44, .32);
  const g1 = new THREE.Mesh(new THREE.BoxGeometry(.05, .08, 1.05), dark), g2 = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, .26), dark);
  g1.position.z = .15; g2.position.set(0, .09, 0); gun.add(g1, g2);
  scene.add(root);
  return { cloth, root, hips, torso, head, limbs, gun, petals, meshes, ph: 0, long: 0, mf: 1, e: 1, T: null, from: null, c: { hy: .92, rx: 0, tx: 0, hx: 0, rz: 0, tz: 0, hz: 0, ox: 0, oz: 0 }, l: limbs.map(() => ({ th: [0, 0], sh: [0, 0], ar: [0, 0], fo: [0, 0] })) };
}
const POSE_T = 1.3, gv = new THREE.Vector3();
// пока поза меняется, держим тело на земле: самая нижняя точка касается пола
function ground(m) {
  m.root.updateMatrixWorld(true); const base = m.root.position.y; let low = 9;
  const pt = (o, x, y, z, R) => { low = Math.min(low, gv.set(x, y, z).applyMatrix4(o.matrixWorld).y - base - R); };
  for (const l of m.limbs) { pt(l.sh, 0, -.44, -.03, .05); pt(l.sh, 0, -.46, .13, .03); pt(l.sh, 0, 0, 0, .06); pt(l.fo, 0, -.38, 0, .02); pt(l.fo, 0, 0, 0, .05); }
  pt(m.head, 0, .12, 0, .13); pt(m.torso, 0, .5, 0, .09); pt(m.hips, 0, 0, 0, .13);
  m.hips.position.y -= low * Math.min(1, 6 * m.e * (1 - m.e)); m.root.updateMatrixWorld(true);
}
function poseMan(m, p, shooting, dt) {
  // в длинную позу вдоль стены встаём, только когда тело уже развёрнуто, иначе голова пройдёт сквозь стену
  const wait = pose(p.stance).long && Math.abs(Math.cos(p.yaw)) > .3;
  const T = pose(shooting || wait ? 1 : p.stance), c = m.c, mv = p.moving && !shooting;
  // переход из позы в позу занимает POSE_T секунд, в прятках вдвое быстрее; тело при этом реально движется, и в него можно попасть
  if (m.T !== T) { m.T = T; m.e = 0; m.from = { c: { ...c }, l: m.l.map(a => ({ th: [...a.th], sh: [...a.sh], ar: [...a.ar], fo: [...a.fo] })), long: m.long }; }
  if (m.e < 1) m.e = Math.min(1, m.e + dt / (shooting ? .5 : G && G.pre > 0 ? POSE_T / 2 : POSE_T));
  const e = m.e * m.e * (3 - 2 * m.e), to = (a, b) => a + (b - a) * e;
  for (const q in c) c[q] = to(m.from.c[q], T[q] || 0);
  m.long = to(m.from.long, T.long ? 1 : 0); m.mf += ((T.mir && p.face < 0 ? -1 : 1) - m.mf) * (1 - Math.exp(-dt * 4)); const mf = m.mf;
  if (mv) m.ph += dt * 6.5;
  const sw = mv && T.walk ? Math.sin(m.ph) * T.walk : 0, wv = Math.sin(clock * 3.2);
  m.hips.position.y = c.hy + (T.hop && mv ? Math.abs(Math.sin(m.ph)) * T.hop : 0) + (T.float ? (1 + wv) * T.float : 0);
  m.hips.position.x = c.ox * mf; m.hips.position.z = c.oz; m.hips.rotation.set(c.rx, 0, c.rz * mf + (T.sway || 0) * wv); m.torso.rotation.set(c.tx, 0, c.tz * mf); m.head.rotation.set(c.hx, 0, c.hz * mf);
  m.limbs.forEach((l, i) => {
    const a = m.l[i], up = false;
    for (const q of ['th', 'sh', 'ar', 'fo']) for (const z of [0, 1]) a[q][z] = to(m.from.l[i][q][z], T[q][i][z]);
    l.th.rotation.set(a.th[0] + sw * l.s, 0, a.th[1] * l.s * mf); l.sh.rotation.set(a.sh[0] + Math.max(0, -sw * l.s) * .8, 0, a.sh[1] * l.s * mf);
    l.ar.rotation.set(shooting ? -1.35 : a.ar[0] - sw * l.s * (up ? 1 : .3), 0, (a.ar[1] + (T.flap || 0) * wv) * l.s * mf); l.fo.rotation.set(shooting ? -.2 : a.fo[0], 0, a.fo[1] * l.s * mf);
  });
  if (m.e < 1) ground(m);
  m.gun.visible = shooting || !!T.gun; if (shooting) { m.gun.position.set(.1, .44, .32); m.gun.rotation.set(0, 0, 0); } else { m.gun.position.set(0, .22, -.29); m.gun.rotation.set(-Math.PI / 2, 0, 0); } m.petals.visible = !shooting && !!T.petals;
}
const men = [makeMan('#5f7350'), makeMan('#7a4f3f')], decoys = [makeMan('#5f7350'), makeMan('#7a4f3f')];
const heatMat = new THREE.MeshBasicMaterial({ color: '#ff7a1a', depthTest: false, transparent: true, opacity: .85, fog: false });
for (const m of men) { m.heat = m.meshes.map(q => { const h = new THREE.Mesh(q.geometry, heatMat); h.renderOrder = 8; h.visible = false; q.add(h); return h; }); }
for (const m of decoys) { const c = new THREE.Mesh(new THREE.ConeGeometry(.12, .25, 4), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); c.rotation.x = Math.PI; c.position.y = 2.2; m.root.add(c); m.mark = c; m.root.visible = false; }
const smokes = [0, 1].map(s => {
  const g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: '#d9d9d6', roughness: 1, transparent: true });
  for (let i = 0; i < 8; i++) for (const y of [.35, 1.1, 1.85]) { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(.72, 1), mt); q.position.set(-2.1 + i * .6, y, -.35 + (i % 2) * .15); q.userData.a = i * 1.7 + y * 3; g.add(q); }
  g.visible = false; g.mt = mt; sides[s].add(g); return g;
});

/* ---------- бонусы, эффекты ---------- */
let items = [];
function itemMesh(k) {
  const g = new THREE.Group(), add = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35 })); m.position.set(x, y, z); g.add(m); };
  if (k === 'ammo') { add(new THREE.CylinderGeometry(.08, .08, .3, 10), '#e2a93b'); add(new THREE.ConeGeometry(.08, .16, 10), '#c86f3a', 0, .23); }
  if (k === 'med') { add(new THREE.BoxGeometry(.42, .3, .2), '#f4f0e8'); add(new THREE.BoxGeometry(.08, .22, .22), '#d23b2f'); add(new THREE.BoxGeometry(.22, .08, .22), '#d23b2f'); }
  if (k === 'armor') { add(new THREE.BoxGeometry(.36, .42, .14), '#3f78a8'); add(new THREE.BoxGeometry(.2, .2, .17), '#79b2dd'); }
  const cyl = (a, b, h, c, x, y, z, rx = 0) => { add(new THREE.CylinderGeometry(a, b, h, 12), c, x, y, z); g.children[g.children.length - 1].rotation.x = rx; };
  if (k === 'smoke') { cyl(.13, .13, .36, '#8c9298', 0, 0, 0); cyl(.135, .135, .08, '#58b368', 0, .03, 0); cyl(.04, .04, .1, '#444', 0, .22, 0); }
  if (k === 'shoes') for (const x of [-.12, .12]) { add(new THREE.BoxGeometry(.14, .1, .38), '#e8463c', x, -.02, 0); add(new THREE.BoxGeometry(.14, .14, .16), '#e8463c', x, .08, -.1); add(new THREE.BoxGeometry(.15, .05, .4), '#fff', x, -.09, 0); }
  if (k === 'ghost') { add(new THREE.SphereGeometry(.18, 14, 10), '#eaf3ff', 0, .08, 0); cyl(.18, .22, .24, '#eaf3ff', 0, -.05, 0); for (const x of [-.06, .06]) add(new THREE.SphereGeometry(.035, 8, 6), '#223', x, .1, .16); }
  if (k === 'fix') { add(new THREE.BoxGeometry(.24, .13, .16), '#c0563b', -.13, -.08, 0); add(new THREE.BoxGeometry(.24, .13, .16), '#c0563b', .13, -.08, 0); add(new THREE.BoxGeometry(.24, .13, .16), '#d8734f', 0, .07, 0); }
  if (k === 'decoy') for (const x of [-.12, .12]) { add(new THREE.SphereGeometry(.07, 10, 8), '#ffd23f', x, .2, 0); add(new THREE.BoxGeometry(.15, .26, .08), '#ffd23f', x, 0, 0); }
  if (k === 'rush') { for (const q of [-1, 1]) { add(new THREE.ConeGeometry(.15, .2, 12), '#ffc23f', 0, q * .1, 0); g.children[g.children.length - 1].rotation.x = q > 0 ? Math.PI : 0; add(new THREE.CylinderGeometry(.18, .18, .04, 12), '#8a5a2b', 0, q * .22, 0); } }
  if (k === 'less') { cyl(.08, .08, .3, '#8b8f96', 0, 0, 0); add(new THREE.ConeGeometry(.08, .16, 10), '#5b5f66', 0, .23, 0); add(new THREE.BoxGeometry(.42, .09, .1), '#e23b30', 0, .04, .08); }
  if (k === 'power') { cyl(.13, .13, .32, '#c8412b', 0, 0, 0); add(new THREE.ConeGeometry(.13, .22, 12), '#ff8a3c', 0, .27, 0); }
  if (k === 'thermal') { for (const x of [-.11, .11]) { cyl(.1, .1, .2, '#33383f', x, 0, 0, Math.PI / 2); cyl(.08, .08, .21, '#ff7a1a', x, 0, .01, Math.PI / 2); } }
  if (k === 'steady') { for (const q of [.2, .11]) add(new THREE.TorusGeometry(q, .025, 8, 24), '#e23b30'); add(new THREE.SphereGeometry(.04, 8, 6), '#e23b30'); }
  if (k === 'box') { add(new THREE.BoxGeometry(.34, .34, .34), '#8a4fd0'); add(new THREE.BoxGeometry(.08, .35, .35), '#ffd23f'); add(new THREE.BoxGeometry(.35, .35, .08), '#ffd23f'); }
  return g;
}
function label(t) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 320; c.height = 64; x.font = '700 38px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.lineJoin = 'round'; x.strokeStyle = '#1d1a1c'; x.strokeText(t, 160, 32); x.fillStyle = '#ffe2ad'; x.fillText(t, 160, 32);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, fog: false })); m.scale.set(1.9, .38, 1); m.position.y = .55; m.renderOrder = 7; return m;
}
function setItems(side, list) {
  for (const i of items) sides[i.side].remove(i.g);
  items = list.map(i => makeItem(side, i));
}
function makeItem(side, i) { const g = itemMesh(i.k); if (side === me) g.add(label(ITEM[i.k].n)); g.position.set(i.x, .45, GAP + i.d); sides[side].add(g); return { ...i, side, g }; }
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
function audio() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; Music.init(ac, nb); } if (ac.state !== 'running') ac.resume(); }
addEventListener('pointerup', audio);
function noise(f, dur, vol, type = 'lowpass') { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f / 8, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur); }
function tone(f, f2, dur, vol) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur); }

// сигнал своей очереди: защитнику тревожная сирена, стрелку спокойный сигнал
function turnSound(hide) {
  if (hide) { for (let i = 0; i < 3; i++) setTimeout(() => { tone(480, 980, .2, .4); tone(485, 990, .2, .2); }, i * 230); try { navigator.vibrate && navigator.vibrate([140, 80, 140, 80, 140]); } catch (e) { } }
  else { tone(330, 330, .22, .25); setTimeout(() => tone(247, 247, .35, .25), 200); }
}
// отсчёт: у защитника громкие щелчки, выше и двойные к концу; у стрелка тихие
function tickSound(n, hide) { if (hide) { const f = [0, 1320, 1180, 1050, 930, 830][n] || 830; tone(f, f, .09, .45); if (n <= 2) setTimeout(() => tone(f, f, .09, .4), 160); } else tone(420, 420, .06, .16); }
function goSound(hide) { if (hide) { tone(880, 220, .6, .45); noise(1800, .4, .25); } else { noise(3200, .06, .5, 'bandpass'); setTimeout(() => { noise(2200, .07, .55, 'bandpass'); tone(660, 660, .3, .3); }, 130); } }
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
// временные эффекты защитника; next — заготовки на свой ход, act — действуют сейчас
const calm = () => ({ want: null, smokeT: 0, smokeX: 0, ghostT: 0, shoes: false, slowT: 0, forceT: 0, decoy: null, noDecoy: false, bu: [0, 0], inB: false });
const newP = () => ({ hp: 100, armor: false, ammo: 0, x: 0, d: LINE, yaw: Math.PI, stance: 0, moving: false, ay: 0, ap: 0, nest: 0, nx: 0, net: null, next: {}, act: {}, rush: false, ...calm() });

function startMatch(seed, map, o) {
  setMap(map); opt = cleanOpt(o);   buildWalls(seed);
  const P = [newP(), newP()];
  const w = walls[0].filter(w => w.h - hAt(w.x) > 1.9).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] || walls[0][0];
  for (const p of P) { p.x = w.x; }
  G = { P, seed, n: -1, first: seed % 2, over: false, tau: 0, shots: 0, t: 0, pre: 0, cool: 0, endIn: -1 };
  $('menu').hidden = true; $('hud').hidden = false;
  try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }
  startTurn(0);
}
const shooter = () => (G.n + G.first) % 2;
function startTurn(n) {
  if (!G || G.over || n <= G.n) return;
  G.n = n; const s = shooter(), p = G.P[s], q = G.P[1 - s], base = Math.min(4, (n >> 1) + 1);
  G.shots = Math.max(1, base + p.ammo); p.ammo = 0; G.t = 25 + G.shots * 8; G.hide = q.rush ? RUSH : HIDE; q.rush = false; G.pre = G.hide; G.cool = 0; G.endIn = -1; G.tau = 0; bellAt = -1; moveWalls(0);
  for (const l of walls) for (const w of l) if (w.gone && n >= w.gone + 3) { w.gone = 0; w.holes = []; wipe(w); w.g.visible = true; }
  p.ay = p.ap = 0; p.nest = 0; p.nx = 0; p.net = q.net = null; p.moving = q.moving = false;
  for (const o of [p, q]) { if (o.forceT > 0) o.stance = o.keep || 0; Object.assign(o, calm()); o.act = {}; } p.act = p.next; p.next = {}; G.heatT = p.act.thermal ? 3 : 0;
  joy.x = joy.y = 0; look.y = 0; look.h = 4.3; moveKnob(); setItems(1 - s, []); G.bot = { t: 0, tx: null };
  if (owns(1 - s)) { const l = spawnItems(1 - s); setItems(1 - s, l); send({ t: 'items', n, l }); }
  const mine = s === me; holdDrop(); hv = 0; p.am = ctl === 'btn' || !mine; zoom = 1; setZoom(1); turnSound(!mine); Music.play(mapId, n >> 1);
  $('shootUI').hidden = !mine; $('defUI').hidden = mine; stanceUI();
  $('role').style.color = ''; $('role').textContent = mine ? 'Вы стреляете' : 'Прячьтесь';
  say(mine ? 'Соперник прячется. Ваших патронов: ' + G.shots : (G.hide === RUSH ? 'Спешка! Всего 2 секунды, прячьтесь!' : 'Прячьтесь! ' + G.hide + ' секунд вас не видно'), G.hide - .4);
  $('scope').hidden = $('dot').hidden = true;
}
function endTurn() { const n = G.n; send({ t: 'end', n }); startTurn(n + 1); }
function spawnItems(side) {
  const l = [], { n, gap } = DROP[opt.drop], N = opt.kinds.length ? n : 0, ks = [];
  while (ks.length < N) { const q = opt.kinds.slice(); if (q.includes('less')) q.push('less', 'less'); for (let i = q.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } ks.push(...q); }
  if (M().steps) { const b = ks.findIndex(k => ['power', 'thermal', 'armor', 'med', 'less'].includes(k)); if (b > 0) [ks[0], ks[b]] = [ks[b], ks[0]]; }
  for (let tries = 0; l.length < N && tries < 600; tries++) {
    const topB = M().steps && !l.length && tries < 100, x = topB ? (Math.random() - .5) * 4.4 : (Math.random() - .5) * 2 * (WX() - 1.5), d = LINE;
    if (walls[side].some(w => Math.abs(d - w.d) < .6 && Math.abs(x - w.x) < w.w / 2 + .5)) continue;
    if (l.some(i => Math.abs(i.x - x) < gap) || !topB && Math.abs(x - G.P[side].x) < 2.5) continue;
    if (tries < 400 && !NESTS.some(n => clear(side, n, x, .4 + hAt(x), d))) continue;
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
      if (w.gone || w.style === 'snowman' && !inSnowman(u, y)) continue;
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
  if (M().steps) for (let d = STEP_D; d < STEP_END; d += .04) { const q = (d - o.d) / v.d; if (q >= t) break; if (o.y + v.y * q < hAt(o.x + v.x * q)) { t = q; r = { ground: 1 }; break; } }
  if (M().burrow) for (const q of [-1, 1]) { // холм норы пулю не пропускает
    const X = (o.x - q * M().burrow) / BURROW.rx, Y = o.y / BURROW.ry, D = (o.d - LINE) / BURROW.rd, a = v.x / BURROW.rx, b = v.y / BURROW.ry, c = v.d / BURROW.rd, A = a * a + b * b + c * c, B = X * a + Y * b + D * c, C = X * X + Y * Y + D * D - 1, S = B * B - A * C;
    if (S > 0) { const k = (-B - Math.sqrt(S)) / A; if (k > 0 && k < t) { t = k; r = { ground: 1 }; } }
  }
  const w = traceWalls(def, o, v, t);
  men[def].root.updateMatrixWorld(true);
  const O = toWorld(def, o.x, o.y, o.d); ray.set(O, new THREE.Vector3(v.x * sgn(def), v.y, v.d * sgn(def)).normalize());
  const dm = decoys[def], dc = !!G.P[def].decoy; if (dc) dm.root.updateMatrixWorld(true);
  const h = ray.intersectObjects(dc ? men[def].meshes.concat(dm.meshes) : men[def].meshes, false)[0];
  if (h && h.distance < t) { t = h.distance; r = { part: h.object.userData.part }; if (dc && dm.meshes.includes(h.object)) r.dec = 1; }
  const at = t => [o.x + v.x * t, o.y + v.y * t, o.d + v.d * t];
  if (w && w.t < t) Object.assign(r, { wall: w.i, u: w.u, v: w.v, c: at(w.t) });
  return { ...r, a: [o.x, o.y, o.d], b: at(t) };
}
function sway(t) { return [Math.sin(t * 1.1) * .0011 + Math.sin(t * 2.7) * .0004, Math.sin(t * 1.7 + 1) * .0009]; }
// Что видит стрелок: рисуем сцену его глазами в маленькую картинку, где каждая часть тела своего цвета, и считаем пиксели
const NAMES = { head: 'голова', torso: 'корпус', arm: 'рука', leg: 'нога' }, PARTS = Object.keys(NAMES), EYE_PX = 128;
const eyeCam = new THREE.PerspectiveCamera(4, 1, 1, 80), eyeRT = new THREE.WebGLRenderTarget(EYE_PX, EYE_PX), eyeBuf = new Uint8Array(EYE_PX * EYE_PX * 4);
const idMat = PARTS.map((k, i) => { const m = new THREE.MeshBasicMaterial({ fog: false }); m.color.setRGB(1, 0, (i + 1) / 5); return m; }), blackMat = new THREE.MeshBasicMaterial({ color: '#000', fog: false });
function seenCount() {
  const p = G.P[me], man = men[me], undo = [], swap = (o, m) => { const old = o.material; o.material = m; undo.push(() => o.material = old); }, hide = o => { if (o && o.visible) { o.visible = false; undo.push(() => o.visible = true); } };
  for (const m of man.meshes) swap(m, idMat[PARTS.indexOf(m.userData.part)]);
  man.petals.children.forEach(m => swap(m, idMat[0]));
  for (const w of walls[me]) { if (!w.idm) w.idm = new THREE.MeshBasicMaterial({ color: '#000', map: w.tex, alphaTest: .5, side: THREE.DoubleSide, fog: false }); for (const o of w.g.children) swap(o, o.material === w.m ? w.idm : blackMat); }
  [man.gun, men[1 - me].root, decoys[0].root, decoys[1].root, smokes[0], smokes[1], beam, spot, glint, snow, dragon.g, dragon.zone, ...(M().scenic ? land : []), ...items.map(i => i.g), ...fx.map(f => f.m)].forEach(hide);
  const vis = man.root.visible; man.root.visible = true;
  eyeCam.position.copy(toWorld(1 - me, G.P[1 - me].nx, EYE, SHOOT_D)); eyeCam.lookAt(toWorld(me, p.x, hAt(p.x) + .95, p.d));
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(eyeRT); renderer.render(scene, eyeCam); renderer.readRenderTargetPixels(eyeRT, 0, 0, EYE_PX, EYE_PX, eyeBuf); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true;
  man.root.visible = vis; undo.reverse().forEach(f => f());
  const n = [0, 0, 0, 0]; for (let i = 0; i < eyeBuf.length; i += 4) if (eyeBuf[i] > 250 && eyeBuf[i + 1] === 0) { const k = Math.round(eyeBuf[i + 2] / 51) - 1; if (k >= 0 && k < 4 && Math.abs(eyeBuf[i + 2] - (k + 1) * 51) < 4) n[k]++; }
  return n;
}
// один пиксель примерно 2 на 2 см; меньше 6 пикселей стрелок не заметит
let seenLast = [], seenAt = 0;
function seenParts(force) {
  if (!renderer.readRenderTargetPixels) return [];
  if (!force && performance.now() - seenAt < 180) return seenLast.slice(); seenAt = performance.now();
  const n = seenCount(); return (seenLast = PARTS.filter((k, i) => n[i] >= 6).map(k => NAMES[k])).slice();
}
let recoil = 0, clock = 0;
function fire(s) {
  if (!G || G.over || shooter() !== s || G.pre > 0 || G.shots < 1 || G.cool > 0 || G.endIn >= 0) return;
  const p = G.P[s], w = s === me && !p.act.steady ? sway(clock) : [0, 0], m = { t: 'shot', n: G.n, pw: p.act.power ? 1 : 0, ...trace(s, p.ay + w[0], p.ap + w[1]) };
  { const q = m.wall != null && walls[1 - s][m.wall]; if (q && q.style === 'gift' && !q.holes.length && opt.kinds.length && Math.random() < .45) m.gift = opt.kinds[Math.floor(Math.random() * opt.kinds.length)]; }
  send(m); applyShot(m); if (s === me) recoil = 1;
}
function applyShot(m) {
  if (m.n !== G.n) return;
  const s = shooter(), def = 1 - s; G.shots--; G.cool = 1.4; if (G.shots < 1) G.endIn = 2.4;
  const a = toWorld(def, ...m.a), b = toWorld(def, ...m.b); a.y -= .08; tracer(a, b);
  noise(2600, .7, .7); tone(150, 40, .25, .5);
  if (m.wall != null) { punch(def, m.wall, m.u, m.v); giftHit(def, m); burst(toWorld(def, ...m.c), '#a8937c', 16); setTimeout(() => noise(1200, .3, .35, 'bandpass'), 90); if (s === me && !m.part) say(!walls[def][m.wall].gone ? (m.gift ? 'Подарок! Выпал бонус' : 'В стену') : 'Подарок развалился!'); }
  if (m.pw) { G.P[s].act.power = false; noise(900, .9, .6); burst(b, '#ff9a3c', 14, 5); }
  if (m.dec) { G.P[def].decoy = null; G.P[def].noDecoy = true; burst(b, '#ffd23f', 24, 4); tone(700, 180, .45, .3); say(s === me ? 'Это был двойник!' : 'Двойник принял пулю'); }
  else if (m.part) {
    burst(b, '#b3342a', 8, 2); hitSound(s === me, m.part === 'head');
    if (s === me) say(PART[m.part] + (m.wall != null ? ' сквозь стену!' : '!'));
    if (owns(def)) hurt(def, m.part, m.pw);
  } else if (m.wall == null) { burst(b, '#c58f63', 8, 2); if (s === me) say('Мимо'); }
}
function giftHit(def, m) {
  const w = walls[def][m.wall]; if (!w || w.style !== 'gift') return;
  const c = toWorld(def, w.x, w.h * .6, w.d), big = w.holes.length > 1;
  for (const q of ['#ff4b3e', '#ffd23f', '#4fd1ff', '#7dff7a']) burst(c, q, big ? 16 : 7, big ? 7 : 5);
  if (ITEM[m.gift]) items.push(makeItem(def, { k: m.gift, x: w.x, d: LINE }));
  if (big) { w.gone = G.n + 1; w.g.visible = false; tone(300, 90, .5, .35); }
}
function flash() { $('hurt').style.transition = 'none'; $('hurt').style.opacity = 1; setTimeout(() => { $('hurt').style.transition = ''; $('hurt').style.opacity = 0; }, 60); }
function hurt(side, part, pw) {
  const p = G.P[side]; let d = DMG[part]; if (pw) d = Math.ceil(d * 1.5); if (p.armor) { d = Math.ceil(d / 2); p.armor = false; }
  p.hp = Math.max(0, p.hp - d);
  if (side === me) { say(PART[part] + ' −' + d); flash(); }
  if (p.hp <= 0) { send({ t: 'dead' }); finish(side); }
}
function finish(loser) {
  if (G.over) return; G.over = true; holdDrop(); Music.stop(); G.loser = loser; G.P[loser].hp = 0; G.P[loser].stance = 2;
  const g = G; setTimeout(() => { if (G !== g) return; $('hud').hidden = $('scope').hidden = $('dot').hidden = true; show('end', loser === me ? 'Поражение' : 'Победа'); $('endT').textContent = loser === me ? 'Соперник оказался точнее. Реванш?' : 'Соперник выбит на раунде ' + ((g.n >> 1) + 1) + '.'; }, 1800);
}
let lastPick = 0;
function pick(i, box) {
  lastPick = Date.now();
  const it = items[i], side = it.side, p = G.P[side], mine = owns(side); sides[side].remove(it.g); it.gone = true;
  let k = it.k; if (k === 'box') k = BOX[box] ? box : 'ammo';
  if (k === 'ammo') p.ammo++; if (k === 'med') p.hp = Math.min(100, p.hp + 20); if (k === 'armor') p.armor = true;
  if (k === 'power' || k === 'thermal' || k === 'steady') p.next[k] = true;
  if (k === 'fix') repair(side, box);
  if (k === 'rush') { G.P[1 - side].rush = true; if (side !== me) { say('Спешка! Прятаться будете 2 секунды', 2); tone(500, 160, .4, .25); } }
  if (k === 'less') {
    // патрон исчезает сразу, даже последний: тогда ход стрелка заканчивается
    if (G.shots > 0 && --G.shots < 1) G.endIn = 2.4;
    if (side !== me) { say(G.shots ? 'У вас забрали патрон!' : 'У вас забрали последний патрон!', 2); tone(500, 160, .4, .25); }
    hud();
  }
  if (k === 'decoy') p.noDecoy = false;
  if (mine) {
    if (k === 'smoke') { p.smokeT = 5; p.smokeX = p.x; } if (k === 'ghost') p.ghostT = 3; if (k === 'shoes') p.shoes = true; if (k === 'slow') p.slowT = 5;
    if (k === 'flower') { if (!(p.forceT > 0)) p.keep = p.stance; p.forceT = 5; p.stance = 4; if (side === me) stanceUI(); }
    if (k === 'decoy') { const dir = -(p.face || 1), P = pose(p.stance); p.decoy = { x: p.x, x0: p.x, dir, out: dir, stance: p.stance, v: P.v * (p.shoes ? 2 : 1), yaw: P.fun ? Math.PI : dir * Math.PI / 2 }; }
  }
  const bad = k === 'flower' || k === 'slow'; if (bad) tone(500, 160, .4, .25); else tone(500, 1000, .18, .2);
  if (side === me) say(it.k === 'box' ? 'Сюрприз: ' + BOX[k] : k === 'less' && !G.shots ? 'Враг остался без патронов!' : ITEM[k].say, 2);
}
function tickFx(side, dt) {
  const p = G.P[side]; if (!owns(side)) return;
  p.smokeT -= dt; p.ghostT -= dt; p.slowT -= dt;
  if (p.forceT > 0) { p.forceT -= dt; p.stance = 4; if (p.forceT <= 0) { p.stance = p.keep || 0; if (side === me) stanceUI(); } }
  const d = p.decoy; if (d) {
    // убегает прочь от хозяина, потом ходит туда-сюда вдали от места появления
    d.x += d.dir * d.v * dt; const far = (d.x - d.x0) * d.out;
    if (Math.abs(d.x) > WX() - .5 && d.dir * d.x > 0 || d.dir === d.out && far > 7) d.dir = -d.dir; else if (d.dir !== d.out && far < 2.5) d.dir = Math.abs(d.x + d.out) < WX() - .5 ? d.out : d.dir;
    if (Math.abs(d.x) > WX()) { d.x = clamp(d.x, -WX(), WX()); d.dir = d.x > 0 ? -1 : 1; }
    if (!pose(d.stance).long && !pose(d.stance).fun) d.yaw += (d.dir * Math.PI / 2 - d.yaw) * Math.min(1, dt * 8);
  }
}
const inSmoke = p => p.smokeT > 0 && Math.abs(p.x - p.smokeX) < 1.7;

/* ---------- движение ---------- */
const maxX = (p, right) => M().burrow && p.bu[right] >= BURROW.time ? BURROW.edge - .15 : XMAX;
function burrows(side, dt) {
  const p = G.P[side]; if (!M().burrow || !owns(side)) return;
  const q = p.x > 0 ? 1 : 0; p.inB = Math.abs(p.x) > BURROW.edge && p.bu[q] < BURROW.time;
  if (p.inB && G.pre <= 0) { p.bu[q] += dt; if (p.bu[q] >= BURROW.time) { p.inB = false; p.x = (q ? 1 : -1) * (BURROW.edge - .2); if (side === me) { say('Хозяин норы вас выгнал!', 2); tone(500, 160, .4, .25); } } }
}
function moveDef(side, jx, dt) {
  const p = G.P[side]; p.moving = Math.abs(jx) > .2; if (!p.moving) return;
  p.x = clamp(p.x + clamp(jx, -1, 1) * pose(p.stance).v * (men[side].e < 1 && G.pre <= 0 ? .6 : 1) * (G.pre > 0 || p.shoes ? 2 : 1) * (p.slowT > 0 ? .35 : 1) * dt, -maxX(p, 0), maxX(p, 1));
  p.face = jx < 0 ? -1 : 1;
  if (G.pre <= 0) items.forEach((it, i) => { if (!it.gone && it.side === side && Math.hypot(it.x - p.x, it.d - p.d) < .75) { const ks = Object.keys(BOX), b = it.k === 'box' ? ks[Math.floor(Math.random() * ks.length)] : it.k === 'fix' ? chooseHoles(side) : undefined; pick(i, b); send({ t: 'pick', n: G.n, i, b }); } });
}

/* ---------- бот ---------- */
// лёжа не разворачиваемся, а отползаем назад; в смешных позах стоим лицом к стрелку
function turn(p, m, dt) {
  if (p.want != null && p.want !== p.stance && !(p.forceT > 0) && m.e >= 1) p.stance = p.want; if (p.want === p.stance) p.want = null;
  if (m.long > .12) return; const T = pose(p.stance);
  const ty = T.fun ? Math.PI : p.moving || T.side ? (p.face || 1) * Math.PI / 2 : p.yaw;
  p.yaw += Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)) * Math.min(1, dt * 5);
}
function botDefend(s, dt) {
  const p = G.P[s], b = G.bot; b.t -= dt;
  const R = raid(); if (R && R.phi < DRAGON.burn && Math.abs(p.x - R.x) < DRAGON.half + .6) { const o = p.x > R.x ? 1 : -1, x = R.x + o * (DRAGON.half + 1); b.tx = Math.abs(x) < 14 ? x : R.x - o * (DRAGON.half + 1); b.st = 0; b.t = 3; }
  if (b.tx == null || b.t <= 0) {
    const it = G.pre <= 0 && items.filter(i => !i.gone && i.side === s)[0];
    if (it && Math.random() < .55) { b.tx = it.x; b.st = Math.random() < .5 ? 1 : 0; b.t = 14; }
    else { const c = walls[s].filter(w => !w.gone && Math.abs(w.x - p.x) < 11), w = c[Math.floor(Math.random() * c.length)]; b.tx = w.x + (Math.random() - .5) * w.w * .7; b.st = w.h - hAt(w.x) > 1.9 ? [0, 0, 3, 4, 5, 11, 10][Math.floor(Math.random() * 7)] : w.h - hAt(w.x) > 1.3 ? [1, 1, 8, 12, 14][Math.floor(Math.random() * 5)] : [2, 9][Math.floor(Math.random() * 2)]; b.t = 7 + Math.random() * 6; }
  }
  const dx = b.tx - p.x;
  if (Math.abs(dx) > .2) { p.stance = pose(b.st).long ? 1 : b.st; moveDef(s, Math.sign(dx), dt); }
  else { p.moving = false; p.stance = b.st; b.t = Math.min(b.t, 5); }
}
function botShoot(s, dt) {
  const p = G.P[s], b = G.bot, dq = G.P[1 - s], q = dq.decoy ? { x: dq.decoy.x, d: dq.d, stance: dq.decoy.stance } : dq; b.t += dt; b.f = (b.f || 0) - dt;
  if (b.f <= 0) {
    b.f = .35; const hs = pose(q.stance).pts;
    const y = q === dq && (inSmoke(dq) || dq.ghostT > 0) ? undefined : isDark() ? undefined : hs.find(y => clear(1 - s, p.nx, q.x, y + hAt(q.x), q.d)); b.see = y != null;
    const e = b.see ? .22 : 1.5, o = eyeOf(p), x = q.x + (Math.random() - .5) * 2 * e, Y = hAt(q.x) + Math.max(.12, (y ?? hs[1]) + (Math.random() - .5) * e), D = q.d - o.d;
    b.ay = Math.atan2(-(x - o.x), D); b.ap = Math.atan2(Y - o.y, Math.hypot(D, x - o.x));
  }
  const k = Math.min(1, dt * 2.2); p.ay += (b.ay - p.ay) * k; p.ap += (b.ap - p.ap) * k;
  if (Math.abs(NESTS[p.nest] - p.nx) < .1 && Math.abs(b.ay - p.ay) + Math.abs(b.ap - p.ap) < .012 && b.t > (b.see ? 2.8 : 8)) { fire(s); b.t = 0; }
}

/* ---------- кадр ---------- */
let W = 0, H = 0, last = performance.now(), netT = 0, hudT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  watchFps(now - last); const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); clock += dt;
  if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; }
  camera(dt); cam.updateProjectionMatrix(); renderer.render(scene, cam);
}
function step(dt) {
  for (let i = fx.length; i--;) { const f = fx[i]; f.t -= dt; if (f.v) { f.v.y -= 7 * dt; f.m.position.addScaledVector(f.v, dt); } else f.m.material.opacity = Math.max(0, f.t / .3); if (f.t <= 0) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); fx.splice(i, 1); } }
  if (sayT > 0 && (sayT -= dt) <= 0) $('msg').classList.remove('on');
  recoil *= Math.exp(-dt * 6);
  if (snow) { const a = snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (1.1 + i % 5 * .2); if (y < -4) y += 20; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(clock + i) * dt * .3); } a.needsUpdate = true; }
  Scenery.tick(clock); dragonStep(dt); chimes(dt); Music.dim(isDark());
  if (!G) { men.concat(decoys).forEach(m => m.root.visible = false); smokes.forEach(g => g.visible = false); beam.visible = spot.visible = glint.visible = false; return; }
  const s = shooter(), def = 1 - s, S = G.P[s], D = G.P[def];
  if (!G.over) {
    G.tau += dt; moveWalls(G.tau);
    if (owns(def)) turn(D, men[def], dt);
    if (def === me) { let x = joy.x, y = joy.y; if (keys.a || keys.arrowleft) x = -1; if (keys.d || keys.arrowright) x = 1; if (keys.w || keys.arrowup) y = -1; if (keys.s || keys.arrowdown) y = 1; moveDef(me, x * Math.cos(look.y) - y * Math.sin(look.y), dt); }
    else if (bot) botDefend(def, dt);
    burrows(def, dt);
    if (G.pre <= 0) { tickFx(def, dt); G.heatT -= dt; }
    if (G.pre > 0) { const was = Math.ceil(G.pre); G.pre -= dt; const nw = Math.ceil(G.pre); if (nw < was && nw > 0 && nw < 6) tickSound(nw, def === me); if (G.pre <= 0) { goSound(def === me); if (s === me) setZoom(zoom); say(s === me ? (ctl === 'hold' && G.n < 4 ? 'Коснитесь, наведите, отпустите' : 'Огонь!') : 'Вас видно!', 1.2); } }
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
    if (!owns(i) && p.net) { const k = 1 - Math.exp(-dt * 10), q = p.net; p.x += (q.x - p.x) * k; p.d += (q.d - p.d) * k; p.yaw += Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)) * k; p.ay += (q.ay - p.ay) * k * .6; p.ap += (q.ap - p.ap) * k * .6; p.stance = POSES[q.stance] ? q.stance : 0; p.moving = q.moving; p.nest = q.nest; }
    if (!owns(i) && p.decoy && p.decoy.to) { const k = 1 - Math.exp(-dt * 10); p.decoy.x += (p.decoy.to[0] - p.decoy.x) * k; p.decoy.yaw += (p.decoy.to[1] - p.decoy.yaw) * k; }
    const tx = NESTS[p.nest], dx = tx - p.nx; p.nx += clamp(dx, -9 * dt, 9 * dt);
    const sh = i === shooter() && !(G.over && G.loser === i), m = men[i]; m.root.visible = !(sh && i === me) && !(!sh && i !== me && (G.pre > 0 || p.ghostT > 0 || isDark()) && !G.over) && !(!sh && p.inB && !G.over);
    if (sh) { m.root.position.copy(toWorld(i, p.nx, 0, SHOOT_D + .3)); m.root.rotation.y = Math.PI - p.ay + (i ? Math.PI : 0); }
    else { m.root.position.copy(toWorld(i, p.x, hAt(p.x), p.d)); m.root.rotation.y = p.yaw + (i ? Math.PI : 0); }
    poseMan(m, p, sh, dt); if (!sh && i !== me) m.gun.visible = false; const cs = i === me; if (m.cs !== cs) { m.cs = cs; m.root.traverse(o => { if (o.isMesh) o.castShadow = cs; }); }
  }
  for (const i of [0, 1]) {
    const p = G.P[i], d = p.decoy, m = decoys[i], g = smokes[i], heat = i === def && s === me && G.pre <= 0 && G.heatT > 0 && !G.over;
    men[i].heat.forEach(h => h.visible = heat);
    m.root.visible = !!d && i === def && !G.over && (i === me || !isDark()); if (m.root.visible) { m.root.position.copy(toWorld(i, d.x, hAt(d.x), p.d)); m.root.rotation.y = d.yaw + (i ? Math.PI : 0); poseMan(m, { stance: d.stance || 0, moving: true, yaw: d.yaw, face: d.yaw < 0 ? -1 : 1 }, false, dt); m.mark.visible = i === me; if (i !== me) m.gun.visible = false; if (m.cs !== (i === me)) { m.cs = i === me; m.root.traverse(o => { if (o.isMesh) o.castShadow = m.cs; }); } }
    g.visible = p.smokeT > 0 && i === def && !G.over; if (g.visible) { g.position.set(p.smokeX, hAt(p.smokeX), GAP + p.d); g.mt.opacity = i === me ? .35 : 1; g.mt.transparent = i === me; g.children.forEach(q => q.scale.setScalar(1 + Math.sin(clock * 1.6 + q.userData.a) * .07)); }
  }
  items.forEach(i => { i.g.visible = G.pre <= 0; i.g.rotation.y += dt * 2; i.g.position.y = .45 + hAt(i.x) + Math.sin(clock * 3 + i.x) * .06; });
  const seeBeam = !G.over && shooter() !== me && G.pre <= 0; glint.visible = seeBeam; beam.visible = spot.visible = seeBeam && opt.laser && G.P[shooter()].am !== false;
  if (seeBeam) { const p = G.P[shooter()], r = trace(shooter(), p.ay, p.ap), a = toWorld(me, ...r.a), b = toWorld(me, ...(r.c || r.b)); beam.geometry.setFromPoints([a, b]); spot.position.copy(b); glint.position.copy(a); glint.scale.setScalar(1 + Math.sin(clock * 9) * .35); }
  if (!bot && net && (netT += dt) > (net.slow ? .16 : .06)) { netT = 0; const p = G.P[me], r = v => Math.round(v * 1e4) / 1e4; send({ t: 'st', n: G.n, x: r(p.x), d: r(p.d), yaw: r(p.yaw), ay: r(p.ay), ap: r(p.ap), stance: p.stance, fc: p.face || 1, am: p.am !== false, tau: r(G.tau), moving: p.moving, nest: p.nest, hp: p.hp, armor: p.armor, sh: G.shots, rs: G.P[1 - me].rush, ib: p.inB, gh: p.ghostT > 0, sm: p.smokeT > 0 ? r(p.smokeX) : null, dc: p.decoy ? [r(p.decoy.x), r(p.decoy.yaw), p.decoy.stance] : null }); }
  if ((hudT += dt) > .1) { hudT = 0; hud(); }
}
function hud() {
  const A = G.P[me], B = G.P[1 - me];
  for (const [id, p] of [['hpMe', A], ['hpEn', B]]) { $(id).style.width = p.hp + '%'; $(id).style.background = p.hp > 55 ? '#7fc97a' : p.hp > 25 ? '#f0b13f' : '#e2492f'; }
  const x = p => p.hp + (p.ammo ? ' · патроны +' + p.ammo : '') + (p.armor ? ' · броня' : '') + ['power', 'thermal', 'steady'].filter(k => p.next[k] || p.act[k]).map(k => ' · ' + ITEM[k].n.toLowerCase()).join('') + (p.shoes ? ' · кроссовки' : '') + (p.rush ? ' · спешка' : '');
  $('exMe').textContent = x(A); $('exEn').textContent = x(B);
  $('time').textContent = G.pre > 0 ? Math.ceil(G.pre) : Math.max(0, Math.ceil(G.t));
  $('rnd').textContent = 'Раунд ' + ((G.n >> 1) + 1) + ' · выстрелов: ' + G.shots;
  if (shooter() !== me && !G.over) { const v = seenParts(), e = $('role'); const hid = A.inB ? 'Вы в норе: ещё ' + Math.max(0, Math.ceil(BURROW.time - A.bu[A.x > 0 ? 1 : 0])) + ' с' : isDark() ? 'Темно: вас совсем не видно' : A.ghostT > 0 ? 'Вы невидимы' : inSmoke(A) ? 'Вас скрывает дым' : ''; if (hid) v.length = 0; e.textContent = hid || (v.length === 4 ? 'Вас видно целиком' : v.length ? 'Видно: ' + v.join(', ') : 'Вас не видно'); e.style.color = v.length ? '#ff8a66' : '#9be08f'; }
  $('fire').classList.toggle('wait', G.pre > 0 || G.cool > 0 || G.shots < 1);
}
const cl = new THREE.Vector3(), look = { y: 0, h: 4.3 }; let camX = 0, snap = true, menuA = 0;
function camera(dt) {
  if (!G) { menuA += dt * .05; cam.fov = 50; cam.position.set(-24 + Math.sin(menuA) * 3, 7, 9); cam.lookAt(12, -2, -14); snap = true; return; }
  const s = shooter(), p = G.P[me], g = sgn(me);
  if (s === me && !(G.over && G.loser === me)) {
    snap = true; const w = p.act.steady ? [0, 0] : sway(clock); let y = p.ay + w[0], a = p.ap + w[1] + recoil * .012;
    cam.position.copy(toWorld(me, p.nx, EYE, SHOOT_D));
    if (ctl === 'hold') {
      hv += ((hold ? 1 : 0) - hv) * (1 - Math.exp(-dt * (hold ? 24 : 32))); if (hv < .002) hv = 0;
      const wide = 2 * Math.atan(Math.tan(.47) / cam.aspect) * 180 / Math.PI; cam.fov = Math.exp(Math.log(wide) * (1 - hv) + Math.log(HOLD_FOV) * hv); y *= hv; a = .012 * (1 - hv) + a * hv;
      const on = !!hold && hv > .5 && myShot(); if ($('scope').hidden === on) $('scope').hidden = !on;
    } else { const f = G.pre > 0 ? FOVS[0] : FOVS[zoom]; cam.fov += (f - cam.fov) * Math.min(1, dt * 14); }
    cl.set(Math.sin(y) * Math.cos(a) * g, Math.sin(a), -Math.cos(y) * Math.cos(a) * g).add(cam.position); cam.lookAt(cl);
    for (const w of walls[me]) fade(w, 1);
  } else {
    cam.fov = W < H ? 68 : 54; if (snap) { camX = p.x; snap = false; } camX += (p.x - camX) * Math.min(1, dt * 6);
    const ch = hAt(camX), fx = Math.sin(look.y), fd = -Math.cos(look.y), cx = camX - fx * 6.2, cd = p.d - fd * 6.2;
    cam.position.copy(toWorld(me, cx, look.h + ch, cd)); cam.lookAt(toWorld(me, camX + fx * 5, .6 + ch, p.d + fd * 5));
    for (const w of walls[me]) { const k = (w.d - p.d) / (cd - p.d), x = camX + (cx - camX) * k; fade(w, k > 0 && k < 1 && Math.abs(x - w.x) < w.w / 2 + 1 ? .3 : 1); }
  }
}
function fade(w, o) { if (w.m.opacity === o) return; for (const m of [w.m, w.em]) { m.opacity = o; m.transparent = o < 1; m.alphaTest = m === w.m ? .5 * o : 0; m.needsUpdate = true; } }

/* ---------- управление ---------- */
function setZoom(z) { zoom = z; document.querySelectorAll('#zoom .btn').forEach(b => b.classList.toggle('sel', +b.dataset.z === z)); const on = ctl === 'btn' && G && !G.over && shooter() === me && G.pre <= 0; $('zoom').hidden = $('fire').hidden = ctl === 'hold'; $('scope').hidden = !(on && z > 0); $('dot').hidden = !(on && z === 0); }
function stanceUI() { document.querySelectorAll('#st .btn').forEach(b => b.classList.toggle('sel', +b.dataset.s === (G.P[me].want ?? G.P[me].stance))); }
document.querySelectorAll('#zoom .btn').forEach(b => b.onpointerdown = () => setZoom(+b.dataset.z));
$('st').innerHTML = [...POSES.keys()].slice(3).concat([0, 1, 2]).map(i => `<button class="btn${i < 3 ? ' main' : ''}" data-s="${i}">${POSES[i].name}</button>`).join('');
document.querySelectorAll('#st .btn').forEach(b => b.onpointerdown = () => { if (G && !G.over && !(G.P[me].forceT > 0)) { G.P[me].want = +b.dataset.s; stanceUI(); } });
$('fire').onpointerdown = e => { e.preventDefault(); audio(); fire(me); };
let drag = null, sens = 1;
// «hold»: коснулся — приблизилось, отпустил — выстрел и общий вид; «btn»: прежнее управление с кнопкой
let ctl = 'hold'; try { if (localStorage.getItem('sniper-ctl') === 'btn') ctl = 'btn'; } catch (e) { }
const HOLD_FOV = 8, HOLD_GAIN = 1.7, TAP_MS = 250, BACK_MS = 70;
let hold = null, hv = 0; const hd = new THREE.Vector3();
const myShot = () => G && !G.over && shooter() === me && G.pre <= 0;
const inCancel = (x, y) => { const q = $('cancel').getBoundingClientRect(); return x > q.left - 12 && x < q.right + 12 && y > q.top - 12 && y < q.bottom + 12; };
function holdStart(x, y) {
  if (ctl !== 'hold' || hold || !myShot() || G.shots < 1 || G.endIn >= 0) return; const p = G.P[me], g = sgn(me);
  // прицел сразу смотрит туда, куда коснулся палец
  audio(); cam.updateMatrixWorld(true); hd.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize();
  p.ay = clamp(Math.atan2(hd.x * g, -hd.z * g), -.95, .95); p.ap = clamp(Math.asin(hd.y), -.35, .3); p.am = true;
  hold = { t: performance.now(), h: [] }; $('cancel').classList.toggle('up', y > H * .62); $('cancel').hidden = false; $('cancel').classList.remove('on');
}
function holdEnd(x, y, ok) {
  const q = hold; if (!q) return; hold = null; const now = performance.now(), no = inCancel(x, y); $('cancel').hidden = true; if (!G) return; const p = G.P[me]; p.am = false;
  if (!ok || !myShot() || now - q.t < TAP_MS) return; if (no) return say('Выстрел отменён', 1); if (G.cool > 0) return say('Перезарядка, рано', 1);
  // палец дрожит, когда отрывается от экрана: берём точку, где прицел был мгновением раньше
  for (let i = q.h.length; i--;) if (q.h[i][0] <= now - BACK_MS) { p.ay = q.h[i][1]; p.ap = q.h[i][2]; break; }
  fire(me);
}
function holdDrop() { hold = null; $('cancel').hidden = true; if (G) G.P[me].am = false; }
{ const S = $('sens'), set = v => { S.value = v; sens = Math.pow(1.22, S.value - 5); }; let v = 5; try { v = +localStorage.getItem('sniper-sens') || 5; } catch (e) { } set(v); S.oninput = () => { set(S.value); try { localStorage.setItem('sniper-sens', S.value); } catch (e) { } }; }
$('c').onpointerdown = e => { if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; holdStart(e.clientX, e.clientY); try { $('c').setPointerCapture(e.pointerId); } catch (_) { } } };
$('c').onpointermove = e => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  // планшет копит первые миллиметры движения и отдаёт их одним скачком: этот скачок пропускаем
  if (!drag.go) { drag.go = true; if (e.pointerType === 'touch' && Math.hypot(dx, dy) > 3) return; }
  if (!G || G.over) return;
  if (shooter() !== me) { look.y += dx * 3.4 / Math.max(W, 600); look.h = clamp(look.h + dy * .012, 1.2, 8); return; }
  if (G.pre > 0) return;
  if (ctl === 'hold' && !hold) { holdStart(e.clientX, e.clientY); return; }
  const k = (ctl === 'hold' ? HOLD_FOV * HOLD_GAIN : FOVS[zoom] * [1.3, 2.2, 2.6][zoom]) * Math.PI / 180 / H * sens, p = G.P[me]; p.ay = clamp(p.ay + dx * k, -.95, .95); p.ap = clamp(p.ap - dy * k, -.35, .3);
  if (hold) { hold.h.push([performance.now(), p.ay, p.ap]); if (hold.h.length > 40) hold.h.shift(); $('cancel').classList.toggle('on', inCancel(e.clientX, e.clientY)); }
};
$('c').onpointerup = $('c').onpointercancel = e => { if (drag && e.pointerId === drag.id) { drag = null; holdEnd(e.clientX, e.clientY, e.type === 'pointerup'); } };
const J = $('joy'); let jid = null;
function moveKnob() { J.firstElementChild.style.transform = `translate(${joy.x * 46}px,${joy.y * 46}px)`; }
function jm(e) { const r = J.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * .36), y = (e.clientY - r.top - r.height / 2) / (r.height * .36); const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } joy.x = x; joy.y = y; moveKnob(); }
J.onpointerdown = e => { jid = e.pointerId; try { J.setPointerCapture(jid); } catch (_) { } jm(e); };
J.onpointermove = e => { if (e.pointerId === jid) jm(e); };
J.onpointerup = J.onpointercancel = e => { if (e.pointerId === jid) { jid = null; joy.x = joy.y = 0; moveKnob(); } };
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.target.tagName === 'INPUT') return; keys[k] = true; if (k === ' ' && G) { e.preventDefault(); if (!e.repeat && ctl === 'btn') fire(me); } });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => e.preventDefault());

/* ---------- меню и связь ---------- */
function show(id, title = 'Снайпер') { $('menu').hidden = false; for (const x of ['home', 'wait', 'end']) $(x).hidden = x !== id; $('ttl').textContent = title; $('stat').textContent = ''; }
const stat = t => $('stat').textContent = t;
function leave(msg) { if (net) { if (net.other) net.send({ t: 'bye' }); net.close(); } net = null; holdDrop(); G = null; Music.stop(); bot = false; $('hud').hidden = $('scope').hidden = $('dot').hidden = true; show('home'); stat(msg || ''); }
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
let map0 = 1;
function begin(map = choice, o = want) { seed0 = newSeed(); map0 = MAPS[map] ? map : 1; opt = cleanOpt(o); net.send({ t: 'go', seed: seed0, map: map0, o: opt }); startMatch(seed0, map0, opt); }
function rx(m) {
  lastRx = Date.now();
  if (m.t === 'bye') return leave('Соперник вышел из игры.');
  if (m.t === 'hello' && isHost) return G ? send({ t: 'go', seed: seed0, map: map0, o: opt }) : begin();
  if (m.t === 'go' && !isHost) { const s = m.seed >>> 0; if (!G || G.seed !== s) startMatch(s, m.map, m.o); return; }
  if (m.t === 'again' && isHost && G && G.over) return begin(m.map, m.o);
  if (!G || m.s !== G.seed) return; const en = 1 - me, P = G.P[en];
  if (m.t === 'st') {
    if (m.n > G.n) startTurn(m.n);
    if (m.n === G.n) { P.net = m; P.hp = clamp(+m.hp || 0, 0, 100); P.armor = !!m.armor; if (m.rs && en !== shooter()) G.P[me].rush = true; P.ghostT = m.gh ? 1 : 0; P.inB = !!m.ib; P.face = m.fc < 0 ? -1 : 1; P.am = m.am !== false; P.smokeT = typeof m.sm === 'number' ? 1 : 0; P.smokeX = +m.sm || 0; if (!Array.isArray(m.dc) || P.noDecoy) P.decoy = null; else if (!P.decoy) P.decoy = { x: +m.dc[0] || 0, yaw: +m.dc[1] || 0, stance: POSES[m.dc[2]] ? m.dc[2] : 0 }; else P.decoy.to = m.dc; if (en === shooter()) { if (m.sh >= 0 && m.sh !== G.shots && Date.now() - lastPick > 700) { G.shots = m.sh | 0; if (G.shots > 0) G.endIn = -1; } } if (en === shooter() && Math.abs(m.tau - G.tau) > .25) G.tau = +m.tau || 0; if (P.hp <= 0) finish(en); }
  }
  if (m.t === 'items' && Array.isArray(m.l)) { if (m.n > G.n) startTurn(m.n); if (m.n === G.n && shooter() === me && !items.length) setItems(en, m.l.filter(i => ITEM[i.k])); }
  if (m.t === 'pick' && m.n === G.n && items[m.i] && !items[m.i].gone) { const hp = P.hp; pick(m.i, m.b); P.hp = hp; }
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
let choice = 1; try { const v = parseInt(localStorage.getItem('sniper-map')); if (MAPS[v]) choice = v; } catch (e) { }
$('maps').innerHTML = MAPS.map((m, i) => `<button data-m="${i}" style="--a:${m.sky};--b:${m.ground};--c:${m.wall[0]}"><i></i><b>${m.name}</b><span>${m.level}${m.note ? ', ' + m.note : ''}</span></button>`).join('');
let want = cleanOpt(); try { const o = JSON.parse(localStorage.getItem('sniper-opt')); if (o && Array.isArray(o.kinds)) { if (!(o.v >= 13)) o.kinds.push('less'); if (!(o.v >= 16)) o.kinds.push('rush'); } want = cleanOpt(o); } catch (e) { }
function showOpt() { document.querySelectorAll('.seg [data-k]').forEach(b => { const on = String(want[b.dataset.k]) === b.dataset.v; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); }
document.querySelectorAll('.seg [data-k]').forEach(b => b.onclick = () => { want = cleanOpt({ ...want, [b.dataset.k]: b.dataset.k === 'laser' ? b.dataset.v === 'true' : +b.dataset.v }); showOpt(); try { localStorage.setItem('sniper-opt', JSON.stringify({ ...want, v: 16 })); } catch (e) { } });
$('kinds').innerHTML = KINDS.map(k => `<label><input type="checkbox" value="${k}"><span><b>${ITEM[k].n}</b>${ITEM[k].t}</span></label>`).join('');
function setKinds(l) { want = cleanOpt({ ...want, kinds: l }); showKinds(); try { localStorage.setItem('sniper-opt', JSON.stringify({ ...want, v: 16 })); } catch (e) { } }
function showKinds() { document.querySelectorAll('#kinds input').forEach(c => c.checked = want.kinds.includes(c.value)); $('kn').textContent = want.kinds.length + ' из ' + KINDS.length; }
$('kinds').onchange = () => setKinds([...document.querySelectorAll('#kinds input:checked')].map(c => c.value));
$('kAll').onclick = () => setKinds(KINDS); $('kNone').onclick = () => setKinds([]);
showOpt(); showKinds();
function pickMap(i) {
  choice = i; try { localStorage.setItem('sniper-map', i); } catch (e) { }
  document.querySelectorAll('#maps button').forEach(b => { const on = +b.dataset.m === i; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  if (!G) { setMap(i); buildWalls(20261227 + i); }
}
// громкость музыки: ползунок в меню и кнопка в бою
let mus = 6, musOn = true; try { const o = JSON.parse(localStorage.getItem('sniper-music')); if (o) { mus = clamp(+o.v || 0, 0, 10); musOn = o.on !== false; } } catch (e) { }
function showMusic(save) { $('mvol').value = mus; Music.volume(musOn ? mus / 10 : 0); $('mbtn').textContent = musOn && mus > 0 ? 'Музыка: да' : 'Музыка: нет'; if (save) try { localStorage.setItem('sniper-music', JSON.stringify({ v: mus, on: musOn })); } catch (e) { } }
$('mvol').oninput = () => { mus = +$('mvol').value; musOn = true; showMusic(1); };
$('mbtn').onclick = () => { if (musOn && mus > 0) musOn = false; else { musOn = true; if (!mus) mus = 6; } showMusic(1); };
showMusic();
function showGfx() { document.querySelectorAll('[data-g]').forEach(b => { const on = b.dataset.g === gfx; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); }
document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (gfx === b.dataset.g) return; gfx = b.dataset.g; try { localStorage.setItem('sniper-gfx', gfx); } catch (e) { } sharp = 1; showGfx(); applyGfx(); W = 0; landOf = -1; if (!G) pickMap(choice); });
showGfx();
function showCtl() { document.querySelectorAll('[data-c]').forEach(b => { const on = b.dataset.c === ctl; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); }
document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { ctl = b.dataset.c; try { localStorage.setItem('sniper-ctl', ctl); } catch (e) { } showCtl(); });
showCtl();
// рельеф считаем заранее, чтобы бой начинался без задержки
setTimeout(() => Scenery.prepare(gfx === 'hi'), 1200);
document.querySelectorAll('#maps button').forEach(b => b.onclick = () => pickMap(+b.dataset.m));
$('bHost').onclick = host;
$('bJoin').onclick = () => join($('inp').value.trim());
$('inp').onkeydown = e => { if (e.key === 'Enter') join($('inp').value.trim()); };
$('bBot').onclick = () => { leave(); bot = true; me = 0; startMatch(newSeed(), choice, want); };
$('bCancel').onclick = $('bHome').onclick = () => leave();
$('bAgain').onclick = () => { if (bot) startMatch(newSeed(), choice, want); else if (isHost) begin(); else { send({ t: 'again', map: choice, o: want }); stat('Начинаем…'); } };
$('bShare').onclick = async () => {
  const url = location.href.split('#')[0] + '#' + $('code').textContent;
  try { if (navigator.share) await navigator.share({ title: 'Снайпер', url }); else { await navigator.clipboard.writeText(url); stat('Ссылка скопирована. Жду соперника…'); } } catch (e) { if (e.name !== 'AbortError') stat('Ссылка: ' + url); }
};
// ставим каждую позу ногами на землю и серединой на своё место
(function fitPoses() {
  const m = men[0], v = new THREE.Vector3(); m.root.position.set(0, 0, 0); m.root.rotation.set(0, 0, 0);
  POSES.forEach((T, i) => {
    T.hy = T.hy || .9; poseMan(m, { stance: i, yaw: Math.PI / 2, face: 1, moving: false }, false, 99); m.root.updateMatrixWorld(true);
    let y = 9, x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const q of m.meshes) { const a = q.geometry.attributes.position; for (let k = 0; k < a.count; k += 2) { v.fromBufferAttribute(a, k).applyMatrix4(q.matrixWorld); y = Math.min(y, v.y); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } }
    T.hy -= y - .004; if (T.mid) { T.ox = -(x0 + x1) / 2; T.oz = -(z0 + z1) / 2; }
  });
  poseMan(m, { stance: 0, yaw: 0 }, false, 99);
})();
pickMap(choice);
const h = location.hash.slice(1); if (/^\d{5}$/.test(h)) { $('inp').value = h; history.replaceState(null, '', location.pathname + location.search); join(h); }
if (window.__test) window.__t = { get hold() { return hold; }, get hv() { return hv; }, cam, POSES, poseMan, scene, renderer, dragon, raid, Music, get ac() { return ac; }, punch, hAt, isDark, get night() { return night; }, chooseHoles, get opt() { return opt; }, pick, decoys, smokes, setItems, beam, spot, spawnItems, stepOnly: step, get map() { return mapId; }, men, seenParts, seenCount, trace, get G() { return G; }, get me() { return me; }, get walls() { return walls; }, get items() { return items; }, fire, clear, eyeOf, setZoom };
requestAnimationFrame(frame);
