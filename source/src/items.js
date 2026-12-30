// Mystery boxes and the abilities. Pure rules: no graphics, so it can be tested on its own.
import { padSpots } from './race.js';
import { PAGE, SCALE } from './track.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t);
export const KINDS = ['splat', 'boost', 'shield', 'smoke', 'gun', 'homing', 'first', 'super', 'grow', 'shortcut']; // from weakest to strongest
export const ROLL = 1, GUN = 2.6, SUPER = 2.2, STUN = 1.1, SHIELD = 10, POUR = 2.4, PUFF = 5.6, GROW = 6, FLAT = 2.2, CUT = 4.4; // seconds, and half the width of a shortcut

const ANYTIME = ['splat', 'smoke', 'shield', 'homing', 'first']; // can be used even while spinning or at super speed
const FIRST = { splat: 39, boost: 30, shield: 13, smoke: 10, gun: 4, super: 4 }; // in percent
const BOOST = KINDS.indexOf('boost'), SMOKE = KINDS.indexOf('smoke');
// What a box holds. Splats and smoke are no use in last place, where nobody is behind. Cars further back get strong things more often, but anything else can still turn up.
// kinds: the abilities that take part.
export const LEARN = 2; // learning mode: how many times more often super speed turns up
export function draw(place, cars, rng, kinds = KINDS, learn = false) {
  const mid = 0.1 + 0.75 * (place - 1) / Math.max(1, cars - 1);
  const odds = KINDS.map((k, i) => place === 1 ? FIRST[k] || 0 : place === cars && (k === 'splat' || k === 'smoke') ? 0 : 0.1 + Math.exp(-((i / (KINDS.length - 1) - mid) ** 2) / 0.18));
  odds[KINDS.indexOf('first')] = 0; KINDS.forEach((k, i) => { if (!kinds.includes(k)) odds[i] = 0; }); if (!odds.some(o => o > 0)) return kinds[Math.floor(rng() * kinds.length)]; // nothing picked suits this place, so any of them will do
  // the first place missile has its own rule, below
  if (place === 2 && odds[SMOKE] && odds[BOOST]) { const some = Math.min(odds[SMOKE], 0.04 * odds.reduce((a, b) => a + b)); odds[SMOKE] -= some; odds[BOOST] += some; } // in second place, 4 in 100 boxes hold a boost instead of smoke
  if (learn) odds[KINDS.indexOf('super')] *= LEARN;
  let r = rng() * odds.reduce((a, b) => a + b); return KINDS[odds.findIndex(o => (r -= o) < 0)] || 'boost';
}
// First place missiles are rare: usually one or two in a whole race, sometimes none or three. Each turns up at its own surprise moment, told as a part of the race.
export function goldTimes(rng) { const r = rng(), n = r < 0.1 ? 0 : r < 0.5 ? 1 : r < 0.9 ? 2 : 3; return Array.from({ length: n }, () => 0.06 + 0.74 * rng()).sort((a, b) => a - b); }
// Rows of four boxes, or three in the narrow mine, spread round the track on fairly straight road, clear of mud, cacti and speed arrows.
export function boxRows(P, hazards) {
  const n = clamp(Math.round(P.len / 260), 2, 6), pads = padSpots(P), rows = [];
  const good = s => { const a = P.at(s - 12), b = P.at(s + 12); return s > 60 && s < P.len - 30 && a.tx * b.tx + a.tz * b.tz > 0.93 && !hazards.some(h => Math.abs(h.s - s) < 14) && !pads.some(p => Math.abs(p.s - s) < 9); };
  for (let j = 0; j < n; j++) for (let o = 0; o < 96; o += 6) { const s = [o, -o].map(q => (j + 0.5) / n * P.len + q).find(good); if (s && !rows.some(r => Math.abs(r - s) < 60)) { rows.push(s); break; } }
  return rows.flatMap(s => (P.mine?.[Math.round(s / P.ds) % P.N] > 0.5 ? [-1, 0, 1] : [-1, -1 / 3, 1 / 3, 1]).map(d => ({ ...P.at(s, d * (P.wallAt(s) - 3.4)), s, off: 0 })));
}
// A new road straight across a bend, starting a little way ahead of s. Returns null when there is no bend worth cutting.
export function findCut(P, s) {
  const tries = [], X = PAGE.x * SCALE - 8, Z = PAGE.z * SCALE - 8, gate = P.at(3), D = Math.min(480, P.len * 0.48);
  for (let s0 = s + 14; s0 < s + 80; s0 += 8) for (let far = 80; far < D; far += 12) {
    const A = P.at(s0), B = P.at(s0 + far), x = B.x - A.x, z = B.z - A.z, c = Math.hypot(x, z); if (c < 30 || far - c < 32) continue;
    if ((A.tx * x + A.tz * z) / c > 0.3 && (B.tx * x + B.tz * z) / c > 0.3 && Math.abs(B.y - A.y) < c * 0.16) tries.push([Math.min(far - c, 190) - (s0 - s) * 0.7, s0, far, A, B, c]);
  }
  tries.sort((a, b) => b[0] - a[0]);
  next: for (const [, s0, far, A, B, c] of tries.slice(0, 160)) {
    const h = c * 0.38, n = Math.ceil(c / 1.5), pts = []; let L = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, f = (p, q, r, e) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * e;
      const p = { x: f(A.x, A.x + A.tx * h, B.x - B.tx * h, B.x), z: f(A.z, A.z + A.tz * h, B.z - B.tz * h, B.z), y: A.y + (B.y - A.y) * ease(t) }, q = pts[i - 1];
      if (Math.abs(p.x) > X || Math.abs(p.z) > Z || Math.hypot(p.x - gate.x, p.z - gate.z) < 20) continue next;
      if (q) { L += Math.hypot(p.x - q.x, p.z - q.z); q.a = Math.atan2(p.x - q.x, p.z - q.z); if (i > 1 && Math.abs(wrap(q.a - pts[i - 2].a)) > 1.5 / 14) continue next; }
      p.l = L; pts.push(p);
    }
    if (far - L < 28 || far - L > 220) continue; if (P.land && !drape(P, pts, A, B)) continue; pts[n].a = pts[n - 1].a; // worth it, but never half the track
    // Roads that it meets on the way are either level with it or high above or below.
    for (let i = 0; i < P.N; i += 2) { const o = ((i * P.ds - s0) % P.len + P.len) % P.len; if (o < 40 || Math.abs(o - far) < 40 || o > P.len - 40) continue; for (let k = 0; k <= n; k += 4) { const d = Math.abs(P.h[i] - pts[k].y); if (d > 1 && d < 6 && (P.x[i] - pts[k].x) ** 2 + (P.z[i] - pts[k].z) ** 2 < (P.wall[i] + CUT + 1) ** 2) continue next; } }
    return { s0: (s0 % P.len + P.len) % P.len, far, L, pts, t: 0, life: 5 + L / 24 };
  }
  return null;
}
// In the hills a shortcut runs over the ground, and climbs gently where a hill is steep. It goes straight through a mountain, which is hollow. False when the way is too steep.
function drape(P, pts, A, B) {
  const n = pts.length - 1, up = A.y - P.land(A.x, A.z), to = B.y - P.land(B.x, B.z), y = pts.map((p, i) => { const e = ease(i / n), q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)], l = Math.hypot(q.x - o.x, q.z - o.z) || 1, sx = -(q.z - o.z) / l * CUT, sz = (q.x - o.x) / l * CUT; return Math.max(P.land(p.x, p.z) + up * (1 - e) + to * e, i > 4 && i < n - 4 ? Math.max(P.land(p.x + sx, p.z + sz), P.land(p.x - sx, p.z - sz)) + 0.1 : -99); }), was = y.slice();
  for (let i = 1; i <= n; i++) y[i] = Math.max(y[i], y[i - 1] - 0.45 * (pts[i].l - pts[i - 1].l)); for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - 0.45 * (pts[i + 1].l - pts[i].l));
  if (up < 0 || to < 0 || y[0] > A.y + 0.3 || y[n] > B.y + 0.3 || y.some((v, i) => v > was[i] + 9)) return false; pts.forEach((p, i) => { p.y = y[i]; }); pts[0].y = A.y; pts[n].y = B.y; return true;
}
// Place on a shortcut: l along it, d to the right.
export function cutAt(c, l, d = 0) {
  const f = clamp(l / c.L, 0, 1) * (c.pts.length - 1); let i = Math.min(c.pts.length - 2, Math.floor(f)); while (i > 0 && c.pts[i].l > l) i--; while (i < c.pts.length - 2 && c.pts[i + 1].l < l) i++;
  const p = c.pts[i], q = c.pts[i + 1], u = clamp((l - p.l) / (q.l - p.l), 0, 1), tx = Math.sin(p.a), tz = Math.cos(p.a);
  return { x: p.x + (q.x - p.x) * u - tz * d, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u + tx * d, tx, tz };
}
const along = (c, l) => l + (c.far - c.L) * ease(clamp((l / c.L - 0.3) / 0.55, 0, 1)); // how far round the track that counts as

export class Items {
  constructor(race, kinds = KINDS) {
    this.race = race; this.kinds = kinds; this.boxes = boxRows(race.path, race.hazards); this.splats = []; this.smokes = []; this.shots = []; this.rockets = []; this.cuts = []; this.gold = kinds.includes('first') ? goldTimes(race.rng) : [];
    for (const k of race.karts) Object.assign(k, { item: null, next: null, roll: 0, wait: 0, gun: 0, shot: 0, auto: 0, stun: 0, safe: 0, shield: 0, plan: null, armed: 0, want: false, big: 0, grown: 0, flat: 0, smoky: false });
  }
  // The closest car ahead that is still racing, and how far away it is along the track
  target(k) { let best = null; for (const o of this.race.karts) if (o !== k && !o.done && o.prog > k.prog && (!best || o.prog < best.prog)) best = o; return best; }
  leader(k) { let best = k; for (const o of this.race.karts) if (!o.done && o.prog > best.prog) best = o; return best === k ? null : best; }
  // What a car gets from a box. When a first place missile is due, the next car in the back half finds it.
  prize(k) {
    const R = this.race, n = R.karts.length; if (k.place > n / 2 && k.place > 1 && Math.max(...R.karts.map(o => o.prog)) / R.goal > this.gold[0]) { this.gold.shift(); return 'first'; }
    return draw(k.place, n, R.rng, this.kinds, k.learn);
  }
  // Uses what the car is holding. It always does something: a missile with nobody to chase just flies away.
  use(k) {
    const R = this.race, what = k.item, q = (u, d = 0) => R.place(k, u, d);
    if (what === 'splat') { const p = q(-4, k.d); this.splats.push({ x: p.x, y: p.y, z: p.z, a: k.a, r: 3.6, k, t: 0 }); }
    else if (what === 'boost') R.push(k, 1.5, 1.4);
    else if (what === 'shield') k.shield = SHIELD;
    else if (what === 'smoke') this.smokes.push({ k, t: 0, puffs: [], past: new Set() });
    else if (what === 'grow') k.big = GROW;
    else if (what === 'gun') { k.gun = GUN; k.shot = 0; }
    else if (what === 'homing' || what === 'first') { const to = what === 'first' ? this.leader(k) : this.target(k); this.rockets.push({ k, to, a: k.a, gold: what === 'first', x: k.x + Math.sin(k.a) * 2, y: k.y + 2.2, z: k.z + Math.cos(k.a) * 2, s: k.prog + 3, d: k.d, free: !!k.cut, t: 0 }); }
    else if (what === 'super') { k.auto = SUPER; k.drift = 0; k.stun = 0; if (!k.cut) k.plan = null; } // it steers along the road, not toward a shortcut it hasn't reached
    else { const c = k.cut ? null : findCut(R.path, k.prog); if (c) { c.k = k; this.cuts.push(c); k.plan = c; k.armed = 0; } else { k.armed ||= 0.2; return R.emit('soon', k); } } // no good bend yet: it starts at the next one
    k.item = null; R.emit('use', k, { what });
  }
  // Would a computer car use its ability now?
  wants(k) {
    const o = this.target(k), gap = o ? o.prog - k.prog : 1e9;
    switch (k.item) {
      case 'splat': case 'smoke': return this.race.karts.some(q => q !== k && k.prog - q.prog > 5 && k.prog - q.prog < 32);
      case 'shield': return !k.shield; case 'gun': return gap < 36 && Math.abs(o.y - k.y) < 2;
      case 'homing': return gap > 8 && gap < 160; case 'first': return !!this.leader(k);
      case 'grow': return gap > 5 && gap < 60 && !k.mud; case 'shortcut': return k.prog > 30; default: return !k.mud && Math.abs(k.steer) < 0.5;
    }
  }
  stun(k) { if (k.safe > 0 || k.auto > 0 || k.done) return false; if (k.shield) return this.block(k); Object.assign(k, { stun: STUN, safe: STUN + 1.5, gun: 0, boost: 0, drift: 0, charge: 0 }); this.race.emit('stun', k); return true; }
  // A shield lasts ten seconds, or until it takes one hit. The car drives on as if nothing happened.
  block(k) { k.shield = 0; k.safe = 1.5; this.race.emit('block', k); return false; }
  // Takes away what a car is holding, or is about to hold.
  lose(k) { if (k.item || k.next || k.gun) this.race.emit('lost', k, { what: k.gun ? 'gun' : k.item || k.next }); k.item = k.next = null; k.armed = k.gun = 0; k.want = false; }
  // A big car drives over another one: it is flat and slow for a moment and loses its ability.
  squash(k, o) { if (o.safe > 0 || o.auto > 0 || o.big > 0 || o.done) return false; if (o.shield) return this.block(o); this.lose(o); Object.assign(o, { flat: FLAT, safe: FLAT + 1.5, boost: 0, drift: 0, charge: 0 }); this.race.emit('flat', o, { by: k }); return true; }
  // Smoke pours out behind a car for a while, and every puff hangs over the road for a few seconds.
  smoke(c, dt) {
    const R = this.race, k = c.k; c.t += dt; for (const p of c.puffs) p.t += dt; c.puffs = c.puffs.filter(p => p.t < PUFF); const last = c.last;
    if (c.t < POUR && !k.done) { const p = R.place(k, -3); if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 3.4) c.puffs.push(c.last = { x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz, w: k.cut ? CUT : R.path.wallAt(k.prog - 3), t: 0, d: k.d }); }
    for (const o of R.karts) if (o !== k && !o.done && !(o.smoky && c.past.has(o)) && c.puffs.some(p => { const x = o.x - p.x, z = o.z - p.z; return p.t > 0.12 && p.t < PUFF - 0.6 && Math.abs(o.y - p.y) < 3 && Math.abs(x * p.tx + z * p.tz) < 3.2 && Math.abs(z * p.tx - x * p.tz) < p.w; })) {
      o.smoky = true; if (c.past.has(o)) continue; c.past.add(o); if (o.auto > 0) continue; if (o.shield) this.block(o); else this.lose(o); // each cloud does this only once to each car
    }
    return c.t < POUR || c.puffs.length > 0;
  }
  // Everything one car does with its ability, before it steers. press = the ability button was just pushed.
  before(k, press, dt) {
    for (const n of ['wait', 'gun', 'auto', 'stun', 'safe', 'shield', 'big', 'flat']) k[n] = Math.max(0, k[n] - dt);
    k.grown = clamp(k.grown + (k.big > 0 ? dt : -dt) / 0.4, 0, 1);
    if (k.done) { k.item = k.next = null; k.gun = k.armed = k.shield = k.big = 0; return; }
    if (k.next && (k.roll -= dt) <= 0) { k.item = k.next; k.next = null; k.wait = this.race.hard ? 0.3 + this.race.rng() : 1 + this.race.rng() * 4; this.race.emit('item', k); }
    if (k.plan && (k.plan.gone || (!k.cut && ((k.prog - k.plan.s0) % this.race.path.len + this.race.path.len) % this.race.path.len > 60 && k.plan.t > 6))) k.plan = null;
    if (k.armed > 0 && (k.armed -= dt) <= 0) { k.armed = 0.2; const c = !k.cut && !k.stun && !k.auto && findCut(this.race.path, k.prog); if (c) this.use(k); }
    // A press always counts. Things that need a car under control wait for the end of a spin or of super speed, the rest go off right away.
    k.want = k.human && !!k.item && this.race.go && (k.want || press); const free = !k.stun && !k.auto;
    if (k.item && !k.armed && this.race.go && (k.human ? k.want && (free || ANYTIME.includes(k.item)) : free && !k.wait)) { if (k.human || this.wants(k)) this.use(k); if (!k.human) k.wait = 0.5; }
    if (k.gun > 0 && (k.shot -= dt) <= 0) { k.shot = 0.11; const s = Math.sin(k.a), c = Math.cos(k.a), e = this.shots.length % 2 ? 0.33 : -0.33; this.shots.push({ k, x: k.x + s * 3 + c * e, y: k.y + 1.5, z: k.z + c * 3 - s * e, a: k.a, t: 0 }); this.race.emit('shot', k); }
  }
  splatted(k) {
    const p = k.auto > 0 || k.learn ? null : this.splats.find(p => !p.past?.has(k) && (p.k !== k || p.t > 1.5) && Math.abs(p.y - k.y) < 2.5 && (p.x - k.x) ** 2 + (p.z - k.z) ** 2 < p.r ** 2);
    if (p && k.shield) { (p.past ||= new Set()).add(k); return this.block(k); } return !!p;
  }
  // Can this car turn off onto a shortcut here? Only where the shortcut leaves the road.
  enter(k) {
    const P = this.race.path;
    for (const c of this.cuts) {
      const o = ((k.prog - c.s0 + 5) % P.len + P.len) % P.len - 5; if (c.t > c.life || o > 70) continue;
      const p = this.near(c, k, clamp(o, 0, c.L)); k.l = p.l; if (p.l > c.L * 0.7 || Math.abs(p.l - o) > 25 || Math.abs(p.d) > CUT || Math.cos(p.a - k.m) < 0.4) continue;
      k.cut = c; k.base = k.prog - o; this.hold(k); return !!k.cut;
    }
    return false;
  }
  near(c, k, l) { let b = 1e9, n = 0; const g = l / c.L * (c.pts.length - 1); for (let i = Math.max(0, Math.floor(g) - 24); i < Math.min(c.pts.length, g + 24); i++) { const p = c.pts[i], q = (p.x - k.x) ** 2 + (p.z - k.z) ** 2; if (q < b) { b = q; n = i; } } const p = c.pts[n], dx = k.x - p.x, dz = k.z - p.z; return { l: p.l + dx * Math.sin(p.a) + dz * Math.cos(p.a), d: -dx * Math.cos(p.a) + dz * Math.sin(p.a), a: p.a }; }
  // Keeps a car on the shortcut, and hands it back to the road at either end.
  hold(k) {
    const P = this.race.path, c = k.cut, p = this.near(c, k, k.l), leave = s => { k.cut = k.plan = null; k.prog = s; k.i = ((Math.round(s / P.ds) % P.N) + P.N) % P.N; this.race.locate(k); };
    k.l = p.l; k.d = p.d; if (k.l >= c.L) return leave(k.base + c.far + k.l - c.L); if (k.l < 0) return leave(k.base + k.l);
    if (Math.abs(k.d) > CUT) {
      if (k.l < 60) { const s = c.s0 + k.l, r = P.at(s), e = Math.abs(-(k.x - r.x) * r.tz + (k.z - r.z) * r.tx); if (e < P.wallAt(s) - 2 && Math.abs((k.x - r.x) * r.tx + (k.z - r.z) * r.tz) < 5) return leave(k.base + k.l); } // still beside the road: drive back onto it
      const s = Math.sign(k.d), over = Math.abs(k.d) - CUT, to = Math.cos(k.m - p.a) >= -0.5 ? p.a : p.a + Math.PI; k.x += Math.cos(p.a) * over * s; k.z -= Math.sin(p.a) * over * s; k.d = CUT * s;
      if (Math.sin(wrap(p.a - k.m)) * s > 0) { k.a += wrap(to - k.a) * 0.12; k.m = to; k.v *= 0.985; }
    }
    k.prog = k.base + along(c, k.l); k.i = ((Math.round(k.prog / P.ds) % P.N) + P.N) % P.N;
  }
  // Everything that moves by itself, once per step
  step(dt) {
    const R = this.race, live = R.karts.filter(k => !k.done);
    for (const b of this.boxes) {
      if (b.off > 0) { b.off = Math.max(0, b.off - dt); continue; }
      const k = live.find(k => Math.abs(k.y - b.y) < 2.5 && (k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 5); if (!k) continue;
      b.off = 1.5; R.emit('pop', k, { box: b }); if (!k.item && !k.next) { k.next = this.prize(k); k.roll = ROLL; }
    }
    this.splats = this.splats.filter(p => (p.t += dt) < 14);
    for (const k of R.karts) k.smoky = false; this.smokes = this.smokes.filter(c => this.smoke(c, dt));
    this.shots = this.shots.filter(s => {
      s.x += Math.sin(s.a) * 82 * dt; s.z += Math.cos(s.a) * 82 * dt; s.t += dt; s.y += clamp(this.level(s) + 1.2 - s.y, -20 * dt, 20 * dt);
      const o = live.find(o => o !== s.k && Math.abs(o.y + 1 - s.y) < 2.5 && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 3.6); if (o) { const hurt = this.stun(o); R.emit('hit', s.k, { x: s.x, y: s.y, z: s.z, small: true, hurt }); } return !o && s.t < 0.75;
    });
    this.rockets = this.rockets.filter(r => this.fly(r, dt));
    for (const c of this.cuts) { c.t += dt; if (c.t > c.life && !R.karts.some(k => k.cut === c)) c.gone = true; } this.cuts = this.cuts.filter(c => !c.gone);
  }
  level(s) { const P = this.race.path, k = s.k; if (k.cut) return k.y; const i = Math.round(((k.prog % P.len + P.len) % P.len + s.t * 60) / P.ds); let b = 1e9, y = k.y; for (let o = -24; o <= 24; o += 2) { const j = ((i + o) % P.N + P.N) % P.N, q = (P.x[j] - s.x) ** 2 + (P.z[j] - s.z) ** 2; if (q < b) { b = q; y = P.h[j]; } } return y; }
  // Rockets follow the road until they are close, then go straight for the car. The gold one flies over everyone and turns round in front of the leader.
  fly(r, dt) {
    if (!r.to) { // nobody to chase: straight ahead, up into the sky and gone
      r.t += dt; const v = (r.gold ? 92 : 74) * dt; r.vx = Math.sin(r.a) * v; r.vz = Math.cos(r.a) * v; r.vy = v * Math.min(0.8, r.t * 0.7); r.x += r.vx; r.y += r.vy; r.z += r.vz; return r.t < 2.6;
    }
    const R = this.race, o = r.to; r.t += dt; const gap = o.prog - r.s;
    if (!r.warned && gap < 70) { r.warned = true; R.emit('warn', o, { gold: r.gold }); }
    let x, y, z;
    if (!r.free) {
      r.s += (r.gold ? 92 : 74) * dt; r.d += (o.d - r.d) * Math.min(1, dt * 3); const p = R.path.at(r.s, clamp(r.d, -6, 6)); x = p.x; z = p.z; y = p.y + (r.gold ? 2 + 4.4 * ease(clamp(r.t / 0.5, 0, 1)) : 1.8);
      if (r.gold ? o.prog + 24 - r.s < 0 : gap < 16) r.free = true;
    } else {
      const dx = o.x - r.x, dy = o.y + 1.1 - r.y, dz = o.z - r.z, l = Math.hypot(dx, dy, dz), v = Math.min(l, (r.gold ? 60 : 74) * dt);
      if (l < 2.2 || r.t > 9) { const hurt = l < 2.2 && this.stun(o); if (hurt && r.gold) this.lose(o); // the gold one also takes away what the car was holding
        R.emit('hit', r.k, { x: r.x, y: r.y, z: r.z, o, hurt }); return false; } x = r.x + dx / l * v; y = r.y + dy / l * v; z = r.z + dz / l * v;
    }
    r.vx = x - r.x; r.vy = y - r.y; r.vz = z - r.z; r.x = x; r.y = y; r.z = z; if (o.done) { R.emit('hit', r.k, { x, y, z, o }); return false; } return true;
  }
}
