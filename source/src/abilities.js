// How the mystery boxes and abilities look. The rules are in items.js.
import * as THREE from 'three';
import { mat, part, join, box, cyl, cone, tor, H } from './shapes.js';
import { COLORS, INK, ROAD, UP } from './world.js';
import { cutAt, KINDS, ROLL, GUN, SUPER, STUN } from './items.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4();
const once = f => { const made = new Map(); return (...a) => { const k = a.join(); if (!made.has(k)) made.set(k, f(...a)); return made.get(k); }; }; // each picture and shape is made only once
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const RAINBOW = ['#f23a4c', '#ff7a1f', '#ffc21a', '#1fb95c', '#2b7bff', '#8d52f0'], darker = c => '#' + new THREE.Color(c).multiplyScalar(0.62).getHexString();

// ---- Pictures for the corner of the screen ----------------------------------
const svg = b => `<svg viewBox="0 0 100 100"><g stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">${b}</g></svg>`;
const rocket = (c, x = '') => svg(`<g transform="rotate(45 50 50)"><path d="M38 78l-14 12V66l14-14zM62 78l14 12V66L62 52z" fill="#fff"/><path d="M36 78V38Q50 4 64 38V78z" fill="${c}"/><circle cx="50" cy="44" r="7" fill="#fff"/><path d="M42 80q8 22 16 0z" fill="#ffc21a"/></g>${x}`);
const ICON = {
  splat: c => svg(`<path d="M50 14c10 0 8 14 20 12s18 8 12 18 10 12 6 22-16 4-22 12-20 8-24 0-18 4-24-6 6-14 0-24 4-18 14-16 8-18 18-18z" fill="${c}"/><circle cx="16" cy="18" r="6" fill="${c}"/><circle cx="86" cy="84" r="6" fill="${c}"/>`),
  boost: () => svg('<path d="M16 50 50 18l34 32v18L50 38 16 68zM16 78 50 46l34 32v10L50 60 16 88z" fill="#ffc21a"/>'),
  shield: c => svg(`<path d="M50 8 86 20v28q0 30-36 46Q14 78 14 48V20z" fill="${c}"/><path d="M50 24v52" stroke="#fff" stroke-width="9"/><path d="M30 42h40" stroke="#fff" stroke-width="9"/>`),
  gun: c => svg(`<path d="M10 30h66v22H50l-4 12H34l-4 24H12l6-36h-8z" fill="${c}"/><path d="M76 32h12v18H76z" fill="#ff7a1f"/>`),
  homing: c => rocket(c), first: () => rocket('#ffc21a', '<path d="M6 40V10l12 12L28 6l10 16L50 10v30z" fill="#fff"/>'),
  hook: c => svg(`<path d="M12 88 50 50" stroke-width="14"/><path d="M12 88 50 50" stroke="${c}" stroke-width="7"/><path d="M46 54 40 30Q62 8 88 14 90 40 70 62L46 56l6-8 14 2q10-12 10-24-14 0-24 10l2 14z" fill="${c}"/>`),
  super: () => svg('<path d="M58 6 18 56h26l-8 38 46-54H54z" fill="#ffc21a"/>'),
  shortcut: () => svg(`<path d="M34 8h32l22 84H12z" fill="${ROAD}"/><path d="M50 18v14M50 44v16M50 72v18" stroke="#fff"/>`),
};
// What to show for a car: pictures flicker by while a box opens, and a bar runs down for the abilities that last.
export function slot(k) {
  const on = k.gun > 0 ? ['gun', k.gun / GUN] : k.auto > 0 ? ['super', k.auto / SUPER] : null, what = on ? on[0] : k.next ? KINDS[Math.floor((ROLL - k.roll) * 13) % KINDS.length] : k.item;
  return what ? `<div class="slot ${k.armed ? 'armed' : ''}">${ICON[what](COLORS[k.color].c)}${on ? `<b><i style="width:${Math.ceil(on[1] * 20) * 5}%"></i></b>` : ''}</div>` : '';
}

// ---- Shapes and textures ----------------------------------------------------
const boxMat = once(() => new THREE.MeshLambertMaterial({ map: paint(256, 256, x => {
  RAINBOW.forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.moveTo(i * 85.4, 0); x.lineTo(i * 85.4 + 86, 0); x.lineTo(i * 85.4 - 170, 256); x.lineTo(i * 85.4 - 256, 256); x.fill(); }); x.strokeStyle = '#fffefa'; x.lineWidth = 28; x.strokeRect(12, 12, 232, 232);
  x.font = '190px Marker,sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 28; x.strokeStyle = INK; x.strokeText('?', 126, 194); x.fillStyle = '#fff'; x.fillText('?', 126, 194);
}) }));
const wax = once((seed, edge) => paint(512, 128, x => { // rough crayon strokes, white so that they can take any color
  let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; x.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const y = edge + rnd() * (128 - 2 * edge); x.strokeStyle = `rgba(255,255,255,${0.35 + rnd() * 0.5})`; x.lineWidth = 5 + rnd() * 9; x.beginPath(); for (let k = -1; k < 10; k++) x.lineTo(k * 64, y + 5 * Math.sin(k * Math.PI / 4 + i)); x.stroke(); }
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; x.fillRect(rnd() * 512, rnd() * 128, 2 + rnd() * 12, 1 + rnd() * 2.5); }
}));
const tapeTex = once(() => paint(256, 64, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 64); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 256, 7); x.fillRect(0, 57, 256, 7); x.fillStyle = 'rgba(0,0,0,.13)'; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 10, 64); }));
const bang = once(() => paint(256, 256, x => { x.lineJoin = 'round'; for (const [r, f] of [[122, INK], [108, '#ff7a1f'], [82, '#ffc21a'], [50, '#fffefa']]) { x.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, q = i % 2 ? r * 0.66 : r * (0.88 + 0.12 * Math.sin(i * 5)); x.lineTo(128 + q * Math.cos(a), 128 + q * Math.sin(a)); } x.closePath(); x.fillStyle = f; x.fill(); } }));
const shotG = once(() => new THREE.IcosahedronGeometry(0.42, 1)), starG = once(() => { const h = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.46, a = i * Math.PI / 5; h[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a)); } return new THREE.ExtrudeGeometry(h, { depth: 0.12, bevelEnabled: false }); });
const fin = (() => { const h = new THREE.Shape(); h.moveTo(0, 0.4); h.lineTo(1.1, -0.5); h.lineTo(0, -0.4); return new THREE.ExtrudeGeometry(h, { depth: 0.12, bevelEnabled: false }).translate(0.4, 0, -0.06).rotateX(H); })();
const rocketG = once((c, gold) => join([part(cone, c, [0, 0, 1.5], [0.42, 1, 0.42], [H, 0, 0]), part(cyl, c, [0, 0, 0], [0.5, 2, 0.5], [H, 0, 0]), ...[-0.8, 0.8].map(z => part(cyl, darker(c), [0, 0, z], [0.53, 0.2, 0.53], [H, 0, 0])), ...[0, 1, 2, 3].map(i => part(fin, '#fffefa', [0, 0, -0.8], [1, 1, 1], [0, 0, i * H + 0.78])), ...(gold ? [part(tor, '#f23a4c', [0, 0, 0.35], [0.7, 0.7, 0.4])] : [])]));
const gunG = once(c => join([part(cyl, INK, [0, 0.1, 0], [0.55, 0.35, 0.55]), part(box, c, [0, 0.45, -0.1], [1.15, 0.42, 1.2]), part(box, '#ffc21a', [0, 0.72, -0.1], [0.5, 0.2, 0.9]), ...[-0.33, 0.33].flatMap(x => [[0.19, 2.6, 1.7, '#e9ecf6'], [0.29, 0.55, 2.9, '#ff7a1f'], [0.25, 0.3, 0.8, INK]].map(([r, l, z, q]) => part(cyl, q, [x, 0.5, z], [r, l, r], [H, 0, 0])))]));
const hookG = once(c => { const claw = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.1, 0], [0, 1, 0.35], [0, 1.15, 1.1], [0, 0.55, 1.6]].map(v => new THREE.Vector3(...v))), 10, 0.17, 6), tip = new THREE.ConeGeometry(0.24, 0.6, 7).translate(0, 0.2, 0).rotateX(2.3).translate(0, 0.55, 1.6); return join([part(cyl, darker(c), [0, 0, -0.2], [0.38, 0.8, 0.38], [H, 0, 0]), ...[0, 1, 2].flatMap(i => [part(claw, c, [0, 0, 0], [1, 1, 1], [0, 0, i * 2.094]), part(tip, '#fffefa', [0, 0, 0], [1, 1, 1], [0, 0, i * 2.094])])]); });
const crayonG = once(c => join([part(cone, c, [0, 0.95, 0], [0.8, 1.9, 0.8], [Math.PI, 0, 0]), part(cyl, c, [0, 5.8, 0], [1, 8, 1]), part(cyl, '#fffefa', [0, 5.8, 0], [1.03, 4.4, 1.03]), ...[2.6, 9].map(y => part(cyl, darker(c), [0, y, 0], [1.05, 0.5, 1.05]))]));
const blobG = once((R, seed) => { const h = new THREE.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 30 * Math.PI, r = R * (0.78 + 0.13 * Math.sin(a * 5 + seed) + 0.12 * Math.sin(a * 8 + seed * 2)); h[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); } return new THREE.ShapeGeometry(h).rotateX(-H); });
const splatG = once(c => join([[4.1, 1, darker(c), 0, 0, 0], [3.7, 1, c, 0, 0, 0.03], [0.7, 1.4, c, 4.3, 1.5, 0.02], [0.55, 2, c, -4, 2.4, 0.02], [0.75, 3, c, -3.7, -2.6, 0.02], [0.5, 4, c, 3.2, -3.4, 0.02], [0.7, 4, '#ffffff', -1.3, 1.4, 0.05]].map(([r, s, q, x, z, y]) => part(blobG(r, s), q, [x, y, z]))));
const plain = once(c => new THREE.MeshBasicMaterial({ color: c })), flatM = once(() => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

const bubbleG = once(() => new THREE.SphereGeometry(1, 28, 18));

class Ribbon { // a flat strip that follows a list of points
  constructor(map, color, order, group) { this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = order; group.add(this.m); }
  // w: half the width. off: how far to the side. y: how far above the points. rep: length of one repeat of the picture. lean: how much one edge is higher.
  set(pts, w, off = 0, y = 0.1, rep = 9, lean = 0) {
    this.m.visible = pts.length > 1; if (!this.m.visible) return; const pos = [], uv = [], ix = []; let l = 0;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], q = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / q, nz = (b.x - a.x) / q, j = lean ? 1 : Math.min(1, 0.35 + Math.min(i, pts.length - 1 - i) * 0.4); if (i) l += Math.hypot(p.x - a.x, p.z - a.z);
      for (const [d, v] of [[off - w * j, 0], [off + w * j, 1]]) { pos.push(p.x + nx * d, p.y + y - d * lean, p.z + nz * d); uv.push(l / rep, v); } if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const g = this.m.geometry; g.dispose(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  }
  drop() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ---- Scenery that steps aside for a shortcut --------------------------------
class Clearing {
  constructor(world) { this.world = world; this.held = new Map(); this.rocks = new Map(); }
  // Finds everything in the way of a new shortcut.
  add(cut) {
    const hit = (x, z, room) => { let b = 1e9, at = null; for (let i = 0; i < cut.pts.length; i += 2) { const p = cut.pts[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < b) { b = q; at = p; } } return b < room * room ? at : null; };
    for (const m of this.world.scene.children) {
      if (m.isInstancedMesh) {
        const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, wide = m.userData.rail ? 0.4 : Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 0.85;
        for (let n = 0; n < m.count; n++) {
          const key = m.id + ':' + n; let h = this.held.get(key); if (h) M.copy(h.M); else m.getMatrixAt(n, M); M.decompose(V, Q, S); const p = hit(V.x, V.z, 5.2 + wide * S.x); if (!p || V.y + b.min.y * S.y > p.y + 6 || V.y + b.max.y * S.y < p.y - 0.6) continue;
          if (!h) this.held.set(key, h = { m, n, M: M.clone(), k: 1, cuts: [] }); h.cuts.push([cut, p.l]);
        }
      } else if (m.userData.rock) {
        const p = m.geometry.attributes.position, R = this.rocks.get(m) || { all: p.array.slice(), cuts: new Map() }, list = []; this.rocks.set(m, R);
        for (let i = 0; i < p.count; i += 3) { const a = R.all, j = i * 3, y = (a[j + 1] + a[j + 4] + a[j + 7]) / 3, q = hit((a[j] + a[j + 3] + a[j + 6]) / 3, (a[j + 2] + a[j + 5] + a[j + 8]) / 3, 6.4); if (q && y < q.y + 6.8 && y > q.y - 1) list.push(j); }
        if (list.length) R.cuts.set(cut, { list, on: false });
      }
    }
  }
  // Each thing shrinks away as the crayon reaches it, and grows back once the shortcut fades.
  step(dt) {
    for (const [key, h] of this.held) {
      h.cuts = h.cuts.filter(q => !q[0].back); const away = h.cuts.some(q => q[0].tip > q[1] - 4), k = clamp(h.k + (away ? -5 : 2.2) * dt, 0, 1);
      if (k !== h.k) { h.k = k; h.m.setMatrixAt(h.n, k === 1 ? h.M : M.copy(h.M).scale(S.setScalar(Math.max(k, 1e-4)))); h.m.instanceMatrix.needsUpdate = true; } if (k === 1 && !h.cuts.length) this.held.delete(key);
    }
    for (const [m, R] of this.rocks) {
      let fresh = false; for (const [cut, c] of R.cuts) { if (cut.back) { R.cuts.delete(cut); fresh = true; } else if (!c.on && cut.tip > cut.L * 0.4) c.on = fresh = true; } if (!fresh) continue;
      const p = m.geometry.attributes.position; p.array.set(R.all); for (const c of R.cuts.values()) if (c.on) for (const j of c.list) p.array.fill(0, j, j + 9); p.needsUpdate = true;
    }
  }
  reset() { for (const h of this.held.values()) { h.m.setMatrixAt(h.n, h.M); h.m.instanceMatrix.needsUpdate = true; } for (const [m, R] of this.rocks) { m.geometry.attributes.position.array.set(R.all); m.geometry.attributes.position.needsUpdate = true; } }
}
// ---- Everything that is drawn during a race ---------------------------------
export class Show {
  constructor(group, world, race, cars, bit) {
    Object.assign(this, { group, race, cars, bit, I: race.items, bangs: [], live: new Map(), per: cars.map(() => ({ trail: [] })), clearing: new Clearing(world) });
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), boxMat(), this.I.boxes.length); this.boxes.frustumCulled = false; group.add(this.boxes);
    this.shots = new THREE.InstancedMesh(shotG(), new THREE.MeshBasicMaterial(), 120); this.shots.frustumCulled = false; this.shots.setColorAt(0, new THREE.Color('#fff')); this.shots.count = 0; group.add(this.shots);
  }
  mesh(g, m = mat, parent = this.group) { const q = new THREE.Mesh(g, m); parent.add(q); return q; }
  color(k) { return COLORS[k.color].c; }
  bang(e) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bang(), transparent: true, depthWrite: false })); m.position.set(e.x, e.y, e.z); m.renderOrder = 9; this.group.add(m); this.bangs.push({ m, t: 0, size: e.small ? 3.5 : 6.5, o: e.o }); for (let n = 0; n < (e.small ? 6 : 18); n++) this.bit(e.x, e.y, e.z, ['#fff', '#ffc21a', '#ff7a1f'][n % 3], 0.3, 0.7, 7, 13); }
  pop(b) { for (let n = 0; n < 16; n++) this.bit(b.x, b.y + 1.7, b.z, RAINBOW[n % 6], 0.26, 0.6, 5, 9); }
  block(k) { for (let n = 0; n < 26; n++) this.bit(k.x + Math.random() * 3 - 1.5, k.y + 0.5 + Math.random() * 1.6, k.z + Math.random() * 3 - 1.5, n % 2 ? '#fff' : this.color(k), 0.24, 0.6, 5, 10); }
  // Makes something the first time it is seen, moves it every frame, and removes it when the rules let go of it.
  each(list, make, move) { for (const o of list) { let v = this.live.get(o); if (!v) this.live.set(o, v = make(o)); v.seen = this.tick; move(o, v); } }
  update(dt, now) {
    const { I, race, bit } = this, t = now / 1000; this.tick = now;
    I.boxes.forEach((b, i) => { const s = b.off ? Math.max(1e-4, 1 - b.off * 4) : 1; this.boxes.setMatrixAt(i, M.compose(V.set(b.x, b.y + 1.75 + 0.2 * Math.sin(t * 3 + i), b.z), Q.setFromEuler(E.set(0.25, t * 1.8 + i * 0.5, 0.2)), S.setScalar(s))); }); this.boxes.instanceMatrix.needsUpdate = true;
    const n = Math.min(120, I.shots.length); for (let i = 0; i < n; i++) { const s = I.shots[i]; this.shots.setMatrixAt(i, M.makeTranslation(s.x, s.y, s.z)); this.shots.setColorAt(i, plain(this.color(s.k)).color); } this.shots.count = n; this.shots.instanceMatrix.needsUpdate = this.shots.instanceColor.needsUpdate = true;
    this.each(I.splats, p => { const m = this.mesh(splatG(this.color(p.k)), flatM()), a = race.place(p.k, -2), b = race.place(p.k, -6); m.rotation.order = 'YXZ'; m.rotation.set(-Math.atan2(a.y - b.y, 4), p.a, 0); m.position.set(p.x, p.y + UP + 0.09, p.z); for (let i = 0; i < 20; i++) bit(p.x, p.y + 0.6, p.z, this.color(p.k), 0.34, 0.6, 6, 9); return { m }; },
      (p, v) => { const s = Math.max(0.01, (1 + 0.25 * Math.exp(-p.t * 9) * Math.cos(p.t * 26) - Math.exp(-p.t * 16)) * (1 - sm(13, 14, p.t))); v.m.scale.set(s, 1, s); });
    this.each(I.rockets, r => { const m = this.mesh(rocketG(r.gold ? '#ffc21a' : this.color(r.k), r.gold)); m.rotation.order = 'YXZ'; m.scale.setScalar(r.gold ? 1.3 : 0.85); return { m }; }, (r, v) => {
      if (r.vx === undefined) return; const l = Math.hypot(r.vx, r.vy, r.vz) || 1, q = 1.7 * v.m.scale.x / l; v.m.position.set(r.x, r.y, r.z); v.m.rotation.set(-Math.atan2(r.vy, Math.hypot(r.vx, r.vz)), Math.atan2(r.vx, r.vz), 0);
      if (dt) for (let i = 0; i < 3; i++) bit(r.x - r.vx * (q + i / 3), r.y - r.vy * (q + i / 3), r.z - r.vz * (q + i / 3), i ? '#fff' : '#ffa21c', i ? 0.19 : 0.3, i ? 0.45 : 0.2, 0.6, 1); });
    this.each(I.cuts, c => this.cut(c), (c, v) => this.drawCut(c, v, t));
    for (const [c, v] of this.live) if (v.seen !== now) { if (v.fade) { if ((v.gone = (v.gone || 0) + dt) < 0.8) { c.back = true; v.fade(1 - v.gone / 0.8); continue; } v.drop(); } else v.m.removeFromParent(); this.live.delete(c); }
    this.clearing.step(dt); race.karts.forEach((k, i) => this.car(k, this.cars[i], this.per[i], dt, t));
    this.bangs = this.bangs.filter(b => { const u = (b.t += dt) / 0.5; if (b.o) b.m.position.set(b.o.x, b.o.y + 1.4, b.o.z); b.m.scale.setScalar(b.size * Math.min(1, 0.25 + u * 5)); b.m.material.opacity = 1 - sm(0.45, 1, u); b.m.material.rotation = 0.3 * u; if (u < 1) return true; b.m.removeFromParent(); b.m.material.dispose(); return false; });
  }
  // What hangs on one car: the gun, the grappling tape, stars when it is hit, and the rainbow at super speed
  car(k, m, v, dt, t) {
    const c = this.color(k), tilt = m.userData.tilt, fx = Math.sin(k.a), fz = Math.cos(k.a);
    if (k.gun > 0 && !v.gun) v.gun = this.mesh(gunG(c), mat, tilt); if (v.gun) { v.gun.visible = k.gun > 0; v.gun.position.set(0, 1.8, -0.2); v.gun.rotation.x = -0.12; v.gun.scale.setScalar(0.01 + 0.9 * sm(GUN, GUN - 0.2, k.gun) * sm(0, 0.2, k.gun)); }
    if (k.stun > 0 && !v.stars) v.stars = Array.from({ length: 5 }, () => this.mesh(starG(), plain('#ffd21a')));
    const u = STUN - k.stun, spin = k.stun > 0; if (spin) tilt.rotation.y += Math.PI * 4 * sm(0, 0.9, u); tilt.position.y = spin && u < 0.5 ? 1.1 * Math.sin(u * 2 * Math.PI) : 0;
    v.stars?.forEach((s, n) => { const a = t * 5 + n * 1.257; s.visible = spin; s.position.set(k.x + 1.5 * Math.cos(a), k.y + 2.9, k.z + 1.5 * Math.sin(a)); s.rotation.y = a; });
    if (k.shield && !v.bubble) v.bubble = [THREE.BackSide, THREE.FrontSide].map(side => this.mesh(bubbleG(), new THREE.MeshBasicMaterial({ color: side === THREE.BackSide ? '#fff' : c, side, transparent: true, opacity: 0.3, depthWrite: false }), tilt));
    v.bubble?.forEach((b, n) => { v.puff = clamp((v.puff || 0) + (k.shield ? 2.5 : -6) * dt, 0, 1); b.visible = v.puff > 0; const s = (sm(0, 1, v.puff) + 0.03 * Math.sin(t * 5)) * (n ? 1 : 1.05); b.position.y = 1; b.scale.set(2 * s, 1.75 * s, 2.75 * s); });
    if (k.hook && !v.hook) v.hook = { r: new Ribbon(tapeTex(), c, 7, this.group), m: this.mesh(hookG(c)) };
    if (v.hook) {
      const h = k.hook, { r, m: claw } = v.hook; claw.visible = !!h; if (!h) r.set([], 0); else {
        const o = h.to, a = { x: k.x + fx * 1.3, y: k.y + 1.5, z: k.z + fz * 1.3 }, b = { x: o.x - Math.sin(o.a) * 2.3, y: o.y + 1.25, z: o.z - Math.cos(o.a) * 2.3 }, out = clamp(h.t / 0.35, 0, 1), at = q => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q + 1.1 * Math.sin(q * Math.PI) * (1 - sm(0.35, 0.6, h.t)), z: a.z + (b.z - a.z) * q }), e = at(out);
        r.set(Array.from({ length: 13 }, (_, i) => at(out * i / 12)), 0.4, 0, 0, 4, 0.75); claw.position.set(e.x, e.y, e.z); claw.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), out < 1 ? h.t * 14 : 0.5); }
    }
    const fast = k.auto > 0; if (fast || v.trail.length) {
      v.rain ||= RAINBOW.map((q, i) => new Ribbon(wax(3 + i * 7, 6), q, 5, this.group)); if (dt) { if (fast) v.trail.push({ x: k.x - fx * 2.2, y: k.y + 0.3, z: k.z - fz * 2.2 }); if (!fast || v.trail.length > 45) v.trail.shift(); } v.rain.forEach((r, i) => r.set(v.trail, 0.23, (i - 2.5) * 0.42, 0.02, 7));
      if (fast && dt) for (let n = 0; n < 2; n++) { const s = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4), z = 8 + Math.random() * 16; this.bit(k.x + fx * z + fz * s, k.y + 0.6 + Math.random() * 4, k.z + fz * z - fx * s, '#fff', 0.13, 0.4, 0.3, 0.3); }
    }
    if (k.wet && dt && Math.abs(k.v) > 4) { const s = this.I.splats.find(p => (p.x - k.x) ** 2 + (p.z - k.z) ** 2 < p.r ** 2); if (s) this.bit(k.x + Math.random() * 2 - 1, k.y + 0.3, k.z + Math.random() * 2 - 1, this.color(s.k), 0.26, 0.6, 5, 6); }
  }
  // A crayon draws the shortcut: an edge in the car's color, a dark road and a dashed line
  cut(c) {
    const q = this.color(c.k), g = this.group, layers = [new Ribbon(wax(5, 10), q, 4, g), new Ribbon(wax(11, 4), '#4b5278', 5, g), new Ribbon(wax(23, 4), '#4b5278', 5, g)], dash = [], dm = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false }), dg = new THREE.PlaneGeometry(0.5, 3.2).rotateX(-H), pen = this.mesh(crayonG(q)); c.tip = 0; this.clearing.add(c);
    return { layers, dash, dm, dg, pen, fade: k => { for (const l of layers) l.m.material.opacity = k; dm.opacity = k; }, drop: () => { for (const l of layers) l.drop(); for (const d of dash) d.removeFromParent(); pen.removeFromParent(); dm.dispose(); dg.dispose(); } };
  }
  drawCut(c, v, t) {
    if (c.tip >= c.L) return; c.tip = Math.min(c.L, c.t * 95); const e = cutAt(c, c.tip), pts = [...c.pts.filter(p => p.l < c.tip), e]; v.layers.forEach((l, i) => l.set(pts, i ? 4.6 : 5.6, 0, UP + 0.04 + i * 0.03, i === 2 ? 13 : 9));
    while (v.dash.length < (c.tip - 3) / 7) { const l = v.dash.length * 7 + 3, a = cutAt(c, l), m = this.mesh(v.dg, v.dm); m.position.set(a.x, a.y + UP + 0.15, a.z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.atan2(cutAt(c, l + 2).y - a.y, 2), Math.atan2(a.tx, a.tz), 0); m.renderOrder = 6; v.dash.push(m); }
    const w = 3.6 * Math.sin(t * 26), a = Math.atan2(e.tx, e.tz); v.pen.visible = c.tip < c.L; v.pen.position.set(e.x - e.tz * w, e.y + 0.2, e.z + e.tx * w); v.pen.rotation.set(0.35, a, 0.35 + 0.1 * Math.sin(t * 26)); this.bit(v.pen.position.x, e.y + 0.4, v.pen.position.z, this.color(c.k), 0.3, 0.5, 3, 5);
  }
  dispose() { this.clearing.reset(); for (const v of this.live.values()) v.drop?.(); for (const m of [this.boxes, this.shots]) m.dispose(); this.shots.material.dispose(); for (const b of this.bangs) b.m.material.dispose(); for (const v of this.per) { v.hook?.r.drop(); v.rain?.forEach(r => r.drop()); v.bubble?.forEach(b => b.material.dispose()); } }
}
