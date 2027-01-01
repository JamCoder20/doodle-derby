// The thick theme marker: which look each part of the paper has.
import { PAGE, SCALE } from './track.js';
export const SNOW = false, LAST = SNOW ? 7 : 6; // The snow theme (7) is put away for later: change false to true and it is back, also on saved tracks that used it. Until then those parts are city.
export const BRUSH = 25, CELL = 2, GW = PAGE.x * 2 / CELL, GH = PAGE.z * 2 / CELL;
// strokes: [[theme, [x, z, x, z, ...]], ...] in the order they were drawn, so later ones cover earlier ones.
// cell: how big each square of the grid is. The game thinks in squares of 2 and draws in squares of half a unit.
export function zoneGrid(strokes, g, cell = CELL, size = BRUSH) {
  const R = size / cell, W = PAGE.x * 2 / cell, H = PAGE.z * 2 / cell; g ||= new Uint8Array(W * H);
  for (const [t, q] of strokes || []) for (let i = 0; i < q.length; i += 2) {
    const x0 = q[i], z0 = q[i + 1], x1 = q[i + 2] ?? x0, z1 = q[i + 3] ?? z0, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4));
    for (let k = 0; k < n; k++) {
      const cx = (x0 + (x1 - x0) * k / n + PAGE.x) / cell - 0.5, cz = (z0 + (z1 - z0) * k / n + PAGE.z) / cell - 0.5;
      for (let y = Math.max(0, Math.ceil(cz - R)); y <= Math.min(H - 1, cz + R); y++) { const w = Math.sqrt(R * R - (y - cz) ** 2), a = Math.max(0, Math.ceil(cx - w)), b = Math.min(W - 1, Math.floor(cx + w)); if (b >= a) g.fill(t > LAST ? 1 : t, y * W + a, y * W + b + 1); }
    }
  }
  return g;
}
// Every part nobody painted takes the look of the nearest painted part. A page with no paint at all stays paper.
export function fillGaps(g, cell = CELL) {
  const W = PAGE.x * 2 / cell, H = g.length / W, dx = new Int16Array(g.length), dy = new Int16Array(g.length), far = 9999; let any = false;
  for (let i = 0; i < g.length; i++) if (g[i]) any = true; else dx[i] = dy[i] = far; if (!any) return g;
  const look = (i, x, y, ox, oy) => { const a = x + ox, b = y + oy; if (a < 0 || b < 0 || a >= W || b >= H) return; const j = b * W + a; if (dx[j] === far) return; const u = dx[j] + ox, v = dy[j] + oy; if (dx[i] === far || u * u + v * v < dx[i] * dx[i] + dy[i] * dy[i]) { dx[i] = u; dy[i] = v; } };
  // Two sweeps, down and up, each going right and left, carry the nearest painted square across the page.
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const i = y * W + x; if (dx[i] || dy[i]) { look(i, x, y, -1, 0); look(i, x, y, 0, -1); look(i, x, y, -1, -1); look(i, x, y, 1, -1); } } for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (dx[i] || dy[i]) look(i, x, y, 1, 0); } }
  for (let y = H - 1; y >= 0; y--) { for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (dx[i] || dy[i]) { look(i, x, y, 1, 0); look(i, x, y, 0, 1); look(i, x, y, -1, 1); look(i, x, y, 1, 1); } } for (let x = 0; x < W; x++) { const i = y * W + x; if (dx[i] || dy[i]) look(i, x, y, -1, 0); } }
  return g.map((t, i) => t || g[i + dy[i] * W + dx[i]]);
}
export const themeAt = (g, x, z) => { const a = Math.floor((x + PAGE.x) / CELL), b = Math.floor((z + PAGE.z) / CELL); return a < 0 || b < 0 || a >= GW || b >= GH ? 0 : g[b * GW + a]; };
export const lookAt = (g, x, z) => themeAt(g, x / SCALE, z / SCALE); // the same, for a place in the world
// The look of the road at each step. Slivers too short to notice take the look before them.
export function roadThemes(P, g) {
  const N = P.N, f = P.x.map((x, i) => lookAt(g, x, P.z[i])); let first = 0; while (first < N && f[first] === f[(first + N - 1) % N]) first++;
  if (first === N) return f;
  for (let t = 0; t < N;) { const i = (first + t) % N; let n = 1; while (t + n < N && f[(i + n) % N] === f[i]) n++; if (n < 5) for (let k = 0; k < n; k++) f[(i + k) % N] = f[(i + N - 1) % N]; t += n; }
  return f;
}
// Themes for a surprise track: a few long marker strokes that follow parts of the road, plus splashes to the side.
export function randomPaint(road, rng = Math.random) {
  const P = { len: road.len / SCALE, at: (s, d) => { const q = road.at(s * SCALE, d * SCALE); return { x: q.x / SCALE, z: q.z / SCALE }; } };
  const kinds = [1, 2, 3, 4, 5, 6, 7].slice(0, LAST).map(t => [rng(), t]).sort((a, b) => a[0] - b[0]).map(q => q[1]), n = 3 + (rng() * 3 | 0), out = [], r = v => Math.round(v * 10) / 10;
  let s = rng() * P.len;
  for (let k = 0; k < n; k++) {
    const len = P.len / n * (0.75 + rng() * 0.3), side = (rng() - 0.5) * 24, q = [];
    for (let u = 0; u <= len; u += 9) { const a = P.at(s + u, side * Math.sin(u / 40 + k)); q.push(r(a.x), r(a.z)); }
    out.push([kinds[k], q]); const m = P.at(s + len / 2, (rng() < 0.5 ? -1 : 1) * 40), e = P.at(s + len * 0.8, (rng() < 0.5 ? -1 : 1) * 34); out.push([kinds[k], [r(m.x), r(m.z), r(e.x), r(e.z)]]);
    s += P.len / n;
  }
  return out;
}
// Checks strokes that come out of storage.
export const goodPaint = p => p === undefined || (Array.isArray(p) && p.every(s => Array.isArray(s) && s.length === 2 && Number.isInteger(s[0]) && s[0] >= 0 && s[0] <= 7 && Array.isArray(s[1]) && s[1].length > 1 && s[1].length % 2 === 0 && s[1].every(Number.isFinite)));
