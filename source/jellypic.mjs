// Pictures of a jellyfish and of a zap: node jellypic.mjs eight|lake
import { open } from './t.mjs'; const name = process.argv[2] || 'eight', { b, p, errs } = await open(1280, 720, '#test', true);
const A = [[-60,75],[-165,75],[-160,-80],[-60,-80],[0,0],[60,80],[160,75],[165,-80],[60,-80],[0,10]], C = name === 'lake' ? [[5, [[-190, 0], [190, 0]]], [6, [[-5, 0], [10, 5]]]] : [[6, [[-190, 0], [190, 0]]]];
console.log(JSON.stringify(await p.evaluate(([L, paint]) => { let s = 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  addPad(0); run(.1); join(1); pick(0, 1); path(0, [L[0]]); run(.3); tap(0, 0); path(0, L.slice(1)); if (derby.s.D.phase === 'pen') tap(0, 0); run(1.3);
  for (const [t, q] of paint) { while (derby.s.D.theme !== t) tap(0, 5); brush(0, q); } done(0); run(.3); for (let n = 0; n < 900 && !derby.s.race?.go; n++) run(1 / 60);
  const R = derby.s.race, P2 = R.path; window.k = R.karts.find(k => k.human); window.h = R.jellies[0]; if (!h) return 'none';
  window.put = (c, u, d = 0) => { const q = P2.at(u, d); Object.assign(c, { x: q.x, z: q.z, y: q.y, a: Math.atan2(q.tx, q.tz), m: Math.atan2(q.tx, q.tz), prog: u, d, i: ((Math.round(u / P2.ds) % P2.N) + P2.N) % P2.N, v: 26 }); }; R.karts.filter(c => c !== k).forEach((c, i) => put(c, h.s + 500 + i * 9));
  window.go = (n, draw = true) => { for (let i = 0; i < n; i++) { const to = Math.max(0, h.s - k.prog) / 30; P[0].axes[0] = R.follow(k, k.prog < h.s ? h.far * Math.sin(h.ph + (R.clock + to) * 6.283 / h.lap) : 0); set(0, 7, 1); T += 1000 / 60; derby.frame(T, draw && n - i < 4); } };
  return R.jellies.map(h => [h.s | 0, +h.y.toFixed(1), +h.far.toFixed(1)]); }, [A, C])));
await p.evaluate(() => { run(2.5); h.ph = -0.45 - derby.s.race.clock * 6.283 / h.lap; put(k, h.s - 46, -3); k.v = 28; k.item = null; go(26); }); await p.screenshot({ path: `shots/jelly-${name}-1.png` });
await p.evaluate(() => go(34)); await p.screenshot({ path: `shots/jelly-${name}-2.png` });
console.log(await p.evaluate(() => { let n = 0; while (!(k.stun > 0) && n++ < 200) go(1, false); go(4); return [n, k.stun, k.why]; })); await p.screenshot({ path: `shots/jelly-${name}-3.png` });
await p.evaluate(() => go(12)); await p.screenshot({ path: `shots/jelly-${name}-4.png` }); await p.evaluate(() => go(40)); await p.screenshot({ path: `shots/jelly-${name}-5.png` });
console.log(errs); await b.close();
