// For an older version with other buttons, run the perf.mjs kept beside it.
// Time per frame with 4 players, on one processor-drawn browser: node perf.mjs file.html [paint]
import { open } from './t.mjs'; const f = process.argv[2], paint = process.argv[3]; const { b, p, errs } = await open(1280, 720);
if (f !== 'doodle-derby.html') { await p.goto('file://' + process.cwd() + '/' + f + '#test'); await p.evaluate(() => document.fonts.ready); }
await p.evaluate(() => { for (let i = 0; i < 4; i++) addPad(i); run(.1); for (let i = 0; i < 4; i++) tap(i, 0); });
await p.evaluate(old => { if (!old) for (let i = 0; i < 4; i++) tap(i, 0); tap(0, 0); pick(0, 1); P[0].axes[0] = -1; run(.9); P[0].axes[0] = 0; tap(0, 0); path(0, [[-160, 60], [-165, -60], [-60, -80], [0, 0], [60, 75], [160, 70], [165, -70], [70, -75], [-10, 40]]); tap(0, 0); run(1.3); }, false);
if (+paint) await p.evaluate(t => { while (derby.s.D.theme !== t) tap(0, 5); brush(0, [[-190, 0], [190, 0]]); }, +paint); else if (paint) await p.evaluate(() => { brush(0, [[-180, 80], [-180, -60]]); tap(0, 5); brush(0, [[-160, -80], [-60, -80]]); tap(0, 5); brush(0, [[-10, -20], [40, 60], [70, 80]]); tap(0, 5); brush(0, [[110, 80], [180, 70], [180, 0]]); tap(0, 5); brush(0, [[185, -50], [100, -85], [70, -60]]); });
console.log('build ms', await p.evaluate(() => { const t = performance.now(); tap(0, 0); return performance.now() - t | 0; }));
const r = await p.evaluate(() => { run(8); window.drive = () => { const r = derby.s.race; for (const k of r.karts) if (k.human) { P[k.player].axes[0] = r.follow(k, k.player * 2 - 3); set(k.player, 7, 1); } }; const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), o = [], js = [];
  for (let i = 0; i < 24; i++) { run(1); const t = performance.now(); drive(); derby.frame(T += 16.7, true); js.push(performance.now() - t); gl?.readPixels(0, 0, 1, 1, 6408, 5121, px); o.push(performance.now() - t); } const m = a => { a = a.slice(2).sort((x, y) => x - y); return [a[11] | 0, a[a.length - 1] | 0]; }; return { mode: derby.s.mode, total: m(o), script: m(js), gl: !!gl }; });
console.log(f, paint || '', JSON.stringify(r), errs); await b.close();
