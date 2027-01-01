// node film.mjs scene "1,2" -> stills; node film.mjs scene all part parts -> every frame at 30 a second
import { open } from './t.mjs'; import { mkdirSync } from 'fs';
const [,, name, times, part = 0, parts = 1] = process.argv, { b, p, errs } = await open(1280, 720, '#test', true, name.includes('float') ? () => { window.BOAT = 'float'; } : undefined);
const A = [[-60,75],[-165,75],[-160,-80],[-60,-80],[0,0],[60,80],[160,75],[165,-80],[60,-80],[0,10]];
const C = { water: { n: 1, L: A, paint: [[5, [[-60, 90], [-20, 90]]], [6, [[-130, 60], [-130, -60], [130, -60], [130, 80]]]], skip: 0.2, len: 22 }, snow: { n: 1, L: A, paint: [[5, [[-60, 90], [-30, 90]]], [7, [[-130, 60], [-130, -60], [130, -60], [130, 80]]]], skip: 0.2, len: 22 } };
C.float = { ...C.water }; C.water4 = { ...C.water, n: 4 }; C.snow4 = { ...C.snow, n: 4 }; const S = C[name];
await p.evaluate(([S]) => {
  let s = 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < S.n; i++) addPad(i); run(.1); join(S.n); pick(0, 1); path(0, [S.L[0]]); run(.3); tap(0, 0); path(0, S.L.slice(1)); if (derby.s.D.phase === 'pen') tap(0, 0); run(1.3);
  for (const [t, q] of S.paint) { while (derby.s.D.theme !== t) tap(0, 5); brush(0, q); }
}, [S]);
if (times === 'paint') { await p.evaluate(() => run(1 / 60, true)); await p.screenshot({ path: `shots/${name}-paint.png` }); console.log(errs); await b.close(); process.exit(); }
await p.evaluate(([S]) => {
  done(0); run(.3); for (let n = 0; n < 900 && !derby.s.race?.go; n++) run(1 / 60);
  window.drive = () => { const R = derby.s.race; R.karts.filter(k => k.human).forEach(k => { const i = k.player; P[i].axes[0] = R.follow(k, [-2.5, 2.5, 0, 4][i]); set(i, 7, 1); const w = !k.ice && R.wantDrift(k) && Math.abs(k.v) > 15; set(i, 2, w); if (w) P[i].axes[0] = R.slide(k, 0); }); };
  run(S.skip); window.F = 0; window.goTo = n => { while (F < n) { F++; T += 1000 / 60; window.drive(); derby.frame(T, F === n); const k = derby.s.race.karts.find(k => k.human && !k.player), g = k.ice ? 1 : 0, w = (window.ST ||= [[0,0,0,0],[0,0,0,0]])[g]; w[0]++; w[1] += Math.abs(k.a - k.m); w[2] = Math.max(w[2], Math.abs(k.a - k.m)); w[3] += k.wall > 0; } };
}, [S]);
mkdirSync('film/' + name, { recursive: true });
if (times === 'all') { const n = S.len * 30; for (let i = 1 + Math.floor(n * part / parts); i <= Math.floor(n * (+part + 1) / parts); i++) { await p.evaluate(n => goTo(n), i * 2); await p.screenshot({ path: `film/${name}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 }); } }
else for (const t of times.split(',')) { await p.evaluate(n => goTo(n), Math.round(t * 60)); await p.screenshot({ path: `shots/${name}-${t}.png` }); }
console.log(name, errs, JSON.stringify(await p.evaluate(() => ST)), JSON.stringify(await p.evaluate(() => derby.s.race.karts.map(k => [k.human, Math.round(k.prog), Math.round(k.v), derby.s.world.look[k.i]])))); await b.close();
