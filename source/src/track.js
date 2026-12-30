// Turns a wobbly drawn line into a loop that cars can really drive on.
export const HALF = 6.6, WALL = 7.8;            // half the road, and where the rails sit
// The drawing is in page units. The world is SCALE times bigger, so the same line makes a longer and wider road.
export const SCALE = 1.3, WIDE = WALL * SCALE;
export const PAGE = { x: 200, z: 112 };         // half the size of the paper
export const PEN = { x: 183, z: 95 };           // how far the pen may go
export const MAX_INK = 2300, MIN_LEN = 300;
const R_MIN = 14.5, APART = 17.5, SEP = 44, LIFT = 8.4, SLOPE = 0.21;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;
export const lengthOf = p => { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

export function resample(raw, step = 2) {
  const n = raw.length, cum = [0], p = [];
  for (let i = 0; i < n; i++) { const a = raw[i], b = raw[(i + 1) % n]; cum.push(cum[i] + hyp(b[0] - a[0], b[1] - a[1])); }
  const len = cum[n], N = Math.max(8, Math.round(len / step)), ds = len / N;
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds; while (j < n - 1 && cum[j + 1] <= s) j++;
    const u = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[(j + 1) % n];
    p.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return { p, len, N, ds };
}
function relax(p, times) {
  const n = p.length;
  for (let m = 0; m < times; m++) p = p.map((c, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4]; });
  return p;
}
function radii(p, ds) {
  const n = p.length, r = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 3) % n], b = p[i], c = p[(i + 3) % n];
    const t = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.atan2(c[0] - b[0], c[1] - b[1]);
    r[i] = 3 * ds / Math.max(1e-6, Math.abs(Math.atan2(Math.sin(t), Math.cos(t))));
  }
  return r;
}
// Opens up sharp points and little curls into round bends, so they stay in the track instead of being rubbed out.
function open(r) {
  const R = R_MIN * 1.12;
  for (let k = 0; k < 90; k++) {
    const { p, N, ds } = r, push = Array.from({ length: N }, () => [0, 0, 0]); let any = 0;
    for (let m = 3; m * ds < Math.PI * R && m < N / 3; m += 3) {
      const want = 2 * R * Math.sin(m * ds / (2 * R));
      for (let i = 0; i < N; i++) {
        const j = (i + m) % N, dx = p[j][0] - p[i][0], dz = p[j][1] - p[i][1], d = hyp(dx, dz); if (d > want - 0.05) continue;
        const l = d || 1e-3, f = (want - d) * 0.5 / l; any++;
        push[i][0] -= dx * f; push[i][1] -= dz * f; push[i][2]++; push[j][0] += dx * f; push[j][1] += dz * f; push[j][2]++;
      }
    }
    if (!any) break;
    r = resample(relax(p.map((c, i) => { const v = push[i], n = v[2] || 1; return [clamp(c[0] + v[0] / n, -PEN.x, PEN.x), clamp(c[1] + v[1] / n, -PEN.z, PEN.z)]; }), 1));
  }
  return r;
}
function crossings(p) {
  const n = p.length, out = [];
  for (let i = 0; i < n; i++) for (let j = i + 3; j < n; j++) {
    if (i === 0 && j > n - 3) continue;
    const a = p[i], c = p[j]; if (Math.abs(a[0] - c[0]) > 5 || Math.abs(a[1] - c[1]) > 5) continue;
    const b = p[i + 1], d = p[(j + 1) % n], q = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    if (q(a, b, c) * q(a, b, d) < 0 && q(c, d, a) * q(c, d, b) < 0) out.push([i, j]);
  }
  return out;
}
const gap = (i, j, n) => { const g = Math.abs(i - j); return Math.min(g, n - g); };
// Pairs of places where two parts of the road would touch. The first index is always the part drawn first.
function touching(r, D) {
  const { p, N, ds } = r, sep = SEP / ds, out = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const x = p[j][0] - p[i][0]; if (x > D || x < -D) continue; const z = p[j][1] - p[i][1]; if (z > D || z < -D) continue;
    if (x * x + z * z < D * D && gap(i, j, N) > sep) out.push([i, j]);
  }
  return out;
}
// Nudges lines apart when they run side by side too closely. Real crossings are left to become bridges.
function spread(r) {
  for (let k = 0; k < 45; k++) {
    const { p, N, ds } = r, X = crossings(p), w = 56 / ds, push = Array.from({ length: N }, () => [0, 0, 0]); let any = 0;
    for (const [i, j] of touching(r, APART + 1.5)) {
      if (X.some(([a, b]) => (gap(i, a, N) < w && gap(j, b, N) < w) || (gap(i, b, N) < w && gap(j, a, N) < w))) continue;
      const dx = p[j][0] - p[i][0], dz = p[j][1] - p[i][1], d = hyp(dx, dz) || 1e-3, f = (APART + 1.5 - d) * 0.5 / d; any++;
      push[i][0] -= dx * f; push[i][1] -= dz * f; push[i][2]++; push[j][0] += dx * f; push[j][1] += dz * f; push[j][2]++;
    }
    if (!any) break;
    let v = push.map(q => q[2] ? [q[0] / q[2], q[1] / q[2]] : [0, 0]); v = relax(v, 10);
    r = resample(relax(p.map((c, i) => [clamp(c[0] + v[i][0], -PEN.x, PEN.x), clamp(c[1] + v[i][1], -PEN.z, PEN.z)]), 2));
  }
  return r;
}
// Finds the places where roads meet. Each one is a list of pairs with the part drawn earlier first. Null when a bridge would have to swap halfway.
function layers(pairs, N) {
  const all = new Set(pairs.flatMap(([i, j]) => [i * N + j, j * N + i])), seen = new Set(), out = [];
  for (const [i, j] of pairs) {
    if (seen.has(i * N + j) || seen.has(j * N + i)) continue;
    const todo = [[i, j]], one = []; seen.add(i * N + j); out.push(one);
    while (todo.length) {
      const [a, b] = todo.pop(); one.push([a, b]);
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1], [a + 1, b + 1], [a - 1, b - 1], [a + 1, b - 1], [a - 1, b + 1]]) {
        const u = (c + N) % N, v = (d + N) % N, k = u * N + v;
        if (all.has(k) && !seen.has(k)) { if (seen.has(v * N + u)) return null; seen.add(k); todo.push([u, v]); }
      }
    }
  }
  return out;
}
// How high every bit of road has to be, with gentle ramps, when the second one of each pair goes on top.
const TALLEST = 34;
function climb(pairs, N, ds) {
  const h = new Float64Array(N), drop = SLOPE * ds; let done = !pairs.length;
  for (let k = 0; k < 40 && !done; k++) {
    done = true;
    for (const [i, j] of pairs) if (h[j] < h[i] + LIFT - 1e-6) { h[j] = h[i] + LIFT; done = false; }
    for (let t = 1; t < 2 * N; t++) { const i = t % N, a = (t - 1) % N; h[i] = Math.max(h[i], h[a] - drop); }
    for (let t = 2 * N - 2; t >= 0; t--) { const i = t % N, a = (t + 1) % N; h[i] = Math.max(h[i], h[a] - drop); }
    if (k > 3 && Math.max(...h) > TALLEST) break;
  }
  const top = Math.max(...h); return { h, top, ok: done && top <= TALLEST, sum: h.reduce((a, b) => a + b, 0) };
}
// Lifts the part drawn later over the part drawn earlier. If that would stack bridges too high, some of them swap over and under, which keeps the shape as it was drawn.
function lift(r) {
  const { N, ds } = r, spots = layers(touching(r, 2 * WALL + 0.6), N); if (!spots) return null;
  const pick = u => spots.flatMap((s, n) => u[n] ? s : s.map(([i, j]) => [j, i])); let pairs, c;
  for (const first of [() => 1, () => 0, n => n % 2]) {
    let up = spots.map((_, n) => first(n)); pairs = pick(up); c = climb(pairs, N, ds);
    for (let k = 0; k < 12 && !c.ok; k++) { // each round makes the one swap that helps most
      let best = null; for (let n = 0; n < spots.length; n++) { const u = up.slice(); u[n] ^= 1; const q = pick(u), d = climb(q, N, ds); if (!best || d.top < best.d.top - 0.01 || (d.top < best.d.top + 0.01 && d.sum < best.d.sum)) best = { u, q, d }; if (d.ok) break; }
      if (!best || (best.d.top > c.top - 0.01 && best.d.sum >= c.sum)) break; up = best.u; pairs = best.q; c = best.d;
    }
    if (c.ok) break;
  }
  if (!c.ok) return null;
  let q = Array.from(c.h, v => [v, 0]); q = relax(q, 22); const H = q.map(v => v[0]);
  for (const [i, j] of pairs) if (H[j] - H[i] < 6.6) return null;
  return { h: H, pairs };
}
function toPath(r, h) {
  const N = r.N, ds = r.ds * SCALE, len = r.len * SCALE, x = r.p.map(q => q[0] * SCALE), z = r.p.map(q => q[1] * SCALE), tx = [], tz = [];
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, l = hyp(x[b] - x[a], z[b] - z[a]) || 1; tx.push((x[b] - x[a]) / l); tz.push((z[b] - z[a]) / l); }
  // Place on the road: s along it, d to the right.
  const at = (s, d = 0) => {
    s = ((s % len) + len) % len; const f = s / ds, i = Math.floor(f) % N, k = (i + 1) % N, u = f - Math.floor(f);
    let ax = tx[i] + (tx[k] - tx[i]) * u, az = tz[i] + (tz[k] - tz[i]) * u; const l = hyp(ax, az) || 1; ax /= l; az /= l;
    return { x: x[i] + (x[k] - x[i]) * u - az * d, z: z[i] + (z[k] - z[i]) * u + ax * d, y: h[i] + (h[k] - h[i]) * u, tx: ax, tz: az };
  };
  // wall: how far the rails are from the middle at each step. wallAt: the same, anywhere along the road.
  const wall = new Float64Array(N).fill(WIDE), wallAt = s => { const f = (((s % len) + len) % len) / ds, i = Math.floor(f) % N, u = f - Math.floor(f); return wall[i] + (wall[(i + 1) % N] - wall[i]) * u; };
  return { N, ds, len, x, z, h, tx, tz, at, wall, wallAt };
}
// Narrows the road to its old width where narrow[i] is true. The change happens gently just outside those parts.
export function setWidths(P, narrow) {
  const { N } = P, m = Math.ceil(9 / P.ds), pass = (a, f) => a.map((_, i) => { let q = 0; for (let o = -m; o <= m; o++) q = f(q, a[(i + o + N * 2) % N]); return q; });
  let a = Array.from({ length: N }, (_, i) => narrow[i] ? 1 : 0); if (a.includes(1)) { a = pass(pass(a, Math.max), Math.max); for (let k = 0; k < 2; k++) a = pass(a, (q, v) => q + v).map(v => v / (2 * m + 1)); }
  P.mine = a; a.forEach((v, i) => { P.wall[i] = WIDE + (WALL - WIDE) * v; });
}
// pts is a closed drawing. Returns { path, bridges, laps } or { error }.
export function buildTrack(pts) {
  if (pts.length < 8) return { error: 'small' };
  let r = resample(relax(resample(pts).p, 14));
  for (let tries = 0; tries < 14; tries++) {
    r = open(spread(open(r))); if (r.len < MIN_LEN * 0.8) return { error: 'small' };
    const L = lift(r);
    if (L && Math.min(...radii(r.p, r.ds)) > R_MIN * 0.85) return { path: toPath(r, L.h), bridges: crossings(r.p).length, laps: r.len > 1500 ? 2 : 3, pairs: L.pairs };
    r = resample(relax(r.p, 20 + tries * 40)); // too knotted: loosen the whole line a little and try again
  }
  return { error: 'knot' };
}
// Draws the last stretch back to the start, picking a tidy curve that keeps clear of the rest.
export function closeLine(pts) {
  const A = pts[pts.length - 1], B = pts[0], d = hyp(B[0] - A[0], B[1] - A[1]);
  const dir = (p, q) => { const l = hyp(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const e = dir(pts[Math.max(0, pts.length - 5)], A), s = dir(B, pts[Math.min(pts.length - 1, 4)]), n = d ? [-(B[1] - A[1]) / d, (B[0] - A[0]) / d] : [0, 1];
  let best = null, score = Infinity;
  for (const side of [0, -25, 25, -50, 50, -90, 90, -140, 140]) for (const hnd of [Math.min(20, d * 0.3), Math.max(35, d * 0.4)]) {
    const P1 = [A[0] + e[0] * hnd + n[0] * side, A[1] + e[1] * hnd + n[1] * side], P2 = [B[0] - s[0] * hnd + n[0] * side, B[1] - s[1] * hnd + n[1] * side];
    const m = Math.max(3, Math.ceil((d + Math.abs(side)) / 5)), c = []; let q = 0;
    for (let i = 1; i < m; i++) {
      const t = i / m, u = 1 - t, f = k => u * u * u * A[k] + 3 * u * u * t * P1[k] + 3 * u * t * t * P2[k] + t * t * t * B[k], x = f(0), z = f(1);
      if (Math.abs(x) > PEN.x || Math.abs(z) > PEN.z) q += 40;
      c.push([clamp(x, -PEN.x, PEN.x), clamp(z, -PEN.z, PEN.z)]);
      const near = d > 45 && t > 0.12 && t < 0.88 && pts.some((o, k) => k > 6 && k < pts.length - 7 && hyp(o[0] - x, o[1] - z) < APART); if (near) q += 22;
    }
    q += lengthOf([A, ...c, B]); if (q < score) { score = q; best = c; }
  }
  return best;
}
