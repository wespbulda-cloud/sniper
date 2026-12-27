// Музыка: у каждой карты своя тема, с каждым раундом быстрее и богаче. Всё синтезируется на месте, без файлов.
const _ = null, up = l => l.flatMap(([n, len]) => [n, ...Array(len - 1).fill(_)]);
// lead — полутоны от root по восьмым, bass — основной тон каждого такта (8 восьмых)
const THEMES = [
  { bpm: 116, root: 523, type: 'triangle', chord: [0, 4, 7], bass: [0, 5, 7, 0], drum: 'shaker', lead: [0, _, 4, 7, _, 4, 7, _, 9, _, 7, 4, _, 2, 4, _, 5, _, 9, 12, _, 9, 5, _, 7, _, 11, 14, _, 11, 7, _, 0, _, 4, 7, _, 9, 7, _, 5, 9, _, 5, 4, _, 2, _, 7, _, 5, 4, _, 2, _, -1, 0, _, _, 4, 0, _, _, _] },
  { bpm: 100, root: 440, type: 'sawtooth', chord: [0, 3, 7], bass: [0, 0, -4, -5], drum: 'gallop', lead: [0, _, _, 7, _, _, 5, 7, 8, _, 7, _, 5, _, 3, _, 0, _, _, 3, _, _, 5, 3, 2, _, -1, _, 2, _, _, _, 0, _, _, 7, _, _, 10, 7, 12, _, 10, _, 8, _, 7, _, 8, _, 7, 5, _, 3, 2, _, 0, _, _, _, 0, _, _, _] },
  { bpm: 88, root: 880, type: 'sine', chord: [0, 3, 7], bass: [0, -4, 3, -2], drum: 'bell', lead: [0, 7, 12, 7, 3, 7, 12, 7, 0, 8, 12, 8, 3, 8, 12, 8, 3, 7, 10, 15, 10, 7, 3, 7, 2, 5, 10, 14, 10, 5, 2, 5, 12, _, 10, _, 7, _, 3, _, 8, _, 7, _, 3, _, 0, _, 10, _, 7, _, 3, _, 7, _, 5, _, 2, _, -2, _, _, _] },
  { bpm: 94, root: 294, type: 'sawtooth', chord: [0, 7, 12], bass: [0, 0, -4, -2, 0, 3, -5, 0], drum: 'war', lead: [0, _, _, _, 7, _, _, _, 8, _, 7, _, 3, _, _, _, 5, _, 3, _, 0, _, _, _, 2, _, _, _, -2, _, _, _, 0, _, _, _, 7, _, _, _, 12, _, 10, _, 8, _, 7, _, 7, _, 5, _, 2, _, 3, _, 0, _, _, _, _, _, _, _] },
  { bpm: 122, root: 220, type: 'square', chord: [0, 7, 12], bass: [0, 0, 1, -2], drum: 'metal', lead: [0, 0, _, 0, _, 3, _, _, 0, 0, _, 0, _, 6, 5, _, 0, 0, _, 0, _, 3, _, _, 8, _, 7, _, 6, _, 3, _, 1, 1, _, 1, _, 4, _, _, 1, 1, _, 8, _, 7, _, _, -2, _, 1, _, 5, _, 6, _, 7, _, _, 6, 3, _, _, _] },
  // Jingle Bells, Дж. Пирпонт, 1857
  { bpm: 176, root: 523, type: 'triangle', chord: [0, 4, 7], bass: [0, 0, 0, 0, 5, 0, 2, 7, 0, 0, 0, 0, 5, 0, 7, 0], drum: 'sleigh', lead: up([[4, 2], [4, 2], [4, 4], [4, 2], [4, 2], [4, 4], [4, 2], [7, 2], [0, 3], [2, 1], [4, 8], [5, 2], [5, 2], [5, 3], [5, 1], [5, 2], [4, 2], [4, 2], [4, 1], [4, 1], [4, 2], [2, 2], [2, 2], [4, 2], [2, 4], [7, 4], [4, 2], [4, 2], [4, 4], [4, 2], [4, 2], [4, 4], [4, 2], [7, 2], [0, 3], [2, 1], [4, 8], [5, 2], [5, 2], [5, 3], [5, 1], [5, 2], [4, 2], [4, 2], [4, 1], [4, 1], [7, 2], [7, 2], [5, 2], [2, 2], [0, 8]]) },
];
let ac = null, bus = null, filt = null, nb = null, i = 0, at = 0, cur = -1, round = 0, vol = .5, on = false, dim = false;
const hz = (r, n) => r * Math.pow(2, n / 12);
function osc(type, f, t, d, v, f2) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(filt); o.start(t); o.stop(t + d + .02); }
function hiss(type, f, t, d, v) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(filt); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const kick = (t, v = .5) => osc('sine', 130, t, .18, v, 42);
const DRUM = {
  shaker(k, t) { hiss('highpass', 6000, t, .05, k % 2 ? .16 : .08); if (k === 0 || k === 5) kick(t, .35); if (k === 3 || k === 6) osc('sine', 520, t, .08, .16, 380); },
  gallop(k, t, s) { if (k % 4 !== 1) osc('sine', k % 4 ? 170 : 110, t, .07, .3, 80); if (k === 4) hiss('bandpass', 1800, t, .12, .22); },
  bell(k, t) { if (k === 0) osc('sine', 2637, t, 1.1, .05); if (k % 4 === 2) hiss('highpass', 8000, t, .04, .05); },
  beat(k, t) { if (k === 0 || k === 3) kick(t, .5); if (k === 4) hiss('bandpass', 1500, t, .16, .35); if (k % 2) hiss('highpass', 8000, t, .04, .11); },
  war(k, t) { if (k === 0 || k === 3 || k === 4) { osc('sine', 95, t, .4, .55, 38); hiss('lowpass', 300, t, .2, .5); } if (k === 6 || k === 7) osc('sine', 150, t, .12, .25, 70); if (k === 0) hiss('highpass', 5000, t, .5, .05); },
  metal(k, t) { if (k % 2 === 0) kick(t, .45); if (k === 2 || k === 6) { osc('square', 1230, t, .06, .05); osc('square', 1770, t, .09, .04); } if (k === 4) hiss('bandpass', 2600, t, .1, .3); },
  sleigh(k, t) { if (k % 2 === 0) { hiss('highpass', 7500, t, .07, .15); osc('sine', 4200, t, .06, .025); } if (k % 4 === 0) kick(t, .25); },
};
function step(t, sec) {
  const T = THEMES[cur], k = i % 8, bar = Math.floor(i / 8) % T.bass.length, key = [0, 2, -1, 3][round % 4], b = T.bass[bar] + key, n = T.lead[i % T.lead.length], low = T.root > 300 ? T.root / 4 : T.root / 2, second = cur === 5 ? 4 : 2;
  if (n !== _) { osc(T.type, hz(T.root, n + key), t, sec * 1.9, T.type === 'sawtooth' || T.type === 'square' ? .1 : .2); if (round > 1) osc('sine', hz(T.root, n + key + 12), t, sec * 1.5, .05); }
  if (k % second === 0 && (round > 0 || k % 4 === 0)) osc('triangle', hz(low, b + (k === 4 ? 7 : 0)), t, sec * 1.7, .26);
  if (round > 1 && k % 4 === 2) for (const c of T.chord) osc('triangle', hz(T.root / 2, b + c), t, sec * 1.3, .05);
  DRUM[T.drum](k, t); if (round > 2 && k === 7) hiss('highpass', 5000, t, .05, .14);
}
export const Music = {
  init(ctx, noise) { ac = ctx; nb = noise; filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 9000; bus = ac.createGain(); bus.gain.value = 0; filt.connect(bus).connect(ac.destination); this.level(); setInterval(() => this.pump(), 60); },
  bus: () => bus,
  level() { if (bus) bus.gain.setTargetAtTime(on ? vol * vol * .55 : 0, ac.currentTime, .12); },
  play(map, r) { if (map !== cur || r !== round || !on) { if (map !== cur || r !== round) i = 0; cur = map; round = r; on = true; at = 0; this.level(); } },
  stop() { if (on) { on = false; this.level(); } },
  volume(v) { vol = v; this.level(); },
  dim(d) { if (d !== dim && filt) { dim = d; filt.frequency.setTargetAtTime(d ? 420 : 9000, ac.currentTime, .15); } },
  pump() {
    if (!on || !ac || ac.state !== 'running' || vol <= 0 || document.hidden || !THEMES[cur]) { at = 0; return; }
    const sec = 30 / (THEMES[cur].bpm * (1 + Math.min(round, 6) * .035)); if (at < ac.currentTime) at = ac.currentTime + .05;
    while (at < ac.currentTime + .25) { step(at, sec); at += sec; i++; }
  },
};
