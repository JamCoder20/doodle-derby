// Test helpers: fakes controllers and drives the real built file, much faster than real time.
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); import { mkdirSync } from 'fs'; mkdirSync('shots', { recursive: true });
export async function open(w = 1280, h = 720, hash = '#test', abilities = false, before) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: h } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('network ' + r.url()); });
  if (!abilities) await p.addInitScript(() => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return get.call(this, k) ?? (k === 'doodle-derby-abilities' ? 'off' : null); }; }); // most checks are about plain driving. Writing here instead would race with the page and lose saved data
  if (before) await p.addInitScript(before);
  await p.addInitScript(() => {
    window.P = []; navigator.getGamepads = () => window.P; window.T = 1000;
    window.addPad = (i, mapping = 'standard') => { P[i] = { index: i, id: 'fake', connected: true, mapping, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; };
    window.run = (sec, render = false) => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { T += 1000 / 60; window.drive?.(); derby.frame(T, render && i === n - 1); } };
    window.set = (i, b, v) => { P[i].buttons[b] = { pressed: !!v, value: +v }; }; window.tap = (i, b) => { set(i, b, 1); run(.05); set(i, b, 0); run(.05); };
    window.join = n => { for (let i = 0; i < n; i++) tap(i, 0); for (let i = 0; i < n; i++) tap(i, 0); tap(0, 0); }; window.brush = (i, pts) => { const hold = v => set(i, 0, v); for (const [k, [x, z]] of pts.entries()) { for (let n = 0; n < 500; n++) { const D = derby.s.D, dx = x - D.x, dz = z - D.z, l = Math.hypot(dx, dz); if (l < 6) break; P[i].axes[0] = dx / l; P[i].axes[1] = dz / l; run(1 / 60); } if (!k) { hold(1); run(1 / 60); } } hold(0); P[i].axes[0] = P[i].axes[1] = 0; run(.05); };
    window.done = (i, b = 7) => { tap(i, b); run(.3); tap(i, b); }; // finish painting, and say yes
    window.pick = (i, n) => { while (derby.s.sel !== n) tap(i, 13); tap(i, 0); };
    // Pushes the stick toward each corner in turn, like a person drawing.
    window.path = (i, pts) => { for (const [x, z] of pts) for (let n = 0; n < 500; n++) { const D = derby.s.D; if (!D || D.phase !== 'pen') break; const dx = x - D.x, dz = z - D.z, l = Math.hypot(dx, dz); if (l < 9) break; P[i].axes[0] = dx / l; P[i].axes[1] = dz / l; run(1 / 60); } P[i].axes[0] = P[i].axes[1] = 0; };
  });
  await p.goto('file://' + process.cwd() + '/doodle-derby.html' + hash); await p.evaluate(() => document.fonts.ready);
  return { b, p, errs, S: () => p.evaluate(() => { const s = derby.s; return { mode: s.mode, sel: s.sel, gp: s.gp && { ...JSON.parse(JSON.stringify({ ...s.gp, drawn: 0, kept: 0 })), drawn: s.gp.drawn.map(t => t.name), kept: s.gp.kept.map(t => t?.name ?? null) }, ask: !!s.D?.ask, saved: s.saved.length, name: s.track?.name, isSaved: !!s.track?.saved, surprise: !!s.D?.auto, phase: s.D?.phase, n: s.players.length, artist: s.artist, theme: s.D?.theme, strokes: s.D?.paint?.length, looks: s.world ? [...new Set(s.world.look)].sort() : [], paused: !!s.paused, lost: !!s.paused?.lost, ink: s.D?.ink, note: s.D?.note, pts: s.D?.pts.length, intro: s.G?.intro, bridges: s.track?.bridges, k: s.race?.karts.filter(k => k.human).sort((a, b) => a.player - b.player).map(k => ({ v: k.v, d: k.d, prog: k.prog, drift: k.drift, boost: k.boost, done: k.done })) }; }), shot: async n => { await p.evaluate(() => run(1 / 60, true)); await p.screenshot({ path: `shots/${n}.png` }); } };
}
