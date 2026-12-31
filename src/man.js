// Округлый человечек: те же суставы, что и раньше, но тело собрано из плавных сечений
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const ns = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), m = (p, q, t) => p + (q - p) * t; return m(m(h2(X, Y), h2(X + 1, Y), u), m(h2(X, Y + 1), h2(X + 1, Y + 1), u), v); };
const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

// Плавное тело по сечениям [y, полуширина, полуглубина, сдвиг z, сдвиг x, «квадратность»]; f(угол, доля, y) — добавка к радиусу (складки)
function loft(S, seg = 20, rows = 18, f = null, color = null) {
  seg = Math.max(8, Math.round(seg * .85)); rows = Math.max(4, Math.round(rows * .7)); const pos = [], idx = [], col = [], n = S.length, tc = new THREE.Color(), get = (i, k) => S[clamp(i, 0, n - 1)][k] ?? (k === 5 ? 2 : 0);
  for (let r = 0; r <= rows; r++) {
    const u = r / rows * (n - 1), i = Math.min(n - 2, Math.floor(u)), t = u - i, v = k => cat(get(i - 1, k), get(i, k), get(i + 1, k), get(i + 2, k), t), y = v(0), rx = Math.max(.0005, v(1)), rz = Math.max(.0005, v(2)), z0 = v(3), x0 = v(4), e = 2 / Math.max(1.6, v(5));
    for (let s = 0; s < seg; s++) { const a = s / seg * 6.28319, c = Math.cos(a), q = Math.sin(a), k = 1 + (f ? f(a, r / rows, y) : 0); pos.push(x0 + Math.sign(c) * Math.abs(c) ** e * rx * k, y, z0 + Math.sign(q) * Math.abs(q) ** e * rz * k); if (color) { color(a, r / rows, y, tc); col.push(tc.r, tc.g, tc.b); } }
  }
  for (let r = 0; r < rows; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg, up = S[n - 1][0] > S[0][0]; up ? idx.push(a, a + seg, b, b, a + seg, b + seg) : idx.push(a, b, a + seg, b, b + seg, a + seg); }
  const cap = (r, flip) => { const c = pos.length / 3; let x = 0, y = 0, z = 0; for (let s = 0; s < seg; s++) { const k = (r * seg + s) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; } pos.push(x / seg, y / seg, z / seg); if (color) col.push(...col.slice(r * seg * 3, r * seg * 3 + 3)); for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg; flip ? idx.push(a, b, c) : idx.push(b, a, c); } };
  const up = S[n - 1][0] > S[0][0]; cap(0, up); cap(rows, !up);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const folds = (amp, fy, seed) => (a, t, y) => amp * (Math.sin(y * fy + Math.sin(a * 2 + seed) * 1.6 + seed) * .6 + ns(a * 1.9 + seed * 7, y * fy * .5 + seed) - .5) * Math.sin(Math.PI * clamp(t, .02, .98));

const camo = seed => (a, t, y, c) => { const u = ns(Math.cos(a) * 1.6 + seed + 9, y * 11 + Math.sin(a) * 1.6 + 9), v = ns(Math.sin(a) * 2.4 + seed * 3 + 20, y * 19 + 5); c.setScalar(u > .58 ? .62 : v > .63 ? 1.25 : .94); };
function headGeo() {
  const g = new THREE.SphereGeometry(1, 48, 40), p = g.attributes.position, v = new THREE.Vector3(), c = new Float32Array(p.count * 3), t = new THREE.Color(), skin = new THREE.Color('#d8a07a'), dk = new THREE.Color('#a87458'), lip = new THREE.Color('#b0685a'), red = new THREE.Color('#cf8468');
  const G = (x, y, X, Y, sx, sy) => Math.exp(-(((x - X) / sx) ** 2) - (((y - Y) / sy) ** 2));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); { const h = Math.hypot(v.x, v.z), a = Math.atan2(v.x, v.z), b = a - .42 * Math.sin(a); v.x = Math.sin(b) * h; v.z = Math.cos(b) * h; } const { x, y, z } = v, ax = Math.abs(x), f = sm(.1, .7, z);
    let X = x * .078, Y = y * .122, Z = z * .1;
    const jaw = sm(.05, -.95, y); X *= 1 - .1 * sm(-.05, -.55, y) + .1 * sm(-.5, -.85, y); Y *= 1 - .07 * sm(-.75, -1, y); if (z < 0) { Z *= 1 - .28 * sm(0, -.9, y); } // затылок к шее
    if (z > 0) Z *= 1 - .1 * f; X *= 1 + .05 * G(ax, y, .75, -.12, .3, .25); // скулы
    let o = 0;
    o += .021 * G(x, y, 0, -.17, .1, .11) + .014 * G(x, y, 0, .02, .07, .17) + .007 * G(ax, y, .12, -.21, .055, .05); // нос
    o += .007 * G(ax, y, .3, .27, .26, .07) + .004 * G(x, y, 0, .24, .1, .1); // надбровья
    o -= .012 * G(ax, y, .36, .1, .15, .09); // глазницы
    o += .005 * G(ax, y, .5, -.12, .17, .12) - .004 * G(ax, y, .5, -.42, .14, .16); // скулы и щёки
    o += .004 * G(x, y, 0, -.43, .32, .16) + .0035 * G(x, y, 0, -.41, .2, .028) + .0045 * G(x, y, 0, -.51, .17, .035) - .0035 * G(x, y, 0, -.46, .24, .014); // губы
    o += .009 * G(x, y, 0, -.8, .26, .13) - .0035 * G(x, y, 0, -.62, .22, .05); // подбородок
    Z += o * f; p.setXYZ(i, X, Y, Z);
    t.copy(skin).lerp(red, .35 * f * (G(ax, y, .5, -.16, .2, .15) + G(x, y, 0, -.15, .13, .1))).lerp(dk, .42 * sm(-.25, -.5, y) * sm(-.3, .35, z) * (1 - G(x, y, 0, -.46, .26, .08)) + .4 * f * G(ax, y, .36, .1, .17, .08)).lerp(lip, f * .8 * G(x, y, 0, -.46, .22, .06));
    c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

// все детали одной кости из одного материала склеиваем в одну, чтобы планшету было легче
function merge(root) {
  const meshes = [], groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
  for (const g of groups) {
    const by = new Map(); for (const q of g.children.filter(o => o.isMesh)) { const k = q.material.uuid + q.userData.part; if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
    for (const l of by.values()) {
      const geos = l.map(q => { q.updateMatrix(); const x = q.geometry.clone().applyMatrix4(q.matrix); x.deleteAttribute('uv'); return x; }), big = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], l[0].material);
      big.castShadow = true; big.userData.part = l[0].userData.part; l.forEach(q => { g.remove(q); q.geometry.dispose(); }); g.add(big); meshes.push(big);
    }
  }
  return meshes;
}
export function makeBody(color) {
  const M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .92, ...o }), cloth = M(color, { vertexColors: true }), dark = M('#35342f'), gear = M('#55503f'), boot = M('#2b2420', { roughness: .55 }), skin = M('#d8a07a', { roughness: .62 }), face = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58 }), helm = M('#4a4d3c', { roughness: .7 }), white = M('#f3efe8', { roughness: .2 }), iris = M('#3a2a1c', { roughness: .15 }), hair = M('#3a281b');
  const root = new THREE.Group(), hips = new THREE.Group(), meshes = []; root.add(hips);
  const add = (p, geo, m, part, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; q.userData.part = part; p.add(q); meshes.push(q); return q; };
  const grp = (p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  // таз
  add(hips, loft([[-.13, .02, .02, -.01], [-.12, .1, .085, -.01], [-.04, .163, .118, -.012], [.04, .16, .108], [.1, .142, .098], [.12, .05, .04]], 26, 16, folds(0.051, 50, 2), camo(2)), cloth, 'torso');
  add(hips, loft([[.045, .163, .114], [.05, .17, .12], [.085, .166, .117], [.09, .158, .11]], 26, 6), dark, 'torso');
  add(hips, new THREE.BoxGeometry(.05, .034, .012), M('#8d8468', { metalness: .6, roughness: .4 }), 'torso', 0, .068, .12);
  const torso = grp(hips, 0, 0);
  // корпус: талия, грудная клетка, плечи
  add(torso, loft([[.05, .06, .05], [.07, .14, .096], [.16, .143, .1], [.28, .163, .116, .004], [.4, .188, .124, .004], [.47, .2, .114], [.52, .188, .096, -.004], [.555, .125, .076, -.01], [.585, .07, .064, -.008]], 30, 30, folds(0.060, 38, 5), camo(5)), cloth, 'torso');
  // жилет с карманами
  add(torso, loft([[.13, .12, .09], [.135, .158, .122], [.22, .164, .13], [.36, .18, .142, .003], [.45, .168, .136, .002], [.5, .12, .118, -.004], [.505, .08, .08, -.004]], 30, 22, (a, t, y) => .012 * Math.sin(y * 130)), gear, 'torso');
  for (const x of [-.095, 0, .095]) { const q = add(torso, loft([[-.052, .03, .012], [-.05, .038, .02, 0, 0, 5], [.03, .04, .024, 0, 0, 5], [.045, .04, .026, 0, 0, 5], [.05, .03, .014, 0, 0, 5]], 16, 10), gear, 'torso', x, .21, .142 - Math.abs(x) * .16); q.rotation.y = x * 2.2; }
  add(torso, loft([[-.09, .06, .02], [-.08, .1, .05, 0, 0, 4], [.06, .1, .052, 0, 0, 4], [.09, .07, .03, 0, 0, 4]], 20, 12, folds(.03, 40, 9)), gear, 'torso', 0, .34, -.165);
  // воротник и шея
  add(torso, loft([[.54, .085, .072, -.01], [.555, .084, .074, -.008], [.592, .066, .067, -.002], [.597, .056, .058, -.002]], 22, 8, null, camo(1)), cloth, 'torso');
  add(torso, loft([[.54, .06, .06, -.008], [.58, .051, .055, -.004], [.64, .048, .056, 0], [.67, .03, .03, 0]], 18, 8), skin, 'head');
  const head = grp(torso, 0, .562);
  add(head, headGeo(), face, 'head', 0, .155, .012);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(.0118, 14, 10), white, 'head', s * .0278, .1672, .0838); add(head, new THREE.SphereGeometry(.0062, 10, 8), iris, 'head', s * .0274, .1668, .0908);
    const lid = add(head, new THREE.SphereGeometry(.0128, 14, 8, 0, 6.2832, 0, 1.3), skin, 'head', s * .0278, .1672, .0838); lid.rotation.x = .3;
    const br = add(head, new THREE.CapsuleGeometry(.003, .024, 4, 8), hair, 'head', s * .029, .1862, .0968); br.rotation.z = Math.PI / 2 + s * .1; br.rotation.y = s * .32;
    const ear = add(head, new THREE.SphereGeometry(1, 14, 10), skin, 'head', s * .079, .152, 0); ear.scale.set(.009, .028, .018); ear.rotation.y = s * -.35;
  }
  // шлем: купол, край, ремешок
  add(head, loft([[.196, .092, .118, -.004], [.2, .1, .13, 0], [.212, .101, .127, -.002], [.25, .1, .122, -.004], [.285, .083, .1, -.006], [.306, .05, .06, -.006], [.312, .004, .004, -.006]], 32, 24), helm, 'head');
  add(head, loft([[.21, .1035, .1285, -.002], [.214, .106, .131, -.002], [.226, .1045, .129, -.002], [.23, .1015, .126, -.002]], 32, 5), dark, 'head');
  for (const s of [-1, 1]) { const st = add(head, new THREE.CapsuleGeometry(.0045, .125, 4, 8), dark, 'head', s * .068, .132, .026); st.rotation.x = -.26; st.rotation.z = s * -.24; }
  const limbs = [];
  for (const s of [-1, 1]) {
    const th = grp(hips, s * .092, -.0);
    add(th, loft([[.07, .03, .04], [.045, .076, .088], [-.05, .088, .1, .002], [-.17, .08, .092, .006], [-.3, .068, .076, .006], [-.4, .062, .066, .006], [-.46, .058, .06, .004], [-.49, .03, .03, .004]], 22, 26, folds(0.102, 34, 3 + s), camo(3 + s)), cloth, 'leg');
    add(th, loft([[-.13, .012, .05], [-.14, .022, .06, 0, 0, 4], [-.25, .022, .056, 0, 0, 4], [-.26, .01, .04, 0, 0, 4]], 14, 8, null, camo(4)), cloth, 'leg', s * .076, 0, .004);
    const sh = grp(th, 0, -.44);
    add(sh, loft([[.045, .03, .03], [.025, .058, .06, .004], [-.06, .06, .066, -.004], [-.15, .058, .07, -.014], [-.25, .052, .058, -.008], [-.31, .055, .058, -.002], [-.325, .045, .048]], 20, 22, folds(0.128, 42, 6 + s), camo(6 + s)), cloth, 'leg');
    add(sh, loft([[-.02, .034, .02], [-.015, .044, .026], [.03, .046, .03], [.055, .03, .016]], 16, 8), dark, 'leg', 0, -.02, .05);
    add(sh, loft([[-.29, .046, .05], [-.3, .053, .058], [-.37, .048, .056, .004], [-.42, .047, .07, .016], [-.45, .05, .098, .035], [-.468, .051, .118, .046], [-.478, .046, .11, .046]], 22, 20), boot, 'leg');
    add(sh, loft([[-.464, .052, .122, .046], [-.47, .056, .126, .046], [-.484, .056, .126, .046], [-.488, .05, .12, .046]], 22, 5), dark, 'leg');
    const ar = grp(torso, s * .206, .488);
    add(ar, loft([[.046, .016, .022], [.032, .04, .05], [-.02, .056, .063], [-.1, .054, .06], [-.2, .047, .052], [-.29, .043, .046], [-.325, .024, .024]], 20, 22, folds(0.119, 45, 8 + s), camo(8 + s)), cloth, 'arm');
    const fo = grp(ar, 0, -.29);
    add(fo, loft([[.035, .02, .02], [.02, .045, .047], [-.06, .046, .05], [-.15, .04, .043], [-.215, .036, .036], [-.225, .026, .026]], 18, 18, folds(0.111, 55, 11 + s), camo(11 + s)), cloth, 'arm');
    add(fo, loft([[-.2, .022, .02], [-.225, .025, .021], [-.25, .032, .019], [-.29, .038, .018], [-.315, .034, .016], [-.322, .02, .01]].map(q => [q[0], q[2], q[1]]), 16, 12), skin, 'arm');
    for (let k = 0; k < 4; k++) { const L = [.05, .058, .054, .042][k], q = add(fo, new THREE.CapsuleGeometry(.0085, L, 4, 8), skin, 'arm', s * -.007, -.315 - L / 2, .0265 - k * .0178); q.rotation.z = s * -.2; q.rotation.x = (1.5 - k) * -.05; const e = add(fo, new THREE.CapsuleGeometry(.0078, L * .55, 4, 8), skin, 'arm', s * -.024, -.318 - L * 1.25, .028 - k * .019); e.rotation.z = s * -.55; }
    const tb = add(fo, new THREE.CapsuleGeometry(.0098, .042, 4, 8), skin, 'arm', s * -.008, -.268, .043); tb.rotation.x = -.6;
    limbs.push({ th, sh, ar, fo, s });
  }
  return { root, hips, torso, head, limbs, meshes: merge(root), cloth };
}
