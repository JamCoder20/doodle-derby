// The cars and the world, all built from simple shapes.
import * as THREE from 'three';
import { mat, matD, col, part, join, box, ball, cyl, H } from './shapes.js';
import { hazards } from './hazards.js';
import { Jellies } from './jelly.js';
import { mudGeo, lump, cactus, THEMES, tile, scatter, railShapes, Props, archGeo, frameGeo, colGeo } from './themes.js';
import { zoneGrid, roadThemes, fillGaps, lookAt } from './paint.js';
import { HALF, WALL, PAGE, SCALE, setWidths } from './track.js';
import { model } from './cars.js';
import { mountains, clouds } from './distance.js';
import { makeBoat, sea, lane, Pods, flakes, ICY, FROST, glacier } from './biomes.js';
import { flood, Deep, CORALS, makeDome } from './deep.js';
import { depth, rugged, flatten, LAND, HILLY } from './land.js';
const PX = PAGE.x * SCALE, PZ = PAGE.z * SCALE; // half the size of the paper in the world

export const INK = '#262b45', ROAD = '#474e72', DESK = '#d99a5b', PAPER = '#fffefa', DOT = '#b9cdf2', UP = 0.05;
export const COLORS = [
  { name: 'Red', c: '#f23a4c' }, { name: 'Blue', c: '#2b7bff' }, { name: 'Green', c: '#1fb95c' }, { name: 'Yellow', c: '#ffc21a' },
  { name: 'Purple', c: '#8d52f0' }, { name: 'Orange', c: '#ff7a1f' }, { name: 'Pink', c: '#ff6fb5' }, { name: 'Teal', c: '#12bdb9' },
];
// ---- Cars -------------------------------------------------------------------
const wheelG = join([part(cyl, '#23263a', [0, 0, 0], [0.5, 0.42, 0.5], [0, 0, H]), part(cyl, '#eef0f8', [0, 0, 0], [0.27, 0.46, 0.27], [0, 0, H]), part(box, '#23263a', [0, 0, 0], [0.48, 0.34, 0.09])]);
const shadowG = new THREE.CircleGeometry(1, 18).rotateX(-H), shadowM = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false });
// A box that is narrower on top, for the hood and the cabin.
function taper(w, h, l, tw, tl, shift = 0) { const g = box.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (top ? tw : w), p.getY(i) * h, p.getZ(i) * (top ? tl : l) + (top ? shift : 0)); } return g; }
const bodies = [], tags = [];
export function tag(n) {
  if (!tags[n]) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.scale(4, 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill(); x.fillStyle = INK; x.font = '900 104px "Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.fillText(n, 64, 101); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; tags[n] = new THREE.MeshBasicMaterial({ map: t, transparent: true }); }
  return tags[n];
}
export function makeCar(ci, number, style = 'racer') {
  const m = makeCar0(ci, number, style), u = m.userData, b = u.boat = makeBoat(COLORS[ci].c, number, tag); u.dry = [...u.tilt.children]; /* everything that is only there on land */ b.visible = false; b.add(u.dome = makeDome()); u.tilt.add(b); return m;
}
function makeCar0(ci, number, style) {
  if (style !== 'racer') return model(style, COLORS[ci].c, number, wheelG, tag, shadowG, shadowM);
  const c = COLORS[ci].c, dark = '#' + col.set(c).multiplyScalar(0.55).getHexString();
  bodies[ci] ||= join([
    part(taper(2, 0.62, 3.7, 1.86, 3.5), c, [0, 0.72, 0]), part(box, dark, [0, 0.4, 0], [1.9, 0.18, 3.5]),
    part(taper(1.72, 0.72, 2, 1.36, 1.15, -0.12), '#2c3558', [0, 1.36, -0.22]), part(box, c, [0, 1.76, -0.34], [1.42, 0.12, 1.2]),
    part(box, '#fff', [0, 1.045, 1.2], [0.5, 0.03, 1.1]), part(box, '#e9ecf6', [0, 0.52, 1.86], [1.8, 0.2, 0.18]), part(box, '#e9ecf6', [0, 0.52, -1.86], [1.8, 0.2, 0.18]),
    ...[-1, 1].flatMap(m => [part(cyl, '#fff6c9', [m * 0.64, 0.82, 1.82], [0.2, 0.12, 0.2], [H, 0, 0]), part(box, '#ff2d3f', [m * 0.66, 0.82, -1.8], [0.4, 0.18, 0.1]), part(box, dark, [m * 0.6, 1.2, -1.6], [0.1, 0.4, 0.14])]), part(box, c, [0, 1.42, -1.66], [1.8, 0.1, 0.46]),
  ]);
  const g = new THREE.Group(), tilt = new THREE.Group(); tilt.add(new THREE.Mesh(bodies[ci], mat));
  if (number) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), tag(number)); t.rotation.set(-H, 0, Math.PI); t.position.set(0, 1.83, -0.34); tilt.add(t); }
  const wheels = [[0.95, 1.15], [-0.95, 1.15], [0.95, -1.15], [-0.95, -1.15]].map(([x, z]) => { const p = new THREE.Group(), w = new THREE.Mesh(wheelG, mat); p.position.set(x, 0.5, z); p.add(w); tilt.add(p); return p; });
  const sh = new THREE.Mesh(shadowG, shadowM); sh.scale.set(1.4, 1, 2.2); sh.position.y = 0.07;
  g.add(tilt, sh); g.userData = { tilt, wheels, sh }; g.rotation.order = 'YXZ'; return g;
}

// The whole page, with its hills
function sheet(R) { const g = new THREE.PlaneGeometry(PX * 2, PZ * 2, LAND.GX, LAND.GZ).rotateX(-H), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, R.g[i]); g.computeVertexNormals(); return g; }
const CRAG = ['#6b6580', '#5f5974', '#78718c', '#665f7b'], CAP = ['#c9c3dc', '#dcd8ea'];
// The mountain above the tunnels, with a pale top
function crag(R) {
  const pos = [], cols = [], W = LAND.MX + 1, m = R.rock, at = v => [((v % W) / LAND.MX * 2 - 1) * PX, m.g[v], (Math.floor(v / W) / LAND.MZ * 2 - 1) * PZ];
  for (let i = 0; i < m.solid.length; i += 3) { const t = m.solid.slice(i, i + 3).map(at), y = (t[0][1] + t[1][1] + t[2][1]) / 3, k = i / 3 * 7 % 11; pos.push(...t.flat()); col.set(y > 37 + k * 0.6 ? CAP[k % 2] : CRAG[k % 4]); for (let v = 0; v < 3; v++) cols.push(col.r, col.g, col.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); const q = new THREE.Mesh(g, matD); return q;
}
// The page cut into 8 by 8 squares, keeping only the ones this theme touches, so nothing is drawn where it can't be seen.
function patch(zone, t, R) {
  const nx = R ? LAND.GX : PAGE.x / 4, nz = R ? LAND.GZ : PAGE.z / 4, w = PAGE.x, g = R ? sheet(R) : new THREE.PlaneGeometry(PX * 2, PZ * 2, nx, nz).rotateX(-H), c = w / nx, at = g.index.array, keep = [];
  const has = (i, j) => { for (let z = Math.max(0, j * c - 1); z < Math.min(PAGE.z, j * c + c + 1); z++) for (let x = Math.max(0, i * c - 1); x < Math.min(w, i * c + c + 1); x++) if (zone[z * w + x] === t) return true; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (has(i, j)) keep.push(...at.subarray((j * nx + i) * 6, (j * nx + i) * 6 + 6));
  g.setIndex(keep); return g;
}
// Where one theme covers the ground, as a picture with soft edges
const FINE = 0.5;
function blur(g, t) {
  const W = PAGE.x * 2 / FINE, H2 = PAGE.z * 2 / FINE, d = new Uint8Array(W * H2 * 4);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W; x++) {
    let n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (g[Math.min(H2 - 1, Math.max(0, y + b)) * W + Math.min(W - 1, Math.max(0, x + a))] === t) n++;
    d[((H2 - 1 - y) * W + x) * 4 + 1] = n * 28;
  }
  const m = new THREE.DataTexture(d, W, H2); m.magFilter = m.minFilter = THREE.LinearFilter; m.needsUpdate = true; return m;
}
// The squares of the fine grid that lie under a road made of water
function laneCells(P, look) {
  const W = PAGE.x * 2 / FINE, H2 = PAGE.z * 2 / FINE, out = new Uint8Array(W * H2), best = new Float32Array(W * H2).fill(1e9), s = FINE * SCALE;
  for (let i = 0; i < P.N; i++) { const r = P.wall[i] * 8.6 / WALL + 0.5, a = (P.x[i] + PX) / s - 0.5, b = (P.z[i] + PZ) / s - 0.5, k = r / s; for (let y = Math.max(0, Math.ceil(b - k)); y <= Math.min(H2 - 1, b + k); y++) for (let x = Math.max(0, Math.ceil(a - k)); x <= Math.min(W - 1, a + k); x++) { const d = (x - a) ** 2 + (y - b) ** 2, q = y * W + x; if (d < k * k && d < best[q]) { best[q] = d; out[q] = look[i] === 6 ? 1 : 0; } } }
  return out;
}
const ROCK = ['#6b6580', '#5f5974', '#78718c']; // below mine bridges
export function buildWorld(track) {
  const P = track.path; flatten(P); const paint0 = track.paint || [], grid = cell => { const g = fillGaps(zoneGrid(paint0, null, cell), cell); return paint0.length ? g : g.fill(1); } /* nothing painted at all: a city */, fine = grid(FINE), zone = grid(), look = flood(P, track.pairs, [[zone, undefined], [fine, FINE]], () => roadThemes(P, zone)) /* who goes over and who goes under */, scene = new THREE.Scene(), rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(1 + (P.len * 97 | 0));
  setWidths(P, look.map(t => t === 3)); // the mine keeps a narrower road
  // Tall things keep out of the line from the camera to the road ahead, so they never hide the next bend.
  const views = []; for (let i = 0, k = Math.round(34 / P.ds), b = Math.round(9 / P.ds); i < P.N; i += 2) { const a = (i - b + P.N) % P.N, c = (i + k) % P.N; views.push([P.x[a], P.z[a], P.x[c] - P.x[a], P.z[c] - P.z[a]]); }
  // Mine tunnels go only where nothing else is close by.
  const roomy = i => { if (i < 14 || i > P.N - 16 || look[i] !== 3) return false; for (let j = 0; j < P.N; j += 2) { const g = Math.min(Math.abs(i - j), P.N - Math.abs(i - j)); if (g * P.ds > 40 && (P.x[j] - P.x[i]) ** 2 + (P.z[j] - P.z[i]) ** 2 < 26 ** 2) return false; } return true; };
  const tunnel = Uint8Array.from({ length: P.N }, (_, i) => roomy(i) ? 1 : 0);
  flatten(P); const R = zone.some(t => HILLY.includes(t)) ? rugged(P, zone, views, tunnel, (s => () => (s = s * 16807 % 2147483647) / 2147483647)(3 + (P.len * 61 | 0))) : null, lift = R ? P.flat : P.h, top = R ? R.top : () => 0;
  scene.fog = new THREE.Fog('#dff0ff', 330, 900);
  const hemi = new THREE.HemisphereLight('#ffffff', '#ffe3c2', 2.3); scene.add(hemi); const sun = new THREE.DirectionalLight('#fff4dd', 1.9); sun.position.set(-60, 110, 50); scene.add(sun);
  const sky = new THREE.SphereGeometry(1200, 20, 12), sc = [], a = new THREE.Color('#6fbcff'), b = new THREE.Color('#dff0ff');
  for (let i = 0; i < sky.attributes.position.count; i++) { col.copy(b).lerp(a, Math.max(0, Math.min(1, sky.attributes.position.getY(i) / 700))); sc.push(col.r, col.g, col.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); const dome = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })); scene.add(dome);
  // The ground, and the land, mountains and clouds around it
  const page = new THREE.Mesh(R ? sheet(R) : new THREE.PlaneGeometry(PX * 2, PZ * 2).rotateX(-H), new THREE.MeshLambertMaterial({ color: THEMES[zone[zone.length >> 1]].ground })); page.userData.own = [page.material]; scene.add(page); // under the painted ground, in case a seam shows
  scene.add(mountains(PX, PZ, zone, rnd, R?.land)); if (R?.rock) scene.add(crag(R)); const sky2 = clouds(rnd); scene.add(sky2);
  const gapOk = (x, z, room) => { for (let i = 0; i < P.N; i++) if ((P.x[i] - x) ** 2 + (P.z[i] - z) ** 2 <= (P.wall[i] + room) ** 2) return false; return true; };
  const clearView = (x, z, room) => views.every(([a, b, u, v]) => { const k = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); return (a + u * k - x) ** 2 + (b + v * k - z) ** 2 > room * room; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  // Road
  const wetAt = i => look[(i + P.N) % P.N] === 6, calm = P.calm = Array.from({ length: P.N }, (_, i) => { let n = 0; while (n < 5 && wetAt(i - n - 1) && wetAt(i + n)) n++; return wetAt(i) || wetAt(i - 1) ? n / 5 * (P.h[i] > 0.5 ? 0.45 : 1) : 0; }); P.look = look;
  // Ice covers the whole road for a while, then there is snow again
  const ICE = 95, GAP = 55, iced = P.ice = new Uint8Array(P.N); for (let i = 0, u = 0; i < P.N; i++) { if (look[i] !== 7) { u = -18; continue; } u += P.ds; if (u > 0 && u % (ICE + GAP) < ICE && [6, -6].every(o => look[(i + o + P.N) % P.N] === 7) && i > 12 && i < P.N - 12) iced[i] = 1; }
  for (let i = 0; i < P.N;) { let n = 0; while (i + n < P.N && iced[i + n]) n++; if (n && n * P.ds < 20) iced.fill(0, i, i + n); i += n + 1; }
  const frost = new Uint8Array(P.N); for (let i = 0, n = 0, rest = 0; i < P.N; i++) { let ok = look[i] === 7 && i > 24 && i < P.N - 24 && look[(i + 8) % P.N] === 7 && look[(i - 8 + P.N) % P.N] === 7 && P.h[i] < 20; for (let j = 0; j < P.N && ok; j += 2) { const g = Math.min(Math.abs(i - j), P.N - Math.abs(i - j)); if (g * P.ds > 46 && (P.x[j] - P.x[i]) ** 2 + (P.z[j] - P.z[i]) ** 2 < 34 ** 2) ok = false; } if (ok && rest <= 0 && n * P.ds < 64) { frost[i] = 1; n++; } else { if (n) rest = 190 / P.ds; n = 0; rest--; } }
  const ipos = [], icol = [];
  const inland = look.includes(6) || zone.includes(6) ? depth(zone, [6]) : null; if (inland) calm.forEach((v, i) => { calm[i] = v * Math.max(0.25, Math.min(1, (inland(P.x[i], P.z[i]) - 6) / 16)); }); // small waves near the beach
  P.h.forEach((h, i) => { if (h < 0) calm[i] *= Math.max(0, 1 + h / 1.2); });
  const pos = [], cols = [], pt = (i, d, y = 0) => { i %= P.N; d *= P.wall[i] / WALL; return [P.x[i] - P.tz[i] * d, P.h[i] + UP + y, P.z[i] + P.tx[i] * d]; };
  const quad = (i, d0, d1, c, y0 = 0, y1 = y0) => { const A = pt(i, d0, y0), B = pt(i, d1, y1), C = pt(i + 1, d1, y1), D = pt(i + 1, d0, y0); pos.push(...A, ...B, ...C, ...A, ...C, ...D); col.set(c); for (let n = 0; n < 6; n++) cols.push(col.r, col.g, col.b); };
  const E = WALL + 0.8, start = i => i > 0 && i < 3;
  // How the road looks in each theme. Looks only: every road drives the same.
  const paint = i => {
    const t = look[i], C = THEMES[t]; if (t === 6) return; quad(i, -HALF, HALF, C.road); if (start(i)) return;
    if (t === 7) {
      if (iced[i]) { const iq = (a0, a1, b0, b1, c, y) => { const A = pt(i, a0, y), B = pt(i, a1, y), C = pt(i + 1, b1, y), D = pt(i + 1, b0, y); ipos.push(...A, ...B, ...C, ...A, ...C, ...D); col.set(c); for (let n = 0; n < 6; n++) icol.push(col.r, col.g, col.b); };
        iq(-HALF, HALF, -HALF, HALF, i % 2 ? '#62c4f0' : '#6ccbf4', 0.02); for (let k = -2; k < 3; k++) { const d = k * 6.5 + (i % 8) * 1.1; if (i % 8 < 5 && Math.abs(d) < 5) { iq(d - 0.5, d + 0.35, d + 0.6, d + 1.45, '#b4ebff', 0.045); if ((k & 1) === 0) iq(d + 0.9, d + 1.15, d + 2, d + 2.25, '#d8f6ff', 0.045); } }
        if (i % 5 === 0) { let d = (rnd() - 0.5) * 8; iq(d - 0.06, d + 0.06, d + 1.1, d + 1.22, '#ffffff', 0.05); iq(d - 0.06, d + 0.06, d - 0.9, d - 0.78, '#ffffff', 0.05); }
        for (const m of [-1, 1]) { const a = 5.6 - rnd() * 0.9, b = 5.6 - rnd() * 0.9; iq(m * a, m * HALF, m * b, m * HALF, '#eef8ff', 0.055); }
        for (const e of [-1, 1]) if (!iced[(i + e + P.N) % P.N]) for (let k = 0; k < 6; k++) { const o = -HALF + k * 2.2; e < 0 ? iq(o, o + 2.2, o + 1.1, o + 1.15, C.road, 0.06) : iq(o + 1.1, o + 1.15, o, o + 2.2, C.road, 0.06); }
      } else { for (const m of [-3.6, -1.5, 1, 3]) quad(i, m, m + 0.7, '#aec5de', 0.03); if (rnd() < 0.5) { const d = (rnd() - 0.5) * 10; quad(i, d, d + 1 + rnd(), '#f1f8ff', 0.035); } }
    }
    else if (t === 1) { for (const m of [-0.42, 0.2]) quad(i, m, m + 0.22, '#ffc83a', 0.03); for (const m of [-6.2, 5.9]) quad(i, m, m + 0.3, '#fff', 0.03); }
    else if (t === 2) { for (const m of [-2.9, 1.7]) quad(i, m, m + 1.2, '#7f5630', 0.03); const d = (rnd() - 0.5) * 11; if (rnd() < 0.5) quad(i, d, d + 0.9 + rnd(), '#5c9c3e', 0.04); }
    else if (t === 3) { if (i % 3 === 0) quad(i, -2.5, 2.5, '#7a5230', 0.03); for (const m of [-1.75, 1.45]) quad(i, m, m + 0.3, '#c3c9d6', 0.07); if (rnd() < 0.4) { const d = 3 + rnd() * 3; quad(i, d * (i % 2 ? 1 : -1) - 0.5, d * (i % 2 ? 1 : -1) + 0.5, '#565266', 0.03); } }
    else if (t === 4) { const w = 2.4 * Math.sin(i * 0.5); for (const m of [-4.4, 0, 4.4]) quad(i, m + w * 0.4 - 0.25, m + w * 0.4 + 0.25, '#f2cd8c', 0.03); }
    else { quad(i, -0.7 - rnd() * 0.3, 0.7 + rnd() * 0.3, '#78bd4e', 0.03); for (const m of [-3.3, 2.1]) quad(i, m, m + 1.2, '#9a6f43', 0.03); }
  };
  for (let i = 0; i < P.N; i++) {
    if (start(i)) for (let k = 0; k < 12; k++) quad(i, -HALF + k * 1.1, -HALF + k * 1.1 + 1.1, (k + i) % 2 ? INK : '#fff'); else paint(i);
    const edge = THEMES[look[i]].edge; if (look[i] !== 6) { quad(i, -E, -HALF, edge); quad(i, HALF, E, edge); } else if (Math.max(lift[i], lift[(i + 1) % P.N]) > 0.9) { for (const m of [-1, 1]) { quad(i, m * (E + 0.15), m * (E + 0.15), i % 2 ? '#d8c9a8' : '#cbbb97', -1, 0.55); quad(i, m * (E + 0.15), m * (E - 0.35), '#ece0c4', 0.55); } }
    const rough = R && (R.rough[i] || R.rough[(i + 1) % P.N]); if (rough || lift[i] > 0.02 || lift[(i + 1) % P.N] > 0.02) { const t = rough && lift[i] < 1 ? -3 : -Math.min(0.9, lift[i] + 0.04); quad(i, -E, -E, edge, t, 0); quad(i, E, E, edge, 0, t); quad(i, E, -E, look[i] === 3 ? ROCK[(i * 7 >> 1) % 3] : look[i] === 7 ? '#8fd0ee' : look[i] === 6 ? '#cbbb97' : '#dfe4f3', t); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); rg.computeVertexNormals(); scene.add(new THREE.Mesh(rg, matD));
  if (look.includes(6)) scene.add(lane(P, look, calm, pt));
  if (ipos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ipos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(icol, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: '#9fc8dd', side: THREE.DoubleSide })); m.userData.own = [m.material]; scene.add(m); }
  // Soft shadow on the paper below bridges
  const sp = [], level = (...q) => { const y = q.map(v => v[1]); return Math.max(...y) - Math.min(...y) < 1.2; }; /* a shadow lies on something: it never hangs in the air between a road and the ground */ if (R) { // on a page with hills the shadow follows the ground and the roads below
    const low = (x, z, i) => { let y = R.land(x, z); for (let j = 0; j < P.N; j++) if (lift[j] < lift[i] - 5 && (P.x[j] - x) ** 2 + (P.z[j] - z) ** 2 < (P.wall[j] + 0.9) ** 2) y = Math.max(y, P.h[j]); return y + 0.16; };
    const spot = (n, d) => { const w = d * P.wall[n] / WALL, x = P.x[n] - P.tz[n] * w + 1.5, z = P.z[n] + P.tx[n] * w - 1.2; return [x, low(x, z, n), z]; }; let was = null;
    for (let i = 0; i <= P.N; i++) { const n = i % P.N, row = lift[n] > 1.2 ? Array.from({ length: 9 }, (_, k) => spot(n, (k / 4 - 1) * WALL)) : null; if (row && was) for (let k = 0; k < 8; k++) if (level(was[k], was[k + 1], row[k], row[k + 1])) sp.push(...was[k], ...was[k + 1], ...row[k + 1], ...was[k], ...row[k + 1], ...row[k]); was = row; }
  } else for (let i = 0; i < P.N; i++) if (P.h[i] > 1.2) { const y = 0.14, k = (i + 1) % P.N, f = (n, d, w = d * P.wall[n] / WALL) => [P.x[n] - P.tz[n] * w + 1.5, y, P.z[n] + P.tx[n] * w - 1.2]; sp.push(...f(i, -WALL), ...f(i, WALL), ...f(k, WALL), ...f(i, -WALL), ...f(k, WALL), ...f(k, -WALL)); }
  if (sp.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#1b2350', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; scene.add(m); }
  // Rails along both sides
  const count = Math.round(P.N / 3), kinds = [null, ...railShapes()].map(g => new THREE.InstancedMesh(g || box, mat, count * 2)); kinds.forEach(m => { m.count = 0; m.userData.rail = true; });
  for (let k = 0; k < count; k++) for (const d of [-WALL, WALL]) {
    const i = Math.round(k * P.N / count) % P.N, j = Math.round((k + 1) * P.N / count) % P.N, A = pt(i, d, 0.6), B = pt(j, d, 0.6); V.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const l = V.length(); Q.setFromUnitVectors(Z, V.normalize());
    const t = look[i], dived = t === 6 && P.h[i] < -1.6, rails = kinds[dived ? 8 : t], n = rails.count++; rails.setMatrixAt(n, M.compose(V.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2), Q, S.set(1, 1, l))); rails.setColorAt(n, col.set(dived ? CORALS[(k * 2 + (d > 0 ? 1 : 0)) % 5] : THEMES[t].rail[(k + (d > 0 ? 1 : 0)) % THEMES[t].rail.length]));
  }
  kinds.forEach(m => { if (m.count) scene.add(m); });
  // Posts hold the bridges up, but never stand on a road below.
  const posts = []; for (let i = 0; i < P.N; i += 7) if (lift[i] > 2) for (const d of [-6, 6]) {
    const [x, , z] = pt(i, d); let ok = true; for (let j = 0; j < P.N && ok; j++) { const g = Math.min(Math.abs(i - j), P.N - Math.abs(i - j)); if (g * P.ds > 40 && P.h[j] < P.h[i] && (P.x[j] - x) ** 2 + (P.z[j] - z) ** 2 < (P.wall[j] + 1.6) ** 2) ok = false; }
    if (ok) posts.push([x, P.h[i] - 0.8, z, look[i], R ? R.land(x, z) - 0.05 : 0]);
  }
  if (posts.length) { const m = new THREE.InstancedMesh(colGeo(), mat, posts.length); posts.forEach((q, i) => { m.setMatrixAt(i, M.compose(V.set(q[0], q[4], q[2]), Q.identity(), S.set(1, q[1] - q[4], 1))); m.setColorAt(i, col.set(THEMES[q[3]].post)); }); scene.add(m); }
  // Mine: rock tunnels and lantern frames over the road
  if (look.includes(3)) {
    const g = archGeo(P, tunnel, rnd); if (g) scene.add(new THREE.Mesh(g, matD));
    const at = []; for (let i = 14; i < P.N - 16; i += 9) if (tunnel[i]) at.push(i);
    if (at.length) { const [wood, glow] = frameGeo(), a = new THREE.InstancedMesh(wood, mat, at.length), b = new THREE.InstancedMesh(glow, new THREE.MeshBasicMaterial({ color: '#ffd35a' }), at.length); at.forEach((i, k) => { M.compose(V.set(P.x[i], P.h[i] + UP, P.z[i]), Q.setFromAxisAngle(Y, Math.atan2(P.tx[i], P.tz[i])), S.set(1, 1, 1)); a.setMatrixAt(k, M); b.setMatrixAt(k, M); }); scene.add(a, b); }
  }
  if (frost.includes(1)) { const g = archGeo(P, frost, rnd, [ICY, FROST]); if (g) scene.add(new THREE.Mesh(g, matD)); for (let i = 0; i < P.N; i++) tunnel[i] ||= frost[i];
    const at = []; for (let i = 2; i < P.N; i++) if (frost[i] && (i % 9 === 0 || !frost[i - 3] || !frost[i + 3])) for (const s of [-1, 1]) { const d = s * (19 + rnd() * 5), x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d; if (gapOk(x, z, 3.5)) at.push([x, z]); }
    if (at.length) { const m = new THREE.InstancedMesh(join(glacier(10, 1.2)), mat, at.length); at.forEach(([x, z], k) => { const s = 0.75 + rnd() * 0.5; m.setMatrixAt(k, M.compose(V.set(x, top(x, z) - 1, z), Q.setFromAxisAngle(Y, rnd() * 6.28), S.set(s, s * (0.9 + rnd() * 0.5), s))); }); scene.add(m); } }
  // Painted ground, sharp at the edges of the marker, with things to look at and things that react to cars
  const wet = zone.includes(6), dusty = zone.some(t => t !== 6); let pods = null, snow = null;
  let deep = null; P.dived = null;
  if (wet) { const isWet = (x, z) => lookAt(zone, x, z) === 6; page.position.y = -3;
    if (P.h.some(h => h < -3)) { page.visible = false; deep = new Deep(P, PX, PZ, isWet, inland, gapOk, rnd); P.dived = deep.far; scene.add(deep.group); }
    scene.add(...sea(PX, PZ, isWet, deep?.far, inland)); pods = new Pods(P, look, (x, z) => lookAt(zone, x, z) === 6 && gapOk(x, z, 4.5)); scene.add(pods.m); }
  if (wet && dusty) { // a beach wherever land meets water: 8 is sand, 9 is the foam in front of it
    const W = PAGE.x * 2 / FINE, H2 = PAGE.z * 2 / FINE, lanes = laneCells(P, look), src = fine.map((t, q) => lanes[q] ? 6 : t), near = (x, y, want, r) => { for (let b = -r; b <= r; b += 2) for (let a = -r; a <= r; a += 2) if (a * a + b * b <= r * r) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < W && v < H2 && (src[v * W + u] === 6) === want) return true; } return false; };
    for (let y = 0; y < H2; y++) for (let x = 0; x < W; x++) { const q = y * W + x, j = Math.round(2 * Math.sin(x * 0.13) + 2 * Math.sin(y * 0.17 + x * 0.05)); if (lanes[q]) fine[q] = 10; /* no sand or grass where the boats go */ else if (src[q] === 6) { if (near(x, y, false, 5 + j)) fine[q] = 8; else if (near(x, y, false, 9 + j)) fine[q] = 9; } else if (near(x, y, true, 12 + j)) fine[q] = 8; }
    for (const [t, c, y] of [[8, '#f6dc9a', 0.04], [9, '#e6f9ff', -0.02]]) { const mask = blur(fine, t), m = new THREE.Mesh(new THREE.PlaneGeometry(PX * 2, PZ * 2).rotateX(-H), new THREE.MeshLambertMaterial({ color: c, alphaMap: mask, alphaTest: 0.35 })); m.position.y = y; m.userData.own = [mask, m.material]; scene.add(m); }
  }
  if (zone.includes(7)) { snow = flakes(); scene.add(snow); }
  const used = [1, 2, 3, 4, 5, 6, 7].filter(t => zone.includes(t));
  for (const t of used) {
    if (t === 6) { scatter(t, zone, gapOk, clearView, rnd, scene, null); continue; }
    const mask = blur(fine, t); const tex = new THREE.CanvasTexture(tile(t)); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(PX / 8, PZ / 8); tex.anisotropy = 4;
    const m = new THREE.Mesh(patch(zone, t, R), new THREE.MeshLambertMaterial({ map: tex, alphaMap: mask, alphaTest: 0.35 })); m.position.y = 0.035 + t * 0.002; m.userData.own = [mask, tex, m.material]; scene.add(m);
    scatter(t, zone, t === 7 ? (x, z, m) => gapOk(x, z, m) && !frost.some((v, i) => v && (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2 < (21 + m) ** 2) : gapOk, clearView, rnd, scene, R && (t === 3 ? R.top : (x, z) => { const y = R.land(x, z); return R.top(x, z) > y ? NaN : y; }));
  }
  // Mud and cacti on the road
  const danger = hazards(P, look, (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7 + (P.len * 131 | 0)));
  const traps = [], muds = danger.filter(h => h.kind === 'mud'), spikes = danger.filter(h => h.kind === 'cactus'), group = (shape, n) => { const m = new THREE.InstancedMesh(join(shape()), mat, n); m.userData.x = 1; m.frustumCulled = false; scene.add(m); traps.push(m); return m; };
  if (muds.length) {
    traps.push(new THREE.Mesh(mudGeo(P, muds), matD)); scene.add(traps[0]); const m = group(lump, muds.length * 12);
    muds.forEach((h, k) => { for (let i = 0; i < 12; i++) { const a = i * 0.524 + h.a, q = h.r * (0.95 + (i % 3) * 0.07), p = P.at(h.s + Math.sin(a) * q, h.d + Math.cos(a) * q), z = 0.26 + (i * 5 % 4) * 0.07; m.setMatrixAt(k * 12 + i, M.compose(V.set(p.x, p.y + UP, p.z), Q.setFromAxisAngle(Y, a), S.set(z, z * 1.1, z))); } });
  }
  if (spikes.length) { const m = group(cactus, spikes.length); spikes.forEach((h, k) => m.setMatrixAt(k, M.compose(V.set(h.x, h.y + UP - (h.y > 0.05 ? 0.15 : 0), h.z), Q.setFromAxisAngle(Y, h.a), S.set(0.72, 0.72, 0.72)))); }
  const shocks = danger.filter(h => h.kind === 'jelly'), jelly = shocks.length ? new Jellies(shocks) : null; if (jelly) { scene.add(jelly.group); traps.push(jelly.group); }
  const props = new Props(P, look, zone, rnd, gapOk, top); scene.add(props.group);
  // Start banner held up by two poles
  const st = P.at(3), arch = new THREE.Group(), w = P.wallAt(3) + 0.2;
  arch.add(new THREE.Mesh(join([...[-1, 1].flatMap(m => [part(cyl, '#e9ecf2', [m * w, 4.2, 0], [0.4, 8.4, 0.4]), part(cyl, '#f23a4c', [m * w, 0.7, 0], [0.75, 1.4, 0.75]), part(ball, '#f23a4c', [m * w, 8.7, 0], [0.65, 0.65, 0.65])]), ...Array.from({ length: 24 }, (_, i) => part(box, (i + (i > 11)) % 2 ? INK : '#fff', [(i % 12 - 5.5) * w / 6, 6.4 + (i > 11 ? 1 : 0), 0], [w / 6, 1, 0.4]))]), mat));
  arch.position.set(st.x, st.y, st.z); arch.rotation.y = Math.atan2(st.tx, st.tz); scene.add(arch);
  // Each player's view takes on the mood of the place they are driving through: dark in the mine, warm in the desert.
  const base = [hemi.intensity, sun.intensity], tint = new THREE.Color();
  const mood = (m, t, k) => {
    const T = THEMES[t].mood; if (!m.c) Object.assign(m, { c: new THREE.Color(T.fog), s: new THREE.Color(T.sky), n: T.near, f: T.far, l: T.light });
    m.c.lerp(tint.set(T.fog), k); m.s.lerp(tint.set(T.sky), k); m.n += (T.near - m.n) * k; m.f += (T.far - m.f) * k; m.l += (T.light - m.l) * k; m.ice = (m.ice ?? 0) + ((t === 7 ? 1 : t === 6 ? 0.5 : 0) - (m.ice ?? 0)) * k; hemi.groundColor.set('#ffe3c2').lerp(tint.set('#b9d6ff'), m.ice); sun.color.set('#fff4dd').lerp(tint.set('#f3f8ff'), m.ice);
    scene.fog.color.copy(m.c); scene.fog.near = m.n; scene.fog.far = m.f; dome.material.color.copy(m.s); sky2.material.color.copy(m.s); sky2.material.emissive.set('#aebfdc').multiply(m.s); sky2.rotation.y = performance.now() * 4e-6; page.material.color.setScalar(0.35 + 0.65 * m.l); hemi.intensity = base[0] * m.l; sun.intensity = base[1] * m.l;
    const u = !!m.under; dome.visible = sky2.visible = !u; scene.background = u ? scene.fog.color : null; if (u) { scene.fog.color.set('#1f8cc4'); scene.fog.near = 14; scene.fog.far = 120; hemi.intensity = base[0] * 1.15; sun.intensity = base[1] * 0.75; hemi.groundColor.set('#8fdcff'); }
    if (m.smoke > 0.01) { const q = m.smoke, g = tint.set(FUMES); scene.fog.color.lerp(g, q); dome.material.color.lerp(g, q); sky2.material.color.lerp(g, q); sky2.material.emissive.lerp(g, q * 0.6); scene.fog.near += (7 - scene.fog.near) * Math.sqrt(q); scene.fog.far += (25 - scene.fog.far) * Math.sqrt(q); }
  };
  return { jelly, deep, pods, snow, scene, look, top, danger, traps, tunnel, mood, props, dispose() { scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.userData.own?.forEach(q => q.dispose()); }); } };
}
export const FUMES = '#80838e'; // what the air looks like inside a smoke cloud
// Yellow arrows on the road that make cars zoom.
export function makePad(path, p, size = 1) {
  const pos = [], tri = (u, w) => { const q = path.at(p.s + u * size, p.d + w * size); pos.push(q.x, q.y + UP + 0.06 + 0.4 * (path.calm?.[Math.floor(p.s / path.ds) % path.N] || 0), q.z); };
  for (const o of [-1.8, 0, 1.8]) for (const m of [1, -1]) { const q = [[o + 1.2, 0], [o - 0.3, m * 2], [o - 1.2, m * 2], [o + 0.3, 0]]; for (const k of [0, 1, 2, 0, 2, 3]) tri(...q[k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffe03a', side: THREE.DoubleSide }));
}
