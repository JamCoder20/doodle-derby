// Pictures of a water road along a coast, of bridges from the side, and of small lakes: node coast.mjs name [s,s..]
import { open } from './t.mjs';
const [,, name, at = '60,200,350,500,700,900'] = process.argv, { b, p, errs } = await open(1280, 720, '#test', true);
const A = [[-60,75],[-165,75],[-160,-80],[-60,-80],[0,0],[60,80],[160,75],[165,-80],[60,-80],[0,10]], oval = [[0,-70],[-120,-75],[-165,-40],[-160,40],[-100,75],[0,60],[100,75],[160,40],[165,-40],[120,-75]];
const C = { coast: [oval, [[5, [[-190, 0], [190, 0]]], [6, [[-150, -95], [150, -95]]], [6, [[-185, 60], [-100, 95]]], [6, [[90, 60], [180, 60]]]]], lake: [A, [[5, [[-190, 0], [190, 0]]], [6, [[-5, 0], [10, 5]]]]], hills: [A, [[2, [[-190, 0], [190, 0]]]]], mixed: [A, [[2, [[-190, 0], [190, 0]]], [6, [[40, 0], [60, 5]]]]] }[name];
await p.evaluate(([L, paint]) => { let s = 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  addPad(0); run(.1); join(1); pick(0, 1); path(0, [L[0]]); run(.3); tap(0, 0); path(0, L.slice(1)); if (derby.s.D.phase === 'pen') tap(0, 0); run(1.3);
  for (const [t, q] of paint) { while (derby.s.D.theme !== t) tap(0, 5); if (t !== 6) for (let z = -95; z <= 95; z += 38) brush(0, q.map(([x]) => [x, z])); else brush(0, q); } done(0); run(.3); for (let n = 0; n < 900 && !derby.s.race?.go; n++) run(1 / 60); }, C);
console.log(await p.evaluate(() => { const P = derby.s.race.path; return JSON.stringify({ len: P.len, low: Math.min(...P.h), high: Math.max(...P.h), dives: P.dives?.map(d => d.how) }); }));
for (const s of at.split(',')) { await p.evaluate(s => { const R = derby.s.race, P2 = R.path, k = R.karts.find(k => k.human && !k.player); for (const c of R.karts) { const me = c === k, u = me ? s : s + 900 + 9 * c.color, q = P2.at(u, 0); Object.assign(c, { x: q.x, z: q.z, y: q.y, a: Math.atan2(q.tx, q.tz), m: Math.atan2(q.tx, q.tz), prog: u, d: 0, i: Math.round(u / P2.ds) % P2.N, v: 25 }); }
  for (let i = 0; i < 40; i++) { P[0].axes[0] = R.follow(k, 0); set(0, 7, 1); T += 1000 / 60; derby.frame(T, i > 37); } }, +s); await p.screenshot({ path: `shots/c-${name}-${s}.png` }); }
console.log(errs); await b.close();
