// What you see past the edge of the track: open land, mountains and clouds.
import * as THREE from 'three';
import { matD, col, ball } from './shapes.js';
import { THEMES } from './themes.js';
import { lookAt } from './paint.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PEAK = ['#8f97c4', '#6f7c9c', '#4f8468', '#5d5674', '#c98a5a', '#7f9a78', '#4fae5d', '#8fb6e0'], SNOW = ['#ffffff', '#f4f7ff', '#dff0dc', '#8d86a6', '#f0c792', '#f4f8f0', '#9fd08a', '#ffffff'];
const hill = (a, k) => 0.5 + 0.5 * (Math.sin(a * 5 + k) * 0.5 + Math.sin(a * 11 + k * 2.3) * 0.3 + Math.sin(a * 23 + k * 4.1) * 0.2);
// [how far past the paper, how high]
const RINGS = [[-0.5, 0], [70, 0], [150, 5], [230, 42], [300, 95], [370, 48], [450, 135], [540, 60], [640, 0], [1100, 0]];
export function mountains(px, pz, zone, rnd, land) { // land: the height of hilly land, which the edge joins
  const n = 120, pos = [], cols = [], rows = [], kind = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = Math.min(px / Math.max(1e-6, Math.abs(c)), pz / Math.max(1e-6, Math.abs(s))), x = c * k, z = s * k;
    kind.push(lookAt(zone, x * 0.985, z * 0.985)); // the land carries on with whatever is at the edge
    rows.push(RINGS.map(([o, h], j) => { const q = o < 0 ? 0 : (o > 70 && o < 640 ? 0.9 + rnd() * 0.2 : 1) * o, peak = h * (0.35 + 0.95 * hill(a, j)) * (i % 2 ? 1 : 0.62 + rnd() * 0.3); if (kind[i] === 6) { const y = Math.max(-0.5, h ? peak * 0.6 - 22 : -0.5); return [x + c * q, o < 0 ? -0.5 : y, z + s * q, Math.max(0, y)]; } return [x + c * q, h ? peak : land && o < 0 ? land(x, z) - 0.12 : -0.12, z + s * q, h ? peak : 0]; }));
  }
  const tri = (A, B, C, t, far) => { pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]); const y = (A[3] + B[3] + C[3]) / 3; if (y > 78) col.set(SNOW[t]); else col.set(THEMES[t].ground).lerp(new THREE.Color(PEAK[t]), Math.min(1, y / 22 + far * 0.25)); for (let v = 0; v < 3; v++) cols.push(col.r, col.g, col.b); };
  for (let i = 0; i < n; i++) for (let j = 1; j < RINGS.length; j++) { const A = rows[i][j - 1], B = rows[i][j], C = rows[(i + 1) % n][j], D = rows[(i + 1) % n][j - 1], t = kind[i]; tri(A, C, B, t, j > 7 ? 1 : 0); tri(A, D, C, t, j > 7 ? 1 : 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, matD);
}
export function clouds(rnd) {
  const puff = mergeGeometries([[0, 0, 0, 1], [1.1, -0.15, 0.1, 0.75], [-1.15, -0.2, 0, 0.7], [0.45, 0.45, -0.1, 0.7], [-0.5, 0.35, 0.15, 0.62], [2, -0.3, 0, 0.45], [-1.95, -0.32, 0, 0.42]].map(([x, y, z, s]) => ball.clone().scale(s, s * 0.72, s).translate(x, y, z)));
  const n = 26, m = new THREE.InstancedMesh(puff, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#aebfdc', emissiveIntensity: 0.55, flatShading: true, fog: false }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.8) / n * Math.PI * 2, d = 480 + rnd() * 420, s = 20 + rnd() * 26; m.setMatrixAt(i, M.compose(new THREE.Vector3(Math.cos(a) * d, 165 + rnd() * 150 + (d - 480) * 0.12, Math.sin(a) * d), Q.setFromAxisAngle(Y, -a + Math.PI / 2 + (rnd() - 0.5) * 0.5), new THREE.Vector3(s * 1.3, s * 0.8, s))); }
  m.frustumCulled = false; m.userData.own = [m.material]; return m;
}
