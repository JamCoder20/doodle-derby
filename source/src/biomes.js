// Two of the places you can paint, Water (6) and Snow (7), and the boats that cars turn into.
import * as THREE from 'three';
import { mat, col, part, join, box, ball, cyl, cone, H } from './shapes.js';
import { loft, B, T, two, tube, driver } from './cars.js';
const c5 = new THREE.CylinderGeometry(0.75, 1, 1, 6), ico = new THREE.IcosahedronGeometry(1, 0), dome = new THREE.SphereGeometry(1, 10, 5, 0, 7, 0, H);
export const WT = { value: 0 }; // seconds, shared by all the water
export const wave = (x, z, t = WT.value) => 0.16 * Math.sin(0.35 * x + 0.2 * z + 1.6 * t) + 0.13 * Math.sin(-0.22 * x + 0.41 * z + 1.2 * t) + 0.07 * Math.sin(0.7 * x - 0.5 * z + 2.3 * t);
export const waterStuff = (opacity = 1) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity });
m.onBeforeCompile = s => {
  s.uniforms.wt = WT;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wt; attribute float amp, dim; varying float vd; varying vec3 wp;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float wv = .16*sin(.35*position.x+.2*position.z+1.6*wt)+.13*sin(-.22*position.x+.41*position.z+1.2*wt)+.07*sin(.7*position.x-.5*position.z+2.3*wt);
    transformed.y += wv * amp; wp = position; vd = dim; vColor.rgb *= 1. + .5 * wv * amp;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wt; varying float vd; varying vec3 wp;').replace('#include <color_fragment>', `#include <color_fragment>
    diffuseColor.a = mix(diffuseColor.a, 1., vd); { vec3 up = normalize(cross(dFdx(wp), dFdy(wp))); if (dot(up, cameraPosition - wp) < 0.) up = -up; if (up.y < -.3) { diffuseColor.rgb *= 1.9; diffuseColor.a *= .62; } } // the surface glows when you look up at it. Only the surface: the sand and the road beside you don't change color at eye level
    { vec2 p = wp.xz; float v = sin(p.x*.42+1.7*sin(p.y*.31+wt*.5))*sin(p.y*.38+1.9*sin(p.x*.27-wt*.4)), w = fwidth(v);
      float l = 1.-smoothstep(.035, .035+w*1.5, abs(v-.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .55*l*(1.-smoothstep(.05,.3,w))); }`);
}; return m; };
export const waterMat = waterStuff();
export const SEA = '#1a92d6', FOAM = '#eafaff', FLOOD = -0.3;
const geo = (pos, cols, amp, dim) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setAttribute('amp', new THREE.Float32BufferAttribute(amp, 1)); if (dim) g.setAttribute('dim', new THREE.Float32BufferAttribute(dim, 1)); g.computeVertexNormals(); return g; };
// The open sea, only where it can be seen
export function sea(PX, PZ, wet, far, inland) { // far: how far the nearest dive is. The water there is clear, and gets darker farther away
  const all = [0, 1].map(() => [[], [], [], []]), s = 4; col.set(SEA);
  for (let z = -PZ; z < PZ; z += s) for (let x = -PX; x < PX; x += s) { if (![[0, 0], [s, 0], [0, s], [s, s], [-5, 2], [9, 2], [2, -5], [2, 9]].some(([a, b]) => wet(x + a, z + b))) continue; const [pos, cols, amp, dim] = all[far && far(x + 2, z + 2) < 80 ? 1 : 0]; for (const [a, b] of [[0, 0], [0, s], [s, s], [0, 0], [s, s], [s, 0]]) { pos.push(x + a, FLOOD, z + b); cols.push(col.r, col.g, col.b); amp.push(Math.max(0, Math.min(1, (inland(x + a, z + b) - 8) / 14))); /* flat near the beach, so the sand never shows through a wave */ dim.push(far ? Math.max(0, Math.min(1, (far(x + a, z + b) - 35) / 45)) : 0); } }
  return all.filter(q => q[0].length).map(q => { const clear = q === all[1], m = new THREE.Mesh(geo(...q), clear ? waterStuff(0.86) : waterMat); if (clear) m.userData.own = [m.material]; m.renderOrder = clear ? 1 : 0; return m; });
}
const tint = new THREE.Color(), SAND = new THREE.Color('#a6ecdf'), SAND2 = new THREE.Color('#94e0d6'), PALE = new THREE.Color('#fff6dc');
// The road made of water. calm[i]: how much the waves move it
export function lane(P, look, calm, pt) {
  const pos = [], cols = [], amp = [], D = [-8.6, -7.5, -6.6, -4, -1.4, 1.4, 4, 6.6, 7.5, 8.6], a = new THREE.Color(SEA), b = new THREE.Color(FOAM);
  for (let i = 0; i < P.N; i++) if (look[i] === 6) for (let k = -1; k < D.length; k++) {
    const A = k < 0 ? [D[0], -1.2] : [D[k], 0], E = k < 0 ? [D[0], 0] : k === D.length - 1 ? [D[k], -1.2] : [D[k + 1], 0], q = k <= 0 || k >= D.length - 2 ? b : a, w = [calm[i], calm[(i + 1) % P.N]], V = [[...pt(i, ...A), w[0]], [...pt(i, ...E), w[0]], [...pt(i + 1, ...E), w[1]], [...pt(i + 1, ...A), w[1]]];
    for (const n of [0, 1, 2, 0, 2, 3]) { pos.push(V[n][0], V[n][1], V[n][2]); amp.push(V[n][3]); const u = Math.max(0, Math.min(1, (-P.h[(i + (n > 1 ? 1 : 0)) % P.N] - 0.8) / 2.6)); tint.copy(q).lerp(k <= 0 || k >= D.length - 2 ? PALE : (k + i) % 3 ? SAND : SAND2, u); cols.push(tint.r, tint.g, tint.b); }
  }
  const m = new THREE.Mesh(geo(pos, cols, amp), waterMat); m.frustumCulled = false; return m;
}
// ---- Things in the water ----
const palm = (x, z, h = 1) => [...[0, 1, 2, 3].map(i => part(c5, i % 2 ? '#9b7044' : '#8a6038', [x + i * i * 0.16, i * 1.7 * h + 1.2, z], [0.42, 1.9 * h, 0.42], [0, 0, -0.12 * i])), ...[0, 1, 2, 3, 4, 5].map(i => part(ico, i % 2 ? '#2f9e44' : '#4bbd55', [x + 1.6 + 2 * Math.cos(i * 1.047), 6.7 * h + 0.5, z + 2 * Math.sin(i * 1.047)], [2.2, 0.22, 0.62], [0, -i * 1.047, -0.35]))];
const island = (r, more) => [part(c5, '#c9b27e', [0, -7, 0], [r * 1.1, 13.4, r * 1.02]), part(c5, FOAM, [0, -0.5, 0], [r * 1.12, 0.7, r * 1.04]), part(c5, '#f6dc9a', [0, -0.1, 0], [r, 1.5, r * 0.92]), part(c5, '#74c95a', [0, 0.75, 0], [r * 0.62, 0.7, r * 0.56]), ...more];
const sail = (a, b) => [part(box, a, [0, 0.3, 0], [1.9, 1, 4.6]), part(cone, a, [0, 0.3, 2.9], [1.1, 2, 0.7], [H, 0, 0]), part(box, '#e0b27a', [0, 0.85, 0], [1.6, 0.12, 4.2]), part(cyl, '#7a5230', [0, 4.6, 0.4], [0.1, 8, 0.1]), part(new THREE.ConeGeometry(1, 1, 3), '#ffffff', [0, 5, -0.7], [0.15, 6.6, 2], [0, 0, 0]), part(new THREE.ConeGeometry(1, 1, 3), b, [0, 4.2, 1.5], [0.12, 5, 1.1])];
const lighthouse = island(6.6, [0, 1, 2, 3, 4].map(i => part(new THREE.CylinderGeometry(0.9, 1, 1, 10), i % 2 ? '#fff' : '#f23a4c', [0, 2.4 + i * 3, 0], [2.3 - i * 0.24, 3, 2.3 - i * 0.24])).concat(part(cyl, '#2c3558', [0, 16.1, 0], [1.8, 0.35, 1.8]), part(cyl, '#fff1a8', [0, 17.2, 0], [0.95, 2, 0.95]), part(cone, '#f23a4c', [0, 19, 0], [1.6, 1.7, 1.6]), part(box, '#8a5a34', [0, 1.9, 2.05], [1, 1.8, 0.4])));
const hut = [part(box, '#c79a62', [0, 1.6, 0], [7.4, 0.35, 7.4]), ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, z]) => part(cyl, '#8a5a34', [x, -5.7, z], [0.28, 15, 0.28])), part(box, '#ffd98a', [0, 3.4, -0.5], [4.8, 3.3, 4.8]), part(new THREE.ConeGeometry(1, 1, 4), '#d9a04a', [0, 6.5, -0.5], [4.9, 3, 4.9], [0, 0.785, 0]), part(box, '#12bdb9', [0, 2.9, 1.95], [1.3, 2.3, 0.1]), part(box, '#f23a4c', [2.9, 2.9, 3.1], [0.5, 2.6, 0.15])];
const rocks = [part(c5, '#7d869b', [0, -7, 0], [2.4, 13, 2.2]), part(c5, FOAM, [0, -0.5, 0], [2.8, 0.6, 2.5]), part(ico, '#8a93a8', [0, 0.5, 0], [2, 1.9, 1.7]), part(ico, '#a3abbd', [1.3, 0.2, 0.9], [1, 1, 1])];
export const WATER = () => [[6, 8, island(7, [...palm(-1.5, 0.5), ...palm(1.5, -1.5, 0.75)]), 8.4, true], [0.5, 7, lighthouse, 7.6, true], [5, 5.4, hut, 6, true], [5, 3.2, sail('#f23a4c', '#ffc21a'), 3.8, true], [5, 3.2, sail('#2b7bff', '#ff7a1f'), 3.8, true], [6, 5, island(4.2, palm(-0.5, 0)), 5.4, true], [16, 2.6, rocks, 3.2]];
const dolphinG = () => join([part(ball, '#5b8fc0', [0, 0, 0], [0.55, 0.6, 1.7]), part(ball, '#dcecf7', [0, -0.16, 0.15], [0.46, 0.5, 1.45]), part(cone, '#5b8fc0', [0, -0.05, 1.8], [0.2, 0.8, 0.2], [H, 0, 0]), part(cone, '#4a7cab', [0, 0.75, -0.2], [0.14, 0.8, 0.4], [-0.5, 0, 0]), part(box, '#4a7cab', [0, 0.05, -1.85], [1.4, 0.1, 0.5]), ...[-1, 1].map(m => part(box, '#4a7cab', [m * 0.62, -0.2, 0.5], [0.7, 0.08, 0.34], [0, m * 0.4, -m * 0.5]))]);
const TM = new THREE.Matrix4(), TQ = new THREE.Quaternion(), TE = new THREE.Euler(0, 0, 0, 'YXZ'), TV = new THREE.Vector3(), TS = new THREE.Vector3();
export class Pods {
  constructor(P, look, ok) {
    this.list = []; for (let i = 8, side = 1; i < P.N; i++) { if (look[i] !== 6 || P.h[i] > 0.5 || P.dived?.(P.x[i], P.z[i]) < 30) continue; const d = side * (P.wall[i] + 6.5), x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d; if (!ok(x, z)) { side = -side; continue; } for (let k = 0; k < 3; k++) this.list.push({ x: x + k * 1.4 * side * -P.tz[i], z: z + k * 1.4 * side * P.tx[i], tx: P.tx[i], tz: P.tz[i], ph: k * 0.14 + i * 0.37 }); side = -side; i += 14; }
    this.m = new THREE.InstancedMesh(dolphinG(), mat, Math.max(1, this.list.length)); this.m.frustumCulled = false; this.m.count = this.list.length;
  }
  update(t, bit) {
    this.list.forEach((o, i) => { const was = o.u, u = o.u = (t / 2.6 + o.ph) % 1, k = Math.min(1, u / 0.55), s = (k - 0.5) * 10, y = u < 0.55 ? -1.4 + 4.6 * 4 * k * (1 - k) : -3; TE.set(Math.atan((2 * k - 1) * 1.75), Math.atan2(o.tx, o.tz), 0); this.m.setMatrixAt(i, TM.compose(TV.set(o.x + o.tx * s, y, o.z + o.tz * s), TQ.setFromEuler(TE), TS.setScalar(1.25)));
      for (const q of [0.05, 0.5]) if (was < q && u >= q) { const r = (q / 0.55 - 0.5) * 10; for (let n = 0; n < 9; n++) bit(o.x + o.tx * r, 0, o.z + o.tz * r, '#fff', 0.4, 0.7, 6, 5); } });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
// ---- Things in the snow ----
const shard = (x, z, h, r, a, lean = 0) => { const s = [Math.sin(a) * lean, 0, Math.cos(a) * lean]; return [part(c5, '#4fb0e4', [x, h * 0.22, z], [r, h * 0.46, r], s), part(c5, '#86d0f5', [x - s[2] * h * 0.3, h * 0.56, z + s[0] * h * 0.3], [r * 0.86, h * 0.36, r * 0.86], [s[0], a, s[2]]), part(c5, '#c4ebfd', [x - s[2] * h * 0.55, h * 0.84, z + s[0] * h * 0.55], [r * 0.72, h * 0.24, r * 0.72], [s[0], a * 2, s[2]]), part(c5, '#ffffff', [x - s[2] * h * 0.66, h * 0.985, z + s[0] * h * 0.66], [r * 0.64, h * 0.07 + 0.4, r * 0.64], [s[0], a * 2, s[2]])]; };
export const glacier = (big, q) => [...Array.from({ length: 7 }, (_, i) => { const a = i * 1.05 + q, d = i ? big * 0.3 : 0; return shard(Math.cos(a) * d, Math.sin(a) * d, big * (i ? 0.75 + 0.55 * Math.abs(Math.sin(i * 2.7 + q * 3)) : 1.7), big * 0.27, i * 1.3, 0.1 * Math.sin(i * 5 + q)); }).flat(), part(ico, '#ffffff', [0, 0, 0], [big * 0.68, 1.3, big * 0.68])];
const pine = (h = 1) => [part(c5, '#6b4a2e', [0, 1.2, 0], [0.6, 2.6, 0.6]), ...[[4, 3, 4.4], [6.7, 2.35, 3.9], [9, 1.55, 3.3]].flatMap(([y, r, t], i) => [part(cone, ['#1f6a55', '#27775f', '#2f856b'][i], [0, y * h, 0], [r, t * h, r], [0, i * 0.5, 0]), part(cone, '#ffffff', [0, (y + t * 0.24) * h, 0], [r * 0.62, t * 0.58 * h, r * 0.62], [0, i * 0.5 + 0.3, 0])])];
const penguin = (x, z, a, s = 1) => { const f = Math.sin(a), g = Math.cos(a), at = (u, y, w = 0) => [x + (f * w + g * u) * s, y * s, z + (g * w - f * u) * s]; return [part(ball, '#2b3350', at(0, 1.05), [0.62 * s, 1 * s, 0.58 * s]), part(ball, '#ffffff', at(0, 0.95, 0.2), [0.46 * s, 0.8 * s, 0.46 * s]), part(ball, '#2b3350', at(0, 2.1), [0.46 * s, 0.44 * s, 0.46 * s]), part(box, '#ffab2e', at(0, 2.05, 0.55), [0.2 * s, 0.14 * s, 0.4 * s], [0, a, 0]), ...[-1, 1].flatMap(m => [part(box, '#fff', at(m * 0.19, 2.2, 0.38), [0.2 * s, 0.24 * s, 0.12 * s], [0, a, 0]), part(box, '#ffab2e', at(m * 0.26, 0.08, 0.3), [0.34 * s, 0.14 * s, 0.5 * s], [0, a, 0]), part(box, '#2b3350', at(m * 0.64, 1.1), [0.12 * s, 1.1 * s, 0.4 * s], [0, a, m * 0.35])])]; };
const igloo = [part(dome, '#eaf6ff', [0, -0.1, 0], [4, 3.7, 4]), part(cyl, '#d3eafa', [0, 0.2, 3.6], [1.6, 2.6, 1.6], [H, 0, 0]), part(cyl, '#33507c', [0, 0.1, 4.3], [1.15, 1.4, 1.15], [H, 0, 0]), ...[0.9, 1.9, 2.8].map(y => part(new THREE.TorusGeometry(1, 0.02, 4, 16), '#b5d8ef', [0, y, 0], [4 * Math.sqrt(1 - (y / 3.7) ** 2) + 0.03, 4 * Math.sqrt(1 - (y / 3.7) ** 2) + 0.03, 3], [H, 0, 0]))];
export const SNOWY = () => [[7, 12, glacier(15, 0.4), 12.5, true], [8, 9, glacier(11, 2), 9.4, true], [10, 6, glacier(7, 3.3), 6.4, true], [4, 5, igloo, 6], [60, 2.6, pine(), 3.4, true], [40, 2.2, pine(0.75), 3.2, true], [7, 3, [...penguin(0, 0, 0.3), ...penguin(1.9, 0.6, -0.5, 0.9), ...penguin(-1.6, 0.9, 1.1, 0.95), ...penguin(0.5, 2, 0.2, 0.55)]], [26, 2, [part(ico, '#bfe3f7', [0, 0.5, 0], [1.6, 1.3, 1.4]), part(ico, '#ffffff', [0.1, 1.1, 0], [1.3, 0.8, 1.2])]]];
export const snowman = () => [part(ball, '#fff', [0, 0.65, 0], [0.8, 0.75, 0.8]), part(ball, '#fff', [0, 1.65, 0], [0.58, 0.56, 0.58]), part(ball, '#fff', [0, 2.45, 0], [0.42, 0.42, 0.42]), part(cyl, '#f23a4c', [0, 2.07, 0], [0.46, 0.17, 0.46]), ...[0, Math.PI].flatMap(r => [part(cone, '#ff7a1f', [0, 2.45, r ? -0.6 : 0.6], [0.1, 0.5, 0.1], [r ? -H : H, 0, 0]), ...[-1, 1].map(m => part(ball, '#262b45', [m * 0.16, 2.58, r ? -0.36 : 0.36], [0.07, 0.07, 0.07]))]), part(cyl, '#262b45', [0, 2.83, 0], [0.5, 0.07, 0.5]), part(cyl, '#262b45', [0, 3.05, 0], [0.32, 0.42, 0.32])];
export const ICY = ['#86d6f8', '#6cc6f0', '#a5e4fd'], FROST = ['#ffffff', '#cfeefd', '#e6f6ff'];
// Falling snow in a box that travels with each camera
export function flakes() {
  const n = 2600, p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n * 3; i++) p[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { wt: WT, h: { value: 720 }, on: { value: 1 } }, vertexShader: `uniform float wt, h, on; varying float a; const vec3 S = vec3(70., 34., 70.);
    void main() { vec3 b = position * S; b += vec3(1.6 * sin(wt * .9 + position.x * 40.) + wt * 1.5, -wt * (4. + 3. * position.y), 1.6 * cos(wt * .7 + position.z * 40.)); vec3 q = mod(b - cameraPosition, S) - S * .5; vec4 v = viewMatrix * vec4(q + cameraPosition, 1.); gl_Position = projectionMatrix * v; float d = -v.z;
      gl_PointSize = clamp((.17 + .13 * fract(position.x * 77.)) * projectionMatrix[1][1] * h * .5 / max(d, .1), 1.5, 26.); a = on * smoothstep(1., 4., d) * (1. - smoothstep(22., 35., d)); }`, fragmentShader: 'varying float a; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(1., 1., 1., a * .95 * smoothstep(.5, .32, r)); }' }));
  const v = new THREE.Vector4(); m.frustumCulled = false; m.renderOrder = 9; m.onBeforeRender = R => { m.material.uniforms.h.value = R.getCurrentViewport(v).w; }; m.userData.own = [m.material]; return m;
}
// ---- Boats. Forward is +z, the water is at y = 0. ----
export function makeBoat(c, number, tag) {
  const g = new THREE.Group(), d = '#' + col.set(c).multiplyScalar(0.55).getHexString(), N = '#2c3558', W = '#ffffff';
  const S = [[-2.1, -0.25, 0.4, 0.85, 0.7, 1.14, 1.1], [-0.5, -0.3, 0.4, 0.9, 0.7, 1.24, 1.16], [0.9, -0.2, 0.48, 0.98, 0.5, 1.1, 1.03], [1.9, 0.05, 0.66, 1.1, 0.22, 0.72, 0.7], [2.8, 0.55, 0.9, 1.2, 0.03, 0.12, 0.12]];
  const motor = (z, s = 1) => [T(c, [0, 1.02, z], 0.8 * s, 0.62, 0.7, 0.62 * s, 0.56), B(W, [0, 0.72, z], [0.84 * s, 0.1, 0.74]), B(N, [0, 0.2, z], [0.34, 0.95, 0.4])];
  {
    g.add(new THREE.Mesh(join([loft(c, S), loft(W, S.map(([z, , , t, , , w]) => [z, t - 0.13, t - 0.05, t + 0.02, w + 0.01, w + 0.05, w])), loft(d, S.map(([z, a, m, t, x, w]) => [z * 1.003, a - 0.02, a + 0.08, a + 0.14, x + 0.02, x + 0.1 + (w - x) * 0.14, x + 0.13 + (w - x) * 0.2])),
      B(N, [0, 0.9, -0.55], [1.66, 0.1, 1.9]), T(N, [0, 1.25, 0.5], 1.8, 0.62, 0.9, 1.4, 0.2, -0.3), B(W, [0, 1.56, 0.2], [1.44, 0.07, 0.1]), T(W, [0, 1.06, 1.55], 0.42, 0.14, 1.5, 0.34, 1.4), ...[-1, 1].map(m => T(W, [m * 0.42, 1.12, -0.75], 0.56, 0.6, 0.5, 0.5, 0.2, -0.16)), ...driver(1.5, -0.45, 0.4),
      T(c, [0, 1.06, -1.6], 1.9, 0.34, 0.9, 1.7, 0.7), ...two(m => [B(N, [m * 0.86, 1.5, -1.75], [0.1, 1.1, 0.3]), B(d, [m * 1.06, 2.06, -1.85], [0.08, 0.34, 0.7])]), B(c, [0, 2.02, -1.85], [2.1, 0.1, 0.6]), ...motor(-2.42)]), mat));
    if (number) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), tag(number)); t.rotation.set(-H + 0.9, 0, Math.PI, 'YXZ'); t.rotation.set(-0.62, Math.PI, 0, 'YXZ'); t.position.set(0, 1.55, -2.02); g.add(t); }
  }
  return g;
}
