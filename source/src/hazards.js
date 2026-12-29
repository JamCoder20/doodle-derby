// Things on the road itself: mud puddles in the jungle that slow you down, and cacti in the desert to steer around.
// Only on longer stretches of one theme, spread out, never hidden behind the top of a hill, and always with a wide way past.
import { padSpots } from './race.js';
export const LONG = 85, PUDDLE = 3.1, PIT = 4.6, SPIKE = 0.8, MOST = 8; // how long a stretch has to be, and how big the things are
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
  return ['mud', 'cactus'].flatMap(kind => { const all = out.filter(h => h.kind === kind), n = Math.min(MOST, all.length); return Array.from({ length: n }, (_, i) => { const h = all[Math.floor((i + 0.5) * all.length / n)], d = Math.abs(h.d) * (i % 2 ? 1 : -1) * flip, p = P.at(h.s, d); return { ...h, d, x: p.x, y: p.y, z: p.z }; }); });
}
