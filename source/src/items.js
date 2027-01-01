// Mystery boxes and the abilities. Pure rules: no graphics, so it can be tested on its own.
import { padSpots } from './race.js';
import { WIDE } from './track.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t);
export const KINDS = ['splat', 'boost', 'shield', 'smoke', 'double', 'gun', 'homing', 'first', 'super', 'grow', 'portal']; // from weakest to strongest
export const ROLL = 1, GUN = 2.6, SUPER = 2.2, STUN = 1.1, SHIELD = 10, POUR = 2, PUFF = 5.6, JAM = 8, GROW = 6, FLAT = 2.2, DRAWN = 0.45, OPEN = 5; // seconds

const ANYTIME = ['splat', 'smoke', 'shield', 'homing', 'first']; // can be used even while spinning or at super speed
const FIRST = { splat: 39, boost: 30, shield: 13, smoke: 10, gun: 4, super: 4 }; // in percent
const CURVE = KINDS.filter(k => k !== 'double'), CROWD = [2.3, 0.5, 0.28]; // the double boost has its own curve, for cars stuck in the middle: how much, where (0 = first, 1 = last), and how widely spread
const BOOST = KINDS.indexOf('boost'), SMOKE = KINDS.indexOf('smoke');
// What a box holds. Splats and smoke are no use in last place, where nobody is behind. Cars further back get strong things more often, but anything else can still turn up.
// kinds: the abilities that take part.
const GUNS = [0, 0, 0, 0.25, 0.65, 0.85]; // how often the gun turns up with this many cars in the race, computer cars included, compared with six: never with two, rarely with three
export const LEARN = 2; // learning mode: how many times more often super speed turns up
export function draw(place, cars, rng, kinds = KINDS, learn = false) {
  const back = (place - 1) / Math.max(1, cars - 1), mid = 0.1 + 0.75 * back;
  const odds = KINDS.map(k => place === 1 ? FIRST[k] || 0 : k === 'double' ? CROWD[0] * Math.exp(-(((back - CROWD[1]) / CROWD[2]) ** 2)) : place === cars && (k === 'splat' || k === 'smoke') ? 0 : 0.1 + Math.exp(-((CURVE.indexOf(k) / (CURVE.length - 1) - mid) ** 2) / 0.18));
  odds[KINDS.indexOf('first')] = 0; KINDS.forEach((k, i) => { if (!kinds.includes(k)) odds[i] = 0; }); odds[KINDS.indexOf('gun')] *= GUNS[cars] ?? 1; if (!odds.some(o => o > 0)) { const any = GUNS[cars] === 0 && kinds.length > 1 ? kinds.filter(k => k !== 'gun') : kinds; return any[Math.floor(rng() * any.length)]; } // nothing picked suits this place, so any of them will do
  // the first place missile has its own rule, below
  if (place === 2 && odds[SMOKE] && odds[BOOST]) { const some = Math.min(odds[SMOKE], 0.04 * odds.reduce((a, b) => a + b)); odds[SMOKE] -= some; odds[BOOST] += some; } // in second place, 4 in 100 boxes hold a boost instead of smoke
  odds[SMOKE] *= 0.9; // a little rarer everywhere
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
// ---- Portals ----------------------------------------------------------------
// Two rings on the road. Driving into the back one puts a car out at the front one, and driving into the front one puts it out at the back one.
export const HOP = 168, RING = 4.7; // how far apart they are, which is 5 to 6 seconds of driving, and how wide the opening is to either side
// Finds a good place for both, starting "lead" ahead of s: fairly straight road, not under a bridge, and with nothing in the way. Returns null when there is none nearby.
export function findPortal(P, s, lead, hazards = [], taken = []) {
  const apart = (a, b) => Math.abs(((a - b) % P.len + P.len * 1.5) % P.len - P.len / 2);
  const cost = (s, size) => {
    const a = P.at(s - 10), b = P.at(s), c = P.at(s + 16), bend = 2 - (a.tx * b.tx + a.tz * b.tz) - (b.tx * c.tx + b.tz * c.tz); if (apart(s, 3) < 16 || taken.some(o => apart(s, o) < 12)) return 1e9;
    for (let i = 0; i < P.N; i += 2) if (P.h[i] - b.y > 1 && P.h[i] - b.y < 10 * size && apart(i * P.ds, s) > 20 && (P.x[i] - b.x) ** 2 + (P.z[i] - b.z) ** 2 < (P.wall[i] + RING * size) ** 2) return 1e9; // a road overhead
    return bend * 120 + hazards.filter(h => { const o = ((h.s - s) % P.len + P.len * 1.5) % P.len - P.len / 2; return o > -7 && o < 26; }).length * 30;
  };
  let best = null, low = 1e8;
  for (let o = 0; o < 64; o += 4) for (const far of [HOP, HOP - 4, HOP + 4]) {
    const at = s + lead + o, size = Math.min(P.wallAt(at), P.wallAt(at + far)) / WIDE, c = o * 0.5 + Math.abs(far - HOP) * 0.3; if (c >= low) continue;
    const all = c + cost(at, size) + cost(at + far, size); if (all < low) { low = all; best = { far, size, wide: RING * size, t: 0, life: DRAWN + OPEN, ends: [at, at + far].map(v => { const q = P.at(v); return { ...q, s: (v % P.len + P.len) % P.len, a: Math.atan2(q.tx, q.tz) }; }) }; }
  }
  return best;
}
// Moves a place from one ring to the other one, as if they were the two sides of one hole.
export function across(o, A, B, to = {}) { const r = B.a - A.a, c = Math.cos(r), s = Math.sin(r), x = o.x - A.x, z = o.z - A.z; to.x = B.x + x * c + z * s; to.y = o.y + B.y - A.y; to.z = B.z - x * s + z * c; return to; }

export class Items {
  constructor(race, kinds = KINDS) {
    this.race = race; this.kinds = kinds; this.boxes = kinds.length ? boxRows(race.path, race.hazards) : []; this.splats = []; this.smokes = []; this.shots = []; this.rockets = []; this.portals = []; this.gold = kinds.includes('first') ? goldTimes(race.rng) : [];
    for (const k of race.karts) Object.assign(k, { item: null, next: null, roll: 0, wait: 0, gun: 0, shot: 0, auto: 0, stun: 0, safe: 0, shield: 0, hop: 0, out: null, from: null, armed: 0, want: false, big: 0, grown: 0, flat: 0, smoky: false, jam: 0, pair: false, due: false });
  }
  // The closest car ahead that is still racing, and how far away it is along the track
  target(k) { let best = null; for (const o of this.race.karts) if (o !== k && !o.done && !o.heli && o.prog > k.prog && (!best || o.prog < best.prog)) best = o; return best; }
  leader(k) { let best = k; for (const o of this.race.karts) if (!o.done && !o.heli && o.prog > best.prog) best = o; return best === k ? null : best; }
  // What a car gets from a box. When a first place missile is due, the next car in the back half finds it.
  prize(k) {
    if (k.due) { k.due = false; return 'smoke'; } // a helicopter asked for it
    const R = this.race, n = R.karts.length; if (k.place > n / 2 && k.place > 1 && Math.max(...R.karts.map(o => o.prog)) / R.goal > this.gold[0]) { this.gold.shift(); return 'first'; }
    return draw(k.place, n, R.rng, this.kinds, k.learn);
  }
  // Uses what the car is holding. It always does something: a missile with nobody to chase just flies away.
  use(k) {
    const R = this.race, what = k.item, q = (u, d = 0) => R.place(k, u, d);
    if (what === 'splat') { const w = R.path.wallAt(k.prog - 4) - 4.2, p = q(-4, clamp(k.d, -Math.max(0, w), Math.max(0, w))); this.splats.push({ x: p.x, y: p.y, z: p.z, a: k.a, r: 4.4, k, s: k.prog - 4, t: 0 }); }
    else if (what === 'boost' || what === 'double') { const left = k.pair ? Math.min(k.boost, 1.5) : 0; R.push(k, 1.5, 1.4); k.boost = Math.max(k.boost, left + 1.5); k.pair = what === 'double'; } // the second one of a double boost adds its time to the first
    else if (what === 'shield') k.shield = SHIELD;
    else if (what === 'smoke') this.smokes.push({ k, t: 0, puffs: [], past: new Set() });
    else if (what === 'grow') k.big = GROW;
    else if (what === 'gun') { k.gun = GUN; k.shot = 0; }
    else if (what === 'homing' || what === 'first') { const to = what === 'first' ? this.leader(k) : this.target(k); this.rockets.push({ k, to, a: k.a, gold: what === 'first', x: k.x + Math.sin(k.a) * 2, y: k.y + 2.2, z: k.z + Math.cos(k.a) * 2, s: k.prog + 3, d: k.d, free: false, via: [], t: 0 }); }
    else if (what === 'super') { k.auto = SUPER; k.drift = 0; k.stun = 0; }
    else { const p = this.portal(k); if (p) { this.portals.push(p); k.armed = 0; } else { k.armed ||= 0.2; return R.emit('soon', k); } } // no good place for it yet: it opens at the next one
    k.item = what === 'double' ? 'boost' : null; k.want = false; if (k.pair && !k.human) k.wait = 1.6 + R.rng(); R.emit('use', k, { what });
  }
  portal(k) { const p = findPortal(this.race.path, k.prog, clamp(k.v * 1.5, 26, 62), this.race.hazards, this.portals.flatMap(p => p.ends.map(e => e.s))); if (p) p.k = k; return p; }
  // Would a computer car use its ability now?
  wants(k) {
    const o = this.target(k), gap = o ? o.prog - k.prog : 1e9;
    switch (k.item) {
      case 'splat': case 'smoke': return this.race.karts.some(q => q !== k && k.prog - q.prog > 5 && k.prog - q.prog < 32);
      case 'shield': return !k.shield; case 'gun': return gap < 36 && Math.abs(o.y - k.y) < 2;
      case 'homing': return gap > 8 && gap < 160; case 'first': return !!this.leader(k);
      case 'grow': return gap > 5 && gap < 60 && !k.mud; case 'portal': return k.prog > 30; default: return !k.mud && Math.abs(k.steer) < 0.5;
    }
  }
  stun(k, why = '') { if (k.safe > 0 || k.auto > 0 || k.done || k.heli) return false; if (k.shield) return this.block(k); Object.assign(k, { stun: STUN, safe: STUN + 1.5, gun: 0, boost: 0, drift: 0, charge: 0 }); k.why = why; this.race.emit('stun', k, { why }); return true; }
  // A shield lasts ten seconds, or until it takes one hit. The car drives on as if nothing happened.
  block(k) { k.shield = 0; k.safe = 1.5; this.race.emit('block', k); return false; }
  // Takes away what a car is holding, or is about to hold.
  lose(k) { if (k.item || k.next || k.gun) this.race.emit('lost', k, { what: k.gun ? 'gun' : k.item || k.next }); k.item = k.next = null; k.armed = k.gun = k.jam = 0; k.want = k.pair = false; }
  // A big car drives over another one: it is flat and slow for a moment and loses its ability.
  squash(k, o) { if (o.safe > 0 || o.auto > 0 || o.big > 0 || o.done) return false; if (o.shield) return this.block(o); this.lose(o); Object.assign(o, { flat: FLAT, safe: FLAT + 1.5, boost: 0, drift: 0, charge: 0 }); this.race.emit('flat', o, { by: k }); return true; }
  // Smoke pours out behind a car for a while, and every puff hangs over the road for a few seconds.
  smoke(c, dt) {
    const R = this.race, k = c.k; c.t += dt; for (const p of c.puffs) p.t += dt; c.puffs = c.puffs.filter(p => p.t < PUFF); const last = c.last;
    if (c.t < POUR && !k.done) { const wall = R.path.wallAt(k.prog - 3), w = wall * 0.7, m = clamp(k.d, w - wall, wall - w), p = R.place(k, -3, m); if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 3.4) c.puffs.push(c.last = { x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz, w, t: 0, d: k.d - m }); }
    for (const o of R.karts) if (o !== k && !o.done && !o.heli && !(o.smoky && c.past.has(o)) && c.puffs.some(p => { const x = o.x - p.x, z = o.z - p.z; return p.t > 0.12 && p.t < PUFF - 0.6 && Math.abs(o.y - p.y) < 3 && Math.abs(x * p.tx + z * p.tz) < 3.2 && Math.abs(z * p.tx - x * p.tz) < p.w; })) {
      o.smoky = true; if (c.past.has(o)) continue; const safe = o.shield > 0 || o.auto > 0; if (!safe && !o.item && !o.next) continue; c.past.add(o); if (o.auto > 0) continue; if (safe) this.block(o); else { o.jam = JAM; o.want = false; R.emit('jam', o); } // what a car has with it in the smoke is locked for a while, also when it was picked up in there. Each cloud does this only once to each car
    }
    return c.t < POUR || c.puffs.length > 0;
  }
  // Everything one car does with its ability, before it steers. press = the ability button was just pushed.
  before(k, press, dt) {
    for (const n of ['wait', 'gun', 'auto', 'stun', 'safe', 'shield', 'big', 'flat', 'jam', 'hop']) k[n] = Math.max(0, k[n] - dt);
    k.grown = clamp(k.grown + (k.big > 0 ? dt : -dt) / 0.4, 0, 1);
    if (k.done) { k.item = k.next = null; k.gun = k.armed = k.shield = k.big = k.jam = 0; return; }
    if (k.next && (k.roll -= dt) <= 0) { k.item = k.next; k.next = null; k.pair = false; k.wait = this.race.hard ? 0.3 + this.race.rng() : 1 + this.race.rng() * 4; this.race.emit('item', k); }
    if (k.armed > 0 && !k.jam && (k.armed -= dt) <= 0) { k.armed = 0.2; if (!k.stun && !k.auto) this.use(k); }
    // A press always counts. Things that need a car under control wait for the end of a spin or of super speed, the rest go off right away.
    if (press && k.jam && k.item) this.race.emit('jammed', k); k.want = k.human && !!k.item && this.race.go && !k.jam && (k.want || press); const free = !k.stun && !k.auto;
    if (k.item && !k.armed && !k.jam && this.race.go && (k.human ? k.want && (free || ANYTIME.includes(k.item)) : free && !k.wait)) { if (k.human || this.wants(k)) this.use(k); if (!k.human && !k.pair) k.wait = 0.5; }
    if (k.gun > 0 && (k.shot -= dt) <= 0) { k.shot = 0.11; const s = Math.sin(k.a), c = Math.cos(k.a), e = this.shots.length % 2 ? 0.33 : -0.33; this.shots.push({ k, x: k.x + s * 3 + c * e, y: k.y + 1.5, z: k.z + c * 3 - s * e, a: k.a, t: 0 }); this.race.emit('shot', k); }
  }
  splatted(k) {
    const p = k.auto > 0 || k.learn ? null : this.splats.find(p => !p.past?.has(k) && (p.k !== k || p.t > 1.5) && Math.abs(p.y - k.y) < 2.5 && (p.x - k.x) ** 2 + (p.z - k.z) ** 2 < p.r ** 2);
    if (p && k.shield) { (p.past ||= new Set()).add(k); return this.block(k); } return !!p;
  }
  // Has this car driven through a ring since the last step? Rings work from both sides. They are harmless to players in learning mode, except for the one that takes them ahead.
  through(k) {
    const was = k.from; k.from = { x: k.x, z: k.z }; if (!was || k.done) return;
    for (const p of this.portals) for (const i of [0, 1]) {
      const A = p.ends[i], B = p.ends[1 - i], side = q => (q.x - A.x) * A.tx + (q.z - A.z) * A.tz, a = side(was), b = side(k); if ((k.hop > 0 && k.out === p) || p.t < DRAWN || p.t > p.life || (a < 0) === (b < 0) || Math.abs(k.y - A.y) > 3 || (k.learn && (i || b < 0))) continue;
      const u = a / (a - b), d = (was.z + (k.z - was.z) * u - A.z) * A.tx - (was.x + (k.x - was.x) * u - A.x) * A.tz; if (Math.abs(d) > p.wide || Math.abs(a) > 9) continue;
      return this.jump(k, p, A, B, i ? -p.far : p.far);
    }
  }
  jump(k, p, A, B, far) {
    const P = this.race.path, r = B.a - A.a, at = k.prog;
    for (const o of this.rockets) if (o.to === k) { if (o.free) { o.free = false; o.d = k.d; o.s = at - o.via.reduce((n, v) => n + v[1], 0) - Math.hypot(o.x - k.x, o.z - k.z); } o.via.push([at - o.via.reduce((n, v) => n + v[1], 0), far]); } // a rocket follows its car through the ring
    across(k, A, B, k); k.a += r; k.m += r; k.px = k.pz = k.draft = 0; k.prog += far; k.i = ((Math.round(k.prog / P.ds) % P.N) + P.N) % P.N; this.race.locate(k); k.y = P.at(k.prog).y;
    k.hop = 0.6; k.out = p; k.from = { x: k.x, z: k.z }; this.race.emit('hop', k, { portal: p, A, B, back: far < 0 });
  }
  // Everything that moves by itself, once per step
  step(dt) {
    const R = this.race, live = R.karts.filter(k => !k.done && !k.heli);
    for (const b of this.boxes) {
      if (b.off > 0) { b.off = Math.max(0, b.off - dt); continue; }
      const k = live.find(k => Math.abs(k.y - b.y) < 2.5 && (k.x - b.x) ** 2 + (k.z - b.z) ** 2 < 5); if (!k) continue;
      b.off = 1.5; R.emit('pop', k, { box: b }); if (!k.item && !k.next) { k.next = this.prize(k); k.roll = ROLL; k.jam = 0; } // only what was in the smoke is locked, not what comes after
    }
    this.splats = this.splats.filter(p => (p.t += dt) < 14);
    for (const k of R.karts) k.smoky = false; this.smokes = this.smokes.filter(c => this.smoke(c, dt));
    this.shots = this.shots.filter(s => {
      s.x += Math.sin(s.a) * 82 * dt; s.z += Math.cos(s.a) * 82 * dt; s.t += dt; s.y += clamp(this.level(s) + 1.2 - s.y, -20 * dt, 20 * dt);
      const o = live.find(o => o !== s.k && Math.abs(o.y + 1 - s.y) < 2.5 && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 3.6); if (o) { const hurt = this.stun(o); R.emit('hit', s.k, { x: s.x, y: s.y, z: s.z, small: true, hurt }); } return !o && s.t < 0.75;
    });
    this.rockets = this.rockets.filter(r => this.fly(r, dt));
    for (const p of this.portals) p.t += dt; for (const k of R.karts) if (!k.heli) this.through(k);
    this.portals = this.portals.filter(p => p.t < p.life || R.karts.some(k => k.hop > 0.1 && k.out === p)); // it waits for a car that is just coming out
  }
  level(s) { const P = this.race.path, k = s.k; const i = Math.round(((k.prog % P.len + P.len) % P.len + s.t * 60) / P.ds); let b = 1e9, y = k.y; for (let o = -24; o <= 24; o += 2) { const j = ((i + o) % P.N + P.N) % P.N, q = (P.x[j] - s.x) ** 2 + (P.z[j] - s.z) ** 2; if (q < b) { b = q; y = P.h[j]; } } return y; }
  // Rockets follow the road until they are close, then go straight for the car. The gold one flies over everyone and turns round in front of the leader.
  fly(r, dt) {
    if (!r.to) { // nobody to chase: straight ahead, up into the sky and gone
      r.t += dt; const v = (r.gold ? 92 : 74) * dt; r.vx = Math.sin(r.a) * v; r.vz = Math.cos(r.a) * v; r.vy = v * Math.min(0.8, r.t * 0.7); r.x += r.vx; r.y += r.vy; r.z += r.vz; return r.t < 2.6;
    }
    const R = this.race, o = r.to; r.t += dt; const gap = o.prog - r.s - r.via.reduce((n, v) => n + v[1], 0);
    if (!r.warned && gap < 70) { r.warned = true; R.emit('warn', o, { gold: r.gold }); }
    let x, y, z;
    if (!r.free) {
      r.s += (r.gold ? 92 : 74) * dt; r.d += (o.d - r.d) * Math.min(1, dt * 3); let hop = false; while (r.via.length && r.s >= r.via[0][0]) { r.s += r.via.shift()[1]; hop = true; } const p = R.path.at(r.s, clamp(r.d, -6, 6)); if (hop) { r.x = p.x - p.tx; r.y = p.y + 1.8; r.z = p.z - p.tz; } x = p.x; z = p.z; y = p.y + (r.gold ? 2 + 4.4 * ease(clamp(r.t / 0.5, 0, 1)) : 1.8);
      if (!r.via.length && (r.gold ? gap < -24 : gap < 16)) r.free = true;
    } else {
      const dx = o.x - r.x, dy = o.y + 1.1 - r.y, dz = o.z - r.z, l = Math.hypot(dx, dy, dz), v = Math.min(l, (r.gold ? 60 : 74) * dt);
      if (l < 2.2 || r.t > 9) { const hurt = l < 2.2 && this.stun(o); if (hurt && r.gold) this.lose(o); // the gold one also takes away what the car was holding
        R.emit('hit', r.k, { x: r.x, y: r.y, z: r.z, o, hurt }); return false; } x = r.x + dx / l * v; y = r.y + dy / l * v; z = r.z + dz / l * v;
    }
    r.vx = x - r.x; r.vy = y - r.y; r.vz = z - r.z; r.x = x; r.y = y; r.z = z; if (o.done) { R.emit('hit', r.k, { x, y, z, o }); return false; } return true;
  }
}
