// Пейзаж «Каньона»: рельеф с гидравлической эрозией, расстановка диском Пуассона, небо и свет по кубической карте
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- шум ---------- */
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y, wrap = 0) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = n => wrap ? ((n % wrap) + wrap) % wrap : n;
  return mix(mix(hash(w(X), w(Y)), hash(w(X + 1), w(Y)), u), mix(hash(w(X), w(Y + 1)), hash(w(X + 1), w(Y + 1)), u), v);
}
function fbm(x, y, o = 5) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; }

/* ---------- гидравлическая эрозия: капли скатываются, размывают склон и оставляют осадок ---------- */
function erode(h, W, H, drops, rand) {
  const flow = new Float32Array(W * H), R = 2, brush = []; let bs = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const w = Math.max(0, R + .5 - Math.hypot(x, y)); if (w) { brush.push([x, y, w]); bs += w; } }
  for (const b of brush) b[2] /= bs;
  for (let n = 0; n < drops; n++) {
    let px = rand() * (W - 3) + 1, py = rand() * (H - 3) + 1, dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let life = 0; life < 34; life++) {
      const X = px | 0, Y = py | 0, u = px - X, v = py - Y, i = Y * W + X, a = h[i], b = h[i + 1], c = h[i + W], d = h[i + W + 1];
      const gx = (b - a) * (1 - v) + (d - c) * v, gy = (c - a) * (1 - u) + (d - b) * u, old = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * .06 - gx * .94; dy = dy * .06 - gy * .94; const L = Math.hypot(dx, dy); if (L < 1e-6) break; dx /= L; dy /= L; px += dx; py += dy; flow[i] += water;
      if (px < 1 || py < 1 || px >= W - 2 || py >= H - 2) break;
      const X2 = px | 0, Y2 = py | 0, u2 = px - X2, v2 = py - Y2, j = Y2 * W + X2, now = h[j] * (1 - u2) * (1 - v2) + h[j + 1] * u2 * (1 - v2) + h[j + W] * (1 - u2) * v2 + h[j + W + 1] * u2 * v2, dh = now - old;
      const cap = Math.max(-dh, .01) * speed * water * 4;
      if (sed > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .3; sed -= q; h[i] += q * (1 - u) * (1 - v); h[i + 1] += q * u * (1 - v); h[i + W] += q * (1 - u) * v; h[i + W + 1] += q * u * v; }
      else { const q = Math.min((cap - sed) * .32, -dh); for (const [bx, by, w] of brush) { const x = X + bx, y = Y + by; if (x >= 0 && y >= 0 && x < W && y < H) h[y * W + x] -= q * w; } sed += q; }
      speed = Math.sqrt(Math.max(.01, speed * speed - dh * 4)); water *= .985;
    }
  }
  return flow;
}

/* ---------- диск Пуассона (метод Бридсона): случайно, но не ближе r ---------- */
function poisson(x0, y0, x1, y1, r, rand, taken = []) {
  const c = r / Math.SQRT2, W = Math.ceil((x1 - x0) / c), H = Math.ceil((y1 - y0) / c), grid = new Int32Array(W * H).fill(-1), pts = [], act = [];
  const free = (x, y) => {
    if (x < x0 || y < y0 || x >= x1 || y >= y1) return false; const X = (x - x0) / c | 0, Y = (y - y0) / c | 0;
    for (let j = Math.max(0, Y - 2); j <= Math.min(H - 1, Y + 2); j++) for (let i = Math.max(0, X - 2); i <= Math.min(W - 1, X + 2); i++) { const k = grid[j * W + i]; if (k >= 0 && (pts[k][0] - x) ** 2 + (pts[k][1] - y) ** 2 < r * r) return false; }
    return true;
  };
  const put = (x, y) => { grid[((y - y0) / c | 0) * W + ((x - x0) / c | 0)] = pts.length; act.push(pts.length); pts.push([x, y]); };
  put(mix(x0, x1, rand()), mix(y0, y1, rand()));
  while (act.length) {
    const k = rand() * act.length | 0, p = pts[act[k]]; let ok = false;
    for (let t = 0; t < 16; t++) { const a = rand() * 6.283, q = r * (1 + rand()), x = p[0] + Math.cos(a) * q, y = p[1] + Math.sin(a) * q; if (free(x, y)) { put(x, y); ok = true; break; } }
    if (!ok) { act[k] = act[act.length - 1]; act.pop(); }
  }
  return pts.filter(p => taken.every(t => (t[0] - p[0]) ** 2 + (t[1] - p[1]) ** 2 > (t[2] + r * .3) ** 2));
}

/* ---------- рельеф ---------- */
const STRATA = ['#a4644a', '#bd7a54', '#d09a6c', '#b06d50', '#dfb78e', '#b9764f', '#cb8f62', '#a86a50', '#d9ab7f', '#b57250'].map(c => new THREE.Color(c));
const SAND = new THREE.Color('#d2a06c'), SAND2 = new THREE.Color('#bf8655');
function strata(y, out) { const t = ((y / 2.3) % STRATA.length + STRATA.length) % STRATA.length, i = t | 0; return out.copy(STRATA[i]).lerp(STRATA[(i + 1) % STRATA.length], smooth(.62, 1, t - i)); }
const cache = {};
function build(hi) {
  const key = hi ? 1 : 0; if (cache[key]) return cache[key];
  const rand = rng(4711), cell = hi ? .9 : 1.5, W = Math.round(172 / cell) + 1, H = Math.round(116 / cell) + 1, h = new Float32Array(W * H), X = i => (i - (W - 1) / 2) * cell, D = j => j * cell;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X(i), d = D(j), wx = x + fbm(x * .05, d * .05, 3) * 14, n = fbm(wx * .028 + 5.3, d * .034 + 2.1, 4), far = smooth(22, 62, d);
    let y = fbm(x * .045 + 3, d * .045 + 8, 4) * 7 + smooth(.47, .56, n) * (9 + 9 * noise(x * .02 + 9, d * .02)) * far + smooth(.58, .63, n) * 9 * far + smooth(70, 112, d) * 13;
    h[j * W + i] = y / cell;
  }
  const flow = erode(h, W, H, hi ? 62000 : 22000, rand);
  const mask = (x, d) => Math.max(smooth(12.5, 30, d), smooth(23, 42, Math.abs(x)) * smooth(0, 14, d));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; h[k] = Math.max(-1, (h[k] * cell - 2.2)) * mask(X(i), D(j)); }
  const at = (x, d) => { const u = clamp(x / cell + (W - 1) / 2, 0, W - 1.001), v = clamp(d / cell, 0, H - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return mix(mix(h[k], h[k + 1], a), mix(h[k + W], h[k + W + 1], a), b); };
  const slope = (x, d) => Math.hypot(at(x + .6, d) - at(x - .6, d), at(x, d + .6) - at(x, d - .6)) / 1.2;
  const grid = (W, H, pos, colr) => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(W * H * 3), idx = new Uint32Array((W - 1) * (H - 1) * 6); let q = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) pos(i, j, p, (j * W + i) * 3);
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx[q++] = a; idx[q++] = a + W; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = a + W; idx[q++] = a + W + 1; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const c = new Float32Array(W * H * 3), N = g.attributes.normal, t = new THREE.Color(); for (let k = 0; k < W * H; k++) { colr(k, p, N, t); c[k * 3] = t.r; c[k * 3 + 1] = t.g; c[k * 3 + 2] = t.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  const tmp = new THREE.Color();
  const top = grid(W, H, (i, j, p, k) => { p[k] = X(i); p[k + 1] = h[k / 3]; p[k + 2] = D(j); }, (k, p, N, t) => {
    const x = p[k * 3], y = p[k * 3 + 1], d = p[k * 3 + 2], s = 1 - Math.abs(N.getY(k)), n = fbm(x * .11, d * .11, 3);
    t.copy(SAND).lerp(SAND2, smooth(.35, .7, n)); strata(y + n * 1.6, tmp); t.lerp(tmp, Math.max(smooth(.07, .3, s), smooth(4, 12, y) * .55));
    t.multiplyScalar(1 - .34 * smooth(1.2, 4.2, Math.log(1 + flow[k])) * smooth(.4, 2, y));
  });
  // обрыв: та же эрозия на наклонной плите, капли прорезают промоины сверху вниз
  const CH = Math.round(34 / cell) + 1, c = new Float32Array(W * CH), tilt = 1.25;
  for (let j = 0; j < CH; j++) for (let i = 0; i < W; i++) { const x = X(i), v = j * cell; c[j * W + i] = ((1 - Math.abs(fbm(x * .1 + 40, v * .02, 3) * 2 - 1) * 2.6) * 5.5 + fbm(x * .32, v * .1 + 7, 3) * 2.6 + (Math.sin((v + fbm(x * .06, 3, 2) * 4) * 1.15) > .1 ? .9 : 0)) / cell - j * tilt; }
  const cf = erode(c, W, CH, hi ? 9000 : 3200, rand), mean = Array.from({ length: CH }, (_, j) => { let q = 0; for (let i = 0; i < W; i++) q += c[j * W + i]; return q / W; });
  const cliff = grid(W, CH, (i, j, p, k) => { const v = j * cell, o = (c[k / 3] - mean[j]) * cell * 1.25 + 2.6; p[k] = X(i); p[k + 1] = -v; p[k + 2] = -(clamp(o - .6, -1.2, 7.5) * smooth(0, 5, v) + (v / 34) ** 2 * 3.5); }, (k, p, N, t) => {
    const x = p[k * 3], y = p[k * 3 + 1]; strata(y + fbm(x * .05, y * .1, 3) * 2.4 + 11, t); t.multiplyScalar(1 - .42 * smooth(1.4, 4.4, Math.log(1 + cf[k]))); if (y > -.6) t.lerp(SAND, 1 + y / .6);
  });
  // растения и камни: от крупного к мелкому, каждый следующий обходит уже занятые места
  const near = (x, d) => d < 11.8 && Math.abs(x) < 25, taken = [], pick = (r, box, ok, size) => { const l = poisson(...box, r, rand, taken).filter(p => ok(p[0], p[1])).map(p => [p[0], p[1], rand()]); for (const p of l) if (size) taken.push([p[0], p[1], size]); return l; };
  const cactus = pick(hi ? 9.5 : 13, [-70, 6, 70, 62], (x, d) => !near(x, d) && d > 13.5 && slope(x, d) < .32, 1.2);
  const boulder = pick(5.2, [-74, 1.5, 74, 74], (x, d) => !near(x, d) && slope(x, d) < .7, 1.3);
  const shrub = pick(hi ? 2.8 : 4.2, [-60, 1, 60, 52], (x, d) => !near(x, d) && slope(x, d) < .5, .5);
  const pebble = pick(hi ? 1.25 : 2.2, [-32, .6, 32, 26], (x, d) => slope(x, d) < .6, 0);
  const grass = hi ? pick(.95, [-46, .8, 46, 36], (x, d) => !(d < 10.9 && Math.abs(x) < 19) && slope(x, d) < .4 && fbm(x * .12 + 2, d * .12, 3) > .47, 0) : [];
  return cache[key] = { top, cliff, at, cactus, boulder, shrub, pebble, grass };
}

/* ---------- материалы ---------- */
let noiseTex = null, waterN = null;
function textures() {
  if (noiseTex) return; const n = 256, a = new Uint8Array(n * n * 4), hgt = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, m = .5, f = 8; for (let o = 0; o < 5; o++) { s += m * noise(x / n * f + o * 31, y / n * f + o * 57, f) * 1; m *= .5; f *= 2; } hgt[y * n + x] = s; }
  // шум с целым периодом стыкуется без швов
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x; a[k * 4] = a[k * 4 + 1] = a[k * 4 + 2] = clamp(hgt[k] * 255 * 1.03, 0, 255); a[k * 4 + 3] = 255; }
  noiseTex = new THREE.DataTexture(a, n, n); const b = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, dx = hgt[y * n + (x + 1) % n] - hgt[y * n + (x + n - 1) % n], dy = hgt[((y + 1) % n) * n + x] - hgt[((y + n - 1) % n) * n + x], v = new THREE.Vector3(-dx * 7, -dy * 7, 1).normalize(); b[k * 4] = v.x * 127 + 128; b[k * 4 + 1] = v.y * 127 + 128; b[k * 4 + 2] = v.z * 127 + 128; b[k * 4 + 3] = 255; }
  waterN = new THREE.DataTexture(b, n, n);
  for (const t of [noiseTex, waterN]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
}
// порода: слои и зерно считаются по мировым координатам, поэтому на крутых склонах ничего не растягивается
function rockMat(hi, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, side: THREE.DoubleSide, ...opt });
  m.onBeforeCompile = s => {
    s.uniforms.nz = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpq = vec4(transformed, 1.); vec3 wnq = objectNormal;
      #ifdef USE_INSTANCING
        wpq = instanceMatrix * wpq; wnq = mat3(instanceMatrix) * wnq;
      #endif
      vWP = (modelMatrix * wpq).xyz; vWN = mat3(modelMatrix) * wnq;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform sampler2D nz;
      float tri(vec3 p, vec3 w) { return texture2D(nz, p.zy).r * w.x + texture2D(nz, p.xz).r * w.y + texture2D(nz, p.xy).r * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 tw = abs(normalize(vWN)); float steep = smoothstep(.12, .5, 1. - tw.y); tw = pow(tw, vec3(4.)); tw /= tw.x + tw.y + tw.z;
      float big = tri(vWP * .045, tw), fine = tri(vWP * .31, tw);
      float band = texture2D(nz, vec2(vWP.y * .17 + big * .16, (vWP.x + vWP.z) * .006)).r;
      diffuseColor.rgb *= mix(1., .74 + .55 * band, steep) * (.72 + .56 * fine) * (.82 + .36 * big);`);
    if (hi) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float near = 1. - smoothstep(35., 110., length(vViewPosition)); float hh = (fine * .3 + band * .35 * steep) * near;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
        vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(det) * normal - gr); }`);
  };
  m.customProgramCacheKey = () => 'rock' + (hi ? 1 : 0); return m;
}
const wind = { value: 0 };
function plantMat(o) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = s => { s.uniforms.wt = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wt;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .5 + instanceMatrix[3].z * .37; transformed.x += sin(wt * 1.8 + ph) * .09 * position.y; transformed.z += cos(wt * 1.3 + ph) * .06 * position.y;
      #endif`); }; return m;
}

/* ---------- модели ---------- */
const paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), t); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function blades(n, len, w, lean, lo, hi, rand) {
  const p = [], c = [], a = new THREE.Color(lo), b = new THREE.Color(hi);
  for (let i = 0; i < n; i++) { const t = i / n * 6.283 + rand(), L = len * (.65 + rand() * .5), q = lean * (.5 + rand() * .8), cx = Math.cos(t), sx = Math.sin(t), bx = cx * .05, bz = sx * .05, X = cx * q * L, Z = sx * q * L; p.push(bx - sx * w, 0, bz + cx * w, bx + sx * w, 0, bz - cx * w, bx + X, L, bz + Z); c.push(a.r, a.g, a.b, a.r, a.g, a.b, b.r, b.g, b.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((v, i) => i % 3 === 1 ? .9 : v * .5), 3)); return g;
}
function boulderGeo(seed, det) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const q = .62 + .62 * fbm(v.x * 1.5 + seed + 9, v.y * 1.5 + v.z * 1.3 + 9, 4) + (Math.round((v.y + noise(v.x * 2 + seed, v.z * 2) * .3) * 4) / 4 - v.y) * .12; p.setXYZ(i, v.x * q, v.y * q * .72, v.z * q); } g.deleteAttribute('uv'); g.computeVertexNormals(); return paint(g, (x, y, z, t) => t.copy(STRATA[1]).lerp(STRATA[4], clamp(y + .3, 0, .8))); }
function cactusGeo() {
  const part = (r, l, x, y, z, rz = 0) => { const g = new THREE.CapsuleGeometry(r, l, 3, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .09 * Math.cos(a * 7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.rotateZ(rz); g.translate(x, y, z); return g; };
  const g = mergeGeometries([part(.27, 3.1, 0, 1.7, 0), part(.17, .5, .5, 1.75, 0, 1.45), part(.18, 1, .85, 2.4, 0), part(.16, .4, -.45, 1.25, .05, -1.45), part(.17, .7, -.76, 1.75, .05)]); g.deleteAttribute('uv'); g.computeVertexNormals();
  const a = new THREE.Color('#4c6b3a'), b = new THREE.Color('#87a05a'); return paint(g, (x, y, z, t) => t.copy(a).lerp(b, clamp(y / 4 + .15 * Math.cos(Math.atan2(z, x) * 7), 0, 1)));
}

/* ---------- небо ---------- */
export const SUN = new THREE.Vector3(-38, 34, 6).normalize();
function skyMat() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { nz: { value: noiseTex }, sun: { value: SUN }, t: wind },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D nz; uniform vec3 sun; uniform float t;
      void main() {
        vec3 v = normalize(d); float y = v.y, s = max(dot(v, sun), 0.);
        vec3 hor = vec3(.93, .66, .42), mid = vec3(.46, .60, .74), zen = vec3(.10, .25, .52);
        vec3 c = mix(hor, mid, smoothstep(0., .22, y)); c = mix(c, zen, smoothstep(.18, .85, y));
        c += vec3(1., .62, .30) * pow(s, 7.) * .38 + vec3(1., .85, .6) * pow(s, 90.) * .7;
        if (y > .015) { vec2 u = v.xz / (y + .16) * .055 + t * .00035; float n = texture2D(nz, u).r * .62 + texture2D(nz, u * 2.7 + .3).r * .38; float cl = smoothstep(.50, .72, n) * smoothstep(.015, .17, y); c = mix(c, mix(vec3(.80, .66, .60), vec3(1.05, .97, .88), smoothstep(.5, .8, n) * .6 + s * .4), cl * .72); }
        c = mix(c, vec3(.36, .17, .09), smoothstep(0., -.22, y));
        c += vec3(9., 7.6, 5.) * smoothstep(.99955, .9998, s);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

/* ---------- сборка ---------- */
let env = null, water = null;
export const Scenery = {
  prepare(hi) { textures(); return build(hi); },
  tick(t) { wind.value = t; if (water) { waterN.offset.set(t * .012, t * .02); } },
  // Возвращает группы, которые потом уберёт landscape()
  canyon({ scene, renderer, sides, hi, GAP, wy }) {
    this.prepare(hi); const D = build(hi), out = [], rock = rockMat(hi), stone = rockMat(hi, { side: THREE.FrontSide }), leaf = plantMat({}), cact = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), rand = rng(99);
    const G = { b: [boulderGeo(1, 2), boulderGeo(7, 2)], p: boulderGeo(3, 0), c: cactusGeo(), s: blades(hi ? 22 : 14, .75, .035, .75, '#6d6a3c', '#a9a35c', rand), g: blades(9, .42, .017, .5, '#a8834b', '#e0c27c', rand) };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    for (const side of sides) {
      const g = new THREE.Group(); side.add(g); out.push(g);
      const top = new THREE.Mesh(D.top, rock), cl = new THREE.Mesh(D.cliff, rock); top.position.z = cl.position.z = GAP; top.receiveShadow = true; g.add(top, cl);
      const inst = (geo, m, list, size, sink, shadow, tint) => {
        if (!list.length) return; const I = new THREE.InstancedMesh(geo, m, list.length); I.castShadow = shadow; I.receiveShadow = true;
        list.forEach(([x, d, q], i) => { const z = size(q, x, d); E.set((q * 7 % 1 - .5) * tint[1], q * 40, (q * 13 % 1 - .5) * tint[1]); I.setMatrixAt(i, M.compose(P.set(x, D.at(x, d) - sink * z, GAP + d), Q.setFromEuler(E), S.setScalar(z))); I.setColorAt(i, C.setScalar(1 - tint[0] * (q * 23 % 1))); });
        I.computeBoundingSphere(); g.add(I);
      };
      const far = d => 1 + Math.max(0, d - 20) * .022;
      [0, 1].forEach(k => inst(G.b[k], stone, D.boulder.filter((_, i) => i % 2 === k), (q, x, d) => (.45 + q * q * 1.5) * far(d), .22, true, [.35, .5]));
      inst(G.p, stone, D.pebble, (q, x, d) => d < 11 && Math.abs(x) < 19 ? .03 + q * .05 : .05 + q * .16, .2, false, [.35, 1]);
      inst(G.c, cact, D.cactus, q => .75 + q * .6, .04, true, [.25, .08]); inst(G.s, leaf, D.shrub, q => .7 + q * .8, .02, hi, [.4, .1]); inst(G.g, leaf, D.grass, q => .7 + q * .7, .02, false, [.35, .15]);
    }
    const g = new THREE.Group(); scene.add(g); out.push(g);
    waterN.repeat.set(22, 6); water = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), new THREE.MeshStandardMaterial({ color: '#35605c', roughness: .12, metalness: .15, normalMap: waterN, normalScale: new THREE.Vector2(.5, .5) })); water.rotation.x = -Math.PI / 2; water.position.y = wy; g.add(water);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), skyMat()); dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
    // кубический свет: небо снимается на кубическую карту, от неё свет и отражения у всей сцены
    if (renderer.capabilities) { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), em = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMat()); es.add(em); env = pm.fromScene(es, .01, .1, 200); scene.environment = env.texture; scene.environmentIntensity = .75; em.geometry.dispose(); em.material.dispose(); pm.dispose(); }
    return out;
  },
  clear(scene) { scene.environment = null; water = null; if (env) { env.dispose(); env = null; } },
};
export const _test = { build, poisson, erode };
