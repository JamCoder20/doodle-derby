// How the secret helicopter and its bombs look. The rules are in heli.js.
import * as THREE from 'three';
import { mat, part, join, box, ball, cyl, H } from './shapes.js';
import { tube, loft } from './cars.js';
const DARK = '#23263a', GLASS = '#2c3558', PALE = '#e9ecf6', SUN = '#ffc21a';
const made = {}, blobG = new THREE.CircleGeometry(1, 24).rotateX(-H), blobM = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.34, depthWrite: false }), discM = new THREE.MeshBasicMaterial({ color: '#dfe6f5', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const bladeG = join([part(box, DARK, [0, 0, 0], [0.34, 0.07, 8.6]), part(box, DARK, [0, 0, 0], [8.6, 0.07, 0.34]), ...[[0, 4.1], [0, -4.1], [4.1, 0], [-4.1, 0]].map(([x, z]) => part(box, SUN, [x, 0.005, z], [0.36, 0.075, 0.36])), part(cyl, PALE, [0, 0, 0], [0.3, 0.3, 0.3])]), tailG = join([part(box, DARK, [0, 0, 0], [0.06, 1.7, 0.2]), part(box, DARK, [0, 0, 0], [0.06, 0.2, 1.7])]), discG = new THREE.CircleGeometry(4.3, 32).rotateX(-H);
const bombG = join([part(ball, '#2b2f48', [0, 0, 0], [0.95, 0.95, 0.95]), part(cyl, PALE, [0, 0.95, 0], [0.32, 0.3, 0.32]), part(cyl, SUN, [0, 1.25, 0], [0.09, 0.45, 0.09]), part(ball, '#ff7a1f', [0, 1.55, 0], [0.2, 0.2, 0.2])]);
const body = c => { const d = '#' + new THREE.Color(c).multiplyScalar(0.55).getHexString(); return join([
  loft(c, [[-1.9, 0.9, 1.5, 2.1, 0.4, 0.62, 0.4], [-1, 0.5, 1.2, 2.35, 0.8, 1.1, 0.75], [0.4, 0.45, 1.15, 2.4, 0.85, 1.2, 0.8], [1.3, 0.5, 1.1, 2.05, 0.75, 1.05, 0.65], [2.2, 0.75, 1.1, 1.35, 0.4, 0.55, 0.35]]),
  loft(GLASS, [[0.55, 1.25, 1.5, 2.42, 1.21, 1.2, 0.72], [1.32, 1.18, 1.45, 2.1, 1.07, 1.06, 0.62], [2.05, 1.12, 1.25, 1.5, 0.66, 0.66, 0.42]]),
  loft(c, [[-5.4, 1.75, 1.9, 2.05, 0.12, 0.16, 0.12], [-1.7, 1.25, 1.65, 2.05, 0.3, 0.42, 0.3]]), part(box, d, [0, 2.45, -5.25], [0.14, 1.5, 0.75], [-0.35, 0, 0]), part(box, d, [0, 1.95, -4.6], [1.9, 0.1, 0.5]),
  part(box, '#fff', [0, 1.05, -0.3], [2.36, 0.22, 1.9]), part(cyl, d, [0, 2.55, -0.25], [0.55, 0.35, 0.75]), part(cyl, DARK, [0, 2.85, -0.2], [0.13, 0.7, 0.13]),
  ...[-1, 1].flatMap(m => [tube(DARK, [m * 1.15, 0.05, -1.7], [m * 1.15, 0.05, 1.7], 0.1), tube(DARK, [m * 1.15, 0.05, 1.7], [m * 1.15, 0.3, 2.1], 0.1), ...[-0.8, 0.8].map(z => tube(PALE, [m * 1.15, 0.05, z], [m * 0.7, 0.7, z * 0.8], 0.08))]),
]); };
export function helicopter(c, number) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(made[c] ||= body(c), mat)); const top = new THREE.Group(); top.position.set(0, 3.2, -0.2); top.add(new THREE.Mesh(bladeG, mat), new THREE.Mesh(discG, discM)); const tail = new THREE.Mesh(tailG, mat); tail.position.set(0.22, 2.6, -5.3); g.add(top, tail);
  if (number) { number.position.set(0, 2.14, -1.15); number.rotation.set(-H + 0.1, 0, Math.PI); g.add(number); }
  g.userData = { top, tail }; g.rotation.order = 'YXZ'; return g;
}
export const shade = () => { const m = new THREE.Mesh(blobG, blobM); m.renderOrder = 4; return m; }; // its shadow, which also shows where bombs will land
export const bomb = () => new THREE.Mesh(bombG, mat);
