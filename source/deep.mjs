// node deep.mjs scene "1,2" | all
import { open } from './t.mjs'; import { mkdirSync } from 'fs';
const [,, name, times] = process.argv, { b, p, errs } = await open(1280, 720, '#test', true);
const A = [[-60,75],[-165,75],[-160,-80],[-60,-80],[0,0],[60,80],[160,75],[165,-80],[60,-80],[0,10]], ALL = [6, [[-190, 0], [190, 0]]];
const C = { under: { n: 1, L: A, paint: [ALL], from: 430, len: 13, cross: 1 }, four: { n: 4, L: A, paint: [ALL], from: 430, len: 8 }, star: { n: 1, L: [0,2,4,1,3].map(n => { const a = n * Math.PI * 2 / 5 - .3; return [165 * Math.cos(a), 88 * Math.sin(a)]; }), paint: [ALL], cross: 1, len: 8 }, canal: { n: 1, L: A, paint: [[5, [[-190, 0], [190, 0]]], [6, [[-10, 0], [20, 5]]]], from: 480, len: 8 } }[name];
await p.evaluate(S => {
  let s = 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < S.n; i++) addPad(i); run(.1); join(S.n); pick(0, 1); path(0, [S.L[0]]); run(.3); tap(0, 0); path(0, S.L.slice(1)); if (derby.s.D.phase === 'pen') tap(0, 0); run(1.3);
  for (const [t, q] of S.paint) { while (derby.s.D.theme !== t) tap(0, 5); brush(0, q); } done(0); run(.3); for (let n = 0; n < 900 && !derby.s.race?.go; n++) run(1 / 60);
  const R = derby.s.race, P2 = R.path, put = (k, s, d) => { const q = P2.at(s, d); Object.assign(k, { x: q.x, z: q.z, y: q.y, a: Math.atan2(q.tx, q.tz), m: Math.atan2(q.tx, q.tz), prog: s, d, i: Math.round(s / P2.ds) % P2.N, v: 29 }); };
  window.drive = () => R.karts.filter(k => k.human).forEach(k => { const i = k.player; P[i].axes[0] = R.follow(k, [-1, 2.5, 0, 4][i]); set(i, 7, 1); });
  const h = P2.h, lo = h.indexOf(Math.min(...h)) * P2.ds; window.INFO = { low: Math.min(...h), high: Math.max(...h), at: lo, len: P2.len, dives: P2.dives.map(d => d.how) };
  // everyone starts a bit before the dive; with "cross", two cars are on the other road when the player passes below
  let other = 0, best = 1e9; const q = P2.at(lo); for (let s = 0; s < P2.len; s += 2) { const g = Math.abs(s - lo), o = P2.at(s), e = Math.hypot(o.x - q.x, o.z - q.z); if (Math.min(g, P2.len - g) > 60 && e < best) { best = e; other = s; } }
  const from = S.cross || S.n > 1 ? lo - 175 : S.from; R.karts.forEach((k, i) => put(k, from + 4 + (k.human ? 0 : 14 + i * 7) - (k.human ? k.player * 6 : 0), (i % 2 ? 2.6 : -2.6))); if (S.cross) { const c = R.karts.filter(k => !k.human); put(c[3], other - 158, 2); put(c[4], other - 169, -2); }
  for (let i = 0; i < 20; i++) run(1 / 60); window.F = 0; window.goTo = n => { while (F < n) { F++; T += 1000 / 60; window.drive(); derby.frame(T, F === n || n - F < 3); } };
}, C);
mkdirSync('film/' + name, { recursive: true }); console.log(JSON.stringify(await p.evaluate(() => INFO)));
if (times === 'all') for (let i = 1; i <= C.len * 30; i++) { await p.evaluate(n => goTo(n), i * 2); await p.screenshot({ path: `film/${name}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
else for (const t of times.split(',')) { await p.evaluate(n => goTo(n), Math.round(t * 60)); await p.screenshot({ path: `shots/${name}-${t}${process.argv[4] ? '-spy' + process.argv[4] : ''}.png` }); }
console.log(name, errs); await b.close();
