// Races on many drawn tracks without graphics. Checks that nothing breaks and that beginners can finish.
import { shapes, from, scribble } from './fuzz.mjs'; import { buildTrack, closeLine, WIDE } from './src/track.js'; import { randomDrawing, kinds } from './src/library.js'; import { Race } from './src/race.js';
let seed = 3; const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const D = {
  good: (r, k) => ({ steer: r.follow(k, 0), gas: 1, brake: 0 }),
  // A beginner: reacts a sixth of a second late, only full left or full right, never lets go of the gas.
  kid: (r, k) => { (k.q ||= []).push(r.follow(k, 0)); const s = k.q.length > 10 ? k.q.shift() : 0; return { steer: s > .5 ? 1 : s < -.5 ? -1 : 0, gas: 1, brake: 0 }; },
  // Someone who has learned to drift, a beginner who holds the drift button all the time, and one who mashes it.
  drifter: (r, k) => ({ steer: k.drift ? r.slide(k, 0) : r.follow(k, 0), gas: 1, brake: 0, drift: k.drift ? r.bend(k) * k.drift > .1 : Math.abs(r.bend(k)) > .5 }),
  hold: (r, k) => ({ ...D.kid(r, k), drift: true }), mash: (r, k) => ({ ...D.kid(r, k), drift: r.t % .9 < .6 }),
  right: () => ({ steer: 1, gas: 1, brake: 0 }), parked: () => ({ steer: 0, gas: 0, brake: 0 }),
};
let bad = 0; const jerks = {};
function race(path, names) {
  const rs = names.map(n => ({ human: true, n })); while (rs.length < 4) rs.push({ human: false }); const r = new Race(path, rs, rng, feel); r.go = true; const ev = {};
  while (!r.over && r.t < 400) { r.step(1 / 60, r.karts.map(k => k.human ? D[k.n](r, k) : null)); for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; for (const e of r.events) if (e.type === 'rescue') e.k.a0 = e.k.a; r.events = [];
    for (const k of r.karts) { k.best = Math.max(k.best || 0, k.boost > 0 ? k.chain : 0); const out = Math.abs(k.a - (k.a0 ?? k.a)); k.a0 = k.a; k.jerk = Math.max(k.jerk || 0, Math.abs(Math.atan2(Math.sin(out), Math.cos(out)))); if (![k.x, k.y, k.z, k.v, k.prog].every(Number.isFinite) || Math.abs(k.d) > WIDE || k.y < -.1 || k.y > 40 || Math.abs(k.y - r.path.at(k.prog).y) > 1e-9) bad++; if (k.jerk > .2) { k.jerk = 0; jerks[(k.n || 'cpu')] = (jerks[k.n || 'cpu'] || 0) + 1; } } }
  return { r, ev };
}
const feel = process.argv[3] || 'slidey', colour = process.argv[2] === 'colour', all = process.argv[2]?.startsWith('all') && +process.argv[2][3];
const L = colour ? kinds.concat(kinds).map(k => [k, randomDrawing(rng, k).pts]) : false ? ['circle', 'eight', 'star', 'flower', 'curls'].map(n => [n, from(shapes[n]).map(q => [...q, all])]) : [...Object.entries(shapes).map(([n, f]) => [n, from(f)]), ...Array.from({ length: 25 }, (_, i) => ['s' + i, scribble()])], T = L.map(([n, p]) => [n, buildTrack(colour ? p : [...p, ...closeLine(p)])]).filter(q => q[1].path);
for (const [n, t] of T) { const o = ['good', 'kid', 'right', 'drifter', 'hold', 'mash'].map(d => race(t, [d])), k = i => o[i].r.karts[0], f = i => `${k(i).done}:${k(i).time?.toFixed(0) ?? '-'}`; for (const i of [0, 1, 3, 4, 5]) if (!o[i].r.over) { bad++; console.log('NOT FINISHED', n, i); }
  console.log(n.padEnd(8), 'len', t.path.len | 0, 'laps', t.laps, 'pads', o[0].r.pads.length, '| place:seconds good', f(0), 'kid', f(1), 'right', f(2), 'drifter', f(3), 'hold', f(4), 'mash', f(5), '| kid bumps', o[1].ev.bump || 0, 'boosts', o[3].ev.boost || 0, 'chain', o[3].r.karts[0].best || 0); }
const m = race(T[1][1], ['good', 'kid', 'kid', 'parked']); console.log('4 players', m.r.karts.map(k => k.n + k.done).join(' '), m.r.over, m.ev); console.log('bad', bad, 'sudden turns', jerks);
