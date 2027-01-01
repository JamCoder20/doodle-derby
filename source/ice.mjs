// Races over ice and through dives without graphics: everyone finishes, nobody gets stuck. node ice.mjs
import { randomDrawing } from './src/library.js'; import { Race } from './src/race.js'; import { levels } from './src/deep.js';
let s0 = 7; const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;
for (const kind of ['dry', 'ice', 'water']) { let time = 0, cpu = 0, wall = 0, not = 0, bumps = 0, stuck = 0, n = 0, wrong = 0; s0 = 7;
  for (let i = 0; i < 30; i++) { const { track: t } = randomDrawing(rnd), P = t.path; if (kind === 'water') levels(P, t.pairs, P.x.map(() => true)); P.ice = Uint8Array.from({ length: P.N }, (_, i) => kind === 'ice' && i * P.ds % 150 < 95 && i > 12 ? 1 : 0);
    for (const learn of [false, true]) { const r = new Race(t, [{ human: false }, { human: false }, { human: true, learn }], rnd); r.go = true; const k = r.karts[2], q = [];
      while (!r.over && r.t < 300) { q.push(r.follow(k, 0)); const s = q.length > 10 ? q.shift() : 0; r.step(1 / 60, [null, null, { steer: s > .5 ? 1 : s < -.5 ? -1 : 0, gas: 1, brake: 0 }]); if (k.wall > 0) wall++; n++; for (const e of r.events) { if (e.type === 'bump' && e.k === k) bumps++; if (e.type === 'rescue') wrong++; } r.events = []; for (const c of r.karts) if (Math.abs(c.y - P.at(c.prog).y) > 1e-9) stuck++; }
      if (!r.over) not++; time += r.t; cpu += r.karts[0].time || 300; } }
  console.log(kind, { beginner: +(time / 60).toFixed(0), computer: +(cpu / 60).toFixed(0), onRail: (wall / n * 100).toFixed(0) + '%', bumps: +(bumps / 60).toFixed(1), rescues: wrong, notFinished: not, offRoad: stuck }); }
