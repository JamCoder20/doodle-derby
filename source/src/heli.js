// The secret helicopter. Pure rules: no graphics, so it can be tested on its own.
// While someone flies, their own race stands still: laps don't count, and they are last until they land.
import { PAGE, SCALE } from './track.js';
import { TOP } from './race.js';
import { GROW } from './items.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const BLAST = 14; // how far a bomb reaches
const LOW = 4, HIGH = 80, START = 22, TURN = 2.25, WAIT = 0.3; // lowest and highest it flies, where it goes at first, how it turns, seconds between bombs
const GAP = 1.5, SOFT = 0.5, GENTLE = 0.4; // the least room under it, how far its skids can sink into a roof, and the steepest ground that lifts it
// The closest bit of road, and the height of whatever is below a spot: a bridge, the land or the water. Roads under water don't count.
export function below(R, x, z, y = 1e9) {
  const P = R.path; let i = 0, b = 1e9, top = R.ground(x, z);
  for (let j = 0; j < P.N; j++) { const q = (P.x[j] - x) ** 2 + (P.z[j] - z) ** 2; if (q < b) { b = q; i = j; } if (P.h[j] > top && P.h[j] < y + 1 && q < (P.wall[j] + 1) ** 2) top = P.h[j]; }
  return { i, y: top };
}
export function takeOff(R, k) {
  const top = Math.max(below(R, k.x, k.z).y, k.y); // in a tunnel or under a bridge it starts on top
  Object.assign(k, { heli: true, y: top > k.y + 1 ? top + GAP : k.y, high: top + START, base: top, side: 0, sideT: 0, cool: 0, lock: false, vx: 0, vz: 0, drift: 0, charge: 0, boost: 0, draft: 0, tow: false, wall: 0, wet: false, mud: false, ice: false, wrong: 0, px: 0, pz: 0, gun: 0, auto: 0, stun: 0, big: 0, flat: 0, armed: 0, shield: 0, want: false, pair: false, smoky: false });
  for (const r of R.items.rockets) if (r.to === k) { r.to = null; r.t = 0; r.a = r.vx || r.vz ? Math.atan2(r.vx, r.vz) : r.a; } // missiles lose their target and fly off
  R.emit('takeoff', k);
}
// Moves it along. When something is in the way it glides around the side at full speed, and its nose slowly follows. Walls are solid: only its rotor, tail and skids can clip into them.
const turnBy = Array.from({ length: 20 }, (_, i) => (i + 1) * 0.15);
function fly(R, k, dt, way = k.v < 0 ? k.a + Math.PI : k.a) {
  const X = PAGE.x * SCALE, Z = PAGE.z * SCALE, l = Math.abs(k.v) * dt; if (l < 1e-6) return; k.x = clamp(k.x, -X, X); k.z = clamp(k.z, -Z, Z);
  const free = (a, far) => { for (const u of far) { const x = k.x + Math.sin(a) * u, z = k.z + Math.cos(a) * u; if (Math.abs(x) > X || Math.abs(z) > Z || below(R, x, z).y > k.y + SOFT) return false; } return true; };
  const pick = far => { if (free(way, far)) return 0; for (const o of turnBy) for (const side of [k.side || (k.steer > 0 ? -1 : 1), -(k.side || (k.steer > 0 ? -1 : 1))]) if (free(way + o * side, far)) return o * side; return null; };
  const off = pick([l, 3, 6, 9]) ?? pick([l, 3, 6]) ?? pick([l, 3]) ?? pick([l]); k.sideT = Math.max(0, (k.sideT || 0) - dt); // look ahead, so that it bends around things early
  if (off) { if (!k.side && Math.abs(off) > 0.8 && l > 9 * dt) R.emit('brush', k); k.side = Math.sign(off); k.sideT = 0.35; k.a += off * Math.min(1, 1.8 * dt); } else if (!k.sideT) k.side = 0;
  if (off === null) { k.v *= Math.exp(-8 * dt); return; }
  const a = way + off, m = k.v < 0 ? a + Math.PI : a; k.x += Math.sin(a) * l; k.z += Math.cos(a) * l; k.m += Math.atan2(Math.sin(m - k.m), Math.cos(m - k.m)) * Math.min(1, 14 * dt);
}
// The car in first place, not counting anyone who has finished or is flying.
const first = (R, k) => R.karts.filter(o => o !== k && !o.done && !o.heli).sort((a, b) => b.prog - a.prog)[0];
// Locked on: it flies along right above whoever is in first place, and heads for the new one when that changes. It still has to get around things, and the player still picks the height.
function track(R, k, o, dt) {
  const dx = o.x - k.x, dz = o.z - k.z, so = Math.sin(o.m), co = Math.cos(o.m); let vx = so * o.v + dx * 1.5, vz = co * o.v + dz * 1.5; const l = Math.hypot(vx, vz), f = l > 2 * TOP ? 2 * TOP / l : 1, q = Math.min(1, dt * 6);
  k.vx += (vx * f - k.vx) * q; k.vz += (vz * f - k.vz) * q;
  const a = k.a, turn = clamp(wrap(Math.atan2(so * 12 + dx, co * 12 + dz) - a) * 5, -3, 3); k.v = Math.hypot(k.vx, k.vz); k.m = k.v > 0.01 ? Math.atan2(k.vx, k.vz) : a; fly(R, k, dt, k.m);
  k.vx = Math.sin(k.m) * k.v; k.vz = Math.cos(k.m) * k.v; k.a = k.m = a + turn * dt; k.steer += (clamp(-turn / TURN, -1, 1) - k.steer) * Math.min(1, dt * 8); // the nose follows the car, also while it drops back a little
  k.v = k.vx * Math.sin(k.a) + k.vz * Math.cos(k.a);
}
// The other two tricks: the next ability everyone else gets is smoke, and the last two cars grow.
function tricks(R, k, inp) {
  if (inp?.cloud) { for (const o of R.karts) if (o === k) continue; else if (o.next) o.next = 'smoke'; else o.due = true; R.emit('cloud', k); }
  if (inp?.giant) { const last = R.karts.filter(o => !o.done && !o.heli).sort((a, b) => a.prog - b.prog).slice(0, 2); for (const o of last) { o.big = GROW; R.emit('use', o, { what: 'grow' }); } if (last.length) R.emit('giant', k); }
}
// Steers like a car, twice as fast, and goes up and down. It follows gentle ground, but buildings, mountains and bridges are in its way until it is high enough.
export function hover(R, k, inp, dt) {
  const { gas = 0, brake = 0, steer = 0, lift = 0, use = false } = inp || {}, max = 2 * TOP * (1 - 0.14 * Math.abs(k.steer));
  tricks(R, k, inp); if (inp?.lock) { k.lock = !k.lock && !!first(R, k); k.vx = Math.sin(k.m) * k.v; k.vz = Math.cos(k.m) * k.v; R.emit('lock', k, { on: k.lock }); }
  const o = k.lock ? first(R, k) : null; k.lock = !!o; k.prey = o;
  if (o) track(R, k, o, dt); else {
  if (brake > 0.3) k.v = Math.max(-18, k.v - (k.v > 0 ? 76 : 24) * dt);
  else if (k.v > max) k.v = Math.max(max, k.v - 52 * dt);
  else if (gas > 0) k.v = Math.min(max, k.v + 36 * gas * (k.v < 0 ? 2.5 : 1.15 - 0.75 * k.v / max) * dt);
  else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 18 * dt);
  k.steer += (steer - k.steer) * Math.min(1, dt * 8);
  k.a -= k.steer * TURN * clamp(Math.abs(k.v) / 9, 0.5, 1) * (k.v < -1 ? -1 : 1) * dt;
  fly(R, k, dt); if (Math.abs(k.v) < 1) k.m = k.a;
  }
  const s = Math.sin(k.a), c = Math.cos(k.a);
  const here = below(R, k.x, k.z), way = k.v < 0 ? -1 : 1; k.i = here.i; k.floor = here.y;
  if (here.y - k.base < GENTLE * Math.abs(k.v) * dt + 0.02 || k.y > here.y + LOW) k.base = here.y; // the ground it follows. It brushes over the edge of a roof without being lifted
  let slope = k.base; for (let u = 3; u < 13; u += 3) { const y = below(R, k.x + s * way * u, k.z + c * way * u).y; if (y - slope > 1.2) break; slope = Math.max(slope, y); } // gentle ground ahead, but not a wall
  if (lift < 0) k.high = Math.max(k.high + lift * 24 * dt, Math.min(k.high, here.y + LOW)); else if (lift > 0) k.high = Math.min(HIGH, Math.max(k.high, k.y) + lift * 24 * dt);
  let y = k.y + clamp((Math.max(k.high, slope + LOW) - k.y) * 5, -32, 70) * dt; if (y < k.y && k.y >= here.y + GAP) y = Math.max(y, here.y + GAP); else if (y < k.y) y = Math.max(y, Math.min(k.y, here.y - SOFT));
  k.y = y;
  k.cool = Math.max(0, k.cool - dt); if (use && !k.cool) { k.cool = WAIT; R.bombs.push({ k, x: k.x, y: k.y - 1, z: k.z, vx: o ? k.vx : Math.sin(k.m) * k.v * 0.7, vz: o ? k.vz : Math.cos(k.m) * k.v * 0.7, vy: -18, t: 0 }); R.emit('drop', k); } // a bomb keeps part of the speed, about as much as a car has. Locked on, it keeps all of it and comes down right on the car
}
// Back to being a car, right behind the one in first place. home: back to where it took off.
export function land(R, k, home = false) {
  const P = R.path, o = home ? null : first(R, k); let s = k.prog, d = 0;
  if (o) {
    const room = (s, d) => { const p = P.at(s, d); return R.karts.every(q => q === k || q.heli || Math.abs(q.y - p.y) > 3 || (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > 16) && R.hazards.every(h => (h.x - p.x) ** 2 + (h.z - p.z) ** 2 > (h.r + 2) ** 2); };
    find: for (const back of [8, 11, 14, 17, 20, 24]) for (const side of [o.d, 0, 3.2, -3.2]) { const lim = P.wallAt(o.prog - back) - 2.5; s = o.prog - back; d = clamp(side, -lim, lim); if (room(s, d)) break find; }
  }
  const p = P.at(s, d), a = Math.atan2(p.tx, p.tz);
  Object.assign(k, { heli: false, lock: false, x: p.x, y: p.y, z: p.z, a, m: a, prog: s, d, i: ((Math.round(s / P.ds) % P.N) + P.N) % P.N, v: o ? clamp(o.v, 8, TOP) : 0, steer: 0, grip: 12, safe: 1.5, from: null, hop: 0, padT: 0.3, idle: 0 });
  R.locate(k); R.emit('land', k);
}
// Bombs fall and go off on the first thing below them. Everyone close by spins out, just like from a missile, also in a tunnel, under a bridge or under water.
export function fall(R, dt) {
  R.bombs = R.bombs.filter(b => {
    const was = b.y; b.t += dt; b.vy -= 50 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const y = below(R, b.x, b.z, was).y; if (b.y > y + 0.6) return true;
    const hurt = R.karts.filter(o => o !== b.k && !o.heli && o.y < y + 9 && (o.x - b.x) ** 2 + (o.z - b.z) ** 2 < BLAST ** 2 && R.items.stun(o)); R.emit('boom', b.k, { x: b.x, y: y + 1, z: b.z, hurt: hurt.length }); for (const o of hurt) R.emit('hit', b.k, { x: o.x, y: o.y + 1.4, z: o.z, o }); return false;
  });
}
