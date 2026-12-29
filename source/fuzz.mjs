// Draws thousands of random scribbles the way the pen does, and checks every track that comes out.
import { buildTrack, closeLine, lengthOf, PEN, MAX_INK, MIN_LEN, SCALE } from './src/track.js';
let s0 = 5; const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647, cl = (v, m) => Math.max(-m, Math.min(m, v));
const shapes = {
  circle: t => [150 * Math.cos(t * 6.28), 80 * Math.sin(t * 6.28)], eight: t => [150 * Math.sin(t * 6.28), 80 * Math.sin(t * 12.56)],
  star: t => { const k = t * 10, i = Math.floor(k), u = k - i, p = n => { const r = n % 2 ? 40 : 92, a = n * Math.PI / 5; return [r * 1.6 * Math.cos(a), r * Math.sin(a)]; }, a = p(i), b = p(i + 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; },
  line: t => [-150 + 300 * t, 0], spiral: t => { const a = t * 18.8, r = 20 + 72 * t; return [1.7 * r * Math.cos(a), r * Math.sin(a)]; },
  zigzag: t => { const k = t * 8, u = k % 1, up = Math.floor(k) % 2; return [-170 + 340 * t, (up ? 1 - 2 * u : 2 * u - 1) * 85]; },
  flower: t => { const a = t * 6.28, r = 55 + 38 * Math.cos(5 * a); return [1.7 * r * Math.cos(a), r * Math.sin(a)]; }, tiny: t => [30 * Math.cos(t * 6.28), 30 * Math.sin(t * 6.28)],
  square: t => { const k = t * 4, i = Math.floor(k) % 4, u = k % 1, c = [[-120, -80], [120, -80], [120, 80], [-120, 80], [-120, -80]]; return [0, 1].map(q => c[i][q] + (c[i + 1][q] - c[i][q]) * u); },
  thereandback: t => [t < .5 ? -150 + 600 * t : 450 - 600 * t, 0], curls: t => { const a = t * 6.28, b = a * 7; return [130 * Math.cos(a) + 28 * Math.cos(b), 62 * Math.sin(a) + 28 * Math.sin(b)]; },
};
const from = f => { const p = []; for (let t = 0; t < 0.985; t += 0.001) p.push(f(t)); return p; };
function scribble() { const p = [[(rnd() - .5) * 300, (rnd() - .5) * 150]], max = 320 + rnd() * (MAX_INK - 320); let a = rnd() * 6.28, w = 0, l = 0; const wild = .1 + rnd() * .9;
  while (l < max) { w += (rnd() - .5) * .25 * wild; w *= .95; a += w; if (rnd() < .02 * wild) a += (rnd() - .5) * 4; const q = p[p.length - 1], n = [cl(q[0] + 4 * Math.cos(a), PEN.x), cl(q[1] + 4 * Math.sin(a), PEN.z)]; if (Math.hypot(n[0] - q[0], n[1] - q[1]) < 1) a += 1; else p.push(n); l += 4; } return p; }
function check(name, p, say) {
  const t = performance.now(), r = buildTrack([...p, ...closeLine(p)]), ms = performance.now() - t; let bad = '';
  if (r.path) { const P = r.path; let sl = 0; for (let i = 0; i < P.N; i++) { if (![P.x[i], P.z[i], P.h[i]].every(Number.isFinite)) bad = 'nan'; if (Math.abs(P.x[i]) > PEN.x * SCALE + 2 || Math.abs(P.z[i]) > PEN.z * SCALE + 2) bad = 'out'; sl = Math.max(sl, Math.abs(P.h[(i + 1) % P.N] - P.h[i]) / P.ds); } if (sl > .22) bad = 'steep'; for (const [i, j] of r.pairs) if (Math.abs(P.h[i] - P.h[j]) < 6) bad = 'clash';
    if (say) console.log(name.padEnd(13), 'drawn', lengthOf(p) | 0, 'len', P.len | 0, 'bridges', r.bridges, 'top', Math.max(...P.h).toFixed(1), 'laps', r.laps, ms.toFixed(0) + 'ms', bad); } else if (say) console.log(name.padEnd(13), r.error, ms.toFixed(0) + 'ms');
  return { r, ms, bad };
}
export { shapes, from, scribble };
if (process.argv[1].endsWith('fuzz.mjs')) {
  for (const [n, f] of Object.entries(shapes)) check(n, from(f), true);
  const n = +process.argv[2] || 60; let e = {}, bad = {}, worst = 0, br = 0, tot = 0, keep = 0;
  for (let i = 0; i < n; i++) { const p = scribble(), o = check('s', p); worst = Math.max(worst, o.ms); tot += o.ms; if (o.r.error) e[o.r.error] = (e[o.r.error] || 0) + 1; else { br += o.r.bridges; keep += o.r.path.len / lengthOf(p); } if (o.bad) bad[o.bad] = (bad[o.bad] || 0) + 1; }
  console.log('scribbles', n, 'errors', e, 'bad', bad, 'avg bridges', (br / n).toFixed(1), 'kept length', (keep / n).toFixed(2), 'avg ms', (tot / n) | 0, 'worst', worst | 0);
}
