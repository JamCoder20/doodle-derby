// Records the boost in a real race: node nitro.mjs
import { open } from './t.mjs'; const { b, p, errs } = await open(640, 360, '#test', false, () => {
  localStorage.setItem('doodle-derby-music', '0');
  const C = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...r) { if (to instanceof AudioDestinationNode && !window.tapd) { window.tapd = 1; window.ctx = this.context; const s = ctx.createScriptProcessor(2048, 1, 1); window.rec = []; s.onaudioprocess = e => rec.push(e.inputBuffer.getChannelData(0).slice()); C.call(this, s); C.call(s, ctx.destination); } return C.call(this, to, ...r); };
});
await p.keyboard.press('Shift'); await p.evaluate(() => { addPad(0); run(.1); join(1); pick(0, 1); path(0, [[0, -80]]); tap(0, 0); path(0, [[-160, -80], [-165, 78], [48, 78], [165, 78], [160, -80], [40, -82]]); if (derby.s.D?.phase === 'pen') tap(0, 0); run(1.4); if (derby.s.D?.phase === 'paint') done(0); run(12); });
console.log(await p.evaluate(() => [derby.s.mode, derby.s.race?.go, ctx.state]));
const grab = async fire => { await p.waitForTimeout(900); await p.evaluate(f => { rec.length = 0; const r = derby.s.race, k = r.karts.find(k => k.human && !k.player); if (f) r.launch(k); run(.02); }, fire); await p.waitForTimeout(1600); return p.evaluate(() => { const a = rec.flatMap(q => [...q]), w = ctx.sampleRate / 10 | 0, o = []; for (let i = 0; i + w < a.length; i += w) { let s = 0; for (let k = i; k < i + w; k++) s += a[k] ** 2; o.push(Math.round(10 * Math.log10(s / w + 1e-9))); } return o.join(' '); }); };
console.log('quiet', await grab(false)); console.log('boost', await grab(true)); console.log(errs); await b.close();
