// Six cars with abilities, no graphics: does any car ever jump, leave the road, or get stuck? node jumps.mjs [races]
import { randomDrawing } from './src/library.js'; import { hazards } from './src/hazards.js'; import { zoneGrid, fillGaps, roadThemes, randomPaint } from './src/paint.js'; import { setWidths } from './src/track.js'; import { Race } from './src/race.js';
let seed = +process.argv[3] || 5; const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647, N = +process.argv[2] || 25, out = {}, ex = {}; const hit = (n, v) => { out[n] = (out[n] || 0) + 1; if (!ex[n] || (ex[n].length < 3)) (ex[n] ||= []).push(v); };
for (let g = 0; g < N; g++) {
  const { track } = randomDrawing(rng), P = track.path, look = roadThemes(P, fillGaps(zoneGrid(randomPaint(P, rng)))); setWidths(P, look.map(t => t === 3));
  const R = new Race(track, Array.from({ length: 6 }, (_, i) => ({ human: i > 3, learn: i === 5 && g % 2 === 0 })), rng, hazards(P, look, rng), true, g % 3 === 0); R.go = true; const still = R.karts.map(() => 0); let lastProg = R.karts.map(k => k.prog), tied = 0;
  while (!R.over && R.t < 400) {
    const b = R.karts.map(k => ({ x: k.x, y: k.y, z: k.z, prog: k.prog, a: k.a, done: k.done }));
    R.step(1 / 60, R.karts.map(k => k.human ? { steer: R.follow(k, (rng() - .5) * 2), gas: 1, brake: 0, drift: rng() < .5 && R.wantDrift(k), use: rng() < .02 } : null)); const ev = R.events; R.events = [];
    const hop = new Set(ev.filter(e => e.type === 'hop').map(e => e.k)); R.karts.forEach((k, i) => { if (hop.has(k)) { hit('trip', 0); return; } const q = b[i], d = Math.hypot(k.x - q.x, k.z - q.z), far = Math.abs(k.v) / 60 + .25; const w = [g, +R.t.toFixed(2), i, +d.toFixed(2), +k.v.toFixed(1), 'auto', +k.auto.toFixed(2), 'big', +k.grown.toFixed(1), 'rescue', ev.some(e => e.type === 'rescue' && e.k === k), 'near', Math.min(...R.karts.filter(o => o !== k).map(o => Math.hypot(o.x - k.x, o.z - k.z))).toFixed(1), 'd', +k.d.toFixed(1)];
      if (d > far + 1) hit('jump', w); if (Math.abs(k.y - q.y) > .9) hit('up or down ' , [...w, +(k.y - q.y).toFixed(2)]); const dp = k.prog - q.prog; if (dp < -3 && !ev.some(e => e.type === 'rescue')) hit('progress back', [...w, +dp.toFixed(1)]); if (dp > 6) hit('progress leap', [...w, +dp.toFixed(1)]);
      if (Math.abs(Math.atan2(Math.sin(k.a - q.a), Math.cos(k.a - q.a))) > .3 && !ev.some(e => e.type === 'rescue')) hit('nose snaps', [...w, +(k.a - q.a).toFixed(2)]);
      if (Math.abs(k.d) > P.wallAt(k.prog) + .3) hit('outside', w);
      still[i] = Math.abs(k.v) < 1.5 && !k.done ? still[i] + 1 : 0; if (still[i] === 240) hit('stuck 4 s', w); });
    const fin = ev.filter(e => e.type === 'finish').map(e => e.k); if (fin.length > 1 && fin.some((k, i) => i && k.prog > fin[i - 1].prog)) hit('photo finish wrong', [g, fin.map(k => k.prog - R.goal)]);
  }
  if (!R.over) hit('never over', [g]);
}
console.log('races', N, out); for (const [n, l] of Object.entries(ex)) if (n !== 'trip') for (const v of l) console.log(n, JSON.stringify(v));
