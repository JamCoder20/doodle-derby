// Pure race rules: no graphics, so it can be tested on its own.
import { Items } from './items.js';
import { across, heading, swim, TAIL } from './hazards.js';
import { takeOff, hover, land, fall } from './heli.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const TOP = 30;
export const DRAFT = 1; // seconds behind another car for a draft boost
export const YELLOW = 0.6, GREEN = 1.2; // seconds of drifting for the small and the big boost
// How a drift feels. grip: how fast a sliding car goes where its nose points. slip: how far sideways it can get. back: how fast grip returns after.
const SLIDE = { grip: 2.35, slip: 0.95, back: 4 };
// Hard computer cars: a higher top speed, less waiting for players when they lead, more catching up when they trail, start boosts, drafting, and quick use of abilities.
const HARD = { skill: 0.96, lead: 30, soft: 170, least: -0.12, most: 0.11 };
export const PAD = 2.65, WIDER = 1.4; // how close to a speed arrow counts, and how much bigger the arrows are in learning mode
const BIG = 1.3; // how much faster a big car is
const HELP = 0.3; // learning mode: how much of the steering the road does for you
const TURN = 2.25, SIDE = 1.5; // how close to the rail the middle of a car can get

// Speed arrows go where the road stays fairly straight for a while.
export function padSpots(P) {
  const pads = [];
  for (let s = 45, side = 1; s < P.len - 45; s += 6) {
    const a = P.at(s), b = P.at(s + 22), c = P.at(s + 44), last = pads[pads.length - 1];
    if (last && s - last.s < 150) continue;
    if (a.tx * b.tx + a.tz * b.tz > 0.95 && a.tx * c.tx + a.tz * c.tz > 0.86) { const d = side * 2.8; side = -side; pads.push({ ...P.at(s, d), s, d }); }
  }
  return pads;
}
// How far a car is from a jellyfish, squared. It lies across the road, with its tendrils behind it.
const apart = (h, k) => { const x = k.x - h.x, z = k.z - h.z, back = Math.max(0, Math.min(TAIL, h.head * (x * h.tz - z * h.tx))); return (x - h.head * back * h.tz) ** 2 + (z + h.head * back * h.tx) ** 2; };
export class Race {
  constructor(track, racers, rng = Math.random, hazards = [], abilities = false, hard = false) { // abilities: true for all of them, or a list
    this.hard = hard;
    this.hazards = hazards; this.jellies = hazards.filter(h => h.kind === 'jelly'); this.clock = 0; // the clock also runs before Go
    const P = this.path = track.path; this.rng = rng; this.laps = track.laps; this.goal = this.laps * P.len;
    this.t = 0; this.go = false; this.over = false; this.finished = 0; this.humanDoneAt = 0; this.events = [];
    this.pads = padSpots(P);
    this.karts = racers.map((r, i) => {
      const s = -5 - i * 4.5, d = i % 2 ? 3.1 : -3.1, p = P.at(s, d);
      return { ...r, id: i, x: p.x, z: p.z, y: p.y, a: Math.atan2(p.tx, p.tz), m: Math.atan2(p.tx, p.tz), grip: 12, draft: 0, tow: false, drift: 0, charge: 0, chain: 0, pow: 1, wall: 0, mud: false, prick: 0, v: 0, px: 0, pz: 0, steer: 0,
        i: ((Math.round(s / P.ds) % P.N) + P.N) % P.N, prog: s, d, place: i + 1, boost: 0, wrong: 0, done: 0, lane: d / 5, laneT: 0, skill: (hard ? HARD.skill : 0.93) + 0.05 * rng() };
    });
    this.gap = 64 / Math.max(2, racers.filter(r => !r.human).length - 1); // computer cars spread out over this much road each
    this.karts.filter(k => !k.human).forEach((k, i) => { k.slot = i; });
    this.bombs = []; this.ground = () => 0; // how high the land is at a spot
    this.rank(); this.items = new Items(this, abilities === true ? undefined : abilities || []);
  }
  emit(type, k, extra) { this.events.push({ type, k, ...extra }); }
  // Finds where a car is on the road by looking only near where it just was, so bridges never confuse it.
  locate(k) {
    const P = this.path; let best = 1e9, bi = k.i;
    for (let o = -6; o <= 6; o++) { const j = (k.i + o + P.N) % P.N, q = (k.x - P.x[j]) ** 2 + (k.z - P.z[j]) ** 2; if (q < best) { best = q; bi = j; } }
    k.i = bi;
    const dx = k.x - P.x[bi], dz = k.z - P.z[bi], s = bi * P.ds + dx * P.tx[bi] + dz * P.tz[bi];
    let ds = (s - k.prog) % P.len; if (ds > P.len / 2) ds -= P.len; if (ds < -P.len / 2) ds += P.len;
    k.prog += ds; k.d = -dx * P.tz[bi] + dz * P.tx[bi];
  }
  // The spot "u" ahead of a car (or behind it), "d" to the right
  place(k, u, d = 0) { return this.path.at(k.prog + u, d); }
  // How far the road bends just ahead, in radians. Right is positive.
  bend(k) { const p = this.place(k, 3), q = this.place(k, 27); return -wrap(Math.atan2(q.tx, q.tz) - Math.atan2(p.tx, p.tz)); }
  // What a computer car does with its drift button and its steering during a drift.
  wantDrift(k) { const b = this.bend(k); return k.drift ? b * k.drift > 0.22 : Math.abs(b) > 0.75 && b * k.steer > 0; }
  slide(k, lane) { const p = this.place(k, 6 + Math.abs(k.v) * 0.2, lane); return clamp((clamp(-wrap(Math.atan2(p.x - k.x, p.z - k.z) - k.m) * 2.8, -1.3, 1.3) - 0.8 * k.drift) / 0.5, -1, 1); }
  // A boost that starts while another is still going builds on it, so good drivers get faster and faster.
  push(k, time, pow) { k.chain = k.boost > 0 ? Math.min(4, k.chain + 1) : 1; k.pow = Math.max(k.boost > 0 ? k.pow : 1, pow + 0.05 * (k.chain - 1)); k.boost = Math.max(k.boost, time); }
  launch(k) { this.push(k, 1.4, 1.3); this.emit('boost', k, { big: true }); } // the reward for hitting the gas on 2
  // Drafting: stay right behind another car for a moment and the calm air behind it pulls you along.
  tow(k, dt) {
    const s = Math.sin(k.m), c = Math.cos(k.m); let near = false;
    if (k.v > 17 && !k.boost && !k.drift) for (const o of this.karts) {
      if (o === k || o.heli || o.v < 14 || Math.abs(o.y - k.y) > 2.5) continue;
      const dx = o.x - k.x, dz = o.z - k.z, ahead = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
      if (ahead > 2.2 && ahead < 19.5 && side < 1.8 + ahead * 0.08 && Math.cos(o.m - k.m) > 0.75) { near = true; break; }
    }
    k.draft = near ? k.draft + dt : Math.max(0, k.draft - dt * 1.2); k.tow = near;
    if (k.draft >= DRAFT) { k.draft = 0; this.push(k, 1.9, 1.4); this.emit('draft', k); }
  }
  // Steering that follows the road at sideways position "lane". Computer cars use it, and a little of it helps in learning mode.
  follow(k, lane) { const p = this.place(k, 6 + Math.abs(k.v) * 0.2, lane); return clamp(-wrap(Math.atan2(p.x - k.x, p.z - k.z) - k.a) * 2.8, -1, 1); }
  // Learning mode: a gentle pull along the road and away from the rails. It gives way when the player steers the other way, and never presses the gas.
  help(k, steer) {
    if (k.drift || k.v < 4) return steer; const lim = Math.max(0, this.path.wallAt(k.prog) - SIDE - 2), h = this.follow(k, clamp(k.d, -lim, lim));
    return clamp(steer + HELP * h * (steer * h < 0 ? 1 - Math.abs(steer) : 1), -1, 1);
  }
  // Computer cars pick a side and go around mud and cacti. They drive into a portal that takes them ahead, and around one that puts them back, if they see it in time.
  dodge(k, lane) {
    if (k.learn) return lane; // they drive right through
    const L = this.path.len;
    const asleep = (h, i) => h.rest > 0 || (!k.human && (k.id * 5 + i * 3 + Math.floor(k.prog / L) * 7) % (this.hard ? 12 : 7) === 0); // now and then a computer car doesn't see a jellyfish
    const near = this.hazards.filter((h, i) => h.kind !== 'jelly' || !asleep(h, i)).map(h => [(((h.s - k.prog + 6) % L) + L) % L, h]).filter(q => q[0] < 54).sort((a, b) => b[0] - a[0]); // the closest one has the last word
    for (const [q, h] of near) {
      const jelly = h.kind === 'jelly', then = this.clock + Math.max(0, q - 6) / Math.max(14, k.v), room = h.r + 2.4 + (jelly ? TAIL / 2 : 0), d = jelly ? across(h, then) - heading(h, then) * TAIL / 2 : h.d; if (Math.abs(lane - d) >= room) continue; // where a jellyfish will be by then
      const side = Math.sign(lane - d) || -Math.sign(d) || 1, lim = this.path.wallAt(h.s) - SIDE - 0.3; lane = d + side * room; if (Math.abs(lane) > lim) lane = d - side * room;
    }
    for (const p of this.items?.portals || []) for (const [i, e] of p.ends.entries()) {
      const o = ((e.s - k.prog) % L + L) % L; if (o > 54) continue; p.asleep ||= new Map(); if (!p.asleep.has(k)) p.asleep.set(k, !k.human && this.rng() < (this.hard ? 0.15 : 0.35)); if (p.asleep.get(k) && p.k !== k) continue;
      const room = p.wide + 1.5, lim = this.path.wallAt(e.s) - SIDE - 0.3; if (!i) lane = clamp(lane, -p.wide * 0.4, p.wide * 0.4); else if (Math.abs(lane) < room) lane = (Math.sign(lane) || 1) * Math.min(room, lim);
    }
    return lane;
  }
  // A cactus stops the car gently and lets it slip around the side, without throwing it back.
  prickly(k, dt) {
    k.prick = Math.max(0, k.prick - dt);
    for (const h of this.hazards) {
      if (h.kind !== 'cactus' || Math.abs(h.y - k.y) > 2.5) continue;
      let nx = k.x - h.x, nz = k.z - h.z, q = Math.hypot(nx, nz); const R = h.r + 1.15; if (q >= R) continue;
      if (q < 1e-3) { nx = -Math.sin(k.m); nz = -Math.cos(k.m); } else { nx /= q; nz /= q; }
      const P = this.path, into = -(Math.sin(k.m) * nx + Math.cos(k.m) * nz) * k.v, off = k.d - h.d, side = Math.abs(off) > 0.25 ? Math.sign(off) : -Math.sign(h.d) || 1;
      k.x = h.x + nx * R - P.tz[k.i] * side * 6 * dt; k.z = h.z + nz * R + P.tx[k.i] * side * 6 * dt;
      if (into > 0) { if (k.prick <= 0) { const v = Math.abs(k.v); k.v *= Math.max(0.4, 1 - 0.7 * into / v); if (into > 5) this.emit('prick', k); k.boost = 0; } k.prick = 0.25; }
    }
  }
  // Touching a jellyfish is the same as being hit by a missile: a shield stops it, and super speed goes through.
  shock(k) {
    for (const h of this.jellies) if (!(h.rest > 0) && Math.abs(h.y - k.y) < 2.5 && apart(h, k) < (h.r + 1.15 + 1.3 * (k.grown || 0)) ** 2) { const had = k.shield > 0; if (this.items.stun(k, 'zap') || had) { h.rest = 4; this.emit('zap', k, { h, hurt: !had }); } }
  }
  rank() { [...this.karts].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || !!a.heli - !!b.heli || b.prog - a.prog).forEach((k, i) => { k.place = i + 1; }); }
  step(dt, inputs) {
    if (this.go) { if (!this.t && this.hard) for (const k of this.karts) if (!k.human && this.rng() < 0.6) this.launch(k); this.t += dt; }
    this.clock += dt; for (const h of this.jellies) { h.rest = Math.max(0, h.rest - dt); swim(this.path, h, this.clock); }
    const T = this.path, humans = this.karts.filter(k => k.human), lead = Math.max(...this.karts.filter((k, _, all) => !k.heli || all.every(o => o.heli)).map(k => k.prog));
    const live = humans.filter(k => !k.done && !k.heli), ref = live.length ? live.reduce((a, k) => a + k.prog, 0) / live.length : lead;
    for (const k of this.karts) {
      if (k.boost > 0) k.boost = Math.max(0, k.boost - dt * (k.drift ? 0.5 : 1)); k.wall = Math.max(0, k.wall - dt);
      const inp = k.human && !k.done ? inputs[k.id] : null; if (inp?.fly && this.go) k.heli ? land(this, k) : takeOff(this, k);
      if (k.heli) { this.items.before(k, false, dt); hover(this, k, inp, dt); continue; }
      const on = this.place(k, 0), road = Math.atan2(on.tx, on.tz), I = this.items; I?.before(k, !!inp?.use, dt);
      let steer, gas, brake = 0, drift, max = TOP;
      if (inp) {
        gas = inp.gas; brake = inp.brake; if (brake > 0.3) gas = 0; steer = k.learn ? this.help(k, inp.steer) : inp.steer; drift = !!inp.drift && (!!k.drift || Math.abs(inp.steer) > 0.35);
        max *= 1 + clamp((lead - k.prog) / 500, 0, 0.1); // cars that are behind go a touch faster
      } else {
        gas = 1; if ((k.laneT -= dt) < 0) { k.laneT = 1.5 + this.rng() * 2.5; k.lane = this.rng() * 2 - 1; } const lane = k.lane * (Math.min(T.wallAt(k.prog), T.wallAt(k.prog + 14)) - SIDE - 1.6), way = this.dodge(k, k.gun > 0 || k.big > 0 ? I.target(k)?.d ?? lane : lane);
        drift = this.wantDrift(k); steer = k.drift ? this.slide(k, way) : this.follow(k, way); max *= k.human ? 0.8 : k.skill * (0.98 + (this.hard ? clamp((ref + HARD.lead - this.gap * k.slot - k.prog) / HARD.soft, HARD.least, HARD.most) : clamp((ref + 12 - this.gap * k.slot - k.prog) / 130, -0.42, 0.1)));
      }
      if (!k.drift) max *= 1 - 0.14 * Math.abs(k.steer); if (k.boost > 0) max *= k.pow; if (k.wall > 0) max *= 0.85; if (k.prick > 0) max *= 0.4;
      if (k.big > 0) max *= BIG; if (k.flat > 0) max *= 0.6; if (k.smoky && !inp) max *= 0.6; // people can't see in smoke, computer cars slow down instead
      if (k.auto > 0) { max = k.auto > 0.35 ? 64 : 42; gas = 1; brake = 0; drift = false; } if (k.stun > 0) { gas = brake = steer = 0; drift = false; k.v *= Math.exp(-4.5 * dt); }
      const wet = !!I?.splatted(k); if (wet && !k.wet && Math.abs(k.v) > 6) this.emit('splat', k); k.wet = wet; if (wet) max *= 0.5;
      const mud = !k.auto && !k.learn && this.hazards.some(h => h.kind === 'mud' && Math.abs(h.y - k.y) < 2.5 && (h.x - k.x) ** 2 + (h.z - k.z) ** 2 < (h.r + 0.3) ** 2); if (mud && !k.mud && Math.abs(k.v) > 6) this.emit('mud', k); k.mud = mud; if (mud) max *= 0.4;
      if (!this.go) gas = brake = 0;
      if (brake > 0.3) k.v = Math.max(-9, k.v - (k.v > 0 ? 38 : 12) * dt);
      else if (k.v > max) k.v = Math.max(max, k.v - (mud || wet || k.v > 46 ? 70 : 26) * dt);
      else if (gas > 0) k.v = Math.min(max, k.v + (k.auto > 0 ? 120 : k.boost > 0 || k.big > 0 ? 45 : 18) * gas * (k.v < 0 ? 2.5 : 1.15 - 0.75 * k.v / max) * dt);
      else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 9 * dt);
      k.steer += (steer - k.steer) * Math.min(1, dt * 8);
      // Drift: hold the button and steer to start. The tail swings out, steering in tightens it and steering out widens it.
      if (!k.drift && drift && Math.abs(steer) > 0.35 && k.v > 13) { k.drift = Math.sign(steer); k.charge = 0; this.emit('drift', k); }
      else if (k.drift && (!drift || k.v < 9 || brake > 0.3)) {
        k.drift = 0; const c = k.charge; k.charge = 0;
        if (c >= YELLOW && k.v >= 9 && brake <= 0.3) { this.push(k, c >= GREEN ? 1.3 : 0.75, c >= GREEN ? 1.3 : 1.2); this.emit('boost', k, { big: c >= GREEN }); }
      }
      if (k.drift && k.wall <= 0) { const c = k.charge; k.charge += dt; if ((c < YELLOW && k.charge >= YELLOW) || (c < GREEN && k.charge >= GREEN)) this.emit('spark', k); }
      k.a -= (k.drift ? 0.8 * k.drift + 0.5 * k.steer : k.steer) * TURN * clamp(Math.abs(k.v) / 9, 0, 1) * Math.sign(k.v || 1) * dt;
      if (!inp) { const q = wrap(k.a - road), lim = k.drift ? 1.2 : 0.8; if (Math.abs(q) > lim) k.a -= (q - Math.sign(q) * lim) * Math.min(1, dt * 9); }
      // The car travels toward where its nose points: right away with full grip, late while sliding.
      const ice = k.ice = !!T.ice?.[k.i] && !k.learn && !(k.auto > 0), grip = ice ? k.drift ? 1.5 : 2.1 : k.drift ? SLIDE.grip : 12, lim = SLIDE.slip; // cars slide on ice, except in learning mode
      k.grip += (grip - k.grip) * Math.min(1, dt * (grip < k.grip ? 12 : SLIDE.back));
      const slip = clamp(wrap(k.a - k.m), -lim, lim); k.m = k.v < 3 ? k.a : k.a - slip * Math.exp(-k.grip * dt);
      if (k.auto > 0) { // super speed: the car follows the road by itself
        const lane = clamp(this.dodge(k, k.d), -T.wallAt(k.prog) + 2.5, T.wallAt(k.prog) - 2.5), p = this.place(k, k.v * dt, k.d + clamp(lane - k.d, -9 * dt, 9 * dt)); k.m = Math.atan2(p.tx, p.tz); k.a += wrap(k.m - k.a) * Math.min(1, 14 * dt); k.x = p.x; k.z = p.z; // the nose swings round, it doesn't snap
      } else { k.x += (Math.sin(k.m) * k.v + k.px) * dt; k.z += (Math.cos(k.m) * k.v + k.pz) * dt; }
      const f = Math.exp(-5 * dt); k.px *= f; k.pz *= f;
      if (this.hazards.length && !k.auto && !k.learn) this.prickly(k, dt);
      this.locate(k);
      const LIM = T.wallAt(k.prog) - SIDE - 1.3 * (k.grown || 0);
      if (Math.abs(k.d) > LIM) {
        const s = Math.sign(k.d), i = k.i, over = Math.abs(k.d) - LIM, nx = -T.tz[i] * s, nz = T.tx[i] * s;
        k.x -= nx * over; k.z -= nz * over; k.d = LIM * s;
        const into = (Math.sin(k.m) * nx + Math.cos(k.m) * nz) * k.v;
        if (into > 0) { // no bounce: the car slides along the rail and its nose eases round to follow the road
          const along = Math.cos(wrap(k.m - road)) >= -0.5 ? road : road + Math.PI;
          if (k.wall <= 0) { k.v *= Math.max(0.7, Math.cos(wrap(along - k.m))); if (into > 9) this.emit('bump', k); }
          k.wall = 0.15; k.m = along; k.a += wrap(along - k.a) * (1 - Math.exp(-5 * dt));
        }
      }
      if ((inp || (this.hard && !k.done)) && this.go) this.tow(k, dt); else k.draft = 0;
      k.y = T.at(k.prog).y; // cars always stay on the road
      if (this.go && !k.learn) this.shock(k);
      // Facing backwards for a while: set the car down facing the right way.
      if (inp && this.go && Math.abs(wrap(k.a - road)) > 1.9 && k.v > -1) {
        if ((k.wrong += dt) > 2.5) { k.wrong = 0; k.a = k.m = road; k.drift = 0; k.v = 0; const p = this.place(k, 0); k.x = p.x; k.z = p.z; this.locate(k); this.emit('rescue', k); }
      } else k.wrong = 0;
      k.padT = Math.max(0, (k.padT || 0) - dt);
      if (!k.done && !(k.padT > 0)) for (const p of this.pads) if (Math.abs(p.y - k.y) < 2.5 && (p.x - k.x) ** 2 + (p.z - k.z) ** 2 < (k.learn ? PAD * WIDER : PAD) ** 2) { this.push(k, 0.9, 1.36); k.padT = 0.6; this.emit('pad', k); }
    }
    // In a photo finish the car that is further over the line wins.
    for (const k of this.karts.filter(k => !k.done && k.prog >= this.goal).sort((a, b) => b.prog - a.prog)) { k.done = ++this.finished; k.time = this.t; this.emit('finish', k); if (k.human && !this.humanDoneAt) this.humanDoneAt = this.t; }
    this.items.step(dt); fall(this, dt); this.bumpKarts(); this.rank();
    if (this.go && !this.over && (humans.every(k => k.done) || (this.humanDoneAt && this.t - this.humanDoneAt > 45))) {
      this.over = true; const late = this.karts.filter(k => !k.done).sort((a, b) => !!a.heli - !!b.heli || b.prog - a.prog); for (const k of late) if (k.heli) land(this, k, true);
      late.forEach(k => { k.done = ++this.finished; });
      this.rank(); this.emit('over', null);
    }
  }
  bumpKarts() {
    const K = this.karts;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j]; if (a.heli || b.heli || Math.abs(a.y - b.y) > 2) continue;
      let dx = b.x - a.x, dz = b.z - a.z; const q = Math.hypot(dx, dz), A = a.big > 0, B = b.big > 0, near = A || B ? 4.4 : 2.6; if (q > near) continue;
      if (A !== B) { const [k, o] = A ? [a, b] : [b, a]; if (o.flat > 0 || o.auto > 0 || this.items.squash(k, o)) continue; } // a big car rolls right over
      if (q < 1e-4) { dx = 1; dz = 0; } else { dx /= q; dz /= q; }
      // a big car and one at super speed can't be pushed, so the other one moves out of its way
      const o = near - q, m = a.auto > 0 || (A && !B) ? 0 : b.auto > 0 || (B && !A) ? 1 : 0.5; a.x -= dx * o * m; a.z -= dz * o * m; b.x += dx * o * (1 - m); b.z += dz * o * (1 - m);
      a.px -= dx * 6 * m; a.pz -= dz * 6 * m; b.px += dx * 6 * (1 - m); b.pz += dz * 6 * (1 - m); this.emit('nudge', a);
    }
  }
}
