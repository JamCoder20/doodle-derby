// Records the game's own sound for a few button presses: node heard.mjs file.html
import { open } from './t.mjs'; import { writeFileSync } from 'fs'; const f = process.argv[2]; const { b, p, errs } = await open(640, 360, '#test', false, () => {
  if (!localStorage.getItem('doodle-derby-music')) localStorage.setItem('doodle-derby-music', '0');
  const C = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) { if (to instanceof AudioDestinationNode && !window.tapd) { window.tapd = 1; window.ctx = this.context; const s = ctx.createScriptProcessor(2048, 1, 1); window.rec = []; s.onaudioprocess = e => rec.push(e.inputBuffer.getChannelData(0).slice()); C.call(this, s); C.call(s, ctx.destination); } return C.call(this, to, ...r); };
});
await p.goto('file://' + process.cwd() + '/' + f + '#test'); await p.waitForTimeout(500); const before = await p.evaluate(() => ctx?.state);
const grab = async (name, act) => { await p.evaluate(() => { window.rec = []; }); await act(); await p.waitForTimeout(1500); const r = await p.evaluate(() => { const a = rec.flatMap(q => [...q]), R = ctx.sampleRate, w = R / 20 | 0, o = []; for (let i = 0; i + w < a.length; i += w) { let s = 0; for (let k = i; k < i + w; k++) s += a[k] ** 2; o.push(Math.round(10 * Math.log10(s / w + 1e-9))); } return { peak: +Math.max(...a.map(Math.abs)).toFixed(3), loud: Math.max(...o), o, a: a.map(v => +v.toFixed(4)), R }; }); if (name === 'join') writeFileSync('/tmp/join.json', JSON.stringify({ a: r.a, R: r.R })); console.log(f, name, 'peak', r.peak, 'loudest', r.loud, 'dB', name === 'join' ? r.o.join(' ') : ''); };
await p.evaluate(() => { document.activeElement?.blur(); });
await grab('join', async () => { await p.keyboard.press('Enter', { delay: 30 }).catch(() => {}); await p.keyboard.down('Enter'); await p.evaluate(() => run(.05)); await p.keyboard.up('Enter'); await p.evaluate(() => run(.05)); });
console.log('sound before the first press:', before, 'after:', await p.evaluate(() => ctx.state));
const key = k => async () => { await p.keyboard.down(k); await p.evaluate(() => run(.05)); await p.keyboard.up(k); await p.evaluate(() => run(.05)); };
await grab('ready (ok)', key('Enter')); await grab('go (ok)', key('Enter')); await grab('move (tick)', key('ArrowDown')); console.log(errs); await b.close();
