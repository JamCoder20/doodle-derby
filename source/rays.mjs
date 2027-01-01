// A bridge's shadow lies on something. It never hangs in the air like a dark sheet: node rays.mjs [tracks]
import { build } from 'esbuild'; import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const o = await build({ stdin: { contents: `import { buildWorld } from './src/world.js'; import { randomDrawing } from './src/library.js'; Object.assign(window, { buildWorld, randomDrawing });`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' });
const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: o.outputFiles[0].text });
console.log(await p.evaluate(n => {
  let s = 21; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = {}; Math.random = rnd;
  for (let t = 0; t < n; t++) { const r = randomDrawing(rnd); if (!r.track.bridges) continue; const th = [2, 3, 4, 5, 0][t % 5]; r.track.paint = th ? [[th, [-190, 0, 190, 0]]] : undefined; const w = buildWorld(r.track), P = r.track.path, q = out[th] ||= { worlds: 0, tris: 0, steep: 0, worst: 0, high: 0 }; q.worlds++;
    w.scene.traverse(m => { if (m.material?.color?.getHexString?.() !== '1b2350') return; const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 9) { q.tris++; const y = [a[i + 1], a[i + 4], a[i + 7]], d = Math.max(...y) - Math.min(...y); if (d > 1.2) q.steep++; q.worst = Math.max(q.worst, +d.toFixed(1)); } });
    w.dispose?.(); }
  return out; }, +process.argv[2] || 40)); await b.close();
