// How a portal looks: two rings in the color of the car that opened it. Each one shows what is on the other side. The rules are in items.js.
import * as THREE from 'three';
import { COLORS } from './world.js';
import { across, DRAWN, RING as RX } from './items.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RY = 4.3, MID = 3.5, UPV = new THREE.Vector3(0, 1, 0); // half the height of the opening, and how high its middle is
const loop = (off, w) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, n) => { const a = n / 48 * 2 * Math.PI - Math.PI / 2, e = off + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 11); return new THREE.Vector3(-(RX + e) * Math.cos(a), (RY + e) * Math.sin(a), 0); }), true), 120, w, 6); // a bit wobbly, like everything that is drawn
let shapes = null;
// see: 1 = shows the other side, 0 = only a swirl, for rings that are far away
const VERT = `varying vec2 q; void main() { q = position.xy / vec2(${RX.toFixed(1)}, ${RY.toFixed(1)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `uniform sampler2D map; uniform vec4 view; uniform vec3 tint; uniform float t, open, see; varying vec2 q;
void main() {
  float a = atan(q.y, q.x), r = length(q), edge = open * (.93 + .03 * sin(a * 5. + t * 3.) + .02 * sin(a * 9. - t * 5.)); if (r > open) discard;
  float arms = smoothstep(.1, .9, .5 + .5 * sin(a * 4. + r * 11. - t * 7.)); vec3 c = mix(tint, vec3(1.), .55 - .4 * arms);
  if (see > 0.) c = mix(c, texture2D(map, (gl_FragCoord.xy - view.xy) / view.zw).rgb, see);
  c = mix(c, tint, clamp(smoothstep(edge - .26, edge, r) * .75 + .5 * arms * smoothstep(edge - .5, edge, r), 0., 1.));
  gl_FragColor = vec4(mix(c, vec3(1.), .85 * smoothstep(edge - .05, edge - .02, r)), 1.);
}`;
export class Rings {
  constructor(p, group, crayon, bit) {
    shapes ||= { inner: loop(0.12, 0.34), outer: loop(0.62, 0.2), face: new THREE.PlaneGeometry(RX * 2, RY * 2) };
    const color = this.color = COLORS[p.k.color].c; Object.assign(this, { p, bit, shut: 0, ends: p.ends.map(e => {
      const g = new THREE.Group(), pen = new THREE.Mesh(...crayon), u = { map: { value: null }, view: { value: new THREE.Vector4() }, tint: { value: new THREE.Color(color).convertLinearToSRGB() }, t: { value: 0 }, open: { value: 0 }, see: { value: 0 } };
      const rings = [[shapes.inner, color], [shapes.outer, '#fffefa']].map(([q, c]) => { const m = new THREE.Mesh(q.clone(), new THREE.MeshBasicMaterial({ color: c })); g.add(m); return m; }), face = new THREE.Mesh(shapes.face.clone(), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG }));
      pen.scale.setScalar(0.55); g.add(face, pen); g.position.set(e.x, e.y + MID * p.size, e.z); g.rotation.y = e.a; group.add(g); return { e, g, pen, u, rings, face };
    }) }); this.step(0);
  }
  // A crayon draws both rings, starting at the road and going around once. Then they open.
  step(dt) {
    const { p, bit } = this, t = p.t, d = clamp(t / DRAWN, 0, 1), a = d * 2 * Math.PI - Math.PI / 2, late = Math.max(0, t - DRAWN), k = (1 - this.shut) * (1 + 0.1 * Math.exp(-late * 8) * Math.sin(late * 26)) * p.size;
    for (const [i, { e, g, pen, u, rings, face }] of this.ends.entries()) {
      for (const m of rings) m.geometry.setDrawRange(0, Math.floor(d * 120) * 36); u.t.value = t + i; u.open.value = sm(DRAWN - 0.05, DRAWN + 0.3, t); face.visible = t > DRAWN; g.scale.set(Math.max(k, 1e-3), Math.max(k, 1e-3), 1);
      pen.visible = d < 1; pen.position.set(-RX * Math.cos(a), RY * Math.sin(a), 0); pen.rotation.z = 0.5 * Math.cos(a) + 0.12 * Math.sin(t * 60);
      if (dt) for (let n = d < 1 ? 2 : 1; n--;) { const q = d < 1 ? a : Math.random() * 6.28, x = -RX * p.size * Math.cos(q), y = (MID + RY * Math.sin(q)) * p.size; if (y > 0) bit(e.x + Math.cos(e.a) * x, e.y + y, e.z - Math.sin(e.a) * x, n || Math.random() < 0.5 ? '#fff' : this.color, 0.24, 0.5, 1.5, 3); }
    }
  }
  close(k) { this.shut = 1 - clamp(1 - (1 - k) * 2.4, 0, 1); this.step(0); }
  show(on) { for (const q of this.ends) q.g.visible = on; }
  burst(e, y) { for (let n = 0; n < 22; n++) this.bit(e.x + e.tx * 5 + (Math.random() - 0.5) * 4, y + 0.6 + Math.random() * 2, e.z + e.tz * 5 + (Math.random() - 0.5) * 4, n % 3 ? this.color : '#fff', 0.3, 0.6, 5, 12); }
  drop() { for (const { g, rings, face } of this.ends) { g.removeFromParent(); for (const m of [...rings, face]) { m.geometry.dispose(); m.material.dispose(); } } }
}
// ---- Seeing through ---------------------------------------------------------
const FAR = new THREE.PerspectiveCamera(), QY = new THREE.Quaternion(), F = new THREE.Frustum(), PM = new THREE.Matrix4(), BALL = new THREE.Sphere(), PLANE = new THREE.Plane(), C4 = new THREE.Vector4(), Q4 = new THREE.Vector4(), AT = new THREE.Vector2(), moved = [];
let shot = null; // the picture of the other side. One is enough, because only the closest ring in each view shows it
export function forget() { shot?.dispose(); shot = null; }
// Nothing between the camera and the far ring may be drawn, so the front of the view is slanted to lie exactly in the ring (Lengyel's oblique near plane).
function slant(cam, e, n) {
  PLANE.normal.set(e.tx * n, 0, e.tz * n); PLANE.constant = -(e.x * PLANE.normal.x + e.z * PLANE.normal.z) + 0.03; if (PLANE.distanceToPoint(cam.position) > -0.5) return; PLANE.applyMatrix4(cam.matrixWorldInverse);
  const m = cam.projectionMatrix.elements; C4.set(PLANE.normal.x, PLANE.normal.y, PLANE.normal.z, PLANE.constant); Q4.set((Math.sign(C4.x) + m[8]) / m[0], (Math.sign(C4.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); C4.multiplyScalar(2 / C4.dot(Q4)); m[2] = C4.x; m[6] = C4.y; m[10] = C4.z + 1; m[14] = C4.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
// The part of the player's view that the ring covers, so that no time goes into drawing the rest twice
const P4 = new THREE.Vector4();
function frame(g, [x, y, w, h]) {
  let l = 1, r = -1, d = 1, u = -1;
  for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { P4.set(i * RX, j * RY, 0, 1).applyMatrix4(g.matrixWorld).applyMatrix4(PM); if (P4.w < 0.5) return [x, y, w, h]; l = Math.min(l, P4.x / P4.w); r = Math.max(r, P4.x / P4.w); d = Math.min(d, P4.y / P4.w); u = Math.max(u, P4.y / P4.w); }
  l = Math.max(l, -1); d = Math.max(d, -1); r = Math.min(r, 1); u = Math.min(u, 1); const X = Math.floor((l + 1) / 2 * w), Y = Math.floor((d + 1) / 2 * h); return [x + X, y + Y, Math.min(w - X, Math.ceil((r - l) / 2 * w) + 2), Math.min(h - Y, Math.ceil((u - d) / 2 * h) + 2)];
}
const side = (q, e) => (q.x - e.x) * e.tx + (q.z - e.z) * e.tz;
// A car that is halfway through a ring is drawn on the side that this view looks at. from, to: the two ends.
function shift(cars, p, from, to) { for (const m of cars) { const q = m.position, s = side(q, from); if (Math.abs(s) > 3.4 || Math.abs((q.z - from.z) * from.tx - (q.x - from.x) * from.tz) > p.wide || Math.abs(q.y - from.y) > 3) continue; moved.push([m, q.x, q.y, q.z, m.rotation.y]); across(q, from, to, q); m.rotation.y += to.a - from.a; } }
export function putBack() { for (const [m, x, y, z, a] of moved) { m.position.set(x, y, z); m.rotation.y = a; } moved.length = 0; }
// Before a player's view is drawn: takes the picture of what is behind the closest ring in it. c must be ready to use. learn: players in learning mode see only the ring that helps them.
// box: the player's part of the screen. range: how far away it still shows the other side. draw(camera, end, direction, part): draws the world from there. Returns true when it did.
export function lookThrough(R, all, c, box, range, cars, learn, draw) {
  let best = null, near = range; F.setFromProjectionMatrix(PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  for (const v of all) v.ends.forEach((q, i) => { q.g.visible = !(learn && i); q.u.see.value = 0; q.u.map.value = null; const l = q.g.position.distanceTo(c.position); if (l < near && q.g.visible && q.face.visible && F.intersectsSphere(BALL.set(q.g.position, 6))) { near = l; best = [v, q, v.ends[1 - i]]; } });
  if (!best) return false; const [v, a, b] = best, r = R.getPixelRatio(), [x, y, w, h] = box.map(n => Math.floor(n * r)), n = side(c.position, a.e) < 0 ? 1 : -1; if (w < 2 || h < 2) return false;
  if (shot?.image.width !== w || shot.image.height !== h) { forget(); shot = new THREE.FramebufferTexture(w, h); }
  Object.assign(FAR, { fov: c.fov, aspect: c.aspect, near: c.near, far: c.far }); FAR.updateProjectionMatrix(); across(c.position, a.e, b.e, FAR.position); FAR.quaternion.copy(c.quaternion).premultiply(QY.setFromAxisAngle(UPV, b.e.a - a.e.a)); FAR.updateMatrixWorld(); slant(FAR, b.e, n);
  shift(cars, v.p, a.e, b.e); const seen = all.map(o => o.ends.map(q => q.g.visible)); v.show(false); a.g.updateMatrixWorld(); const part = frame(a.g, box); if (part[2] > 0 && part[3] > 0) draw(FAR, b.e, n, part); all.forEach((o, i) => o.ends.forEach((q, j) => { q.g.visible = seen[i][j]; })); putBack();
  R.copyFramebufferToTexture(shot, AT.set(x, y)); a.u.map.value = shot; a.u.view.value.set(x, y, w, h); a.u.see.value = 1 - sm(range * 0.75, range, near); shift(cars, v.p, b.e, a.e); return true;
}
