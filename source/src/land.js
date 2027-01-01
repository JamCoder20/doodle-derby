// The land. The mine has rolling ground, hills between the roads, and a mountain on top of every tunnel. The jungle and the desert have a gentle hill here and there. The city and the farm stay flat.
// Pure sums: no graphics, so it can be tested on its own.
import { PAGE, SCALE } from './track.js';
import { GW, GH, CELL } from './paint.js';
const PX = PAGE.x * SCALE, PZ = PAGE.z * SCALE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const ROLL = 6, SINK = 0.35; // how high the ground itself rolls, and how far it lies below the road
const SWELL = 5, MILD = 18; // the same two heights for the jungle and the desert, where a good part stays flat
export const HILLY = [2, 3, 4, 7];
const TALL = 27, FADE = 75; // how high hills get, and how far into the mine the ground takes to reach its full roll
const GX = PAGE.x / 2, GZ = PAGE.z / 2, MX = PAGE.x * 0.625, MZ = PAGE.z * 0.625; // squares in the grid of the land, and in the finer one of the mountains
const wave = (rnd, list) => { const w = list.map(([l, k]) => { const a = rnd() * 6.283; return [Math.cos(a) * 6.283 / l, Math.sin(a) * 6.283 / l, rnd() * 6.283, k]; }); return (x, z) => w.reduce((s, [a, b, c, k]) => s + k * Math.sin(a * x + b * z + c), 0); };
// Height at any spot of a grid, on exactly the triangles that get drawn
// Rock is cut along the flatter diagonal of each square, which keeps ridges and cliffs smooth.
const other = (A, B, C, D) => Math.abs(A - C) < Math.abs(B - D);
const reader = (g, nx, nz, rock) => (x, z) => {
  const a = clamp((x + PX) / (2 * PX) * nx, 0, nx - 1e-6), b = clamp((z + PZ) / (2 * PZ) * nz, 0, nz - 1e-6), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, w = nx + 1, A = g[j * w + i], B = g[(j + 1) * w + i], C = g[(j + 1) * w + i + 1], D = g[j * w + i + 1];
  if (rock && other(A, B, C, D)) return u > v ? A + (D - A) * u + (C - D) * v : A + (B - A) * v + (C - B) * u;
  return u + v < 1 ? A + (D - A) * u + (B - A) * v : C + (B - C) * (1 - u) + (D - C) * (1 - v);
};
// How far inside some themes every spot is. 0 anywhere else.
export function depth(zone, themes) {
  const d = Float32Array.from(zone, t => themes.includes(t) ? 1e4 : 0), s = CELL * SCALE, go = (i, x, y, a, b, l) => { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < GW && v < GH) d[i] = Math.min(d[i], d[v * GW + u] + l * s); };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; go(i, x, y, -1, 0, 1); go(i, x, y, 0, -1, 1); go(i, x, y, -1, -1, 1.414); go(i, x, y, 1, -1, 1.414); }
  for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) { const i = y * GW + x; go(i, x, y, 1, 0, 1); go(i, x, y, 0, 1, 1); go(i, x, y, 1, 1, 1.414); go(i, x, y, -1, 1, 1.414); }
  return (x, z) => { const a = clamp((x + PX) / s - 0.5, 0, GW - 1.001), b = clamp((z + PZ) / s - 0.5, 0, GH - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * GW + i; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + GW] * (1 - u) + d[k + GW + 1] * u) * v; };
}
// Puts a road back on flat ground.
export function flatten(P) { if (P.flat) { P.flat.forEach((v, i) => { P.h[i] = v; }); P.flat = P.land = null; } }
// Lifts the road onto the land and returns the land. views: lines from the camera to the road ahead, which hills stay away from.
export function rugged(P, zone, views, tunnel, rnd) {
  flatten(P); const { N } = P, flat = P.flat = Array.from(P.h), long = wave(rnd, [[240, 0.6], [150, 0.4]]), bumps = wave(rnd, [[95, 0.5], [58, 0.3], [37, 0.2]]), crags = wave(rnd, [[52, 0.5], [31, 0.35], [21, 0.15]]), swell = wave(rnd, [[330, 0.6], [210, 0.4]]), mild = wave(rnd, [[150, 0.6], [85, 0.4]]);
  // Two roads that cross are lifted by the same amount, so every bridge keeps its height.
  const deep = depth(zone, [3]), green = depth(zone, [2, 4, 7]), rise = (x, z) => SWELL * smooth(-0.1, 0.75, swell(x, z)) * smooth(0, FADE, green(x, z)), ground = (x, z) => ROLL * (0.5 + 0.5 * long(x, z)) * smooth(0, FADE, deep(x, z)) + rise(x, z), sink = P.x.map((x, i) => SINK * Math.max(clamp(deep(x, P.z[i]) / 9, 0, 1), clamp(rise(x, P.z[i]) * 3, 0, 1))), under = P.x.map((x, i) => ground(x, P.z[i])); for (let i = 0; i < N; i++) P.h[i] = flat[i] + under[i];
  const sight = (x, z, list) => { let b = 1e9; for (const [a, c, u, v] of list) { const k = clamp(((x - a) * u + (z - c) * v) / (u * u + v * v || 1), 0, 1), q = (a + u * k - x) ** 2 + (c + v * k - z) ** 2; if (q < b) b = q; } return Math.sqrt(b); };
  const D = new Float64Array(N), g = new Float32Array((GX + 1) * (GZ + 1));
  for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) {
    const x = (i / GX * 2 - 1) * PX, z = (j / GZ * 2 - 1) * PZ; let near = 1e9; for (let n = 0; n < N; n++) { const u = P.x[n] - x, v = P.z[n] - z; D[n] = Math.sqrt(u * u + v * v); near = Math.min(near, D[n] - P.wall[n]); }
    let y = ground(x, z); const free = Math.min(near, near < 60 ? sight(x, z, views) : 60) - 7, edge = Math.min(PX - Math.abs(x), PZ - Math.abs(z));
    if (free > 0 && edge > 0) { y += smooth(0, 24, deep(x, z)) * TALL * (1 - Math.exp(-0.52 * Math.min(free, edge) / TALL)) * clamp(0.62 + 0.55 * bumps(x, z), 0.12, 1.15) + smooth(0, 30, green(x, z)) * MILD * (1 - Math.exp(-0.48 * Math.min(free, edge) / MILD)) * smooth(0, 0.5, mild(x, z)); }
    // Beside and below a road the land lies flat, just under it. Between two roads it follows the lower one.
    if (near < 20) { let low = 1e9; for (let n = 0; n < N; n++) if (D[n] < P.wall[n] + 20 && D[n] <= D[(n + N - 1) % N] && D[n] < D[(n + 1) % N]) low = Math.min(low, under[n] - sink[n] + (y - under[n] + sink[n]) * smooth(9, 20, D[n] - P.wall[n])); if (low < 1e8) y = low; }
    g[j * (GX + 1) + i] = y;
  }
  const land = reader(g, GX, GZ), rock = tunnel.includes(1) ? mountain() : null, mount = rock && reader(rock.g, MX, MZ, true), top = (x, z) => rock ? Math.max(land(x, z), mount(x, z)) : land(x, z);
  P.land = land; return { g, land, top, rock, rough: sink.map(v => v > 0) };
  // The mountain covers the tunnels. It keeps clear of every open road, so its foot is a cliff beside the way in.
  function mountain() {
    const m = new Float32Array((MX + 1) * (MZ + 1)), open = new Uint8Array(m.length), cover = new Uint8Array(m.length), R = 44, inside = [], outside = []; for (let n = 0; n < N; n++) (tunnel[n] ? inside : outside).push(n);
    const out = views.filter((_, k) => !tunnel[k * 2]); // where the driver is not in a tunnel
    for (let j = 0; j <= MZ; j++) for (let i = 0; i <= MX; i++) {
      const x = (i / MX * 2 - 1) * PX, z = (j / MZ * 2 - 1) * PZ, at = j * (MX + 1) + i, y = land(x, z); m[at] = y - 1.5;
      let a = 1e9, t = 0; for (const n of inside) { const q = (P.x[n] - x) ** 2 + (P.z[n] - z) ** 2; if (q < a) { a = q; t = n; } } if (a > R * R) continue; a = Math.sqrt(a);
      let b = 1e9, o = 0; for (const n of outside) { const q = (P.x[n] - x) ** 2 + (P.z[n] - z) ** 2; if (q < b) { b = q; o = n; } } b = Math.sqrt(b);
      if (b < a && b < P.wall[o] + 3) { open[at] = 1; continue; }
      const inner = deep(x, z), over = a < (inner > 0 ? 17 : 11) && a <= b, edge = Math.min(PX - Math.abs(x), PZ - Math.abs(z)), body = (15 + flat[t] + 27 * (0.6 + 0.6 * crags(x, z) + 0.45 * bumps(x, z))) * (1 - smooth(6, R, a)) + 2.2 * crags(z, x) * smooth(0, 14, R - a);
      let h = y + Math.min(body, 2.6 * (b - P.wall[o] - 7.5), over ? P.h[t] - y + 14 + 1.3 * Math.max(0, b - 3) : Math.min(1.7 * (sight(x, z, out) - 4), 2.4 * inner - 2), 2 * edge); if (over) { cover[at] = 1; h = Math.max(h, P.h[t] + 14 + crags(x, z)); } m[at] = Math.max(h, y - 1.5);
    }
    // The way in and out stays open: no rock hangs across the road there.
    const solid = [], W = MX + 1; for (let j = 0; j < MZ; j++) for (let i = 0; i < MX; i++) { const A = j * W + i, B = A + W, C = B + 1, E = A + 1; for (const t of other(m[A], m[B], m[C], m[E]) ? [[A, C, E], [A, B, C]] : [[A, B, E], [B, C, E]]) { const up = t.some(v => m[v] > land(((v % W) / MX * 2 - 1) * PX, (Math.floor(v / W) / MZ * 2 - 1) * PZ) - 1.2); if (up && !(t.some(v => open[v]) && t.some(v => cover[v]))) solid.push(...t); } }
    return { g: m, solid };
  }
}
export const LAND = { GX, GZ, MX, MZ, PX, PZ };
