// How long the two drift boosts take: node drifttime.mjs
import { build } from 'esbuild'; const o = await build({ stdin: { contents: "export { Race } from './src/race.js'; export { buildTrack } from './src/track.js';", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { Race, buildTrack } = await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64')); let fail = 0;
const pts = Array.from({ length: 80 }, (_, i) => [150 * Math.cos(i / 80 * 6.2832), 90 * Math.sin(i / 80 * 6.2832)]);
for (const [hold, want] of [[.66, 'none'], [.74, 'yellow'], [1.26, 'yellow'], [1.34, 'green']]) {
  const r = new Race(buildTrack(pts), [{ human: true, player: 0 }]), k = r.karts[0], inp = { steer: 1, gas: 1, brake: 0, drift: true }; r.go = true; k.v = 29; const step = () => { k.wall = 0; k.v = Math.max(k.v, 20); r.step(1 / 60, [inp]); };
  for (let n = Math.round(hold * 60); n > 0; n--) step(); inp.drift = false; step(); const e = r.events.find(e => e.type === 'boost'), got = e ? e.big ? 'green' : 'yellow' : 'none'; if (got !== want) fail++; console.log(got === want ? 'ok  ' : 'FAIL', hold, 'seconds:', got);
}
console.log('fails', fail);
