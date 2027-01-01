// Where a water road crosses another water road, one of them dives under the surface.
import * as THREE from 'three';
import { mat, col, part, join, box, ball, cyl, cone, H } from './shapes.js';
import { SCALE } from './track.js';
import { waterStuff } from './biomes.js';
import { zoneGrid } from './paint.js';
const LIFT = 8.4, SLOPE = 0.21, FIRST = 13, NEXT = 9, DIP = 0.4, HOLD = 7, MOST = 36; // the first dive is deep enough to put the camera under water too
// How far each step is moved, when the second one of every pair has to be "need" further than the first.
function climb(pairs, N, drop, need) {
  const h = new Float64Array(N); let ok = !pairs.length;
  for (let k = 0; k < 50 && !ok; k++) {
    ok = true; for (const [i, j] of pairs) { const v = need(h[i], i, j); if (h[j] < v - 1e-6) { h[j] = v; ok = false; } }
    for (let t = 1; t < 2 * N; t++) h[t % N] = Math.max(h[t % N], h[(t - 1) % N] - drop);
    for (let t = 2 * N - 2; t >= 0; t--) h[t % N] = Math.max(h[t % N], h[(t + 1) % N] - drop);
    if (k > 3 && Math.max(...h) > MOST) return null;
  }
  return ok && Math.max(...h) <= MOST ? h : null;
}
const smooth = a => { const n = a.length; let p = Float64Array.from(a), q = new Float64Array(n); for (let m = 0; m < 22; m++) { for (let i = 0; i < n; i++) q[i] = (p[i ? i - 1 : n - 1] + 2 * p[i] + p[i + 1 < n ? i + 1 : 0]) / 4; [p, q] = [q, p]; } return Array.from(p); };
// Decides for every crossing who goes over and who goes under, and sets the heights of the road.
// A crossing that touches water is always a dive. On land it is a bridge, as before. Returns the steps that have to be water for that.
export function levels(P, pairs, wet) {
  const { N } = P, ds = P.ds / SCALE, base = P.h0 ||= Array.from(P.h), put = h => h.forEach((v, i) => { P.h[i] = v; }); put(base); P.dives = []; if (!pairs?.length || !wet.includes(true)) return [];
  const near = (a, b) => { const g = Math.abs(a - b); return Math.min(g, N - g) < 5; }, spots = [];
  for (const q of pairs) { const s = spots.find(s => s.p.some(([i, j]) => near(i, q[0]) && near(j, q[1]))); s ? s.p.push(q) : spots.push({ p: [q] }); }
  for (const s of spots) { s.how = s.p.some(([i, j]) => wet[i] || wet[j]) ? 'dive' : 'bridge'; s.back = s.p.map(([i, j]) => [j, i]); }
  const grid = n => n * P.ds < 30 || n * P.ds > P.len - 50; // where the cars wait for the start
  const plan = flips => {
    const both = (s, k) => flips[k] ? s.back : s.p, B = [], D = []; spots.forEach((s, k) => { for (const [i, j] of both(s, k)) if (s.how === 'bridge') B.push([i, j]); else for (let o = -HOLD; o <= HOLD; o += HOLD) D.push([j, (i + o + N) % N]); });
    const up = climb(B, N, SLOPE * ds, v => v + LIFT), down = up && climb(D, N, DIP * ds, (v, j, i) => Math.max(FIRST, v ? v + NEXT : 0) + up[i]); if (!down) return { cost: 1e9 };
    let cost = 0; for (let n = 0; n < N; n++) cost += down[n] * 0.002 + (down[n] > 0.02 && grid(n) ? 50 : 0) + (wet[n] && up[n] > 0.5 ? 1 : 0); return { cost, up, down, flips, both };
  };
  let best = { cost: 1e9 }; const K = spots.length, go = f => { const q = plan(f); if (q.cost < best.cost) { best = q; return true; } };
  if (K < 7) for (let m = 0; m < 1 << K; m++) go(spots.map((_, k) => m >> k & 1));
  else for (const first of [() => 0, () => 1, k => k % 2]) { let f = spots.map((_, k) => first(k)), mine = plan(f); if (mine.cost < best.cost) best = mine; for (let t = 0; t < 2 * K; t++) { let b = null; for (let k = 0; k < K; k++) { const g = f.slice(); g[k] ^= 1; const q = plan(g); if (!b || q.cost < b.cost) b = { ...q, g }; } if (b.cost >= mine.cost && mine.cost < 1e9) break; mine = b; f = b.g; if (b.cost < best.cost) best = b; } }
  if (!best.up) return [];
  // Water never runs uphill: a bridge whose ramp would start in the water becomes a dive too.
  { const more = []; spots.forEach((s, k) => { if (s.how === 'bridge' && best.both(s, k).some(([, j]) => [1, -1].some(e => { for (let n = j, t = 0; t < N && best.up[n] > 0.5; t++, n = (n + e + N) % N) if (wet[n]) return true; }))) more.push(...s.p.flat()); }); if (more.length) { const w = wet.slice(); for (const i of more) w[i] = true; return levels(P, pairs, w); } }
  const a = smooth(Array.from(best.up)), b = smooth(Array.from(best.down)), h = a.map((v, i) => v - b[i]);
  const need = new Uint8Array(N); b.forEach((v, i) => { if (v > 0.02) for (let o = -4; o < 5; o++) need[(i + o + N) % N] = 1; }); for (const s of spots) if (s.how === 'dive') for (const q of s.p) for (const i of q) need[i] = 1;
  if (!spots.some((s, k) => best.both(s, k).some(([i, j]) => h[j] - h[i] < 6.6))) { put(h); P.dives = spots.map((s, k) => ({ how: s.how, pairs: best.both(s, k) })); } // else a dive meets a land bridge: with more water that becomes a dive too
  return [...need.keys()].filter(i => need[i]);
}
// Makes the water bigger where a dive runs out of it. grids: the painted page, as [squares, size of a square]
export function flood(P, pairs, grids, themes) {
  let look = themes(); for (let k = 0; k < 8; k++) {
    const dry = levels(P, pairs, look.map(t => t === 6)).filter(i => look[i] !== 6); if (!dry.length) break;
    for (const [g, cell] of grids) zoneGrid(dry.map(i => [6, [P.x[i] / SCALE, P.z[i] / SCALE]]), g, cell, 17); look = themes();
  }
  return look;
}
// ---- The world under the water ----
export const coralRail = () => join([part(ball, '#fff', [0, -0.5, 0], [0.7, 0.35, 0.5]), ...[[-0.3, -0.3, 0.5, 0.9], [0.25, -0.12, -0.4, 1.2], [-0.1, 0.1, 0.2, 1.4], [0.3, 0.28, 0.5, 0.8], [-0.25, 0.4, -0.3, 1]].map(([x, z, r, h]) => part(cone, '#fff', [x, -0.5 + h / 2, z], [0.2, h, 0.035], [0, 0, r * 0.7]))]);
export const CORALS = ['#ff6f91', '#ffb02e', '#b777ff', '#ff8655', '#3fd6c1'];
const weed = c => Array.from({ length: 5 }, (_, i) => [0, 1, 2, 3].map(k => part(box, k % 2 ? c : '#2f9e6a', [Math.cos(i * 1.26) * 0.7 + 0.25 * Math.sin(k * 1.5 + i), 0.8 + k * 1.5, Math.sin(i * 1.26) * 0.7], [0.55 - k * 0.09, 1.6, 0.1], [0, i, 0.25 * Math.sin(k * 1.5 + i + 1)]))).flat();
const tree = c => [part(cyl, c, [0, 1.1, 0], [0.35, 2.4, 0.35]), ...[0, 1, 2, 3, 4].flatMap(i => { const a = i * 1.26, h = 1.5 + i % 3 * 0.6; return [part(cyl, c, [Math.cos(a) * 0.9, h + 0.3, Math.sin(a) * 0.9], [0.2, 2, 0.2], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]), part(ball, '#ffe3ea', [Math.cos(a) * 1.7, h + 0.95, Math.sin(a) * 1.7], [0.3, 0.3, 0.3])]; })];
const brain = (a, b) => [part(ball, a, [0, 0.5, 0], [1.7, 1.3, 1.6]), part(ball, b, [1.5, 0.2, 0.6], [0.9, 0.8, 0.9])];
const chest = [part(box, '#8a5a34', [0, 0.7, 0], [2.6, 1.4, 1.7]), part(box, '#ffc93a', [0, 1.45, 0.1], [2.3, 0.35, 1.4]), ...[[-0.6, 0.2], [0.5, 0.3], [0, -0.2]].map(([x, z]) => part(ball, '#ffe06a', [x, 1.7, z], [0.4, 0.3, 0.4])), part(box, '#a06a3e', [0, 2.15, -0.95], [2.6, 1.3, 0.5], [-0.5, 0, 0]), ...[-0.9, 0.9].map(x => part(box, '#ffc93a', [x, 0.72, 0.03], [0.25, 1.46, 1.74]))];
const wreck = [part(box, '#7b5636', [0, 1.6, 0], [4.4, 3.4, 11], [0, 0, 0.3]), part(cone, '#7b5636', [-0.1, 1.7, 7], [2.3, 4.4, 1.7], [H, 0, 0.3]), part(box, '#94693f', [-0.7, 3.5, -3.8], [4, 2.2, 3.2], [0, 0, 0.3]), part(box, '#3a2b20', [0.55, 3.25, 1.2], [2.8, 0.3, 5], [0, 0, 0.3]), part(cyl, '#a57a4c', [-1.7, 5, 1], [0.25, 7, 0.25], [0, 0, 0.42]), part(box, '#a57a4c', [-2.4, 6.6, 1], [0.2, 0.2, 5], [0, 0, 0.3])];
const ruin = [...[0, 1, 2].flatMap(i => [part(cyl, '#d9dfe6', [i * 3.4 - 3.4, 2.4 - i * 0.7, 0], [0.7, 4.8 - i * 1.4, 0.7]), part(box, '#eef2f6', [i * 3.4 - 3.4, 0.2, 0], [2, 0.5, 2]), part(box, '#eef2f6', [i * 3.4 - 3.4, 4.9 - i * 1.4, 0], [1.9, 0.4, 1.9])])];
const KINDS = [[16, 2.2, tree('#ff6f91'), 4], [14, 2.2, tree('#b777ff'), 4], [14, 2, tree('#ff8655'), 4], [60, 1.5, weed('#45c27c'), 7.5], [26, 2.4, brain('#ffb02e', '#ff6f91'), 2.5], [20, 2.4, brain('#3fd6c1', '#ffd45a'), 2.5], [24, 2.3, [part(ball, '#6d86a8', [0, 0.6, 0], [2, 1.7, 1.8]), part(ball, '#7f98b8', [1.5, 0.2, 0.8], [1, 0.9, 1])], 2.5], [4, 2, chest, 3], [2, 7.5, wreck, 7], [5, 5, ruin, 6]];
const fishG = () => join([part(ball, '#fff', [0, 0, 0], [0.22, 0.4, 0.75]), part(cone, '#fff', [0, 0, -0.85], [0.06, 0.6, 0.45], [H, 0, 0]), part(box, '#ffffff', [0, 0, 0.1], [0.46, 0.5, 0.16]), ...[-1, 1].map(m => part(ball, '#1d2138', [m * 0.17, 0.1, 0.45], [0.07, 0.09, 0.09]))]);
const shaftM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main() { gl_FragColor = vec4(.55, .85, 1., .17 * smoothstep(0., .5, u.x) * smoothstep(1., .5, u.x) * smoothstep(0., .9, u.y)); }' });
const TM = new THREE.Matrix4(), TQ = new THREE.Quaternion(), TE = new THREE.Euler(0, 0, 0, 'YXZ'), TV = new THREE.Vector3(), TS = new THREE.Vector3();
const LOW = -2.2; // sand never comes closer to the surface than this, so no wave can uncover it
export class Deep {
  constructor(P, PX, PZ, wet, inland, gapOk, rnd) {
    const low = [], g = this.group = new THREE.Group(); for (let i = 0; i < P.N; i++) if (P.h[i] < -0.5) low.push(i); this.P = P; this.low = low; const bed = this.bed = Math.min(...low.map(i => P.h[i])) - 2.2;
    const S = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, far = this.far = (x, z) => { let q = 1e9; for (const i of low) q = Math.min(q, (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2); return Math.sqrt(q); };
    const floor = this.floor = (x, z) => {
      const open = bed + 0.9 * Math.sin(x * 0.09 + 1) * Math.sin(z * 0.11) + 0.4 * Math.sin(x * 0.31 + z * 0.23); let inner = 1e9, side = open;
      for (const i of low) { const d = Math.hypot(P.x[i] - x, P.z[i] - z) - P.wall[i]; if (d < 3) inner = Math.min(inner, P.h[i] - 0.35, LOW); else if (d < 20) { const y = Math.min(P.h[i] - 0.35, LOW); side = Math.max(side, y + (open - y) * S(3, 20, d)); } }
      if (inner > 1e8 && inland(x, z) <= 0) return -0.22; // under the land the sand comes right up, so nobody can look in below the shore
      return -1.2 + ((inner < 1e8 ? inner : side) + 1.2) * (inner < 1e8 ? 1 : S(0, 16, inland(x, z)));
    };
    const pos = [], cols = [], amp = [], s = 4, seen = new Map(), at = (x, z) => { const k = x * 1e4 + z; if (!seen.has(k)) seen.set(k, floor(x, z)); return seen.get(k); }, tone = ['#e9d193', '#e2c884', '#eed9a0'];
    for (let z = -PZ; z < PZ; z += s) for (let x = -PX; x < PX; x += s) { if (!(wet(x + 2, z + 2) || wet(x - 4, z + 2) || wet(x + 8, z + 2) || wet(x + 2, z - 4) || wet(x + 2, z + 8)) || far(x + 2, z + 2) > 135) continue; for (const t of [[[0, 0], [0, s], [s, s]], [[0, 0], [s, s], [s, 0]]]) { col.set(tone[rnd() * 3 | 0]); for (const [a, b] of t) { pos.push(x + a, at(x + a, z + b), z + b); cols.push(col.r, col.g, col.b); amp.push(0); } } }
    const fg = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['color', cols, 3], ['amp', amp, 1]]) fg.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); fg.computeVertexNormals(); const sand = new THREE.Mesh(fg, waterStuff(1)); sand.material.emissive.set('#4a3b1c'); sand.userData.own = [sand.material]; g.add(sand);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), C = new THREE.Vector3(), E = new THREE.Euler(), taken = [], spot = reach => { const i = low[rnd() * low.length | 0], d = (rnd() < 0.5 ? -1 : 1) * (P.wall[i] + reach + 1 + rnd() * rnd() * 50); return [P.x[i] - P.tz[i] * d, P.z[i] + P.tx[i] * d]; };
    const open = (x, z, r) => wet(x, z) && !low.some(i => (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2 < (P.wall[i] + r) ** 2);
    for (const [n, room, parts, tall] of KINDS) { const m = new THREE.InstancedMesh(join(parts), mat, n); let k = 0; for (let t = 0; t < n * 12 && k < n; t++) { const [x, z] = spot(room), y = floor(x, z), sc = 0.8 + rnd() * 0.6; if (!open(x, z, room * sc + 0.8) || y + tall * sc > -1.2 || !taken.every(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 > (q[2] + room) ** 2 * 0.7)) continue; taken.push([x, z, room]); m.setMatrixAt(k++, M.compose(V.set(x, y - 0.15, z), Q.setFromEuler(E.set(0, rnd() * 6.28, 0)), C.set(sc, sc, sc))); } m.count = k; if (k) g.add(m); }
    this.fish = []; for (let n = 0, t = 0; n < 16 && t < 300; t++) { const [x, z] = spot(4), y = floor(x, z); if (!open(x, z, 7) || y > -7) continue; const c = ['#ff8a2b', '#ffd83a', '#ff6fb5', '#7fe3ff', '#f2f6ff'][n % 5], h = y + 2.5 + rnd() * Math.max(0.1, -y - 6); for (let k = 0; k < 9; k++) this.fish.push({ x, z, y: h + (rnd() - 0.5) * 2, r: 4 + rnd() * 2, a: k * 0.22 + rnd() * 0.2, w: (n % 2 ? 1 : -1) * (0.45 + n % 3 * 0.1), c, s: 0.8 + rnd() * 0.5 }); n++; }
    this.m = new THREE.InstancedMesh(fishG(), mat, Math.max(1, this.fish.length)); this.m.count = this.fish.length; this.m.frustumCulled = false; this.fish.forEach((f, i) => this.m.setColorAt(i, col.set(f.c))); g.add(this.m);
    const rays = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shaftM(), 40); let k = 0; for (let t = 0; t < 300 && k < 40; t++) { const [x, z] = spot(-4), y = floor(x, z); if (!wet(x, z) || y > -7) continue; const h = -y; rays.setMatrixAt(k++, M.compose(V.set(x, y / 2 - 0.3, z), Q.setFromEuler(E.set(0.25, rnd() * 6.28, 0.3)), C.set(2.5 + rnd() * 4, h * 1.05, 1))); } rays.count = k; rays.renderOrder = 4; rays.frustumCulled = false; rays.userData.own = [rays.material]; g.add(rays);
  }
  update(t) { this.fish.forEach((f, i) => { const a = f.a + t * f.w, d = Math.sign(f.w); TE.set(0.1 * Math.sin(t + i), a + (d > 0 ? 0 : Math.PI) + 0.15 * Math.sin(t * 9 + i), 0); this.m.setMatrixAt(i, TM.compose(TV.set(f.x - Math.cos(a) * f.r, f.y + 0.3 * Math.sin(t * 1.3 + i), f.z + Math.sin(a) * f.r), TQ.setFromEuler(TE), TS.setScalar(f.s))); }); this.m.instanceMatrix.needsUpdate = true; }
}
// The clear dome that closes over a boat before it dives
const GLASS = new THREE.MeshPhongMaterial({ color: '#7fb4cc', transparent: true, opacity: 0.45, shininess: 90, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false }), RIM = new THREE.MeshLambertMaterial({ color: '#fff' }), glassG = new THREE.SphereGeometry(1, 16, 9, 0, 7, 0, H), ringG = new THREE.TorusGeometry(1, 0.06, 6, 22).rotateX(H);
export const makeDome = () => { const g = new THREE.Group(), glass = new THREE.Mesh(glassG, GLASS); glass.scale.set(1.12, 1.45, 1.75); glass.renderOrder = 5; const ring = new THREE.Mesh(ringG, RIM); ring.scale.set(1.14, 1, 1.78); g.add(glass, ring); g.position.set(0, 0.95, -0.1); g.visible = false; return g; };
