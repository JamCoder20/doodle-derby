// Simple building blocks for every model in the game.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), matD = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
export const col = new THREE.Color();
export function part(geo, color, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  for (const n of Object.keys(g.attributes)) if (n !== 'position') g.deleteAttribute(n);
  col.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export const join = parts => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; };
export const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), hex = new THREE.CylinderGeometry(1, 1, 1, 6), cone = new THREE.ConeGeometry(1, 1, 6), tor = new THREE.TorusGeometry(1, 0.3, 8, 18);
export const H = Math.PI / 2;
// A drawn canvas as a picture for the graphics card. The dots are copied out right away: a graphics crash wipes canvases, and then everything with a pattern would come back white.
export const dots = c => c.dots ||= new Uint8Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
export const stamp = c => { const t = new THREE.DataTexture(dots(c), c.width, c.height); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.generateMipmaps = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
