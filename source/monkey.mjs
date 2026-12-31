// Random button mashing through every screen, with controllers that drop out and come back: node monkey.mjs [seed] [seconds of play]
import { open } from './t.mjs'; const seed = +process.argv[2] || 1, secs = +process.argv[3] || 1500;
const { b, p, errs } = await open(480, 270, '#test', true);
const r = await p.evaluate(([seed, secs]) => {
  let s = seed * 7919 + 13; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, seen = {}, bad = [], N = 1 + seed % 4; const note = m => { if (bad.length < 12 && !bad.some(q => q.split('|')[0] === m.split('|')[0])) bad.push(m + '| at ' + Math.round(T / 1000) + ' ' + derby.s.mode); };
  for (let i = 0; i < N; i++) addPad(i); const gone = {}; let mem = [], races = 0, was = '', mode = '', start = performance.now();
  for (let t = 0; t < secs * 60 && performance.now() - start < 55000; t++) {
    const m = derby.s.mode, race = m === 'race';
    for (let i = 0; i < N; i++) {
      if (gone[i] && t > gone[i].until) { P[i] = gone[i].pad; delete gone[i]; } if (gone[i] || !P[i]) continue;
      if (rnd() < 1 / 4000) { gone[i] = { pad: P[i], until: t + 60 + rnd() * 600 }; P[i] = null; continue; }
      const q = P[i]; if (race && derby.s.race) { const R = derby.s.race, k = R.karts.find(k => k.player === i); if (k) q.axes[0] = Math.max(-1, Math.min(1, R.follow(k, (i * 2 - 3) * .8) + (rnd() - .5) * 1.4)); set(i, 7, 1); if (rnd() < .02) set(i, 2, rnd() < .5); if (rnd() < .01) set(i, 3, rnd() < .3); set(i, 0, rnd() < .03); if (rnd() < .0004) set(i, 9, 1); else set(i, 9, 0); if (derby.s.paused && rnd() < .05) set(i, 13, 1); else set(i, 13, 0); set(i, 6, rnd() < .004); continue; }
      if (rnd() < .06) q.axes[0] = rnd() * 2 - 1; if (rnd() < .06) q.axes[1] = rnd() * 2 - 1;
      for (const n of [0, 1, 2, 3, 4, 5, 7, 9, 12, 13, 14, 15]) if (rnd() < .08) set(i, n, rnd() < (n === 0 ? .5 : n === 1 ? .06 : .3)); if (rnd() < .0003) set(i, 8, 1); else set(i, 8, 0);
    }
    try { T += 1000 / 60; derby.frame(T, t % 900 === 0); } catch (e) { note(e.message + ' ' + (e.stack || '').split('\n')[1]); if (bad.length > 8) break; }
    const S = derby.s, M = S.mode; if (M !== mode) { seen[M] = (seen[M] || 0) + 1; mode = M; if (M === 'race') { races++; if (races % 3 === 0) mem.push([S.mem.geometries, S.mem.textures]); } }
    if (t % 20 === 0) { const h = document.querySelector('#ui').innerHTML; for (const w of ['undefined', 'NaN', '[object', 'Infinity']) if (h.includes(w)) note('screen says ' + w + ' ' + h.slice(Math.max(0, h.indexOf(w) - 60), h.indexOf(w) + 20)); }
    if (S.race) for (const k of S.race.karts) if (![k.x, k.y, k.z, k.a, k.m, k.v, k.prog, k.d].every(Number.isFinite)) note('car is NaN'); else if (S.G) { const m = S.G.cars[S.race.karts.indexOf(k)]; if (![m.position.x, m.rotation.x, m.scale.x].every(Number.isFinite)) note('model is NaN'); }
    if (t % 1200 === 0 && /menu|saved|join/.test(M) && S.saved.length > 30) localStorage.clear();
  }
  return { N, sim: Math.round(T / 1000), seen, races, saved: derby.s.saved.length, mem, bad };
}, [seed, secs]); console.log(seed, JSON.stringify(r), errs.slice(0, 4)); await b.close();
