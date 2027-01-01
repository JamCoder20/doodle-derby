// Smoke locks only what a car has with it in the smoke: node smokelock.mjs
import { build } from 'esbuild'; const o = await build({ stdin: { contents: "export { Race } from './src/race.js'; export { buildTrack } from './src/track.js'; export { JAM, ROLL } from './src/items.js';", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { Race, buildTrack, JAM, ROLL } = await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64')); let fail = 0; const ok = (m, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FAIL', m, JSON.stringify(x)); };
const pts = Array.from({ length: 80 }, (_, i) => [150 * Math.cos(i / 80 * 6.2832), 90 * Math.sin(i / 80 * 6.2832)]);
// Player 0 stands in a cloud that the other car made. at: what to do, and when (seconds). Returns the race after "secs".
function play(start, secs, at = []) {
  const r = new Race(buildTrack(pts), [{ human: true, player: 0 }, { human: true, player: 1 }], Math.random, [], true), [k, b] = r.karts, I = r.items; r.go = true; I.boxes = []; b.prog += 300; r.pads = [];
  const puff = () => ({ x: k.x, y: k.y, z: k.z, tx: 0, tz: 1, w: 8, t: 0.2, d: 0 }), cloud = { k: b, t: 9, puffs: [puff()], past: new Set() }; I.smokes.push(cloud); Object.assign(k, start); const box = () => { I.boxes = [{ x: k.x, y: k.y, z: k.z, off: 0 }]; }, press = { v: false }, log = [], todo = [...at];
  for (let t = 0; t < secs; t += 1 / 60) { while (todo.length && t >= todo[0][0]) todo.shift()[1]({ k, I, box, press, cloud, r, puff, b }); r.step(1 / 60, [{ steer: 0, gas: 0, brake: 0, drift: false, use: press.v }, { steer: 0, gas: 0, brake: 0, drift: false }]); press.v = false; for (const e of r.events) if (e.k === k) log.push(e.type === 'use' ? 'use ' + e.what : e.type); r.events = []; }
  return { k, log };
}
const out = o => { o.cloud.puffs = []; }, push = o => { o.press.v = true; }, used = q => q.log.filter(e => e.startsWith('use')).length;
let q = play({ item: 'boost' }, 2, [[.5, out], [1, push]]); ok('held in the smoke: locked', q.k.jam > 5 && q.k.item === 'boost' && !used(q), q.log);
q = play({ item: 'boost' }, JAM + .5, [[.5, out], [JAM + .2, push]]); ok('and free again after 8 seconds', used(q) === 1, q.log);
q = play({}, 3, [[.5, out], [.8, o => o.box()], [.8 + ROLL + .2, push]]); ok('nothing held, picked up after the smoke: works right away', q.log.includes('item') && used(q) === 1 && !q.log.includes('jam'), q.log);
q = play({}, 3, [[.3, o => o.box()], [1.2, out], [.3 + ROLL + .3, push]]); ok('picked up inside the smoke: locked', q.k.jam > 4 && !used(q) && q.log.includes('jam'), q.log);
q = play({ next: 'boost', roll: .8 }, 2, [[.3, out], [1.2, push]]); ok('a box opened just before the smoke: locked', q.k.item === 'boost' && q.k.jam > 5 && !used(q), q.log);
q = play({ item: 'double' }, 2, [[.5, out], [1, push]]); ok('a whole double boost: locked', q.k.item === 'double' && !used(q), q.log);
q = play({ item: 'boost', pair: true }, JAM + .5, [[.5, out], [1, push], [JAM + .2, push]]); ok('the second half of a double boost: locked for 8 seconds, then works', used(q) === 1 && q.k.jam === 0, q.log);
q = play({ item: 'boost' }, 3.5, [[.5, out], [.7, o => o.I.lose(o.k)], [.9, o => o.box()], [.9 + ROLL + .2, push]]); ok('locked, then lost, then a new one: the new one works', used(q) === 1, q.log);
q = play({ shield: 9, item: 'boost' }, 2, [[.5, out], [1, push]]); ok('a shield still saves the ability', used(q) === 1 && q.log.includes('block') && !q.log.includes('jam'), q.log);
q = play({}, 3.5, [[.3, out], [.5, o => o.box()], [1.8, o => { o.I.smokes.push({ k: o.b, t: 9, puffs: [o.puff()], past: new Set() }); }], [2, out], [2.4, push]]); ok('a later cloud locks what was picked up in between', q.k.jam > 5 && !used(q), q.log);
console.log('fails', fail);
