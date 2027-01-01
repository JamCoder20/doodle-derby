// Things on the road itself: mud puddles in the jungle that slow you down, cacti in the desert to steer around, and jellyfish that swim across the road under water.
// Only on longer stretches of one theme, spread out, never hidden behind the top of a hill, and always with a wide way past.
import { padSpots } from './race.js';
export const LONG = 85, PUDDLE = 3.1, PIT = 4.6, SPIKE = 0.8, MOST = 8; // how long a stretch has to be, and how big the things are
export const JELLY = 1.5, DEPTH = -6, SHOCKS = 7, TAIL = 2.4; // how big a jellyfish is, how deep the road has to be for one, and how many there are at most, and how much of the tendrils behind it stings
const KIND = { 2: 'mud', 4: 'cactus' };
// Can a driver see this spot from a little way back, or is it behind the top of a ramp?
function inSight(P, s) { const from = P.at(s - 32).y + 3.4, to = P.at(s).y + 0.3; for (let u = 4; u < 32; u += 4) if (P.at(s - u).y > to + (from - to) * u / 32) return false; return true; }
export function hazards(P, look, rng) {
  const { N, ds, len } = P, pads = padSpots(P), out = [];
  let first = 0; while (first < N && look[first] === look[(first + N - 1) % N]) first++;
  for (let t = 0; t < N;) {
    const i = (first + t) % N; let n = 1; while (t + n < N && look[(i + n) % N] === look[i]) n++; t += n;
    const kind = KIND[look[i]], size = n * ds; if (!kind || size < LONG) continue;
    for (let u = 24 + rng() * 20; u < size - 22; u += 5) {
      const s = (i * ds + u) % len, j = Math.floor(s / ds) % N, a = P.at(s - 26), b = P.at(s), c = P.at(s + 12);
      if (s < 45 || s > len - 45 || !inSight(P, s) || a.tx * b.tx + a.tz * b.tz < 0.9 || b.tx * c.tx + b.tz * c.tz < 0.95) continue; // clear of the start, and easy to see coming
      if (pads.some(p => Math.abs(p.s - s) < 20)) continue;
      const big = kind === 'mud' && rng() < 0.28, d = (big ? 3.4 + rng() * 0.7 : kind === 'mud' ? 2.6 + rng() * 2.2 : 1.2 + rng() * 3.4);
      out.push({ kind, s, d, i: j, r: big ? PIT : kind === 'mud' ? PUDDLE : SPIKE, big, a: rng() * 6.28 }); u += 40 + rng() * 34;
    }
  }
  // At most eight of each, taken evenly from all the way round the track, on alternating sides so no single lane misses them all.
  const flip = rng() < 0.5 ? 1 : -1;
  const fixed = ['mud', 'cactus'].flatMap(kind => { const all = out.filter(h => h.kind === kind), n = Math.min(MOST, all.length); return Array.from({ length: n }, (_, i) => { const h = all[Math.floor((i + 0.5) * all.length / n)], d = Math.abs(h.d) * (i % 2 ? 1 : -1) * flip, p = P.at(h.s, d); return { ...h, d, x: p.x, y: p.y, z: p.z }; }); });
  return [...fixed, ...jellies(P, pads, rng)];
}
// Most dives get a jellyfish, some get two. Each one swims from one side of the road to the other and back, so it is only in the way some of the time.
function jellies(P, pads, rng) {
  const { N, ds, len } = P, low = i => P.h[(i + N) % N] < DEPTH, all = [];
  for (let i = 0; i < N; i++) {
    if (!low(i) || low(i - 1)) continue; let n = 1; while (n < N && low(i + n)) n++;
    const good = []; for (let u = Math.min(18, n * ds * 0.3); u < n * ds - 6; u += 3) { const s = (i * ds + u) % len; if (s > 45 && s < len - 45 && inSight(P, s) && !pads.some(p => Math.abs(p.s - s) < 12)) good.push(s); }
    const parts = Math.max(1, Math.round(n * ds / 90)); for (let k = 0; k < parts; k++) { const some = good.slice(Math.floor(k * good.length / parts), Math.floor((k + 1) * good.length / parts)); if (some.length) all.push(some); } // a long way under water counts as several
  }
  const some = all.filter(() => rng() < 0.75), dives = some.length || !all.length ? some : [all[0]], out = [], few = Math.min(SHOCKS, dives.length);
  for (let k = 0; k < few; k++) {
    const good = dives[Math.floor((k + 0.5) * dives.length / few)], one = Math.floor(rng() * good.length), two = few < 5 && rng() < 0.3 ? good.findIndex(s => Math.abs(s - good[one]) > 17) : -1;
    for (const q of two < 0 ? [one] : [one, two]) { const s = good[q]; if (out.some(o => Math.abs(o.s - s) < 16)) continue; const h = { kind: 'jelly', s, i: Math.floor(s / ds) % N, r: JELLY, a: rng() * 6.28, ph: rng() * 6.28, lap: 14 + rng() * 4, far: P.wallAt(s) + 6, rest: 0 }; swim(P, h, 0); out.push(h); }
  }
  return out;
}
// Jellyfish swim in strokes. In each one the tendrils are pulled in while it drifts (PULL), then they straighten and push it forward, and it glides until the next.
export const STROKES = 4, WAIT = 2, PULL = 0.45, PUSH = 0.68; // strokes for one way across, and strokes beside the road while it turns around
const speed = u => 0.22 + (u < PULL ? 0 : u < PUSH ? 2.6 * Math.sin((u - PULL) / (PUSH - PULL) * 1.5708) : 2.6 * ((1 - u) / (1 - PUSH)) ** 1.6);
const WAY = [0]; for (let i = 0; i < 64; i++) WAY.push(WAY[i] + speed((i + 0.5) / 64)); WAY.forEach((v, i) => { WAY[i] = v / WAY[64]; });
const went = u => { const i = Math.min(63, Math.floor(u * 64)), f = u * 64 - i; return WAY[i] + (WAY[i + 1] - WAY[i]) * f; }; // the part of a stroke's distance that is behind it
const turn = (h, t) => { const q = ((h.ph / 6.283 + t / h.lap) % 1 + 1) % 1, back = q >= 0.5, k = (back ? q - 0.5 : q) * 2 * (STROKES + WAIT), n = Math.floor(k), wait = Math.max(0, (k - STROKES) / WAIT); return { back, wait, u: k - n, way: wait ? 1 : (n + went(k - n)) / STROKES }; };
// How far across the road a jellyfish is at some time
export const across = (h, t) => { const { back, way } = turn(h, t); return h.far * (back ? 1 - 2 * way : 2 * way - 1); };
// Which way it swims across: 1 or -1
export const heading = (h, t) => turn(h, t).back ? -1 : 1;
// Puts a jellyfish where it is at this time. After a zap it floats up, out of everyone's way, and comes back down.
export function swim(P, h, t) {
  const { back, u, way, wait } = turn(h, t), d = h.d = h.far * (back ? 1 - 2 * way : 2 * way - 1), p = P.at(h.s, d), x = clamp(h.rest / 0.6, 0, 1) * clamp((4 - h.rest) / 0.7, 0, 1);
  Object.assign(h, { x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz, stroke: u, head: back ? -1 : 1, around: wait * wait * (3 - 2 * wait) * 3.1416, up: Math.min(-2.6 - p.y, 2.1 + 0.18 * Math.sin(t * 2 + h.a) + Math.max(0, Math.abs(d) - h.far + 6) * 0.3 + 3.2 * x) }); // never out of the water
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
