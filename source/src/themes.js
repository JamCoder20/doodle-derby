// Everything that makes a place look like a city, a jungle, a mine, a desert or a farm.
import * as THREE from 'three';
import { dots, mat, col, part, join, box, ball, cyl, cone, H } from './shapes.js';
import { PAGE, SCALE } from './track.js';
import { coralRail } from './deep.js';
import { WATER, SNOWY, snowman } from './biomes.js';
import { GW, GH, CELL, lookAt } from './paint.js';

const day = { sky: '#ffffff', fog: '#dff0ff', near: 330, far: 900, light: 1 };
export const THEMES = [
  { name: 'Paper', road: '#474e72', edge: '', ground: '#fffefa', dust: '#ffffff', mood: day },
  { name: 'City', road: '#3d424f', edge: '#cdd1da', ground: '#a4adb8', dust: '#e8ebf2', post: '#9aa1ad', rail: ['#f2f4f8', '#ff7a1f'], mood: { sky: '#e4ecfa', fog: '#cfdcec', near: 200, far: 700, light: 0.98 } },
  { name: 'Jungle', road: '#946339', edge: '#4d8f38', ground: '#3f9d43', dust: '#7ccf57', post: '#7a5230', rail: ['#8a5a32', '#9c693d', '#764b28'], mood: { sky: '#bfeccb', fog: '#a9dcae', near: 60, far: 330, light: 0.92 } },
  { name: 'Mine', road: '#6a6679', edge: '#474356', ground: '#4c475c', dust: '#b9b3cc', post: '#7a5230', rail: ['#7d788e', '#69647a', '#8a8499'], mood: { sky: '#2a2740', fog: '#1d1a2b', near: 22, far: 150, light: 0.62 } },
  { name: 'Desert', road: '#dcae68', edge: '#c78a47', ground: '#f1c980', dust: '#f3d79c', post: '#c78a47', rail: ['#d9925a', '#c97f49', '#e5a56c'], mood: { sky: '#fff3e2', fog: '#ffd9a0', near: 150, far: 620, light: 1.06 } },
  { name: 'Farm', road: '#b5854f', edge: '#69b347', ground: '#80ca57', dust: '#ffe08a', post: '#c9463a', rail: ['#ffffff', '#f3efe4'], mood: { sky: '#ffffff', fog: '#d9f1ff', near: 260, far: 800, light: 1.03 } },
  { name: 'Water', road: '#8fe3f5', edge: '#d8c9a8', ground: '#1a92d6', dust: '#ffffff', post: '#d8c9a8', rail: ['#f23a4c', '#ffffff'], mood: { sky: '#f2fbff', fog: '#c4ecfb', near: 220, far: 760, light: 1.04 } },
  { name: 'Snow', road: '#c3d6ea', edge: '#f4faff', ground: '#f3f9ff', dust: '#ffffff', post: '#8fd0ee', rail: ['#ffffff', '#d5ecfa', '#eef8ff'], mood: { sky: '#dfeaf6', fog: '#d9e8f5', near: 60, far: 380, light: 0.95 } },
];

// ---- Ground patterns, also used by the marker on the drawing page -----------
const tiles = [];
export function tile(t) {
  if (tiles[t]) return tiles[t];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(t * 99 + 7);
  x.fillStyle = THEMES[t].ground; x.fillRect(0, 0, 256, 256); x.lineCap = 'round';
  const wrap = (px, py, f) => { for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { x.save(); x.translate(px + a, py + b); f(); x.restore(); } };
  if (t === 1) { x.strokeStyle = '#8f98a5'; x.lineWidth = 6; for (const v of [0, 128]) { x.strokeRect(v, 0, 128, 128); x.strokeRect(v, 128, 128, 128); } x.fillStyle = '#b1b9c4'; x.fillRect(4, 4, 120, 120); x.fillRect(132, 132, 120, 120); }
  if (t === 2) for (let i = 0; i < 26; i++) { const s = 12 + rnd() * 16, a = rnd() * 6.3; x.fillStyle = i % 3 ? '#348a3b' : '#57b34e'; wrap(rnd() * 256, rnd() * 256, () => { x.rotate(a); x.beginPath(); x.ellipse(0, 0, s, s * 0.42, 0, 0, 7); x.fill(); }); }
  if (t === 3) for (let i = 0; i < 24; i++) { const s = 7 + rnd() * 16; x.fillStyle = i % 2 ? '#3f3a4e' : '#5d5870'; wrap(rnd() * 256, rnd() * 256, () => { x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(Math.cos(k * 1.05) * s, Math.sin(k * 1.05 + 0.3) * s * 0.8); x.fill(); }); }
  if (t === 4) { x.strokeStyle = '#dfb163'; x.lineWidth = 7; for (let k = 0; k < 4; k++) { x.beginPath(); for (let u = -8; u <= 264; u += 8) x.lineTo(u, 32 + k * 64 + 10 * Math.sin(u / 256 * 12.566 + k)); x.stroke(); } }
  if (t === 5) { x.fillStyle = '#74bf4c'; for (let k = 0; k < 4; k++) x.fillRect(0, k * 64, 256, 32); x.strokeStyle = '#a5e06f'; x.lineWidth = 5; for (let i = 0; i < 22; i++) wrap(rnd() * 256, rnd() * 256, () => { x.beginPath(); x.moveTo(-6, -10); x.lineTo(0, 6); x.lineTo(6, -10); x.stroke(); }); }
  if (t === 6) { x.strokeStyle = '#6cc8f2'; x.lineWidth = 7; for (let k = 0; k < 4; k++) for (let m = 0; m < 2; m++) wrap(k % 2 * 64 + m * 128, 32 + k * 64, () => { x.beginPath(); x.arc(-16, 0, 16, 0.3, 2.84); x.moveTo(31, 5); x.arc(16, 0, 16, 0.3, 2.84); x.stroke(); }); }
  if (t === 7) for (let i = 0; i < 16; i++) { const s = 14 + rnd() * 20, a = rnd() * 0.6; x.fillStyle = i % 2 ? '#e2eefa' : '#ffffff'; wrap(rnd() * 256, rnd() * 256, () => { x.rotate(a); x.beginPath(); x.ellipse(0, 0, s, s * 0.3, 0, 0, 7); x.fill(); }); }
  dots(c); return tiles[t] = c;
}

export const mend = () => tiles.forEach(c => c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(c.dots), 256, 256), 0, 0)); // after a graphics crash, which wipes canvases

// ---- Rails along the road, one unit long ------------------------------------
export const railShapes = () => [
  join([part(box, '#fff', [0, -0.1, 0], [0.7, 1.1, 0.96]), part(box, '#8f96a3', [0, -0.45, 0], [1.2, 0.4, 0.96])]), // city barrier
  join([part(cyl, '#fff', [0, -0.05, 0], [0.62, 0.97, 0.62], [H, 0, 0]), part(cyl, '#e3c08d', [0, -0.05, 0], [0.45, 0.985, 0.45], [H, 0, 0])]), // jungle log
  join([part(ball, '#fff', [0, -0.1, -0.24], [0.95, 0.95, 0.32]), part(ball, '#d8d4e4', [0.1, -0.2, 0.25], [0.8, 0.75, 0.3])]), // mine rocks
  join([part(box, '#fff', [0, -0.1, 0], [0.95, 1, 0.9]), part(box, '#f3d3ae', [0, 0.45, 0], [1.1, 0.2, 0.97])]), // desert sandstone
  join([part(box, '#fff', [0, 0.45, 0], [0.16, 0.26, 1]), part(box, '#fff', [0, -0.1, 0], [0.16, 0.26, 1]), part(box, '#e5dfd0', [0, 0.05, 0], [0.34, 1.5, 0.07])]), // farm fence
  join([part(cyl, '#fff', [0, -0.35, 0], [0.5, 0.3, 0.5], [H, 0, 0]), part(cyl, '#fff', [0, -0.35, 0.16], [0.36, 0.06, 0.36], [H, 0, 0]), part(cyl, '#e8d9a8', [0, -0.35, 0], [0.09, 1, 0.09], [H, 0, 0])]), // float line
  join([part(ball, '#fff', [0, -0.35, -0.24], [1.15, 1, 0.34]), part(ball0, '#fff', [0.1, -0.4, 0.25], [1.05, 0.9, 0.38])]), // snow bank
  coralRail(), // under water
];
export const colGeo = () => join([part(cyl, '#fff', [0, 0.5, 0], [0.9, 1, 0.9]), part(box, '#ddd', [0, 0.03, 0], [2.4, 0.06, 2.4])]);
// Timber frame with two lanterns
export const frameGeo = () => [join([part(box, '#7a5230', [8.9, 3.6, 0], [0.7, 7.2, 0.7]), part(box, '#7a5230', [-8.9, 3.6, 0], [0.7, 7.2, 0.7]), part(box, '#8d6138', [0, 7.4, 0], [18.8, 0.7, 0.8]), part(box, '#3a3548', [6, 6.9, 0], [0.08, 0.5, 0.08]), part(box, '#3a3548', [-6, 6.9, 0], [0.08, 0.5, 0.08])]), join([part(ball, '#fff', [6, 6.3, 0], [0.45, 0.55, 0.45]), part(ball, '#fff', [-6, 6.3, 0], [0.45, 0.55, 0.45])])];
// Rough rock tunnels over every step of road that is marked in "on". The rock is thick, and thickest at the openings.
export function archGeo(P, on, rnd, ice) { // ice: [inside colors, outside colors]
  const n = 7, runs = []; let run = null;
  for (let i = 0; i + 3 < P.N; i += 3) { if (![0, 1, 2, 3].every(q => on[i + q])) { run = null; continue; } if (!run) runs.push(run = [i]); run.push(i + 3); }
  const pos = [], cols = [], tones = ice?.[0] || ['#5b566c', '#514c62', '#666078'], outer = ice?.[1] || ['#6b6580', '#5f5974', '#78718c'], wide = ice ? 1.2 : 1;
  const ring = (i, thick) => { const o = []; for (let k = 0; k <= n; k++) {
    const a = Math.PI * k / n, mid = k && k < n, r = thick ? rnd() : 0, j = mid && !thick ? 1 + (rnd() - 0.3) * 0.14 : 1, d = (10.3 + thick * (0.85 + r * 0.3)) * Math.cos(a) * j * wide, y = (9.4 + (thick && thick * (0.8 + r * (ice ? 1.5 : 0.6)) + 0.9)) * Math.sin(a) ** (thick ? 0.6 : 0.8) * j;
    o.push([P.x[i] - P.tz[i] * d, mid ? P.h[i] + y : P.land ? P.h[i] - (P.flat[i] + 3) : -0.2, P.z[i] + P.tx[i] * d]); } return o; };
  const skin = (A, B, c, out) => { for (let k = 0; k < n; k++) { pos.push(...A[k], ...B[k], ...B[k + 1], ...A[k], ...B[k + 1], ...A[k + 1]); for (let f = 0; f < 2; f++) { col.set(ice && out ? k < 2 || k > n - 3 ? ['#7cccf2', '#96d9f7', '#b2e5fb'][rnd() * 3 | 0] : c[rnd() * 3 | 0] : c[rnd() * 3 | 0]); for (let v = 0; v < 3; v++) cols.push(col.r, col.g, col.b); } } };
  for (const r of runs) {
    const m = r.length - 1, inn = r.map(i => ring(i, 0)), out = r.map((i, q) => ring(i, (ice ? 7 : 2.7) + 1.5 * Math.max(0, 1 - Math.min(q, m - q) * 3 * P.ds / 16)));
    for (let q = 0; q < m; q++) { skin(inn[q], inn[q + 1], tones); skin(out[q], out[q + 1], outer, 1); }
    skin(inn[0], out[0], outer, 1); skin(inn[m], out[m], outer, 1); // the rock face around each opening
  }
  if (!pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}

// ---- Things to look at. Each is [how many on a full page, room it needs, shape, size spread] ---
// The optional fifth and sixth values: how far it reaches out over the ground, and "true" when it is tall enough to hide the road.
const roof = (w, y) => [part(box, '#e9ecf2', [0, y + 0.25, 0], [w + 0.7, 0.5, w + 0.7]), part(box, '#8b93a0', [w * 0.2, y + 1.2, w * 0.1], [w * 0.3, 1.6, w * 0.3])];
const rows = (w, y, floors, h, glass) => Array.from({ length: floors }, (_, i) => [part(box, glass, [0, y + i * h + h * 0.6, 0], [w + 0.14, h * 0.42, w * 0.86]), part(box, glass, [0, y + i * h + h * 0.6, 0], [w * 0.86, h * 0.42, w + 0.14])]).flat();
const strips = (w, y, tall, n, glass) => Array.from({ length: n }, (_, i) => { const o = ((i + 0.5) / n - 0.5) * w * 0.94, s = w * 0.55 / n; return [part(box, glass, [o, y + tall / 2, 0], [s, tall * 0.92, w + 0.14]), part(box, glass, [0, y + tall / 2, o], [w + 0.14, tall * 0.92, s])]; }).flat();
const house = (c, w, floors, glass) => [part(box, c, [0, floors * 1.7, 0], [w, floors * 3.4, w]), ...rows(w, 0, floors, 3.4, glass), ...roof(w, floors * 3.4)];
// A skyscraper: a wide foot, a tall body and a smaller top
const tower = (c, d, w, tall, glass, top) => [part(box, d, [0, 2.6, 0], [w * 1.12, 5.2, w * 1.12]), part(box, glass, [0, 1.9, 0], [w * 1.13, 2.4, w * 0.95]), part(box, glass, [0, 1.9, 0], [w * 0.95, 2.4, w * 1.13]), part(box, c, [0, 5.2 + tall / 2, 0], [w, tall, w]), ...strips(w, 5.2, tall, 3, glass), part(box, '#e9ecf2', [0, 5.4 + tall, 0], [w + 0.6, 0.5, w + 0.6]),
  ...(top === 'spire' ? [part(box, c, [0, 8.2 + tall, 0], [w * 0.62, 5.6, w * 0.62]), ...strips(w * 0.62, 5.6 + tall, 5, 2, glass), part(cone, '#e9ecf2', [0, 14.5 + tall, 0], [w * 0.2, 7.5, w * 0.2])] : top === 'tank' ? [part(cyl5, '#8a5a34', [w * 0.2, 7.6 + tall, 0], [1.7, 3, 1.7]), part(cone, '#5f3f28', [w * 0.2, 9.9 + tall, 0], [2, 1.7, 2]), part(box, '#8b93a0', [-w * 0.25, 6.4 + tall, w * 0.1], [w * 0.26, 1.6, w * 0.3])] : [part(box, '#58b368', [0, 5.8 + tall, 0], [w * 0.8, 0.4, w * 0.8]), part(ball0, '#3f9b50', [w * 0.2, 6.8 + tall, w * 0.2], [1.5, 1.5, 1.5]), part(ball0, '#4fae5d', [-w * 0.2, 6.6 + tall, -w * 0.1], [1.2, 1.2, 1.2])])];
const shop = (c, awn) => [part(box, c, [0, 2.6, 0], [8, 5.2, 8]), ...[0, H].flatMap(r => [part(box, '#3f5d86', [0, 1.6, 0], [6.4, 2.2, 8.14], [0, r, 0]), part(box, awn, [0, 3.2, 0], [7.4, 0.4, 10], [0, r, 0])]), part(box, '#fff', [0, 4.5, 0], [5, 1, 8.3]), ...roof(8, 5.2)];
const cyl5 = new THREE.CylinderGeometry(0.75, 1, 1, 5), ball0 = new THREE.IcosahedronGeometry(1, 0), blob = (() => { const p = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283, q = i2 => 1 + 0.2 * Math.sin(i2 * 2.1 + 1) + 0.12 * Math.sin(i2 * 5); p.push(0, 0, 0, Math.cos(b) * q((i + 1) % 12), 0, Math.sin(b) * q((i + 1) % 12), Math.cos(a) * q(i), 0, Math.sin(a) * q(i)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; })();
const mud = () => [part(blob, '#6d9a3a', [0, 0.05, 0], [5.6, 1, 4.6]), part(blob, '#7a5433', [0, 0.075, 0], [5, 1, 4], [0, 0.3, 0]), part(blob, '#5f3f26', [0.3, 0.1, 0.2], [3.5, 1, 2.7], [0, 0.9, 0]), part(blob, '#8b6644', [-0.6, 0.125, -0.5], [1.3, 1, 0.7], [0, 0.5, 0]), ...[[4, 1.6], [-3.4, 2.4], [1.4, -3.7]].map(([x, z]) => part(ball0, '#87806f', [x, 0.2, z], [0.7, 0.5, 0.6]))];
// Forest trees use few triangles, because there are hundreds of them.
const oak = (a, b) => [part(cyl5, '#7c5532', [0, 3, 0], [0.8, 6, 0.8]), part(ball0, a, [0, 7, 0], [4, 2.6, 4]), part(ball0, b, [1.1, 9, 0.6], [2.9, 2, 2.9], [0, 0.6, 0]), part(ball0, a, [-1.9, 6.2, -1.3], [2.3, 1.6, 2.3], [0, 1, 0])];
const giant = () => [part(cyl5, '#6f4b2d', [0, 6.5, 0], [1.2, 13, 1.2]), ...[0, 1, 2].map(i => part(cone, '#6f4b2d', [Math.cos(i * 2.09) * 1.1, 1.1, Math.sin(i * 2.09) * 1.1], [0.7, 2.6, 0.7], [-Math.sin(i * 2.09) * 0.4, 0, Math.cos(i * 2.09) * 0.4])), part(ball0, '#24793a', [0, 13.6, 0], [5.6, 2.6, 5.6]), part(ball0, '#3a9a48', [1, 15.8, 0.6], [4, 2, 4], [0, 0.6, 0]), part(ball0, '#2d8740', [-2.6, 11.4, 1.6], [2.7, 1.5, 2.7], [0, 1.2, 0])];
const pointy = () => [part(cyl5, '#6b4a2e', [0, 1.4, 0], [0.6, 2.8, 0.6]), part(cone, '#1f7040', [0, 4.2, 0], [3, 4.6, 3]), part(cone, '#2a8149', [0, 6.8, 0], [2.3, 4, 2.3], [0, 0.5, 0]), part(cone, '#379556', [0, 9.1, 0], [1.5, 3.2, 1.5])];
const bush = () => [part(ball0, '#2f8f42', [0, 0.7, 0], [1.5, 1.2, 1.5]), part(ball0, '#47aa4c', [1.1, 0.5, 0.5], [1, 0.8, 1])];
const palm = () => [...[0, 1, 2, 3].map(i => part(cyl5, i % 2 ? '#9b7044' : '#8a6038', [i * i * 0.16, i * 1.7 + 0.8, 0], [0.42, 1.8, 0.42], [0, 0, -0.12 * i])), ...[0, 1, 2, 3, 4, 5].map(i => part(ball0, i % 2 ? '#2f9e44' : '#4bbd55', [1.6 + 2 * Math.cos(i * 1.047), 6.7, 2 * Math.sin(i * 1.047)], [2.2, 0.22, 0.62], [0, -i * 1.047, -0.35])), part(ball0, '#7a4a25', [1.6, 6.3, 0.4], [0.4, 0.4, 0.4])];
// Mud lying on the road. Every corner sits on the road surface, so it also fits on ramps.
export function mudGeo(P, list) {
  const pos = [], cols = [], edge = a => 1 + 0.16 * Math.sin(a * 2.1 + 1) + 0.1 * Math.sin(a * 5);
  const add = (h, c, y, size, turn = 0, ox = 0, oz = 0, flat = 1) => {
    const at = (k, r) => { const a = k / 16 * Math.PI * 2, q = r / 4 * size * edge(Math.round(k) % 16 / 16 * 6.283 + turn + h.a), p = P.at(h.s + (oz + Math.sin(a) * q * flat) * h.r, h.d + (ox + Math.cos(a) * q) * h.r); return [p.x, p.y + 0.05 + y, p.z]; };
    col.set(c); const tri = (...v) => { for (const q of v) { pos.push(...q); cols.push(col.r, col.g, col.b); } };
    for (let k = 0; k < 16; k++) for (let r = 0; r < 4; r++) { const A = at(k, r), B = at(k + 1, r), C = at(k + 1, r + 1), D = at(k, r + 1); tri(A, C, B); if (r || size > 0.5) tri(A, D, C); }
  };
  for (const h of list) { add(h, '#6b4424', 0.055, 0.98); add(h, '#40281a', 0.08, 0.82, 0.3); add(h, '#33200f', 0.105, 0.54, 2, 0.05, 0.05); add(h, '#b99a78', 0.13, 0.2, 1, -0.3, 0.22, 0.45); add(h, '#b99a78', 0.13, 0.13, 3, 0.28, -0.3, 0.45); if (h.big) add(h, '#b99a78', 0.13, 0.11, 4, 0.1, 0.55, 0.45); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}
export const lump = () => [part(ball0, '#7d5330', [0, 0.1, 0], [1, 1, 1])]; // lumps round the edge show the mud from far away
export const cactus = () => [part(cyl, '#3f9b57', [0, 2.5, 0], [0.7, 5, 0.7]), part(ball, '#3f9b57', [0, 5, 0], [0.7, 0.6, 0.7]), part(cyl, '#3f9b57', [1.1, 2.4, 0], [0.4, 1.6, 0.4], [0, 0, H]), part(cyl, '#48aa62', [1.8, 3.3, 0], [0.42, 2, 0.42]), part(cyl, '#3f9b57', [-1, 3.1, 0], [0.4, 1.4, 0.4], [0, 0, H]), part(cyl, '#48aa62', [-1.6, 3.8, 0], [0.42, 1.6, 0.42]), part(ball, '#ff6fb5', [0, 5.7, 0], [0.35, 0.3, 0.35])];
const crystal = (a, b) => [part(cone, a, [0, 1.9, 0], [0.8, 4, 0.8], [0.1, 0, 0.1]), part(cone, b, [1, 1.2, 0.3], [0.55, 2.7, 0.55], [0, 0, -0.35]), part(cone, b, [-0.9, 1, -0.2], [0.5, 2.3, 0.5], [0.1, 0, 0.4]), part(ball, '#5b566c', [0, 0.1, 0], [1.6, 0.6, 1.4])];
const cow = () => [part(box, '#fff', [0, 1.5, 0], [1.3, 1.2, 2.4]), ...[[0.62, 1.72, 0.55, 0.1, 0.62, 0.72], [0.62, 1.3, -0.12, 0.1, 0.46, 0.5], [0.62, 1.8, -0.72, 0.1, 0.5, 0.6], [0.62, 1.12, -0.95, 0.1, 0.34, 0.4], [0.62, 1.12, 0.92, 0.1, 0.32, 0.36], [-0.62, 1.7, -0.45, 0.1, 0.66, 0.76], [-0.62, 1.28, 0.3, 0.1, 0.5, 0.56], [-0.62, 1.82, 0.78, 0.1, 0.46, 0.5], [-0.62, 1.15, -1, 0.1, 0.36, 0.3], [0.22, 2.07, 0.1, 0.7, 0.1, 0.62], [-0.3, 2.07, -0.75, 0.56, 0.1, 0.5], [-0.25, 2.07, 0.8, 0.5, 0.1, 0.4], [0.2, 1.65, -1.17, 0.6, 0.6, 0.1], [0.25, 2.28, 1.72, 0.36, 0.5, 0.7]].map(([x, y, z, w, h, d]) => part(box, '#3a3230', [x, y, z], [w, h, d])), part(box, '#fff', [0, 2.1, 1.6], [0.8, 0.8, 0.9]), part(box, '#ffb3bd', [0, 1.9, 2.1], [0.7, 0.4, 0.2]), ...[-0.23, 0.23].flatMap(x => [part(box, '#fff', [x, 2.31, 2.07], [0.24, 0.24, 0.1]), part(box, '#1d1a1a', [x * 0.9, 2.29, 2.11], [0.12, 0.15, 0.08])]), ...[[-.45, -.9], [.45, -.9], [-.45, .9], [.45, .9]].map(([x, z]) => part(box, '#e8e2dc', [x, 0.45, z], [0.32, 0.9, 0.32]))];
const LOOK = [null,
  () => [
    [9, 7.6, tower('#5f8fd6', '#48719f', 12, 40, '#26456f', 'spire'), 9.4, true], [10, 7.2, tower('#e98b5b', '#b9643c', 11, 30, '#5b3b4a', 'tank'), 8.8, true], [10, 7.2, tower('#8f7fd8', '#6b5db0', 11.5, 34, '#352c68', 'green'), 9, true], [12, 6.8, tower('#d9dee8', '#a3abba', 10.5, 25, '#4a6c94', 'tank'), 8.4, true],
    [16, 6.2, house('#ff9f68', 10, 5, '#4b6c96'), 7.4, true], [16, 6, house('#7fc4b8', 9.4, 6, '#2f5d66'), 7, true], [16, 5.8, house('#ffd98a', 9, 4, '#5b83a8'), 6.8, true], [14, 5.6, house('#e88a9a', 8.6, 7, '#5a3f5e'), 6.5, true],
    [22, 5, shop('#f7e3c0', '#f23a4c'), 6.4, true], [22, 5, shop('#cfe4f5', '#1fb95c'), 6.4, true], [60, 1.5, [part(cyl5, '#4a5160', [0, 2.6, 0], [0.18, 5.2, 0.18]), part(box, '#4a5160', [0.7, 5.2, 0], [1.6, 0.18, 0.2]), part(ball0, '#fff1a8', [1.4, 5, 0], [0.42, 0.3, 0.42])]], [70, 1.7, [part(box, '#8d95a1', [0, 0.25, 0], [1.8, 0.5, 1.8]), part(cyl5, '#8a5a34', [0, 1.4, 0], [0.22, 2, 0.22]), part(ball0, '#45b364', [0, 3.1, 0], [1.5, 1.6, 1.5])]]],
  () => [
    [26, 4.4, mud(), 4.8], [44, 3.3, giant(), 5.6, true], [100, 2.7, oak('#2f8f42', '#58bd55'), 4.2, true], [80, 2.5, oak('#3c9b3f', '#7ac955'), 4.2, true], [80, 2.2, pointy(), 3, true], [70, 2.2, palm(), 4, true],
    [130, 1.2, bush(), 2.2], [120, 1.1, [0, 1, 2, 3, 4].map(i => part(cone, i % 2 ? '#2c8a3c' : '#58bd4b', [Math.cos(i * 1.257) * 0.7, 0.9, Math.sin(i * 1.257) * 0.7], [0.4, 2.2, 0.4], [Math.sin(i * 1.257) * 0.7, 0, -Math.cos(i * 1.257) * 0.7]))], [50, 1.2, [part(cyl, '#3a8a3e', [0, 0.7, 0], [0.12, 1.4, 0.12]), ...[0, 1, 2, 3, 4].map(i => part(ball, '#ff5fa0', [Math.cos(i * 1.257) * 0.6, 1.5, Math.sin(i * 1.257) * 0.6], [0.5, 0.2, 0.5])), part(ball, '#ffd21a', [0, 1.6, 0], [0.3, 0.3, 0.3])]], [4, 6, [0, 1, 2, 3].map(i => part(box, i % 2 ? '#a9a58c' : '#97937b', [0, i * 1.6 + 0.8, 0], [9 - i * 2, 1.6, 9 - i * 2])).concat(part(box, '#3b3a33', [0, 5.6 + 1.3, 0], [2.2, 2, 2.2]), part(box, '#b8b49a', [0, 8.3, 0], [3.6, 0.7, 3.6]))]],
  () => [[60, 3, [part(ball, '#6b6580', [0, 0.9, 0], [2.3, 1.7, 2]), part(ball, '#7b758f', [1.4, 0.5, 0.9], [1.2, 1, 1.1])]], [44, 2, [part(cone, '#5f5973', [0, 2.7, 0], [1.2, 5.6, 1.2]), part(cone, '#6f6985', [1.1, 1.3, 0.4], [0.7, 2.8, 0.7])]], [26, 2.2, crystal('#9f6bff', '#c39bff')], [26, 2.2, crystal('#29d3d0', '#8af2ec')], [10, 2.6, [part(box, '#8a5a34', [0, 1.5, 0], [2, 1.5, 3]), part(box, '#5a5f6d', [0, 0.75, 0], [2.1, 0.25, 3.1]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(cyl, '#3b3f4a', [x, 0.5, z], [0.5, 0.2, 0.5], [0, 0, H])), ...[[0, 0], [.5, .8], [-.5, -.8], [-.4, .7]].map(([x, z]) => part(ball, '#ffc93a', [x, 2.35, z], [0.65, 0.5, 0.6]))]]],
  () => [[34, 2.4, cactus()], [7, 7, [part(cyl, '#d9854c', [0, 3, 0], [6, 6, 5.4]), part(cyl, '#eda468', [0, 7, 0], [5, 2.2, 4.4]), part(cyl, '#c97440', [0, 9.4, 0], [4.3, 2.8, 3.8])]], [30, 2, [part(ball, '#d99a63', [0, 0.7, 0], [1.7, 1.2, 1.5]), part(ball, '#c98750', [1.2, 0.4, 0.5], [0.9, 0.8, 0.8])]], [26, 1.4, [0, 1, 2, 3, 4].map(i => part(cone, '#b8a24e', [Math.cos(i * 1.257) * 0.5, 0.6, Math.sin(i * 1.257) * 0.5], [0.16, 1.7, 0.16], [Math.sin(i * 1.257) * 0.6, 0, -Math.cos(i * 1.257) * 0.6]))], [3, 7, [part(new THREE.ConeGeometry(1, 1, 4), '#f0c070', [0, 4.2, 0], [7.4, 8.4, 7.4], [0, 0.785, 0])]], [6, 1.6, [part(box, '#fff6e2', [0, 0.7, 0], [1, 0.8, 1]), part(cone, '#fff6e2', [0.75, 1.3, 0], [0.16, 1.1, 0.16], [0, 0, -0.5]), part(cone, '#fff6e2', [-0.75, 1.3, 0], [0.16, 1.1, 0.16], [0, 0, 0.5]), part(box, '#4b3b2c', [0.25, 0.8, 0.5], [0.24, 0.24, 0.06]), part(box, '#4b3b2c', [-0.25, 0.8, 0.5], [0.24, 0.24, 0.06])]]],
  () => [[4, 6.4, [part(box, '#d8443c', [0, 2.5, 0], [6, 5, 8]), part(box, '#8a2f35', [1.65, 5.8, 0], [4.6, 0.4, 8.6], [0, 0, -0.75]), part(box, '#8a2f35', [-1.65, 5.8, 0], [4.6, 0.4, 8.6], [0, 0, 0.75]), part(box, '#d8443c', [0, 5.4, 0], [2.6, 2, 7.8]), part(box, '#fff', [0, 1.6, 4.05], [2.6, 3.2, 0.1]), part(box, '#8a2f35', [0, 1.6, 4.1], [2.1, 2.7, 0.1])]], [4, 3.2, [part(cyl, '#d3d8e2', [0, 4.5, 0], [2, 9, 2]), part(ball, '#aab2c0', [0, 9, 0], [2, 1.4, 2]), part(cyl, '#b9c0cd', [0, 3, 0], [2.05, 0.3, 2.05]), part(cyl, '#b9c0cd', [0, 6, 0], [2.05, 0.3, 2.05])]], [22, 3, [part(cyl, '#8a5a34', [0, 1.3, 0], [0.45, 2.6, 0.45]), part(ball, '#48ad4b', [0, 4, 0], [2.3, 2.1, 2.3]), ...[[1.7, 4.6, 1], [-1.6, 3.6, 1.3], [0.4, 5, -1.9], [-1.3, 5.2, -0.6]].map(p => part(ball, '#ff4040', p, [0.32, 0.32, 0.32]))]], [70, 1.5, [-1, 0, 1].flatMap(i => [part(cone, '#5fae3c', [i * 0.9, 1.2, 0], [0.35, 2.4, 0.35]), part(ball, '#ffd23c', [i * 0.9 + 0.2, 1.5, 0.2], [0.16, 0.4, 0.16])])], [16, 1.8, cow()], [20, 1.4, [part(cyl, '#4f9e3d', [0, 1.3, 0], [0.11, 2.6, 0.11]), part(cyl, '#ffc61a', [0, 2.7, 0.1], [0.85, 0.12, 0.85], [H, 0, 0]), part(cyl, '#7a4a25', [0, 2.7, 0.18], [0.4, 0.12, 0.4], [H, 0, 0])]]],
  WATER, SNOWY,
];
const made = [], SOLID = { 4: { 1: 5, 4: 3 }, 6: { 1: 2.3, 2: 3.6 } }; // half the width of big desert rocks and pyramids, and of lighthouses and huts
export function scatter(t, zone, gapOk, clearView, rnd, scene, land) {
  const cells = []; for (let i = 0; i < zone.length; i++) if (zone[i] === t) cells.push(i); if (cells.length < 40) return;
  const share = Math.min(1, cells.length / (GW * GH) * 1.6), taken = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  made[t] ||= LOOK[t]().map(([n, room, parts, reach, tall]) => [n, room, join(parts), reach || room, tall]);
  for (const [most, room, geo, reach, tall] of made[t]) { const puddle = t === 2 && geo === made[t][0][2]; // lies only where the ground is flat
    const want = Math.max(1, Math.round(most * share * (t > 2 ? 2 : 1) * 1.4)), m = new THREE.InstancedMesh(geo, mat, want); let n = 0;
    for (let tries = 0; n < want && tries < want * 14; tries++) {
      const c = cells[rnd() * cells.length | 0], x = ((c % GW + rnd()) * CELL - PAGE.x) * SCALE, z = ((Math.floor(c / GW) + rnd()) * CELL - PAGE.z) * SCALE, s = 0.85 + rnd() * 0.35, r = room * s;
      if (Math.abs(x) > PAGE.x * SCALE - r || Math.abs(z) > PAGE.z * SCALE - r || !taken.every(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 > (q[2] + r) ** 2 * 0.8) || !gapOk(x, z, reach * s + 0.6) || (tall && !clearView(x, z, reach * s + 0.4))) continue;
      let y = 0; if (land) { const q = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => land(x + a * r * (puddle ? 1.3 : 0.7), z + b * r * (puddle ? 1.3 : 0.7))); y = Math.min(...q); if (!(Math.max(...q) - y <= (puddle ? 0.05 : 1.2 + r * 0.7))) continue; } // stands on its lowest corner, never on a cliff, and only mine things stand on the mountain
      taken.push([x, z, r]); m.setMatrixAt(n++, M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, t === 1 ? Math.round(rnd() * 4) * H : rnd() * 6.283), S.set(s, s * (0.9 + rnd() * 0.25), s)));
    }
    geo.boundingBox || geo.computeBoundingBox(); m.userData.solid = SOLID[t]?.[made[t].findIndex(q => q[2] === geo)] || ((t === 1 || t === 5) && geo.boundingBox.max.y > 7); // what stops a helicopter: buildings, big and small
    m.count = n; if (n) scene.add(m); else m.dispose();
  }
}

// ---- Things that react to cars. They are only for fun and never slow anyone down. ---
// A tumbleweed: a loose ball of thin dry twigs that you can see through
const twig = new THREE.TorusGeometry(1, 0.055, 3, 9), stick = new THREE.CylinderGeometry(0.02, 0.05, 1, 3), WEED = 1;
const tumbleweed = () => [
  ...Array.from({ length: 13 }, (_, i) => { const q = 0.62 + (i * 7 % 5) * 0.075; return part(twig, ['#a9793c', '#c4964f', '#8a6130', '#d3aa63'][i % 4], [Math.sin(i * 2.4) * 0.14, WEED + Math.cos(i * 1.7) * 0.12, Math.sin(i * 3.1) * 0.14], [q, q * (0.86 + (i % 3) * 0.07), q], [i * 1.13, i * 2.07, i * 0.71]); }),
  ...Array.from({ length: 12 }, (_, i) => { const y = 1 - (i + 0.5) / 6, w = Math.sqrt(1 - y * y), a = i * 2.4; return part(stick, i % 2 ? '#8a6130' : '#b98c48', [Math.cos(a) * w * 0.66, WEED + y * 0.66, Math.sin(a) * w * 0.66], [1, 0.62, 1], [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)]); }),
];
const KNOCK = [null,
  () => [part(cone, '#ff7a1f', [0, 0.75, 0], [0.5, 1.5, 0.5]), part(cyl, '#fff', [0, 0.75, 0], [0.33, 0.28, 0.33]), part(box, '#ff7a1f', [0, 0.06, 0], [1.2, 0.12, 1.2])],
  () => [part(ball, '#5fbf45', [0, 0.6, 0], [0.62, 0.6, 0.62]), part(box, '#2f8a37', [0, 0.6, 0], [0.16, 1.24, 0.9]), part(cyl, '#7a5230', [0, 1.25, 0], [0.08, 0.25, 0.08])],
  () => [part(cyl, '#8f5f36', [0, 0.8, 0], [0.65, 1.6, 0.65]), part(cyl, '#4b4f5c', [0, 0.4, 0], [0.7, 0.16, 0.7]), part(cyl, '#4b4f5c', [0, 1.2, 0], [0.7, 0.16, 0.7])],
  tumbleweed,
  () => [part(cyl, '#f0c94f', [0, 0.85, 0], [0.85, 1.4, 0.85], [0, 0, H]), part(cyl, '#d9ab35', [0, 0.85, 0], [0.5, 1.44, 0.5], [0, 0, H])],
  null, snowman, // nothing floats in the water lanes
];
const bird = (body, wing, beak) => () => [part(ball, body, [0, 0.4, 0], [0.32, 0.32, 0.55]), part(ball, body, [0, 0.75, 0.42], [0.24, 0.24, 0.24]), part(cone, beak, [0, 0.72, 0.75], [0.09, 0.3, 0.09], [H, 0, 0]), part(box, wing, [0.62, 0.62, 0], [0.9, 0.07, 0.55], [0, 0, 0.45]), part(box, wing, [-0.62, 0.62, 0], [0.9, 0.07, 0.55], [0, 0, -0.45])];
const FLOCK = [null, bird('#8b93a6', '#b9c0cf', '#ffab2e'), bird('#ff3f4f', '#2b7bff', '#ffd21a'), bird('#3a3350', '#5a4f7c', '#3a3350'), null, bird('#ffffff', '#f3ead8', '#ff8a2b'), bird('#ffffff', '#c9d3e0', '#ffab2e'), null];
export class Props {
  constructor(P, look, zone, rnd, gapOk, land) {
    this.land = land; this.group = new THREE.Group(); this.P = P; this.kinds = []; this.hits = 0;
    // Birds fly off toward the most open spot, and only as far as there is room, so that they never cross a road or a hill.
    const escape = (x, z) => { const y = land(x, z), turn = rnd() * 6.28; let best = [0, 0]; for (let n = 0; n < 16; n++) { const a = turn + n * Math.PI / 8; let u = 0; while (u < 36 && gapOk(x + Math.sin(a) * (u + 2), z + Math.cos(a) * (u + 2), 6.5) && land(x + Math.sin(a) * (u + 2), z + Math.cos(a) * (u + 2)) < y + 0.5 * u + 0.4) u += 2; if (u > best[0]) best = [u, a]; } return best; };
    for (const t of [1, 2, 3, 4, 5, 6, 7]) {
      const list = []; for (let i = 16, side = 1; i < P.N - 18; i++) if (look[i] === t && look[i + 3] === t && !(P.h[i] < -0.3)) { side = -side; const d = side * (P.wall[i] - 2.8 + rnd() * 0.9), x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d; list.push({ i, side, x, z, y: P.h[i], hx: x, hz: z, hy: P.h[i], vx: 0, vy: 0, vz: 0, a: rnd() * 6.28, r: 0, w: 0, t: 0, s: 1 }); i += 9 + (rnd() * 8 | 0); if (list.length > 34) break; }
      if (list.length && KNOCK[t]) this.add(KNOCK[t], list, 'knock', t);
      if (!FLOCK[t]) continue; const birds = [];
      for (let i = 20, tries = 0; i < P.N - 20 && birds.length < 40; i += 5, tries++) { if (look[i] !== t) continue; const d = (rnd() < 0.5 ? -1 : 1) * (P.wall[i] + 8 + rnd() * 5), x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d; if (lookAt(zone, x, z) !== t || !gapOk(x, z, 6.5)) continue; const way = escape(x, z), g = birds.length; for (let k = 0; k < 4; k++) { const bx = x + (rnd() - 0.5) * 3, bz = z + (rnd() - 0.5) * 3; const by = land(bx, bz); birds.push({ g, way, x: bx, z: bz, y: by, hx: bx, hz: bz, hy: by, vx: 0, vy: 0, vz: 0, a: rnd() * 6.28, r: 0, w: 0, t: 0, s: 1 }); } i += 26; }
      if (birds.length) this.add(FLOCK[t], birds, 'flock', t);
    }
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.update(0, [], 0);
  }
  add(shape, list, kind, t) {
    // Things that tumble turn around their middle, not their foot, so no part of them dips into the ground.
    const g = join(shape()); g.computeBoundingBox(); const mid = kind === 'knock' ? t === 4 ? WEED : g.boundingBox.max.y / 2 : 0; g.translate(0, -mid, 0); const m = new THREE.InstancedMesh(g, mat, list.length); m.frustumCulled = false; this.group.add(m); this.kinds.push({ m, list, kind, t, mid, fresh: true });
  }
  // How high the ground is under something that was knocked away: the road if it is still over it, or else the land.
  floor(o) {
    const P = this.P; let q = 1e9, b = o.i; for (let k = -22; k <= 22; k++) { const j = (o.i + k + P.N) % P.N, v = (P.x[j] - o.x) ** 2 + (P.z[j] - o.z) ** 2; if (v < q) { q = v; b = j; } }
    const u = (o.x - P.x[b]) * P.tx[b] + (o.z - P.z[b]) * P.tz[b], h = P.at(b * P.ds + u).y; return q < (P.wall[b] + 0.4) ** 2 && o.y > h - 1.5 ? h : this.land(o.x, o.z);
  }
  // Returns the cars that knocked something this frame, so the game can make a sound for them.
  update(dt, cars, now) {
    const hit = [];
    for (const K of this.kinds) {
      let moved = K.fresh; K.fresh = false; const off = b => { const v = b.way[0] / 4 * (0.75 + 0.25 * Math.random()), a = b.way[1]; b.t = 0.001; b.vx = Math.sin(a) * v + (Math.random() - 0.5) * 1.2; b.vz = Math.cos(a) * v + (Math.random() - 0.5) * 1.2; b.vy = 6 + Math.random() * 3; b.a = v > 1 ? a : Math.random() * 6.28; this.hits++; };
      for (const [n, o] of K.list.entries()) {
        if (!o.t) {
          for (const k of cars) {
            const dx = o.x - k.x, dz = o.z - k.z, q = dx * dx + dz * dz; if ((K.kind === 'flock' ? k.y - o.y > 8 || o.y - k.y > 16 : Math.abs(o.y - k.y) > 4) || Math.abs(k.v) < 5) continue;
            if (K.kind === 'knock' && q < 4) { const l = Math.sqrt(q) || 1, s = Math.sin(k.m), c = Math.cos(k.m); o.t = 0.001; o.vx = s * k.v * 0.75 + dx / l * 7; o.vz = c * k.v * 0.75 + dz / l * 7; o.vy = 6 + Math.random() * 4; o.w = 5 + Math.random() * 8; hit.push(k); this.hits++; }
            else if (K.kind === 'flock' && q < 700) for (const b of K.list) if (b.g === o.g && !b.t) off(b);
          }
          if (!o.t && K.t === 4 && K.kind === 'knock') { const w = o.side * (Math.sin(now * 0.0007 + n) - 1) * 1.3, tx = this.P.tx[o.i], tz = this.P.tz[o.i]; o.x = o.hx - tz * w; o.z = o.hz + tx * w; o.a = Math.atan2(-tz, tx); o.r = w / WEED; moved = true; } // tumbleweeds roll to and fro in the wind, away from the rail
          if (!o.t) { this.put(K, n, o, 1); continue; }
        }
        moved = true; o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; let flap = 1;
        if (K.kind === 'knock') { o.vy -= 22 * dt; const g = this.floor(o); if (o.y < g) { o.y = g; o.vy = Math.abs(o.vy) * 0.4; const f = K.t === 4 || K.t === 5 ? 0.9 : 0.65; o.vx *= f; o.vz *= f; o.w *= f; } if (K.t === 4) { const v = Math.hypot(o.vx, o.vz); if (v > 0.3) o.a = Math.atan2(o.vx, o.vz); o.r += v / WEED * dt; } else o.r += o.w * dt; o.s = o.t < 2.6 ? 1 : Math.max(0, 1 - (o.t - 2.6) * 3); } else { flap = 0.3 + 1.1 * Math.abs(Math.sin(now * 0.02 + n)); o.s = o.t < 3.5 ? 1 : Math.max(0, 1 - (o.t - 3.5) * 2); }
        if (o.t > 6 && !cars.some(k => (o.hx - k.x) ** 2 + (o.hz - k.z) ** 2 < 900)) { Object.assign(o, { x: o.hx, y: o.hy, z: o.hz, t: 0, r: 0, s: 1, vx: 0, vy: 0, vz: 0 }); } // back in place once nobody is near
        this.put(K, n, o, flap);
      }
      if (moved) K.m.instanceMatrix.needsUpdate = true;
    }
    return hit;
  }
  put(K, n, o, flap) { K.m.setMatrixAt(n, this.M.compose(this.V.set(o.x, o.y + 0.06 + K.mid * o.s, o.z), this.Q.setFromEuler(this.E.set(o.r, o.a, 0, 'YXZ')), this.S.set(o.s, o.s * flap, o.s))); }
}
