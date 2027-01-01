// Jellyfish that swim across the road under water. Whoever touches one gets zapped.
import * as THREE from 'three';
import { PULL, PUSH } from './hazards.js';
import { part, join, ball, tor, H } from './shapes.js';
const SKIN = ['#ff4fc8', '#9a5cff', '#ff6f9c', '#6f7dff'], VOLT = ['#ffe600', '#ffffff', '#19d3ff'], LEGS = 8, BITS = 7;
const bellG = () => { const g = new THREE.SphereGeometry(1, 12, 6, 0, 7, 0, H * 1.08), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.12) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.cos(a * 6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
const coreG = () => join([part(ball, '#ffffff', [0, 0.38, 0], [0.5, 0.34, 0.5]), part(tor, '#ffffff', [0, 0.02, 0], [0.93, 0.93, 0.4], [H, 0, 0])]);
const legG = new THREE.CylinderGeometry(0.5, 0.5, 1.1, 5).rotateX(H), boltG = new THREE.BoxGeometry(1, 1, 1);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(0, 0, 1), F = new THREE.Vector3(), R = new THREE.Vector3(), N = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), C = new THREE.Color();
const rough = n => (Math.random() - 0.5) * n, many = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, Math.max(1, n)); q.count = 0; q.frustumCulled = false; q.userData.own = [m]; return q; };
// A thin bright line from a to b
const line = (m, a, b, w, c) => { if (m.count >= m.instanceMatrix.count) return; V.subVectors(b, a); const l = V.length() || 1e-3; Q.setFromUnitVectors(X, V.divideScalar(l)); V.addVectors(a, b).multiplyScalar(0.5); m.setMatrixAt(m.count, M.compose(V, Q, S.set(w, w, l))); m.setColorAt(m.count++, C.set(c)); };
// A jagged flash of lightning
const bolt = (m, a, b, w, wild, n = 4) => { const c = VOLT[Math.random() * 3 | 0]; let p = a.clone(); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(new THREE.Vector3(rough(wild), rough(wild), rough(wild))); line(m, p, q, w, c); p = q; } };
// How far the tendrils are stretched during a stroke: 0 pulled in, 1 straight
const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, open = u => { u = (u % 1 + 1) % 1; return u < PULL ? 1 - ease((u - 0.06) / (PULL - 0.1)) : ease((u - PULL) / ((PUSH - PULL) * 0.85)); };
export class Jellies {
  constructor(list) {
    const n = list.length, g = this.group = new THREE.Group(); this.list = list;
    this.bell = many(bellG(), new THREE.MeshLambertMaterial({ emissive: '#7a3f8f', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }), n); this.bell.renderOrder = 3;
    this.core = many(coreG(), new THREE.MeshBasicMaterial({ color: '#ffe3fb' }), n); this.legs = many(legG, new THREE.MeshBasicMaterial(), n * LEGS * BITS); this.volts = many(boltG, new THREE.MeshBasicMaterial(), n * 16); g.add(this.core, this.legs, this.bell, this.volts);
  }
  update(t) {
    this.volts.count = this.legs.count = 0;
    this.list.forEach((h, i) => {
      const hot = h.rest > 3.3, size = h.r * (hot ? 1.25 : 1), y = h.y + h.up, e = open(h.stroke), w = size * (1.14 - 0.36 * e), tall = size * (1.15 + 0.65 * e);
      // It lies on its side: F is forward, the way the bell points, R and N are sideways
      const c = Math.cos(h.around), s = Math.sin(h.around); F.set(-h.tz * c * h.head + h.tx * s, 0.16, h.tx * c * h.head + h.tz * s).normalize(); R.crossVectors(F, Y).normalize(); N.crossVectors(R, F);
      O.set(h.x, y, h.z).addScaledVector(F, -0.45 * tall); // the middle of the head is where it stings
      Q.setFromRotationMatrix(M.makeBasis(R, F, N)); M.compose(O, Q, S.set(w, tall, w)); this.bell.setMatrixAt(i, M); this.core.setMatrixAt(i, M); this.bell.setColorAt(i, C.set(hot ? '#ffffff' : SKIN[i % 4]));
      // Tendrils: pulled in they are short and bulge out in loops, pushed off they are long and straight. The tips follow a little later than the roots.
      for (let k = 0; k < LEGS; k++) { const a = k / LEGS * 6.283 + h.a, ca = Math.cos(a), sa = Math.sin(a), long = size * (k % 2 ? 2.5 : 3.1);
        for (let b = 0; b <= BITS; b++) { const q = b / BITS, o = open(h.stroke - q * 0.1), back = q * long * (0.3 + 0.7 * o), out = w * 0.72 * (1 - 0.45 * q * o) + size * (1 - o) * (0.55 * Math.sin(q * 3.1) + 0.16 * Math.sin(q * 9 + k)), wob = 0.1 * size * q * Math.sin(t * 3 - q * 4 + k);
          B.copy(O).addScaledVector(F, -back).addScaledVector(R, ca * out + wob).addScaledVector(N, sa * out - wob); if (b) line(this.legs, A, B, 0.27 - q * 0.17, hot ? '#ffffff' : SKIN[(i + b % 2) % 4]); A.copy(B); } }
      if (Math.random() < (hot ? 1 : 0.5)) { const at = (f, r) => { const a = Math.random() * 6.283; return O.clone().addScaledVector(F, f).addScaledVector(R, Math.cos(a) * r).addScaledVector(N, Math.sin(a) * r); }; bolt(this.volts, at(0, size * 0.6), at(-size * 2 * Math.random(), size * (hot ? 2 : 0.9)), 0.07, 0.6, 3); } // little sparks say: don't touch
    });
    this.bell.count = this.core.count = this.list.length; for (const m of [this.bell, this.core, this.legs, this.volts]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}
// Lightning that crackles around every boat that was just zapped
export class Zaps {
  constructor(group) { this.m = many(boltG, new THREE.MeshBasicMaterial({ fog: false }), 6 * 9 * 5); this.m.renderOrder = 4; group.add(this.m); this.glow = []; this.parent = group; }
  update(karts, stun) {
    const m = this.m; m.count = 0; let n = 0;
    for (const k of karts) { if (k.why !== 'zap' || !(k.stun > 0)) continue; const u = 1 - k.stun / stun, big = 1 + (k.grown || 0), y = k.y + 1.1, at = () => { const a = Math.random() * 6.283, r = (1.5 + Math.random() * 0.9) * big; return new THREE.Vector3(k.x + Math.cos(a) * r, y + rough(2.2) * big + 0.3, k.z + Math.sin(a) * r); };
      for (let i = 0; i < Math.ceil(9 * (1 - u * 0.7)); i++) bolt(m, at(), at(), 0.17 * (1 - u * 0.5), 1, 5);
      const g = this.glow[n] ||= this.parent.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffee55', transparent: true, depthWrite: false }))) && this.parent.children.at(-1); n++; g.visible = true; g.position.set(k.x, y, k.z); g.scale.setScalar((2 + u) * big); g.material.opacity = u < 0.75 ? (Math.random() < 0.6 ? 0.34 : 0.1) * (1 - u) : 0; }
    for (let i = n; i < this.glow.length; i++) this.glow[i].visible = false; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}
