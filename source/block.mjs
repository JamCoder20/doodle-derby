// After repeated crashes: how long the browser says no, and whether a fresh page helps
import { open } from './t.mjs'; const { b, p } = await open(640, 360, '#test', true); const s = await b.newBrowserCDPSession(); const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0);
const ask = () => p.evaluate(() => { const c = document.createElement('canvas'); let m = ''; c.addEventListener('webglcontextcreationerror', e => { m = e.statusMessage; }); const g = c.getContext('webgl2'); return g ? 'yes ' + g.isContextLost() : 'no ' + m; });
for (let i = 0; i < 4; i++) { await s.send('Browser.crashGpuProcess').catch(() => {}); await p.waitForTimeout(1500); console.log(T(), 'crash', i + 1, await ask()); }
await p.evaluate(() => { location.reload(); }); await p.waitForTimeout(3000); console.log(T(), 'page reloads itself', await ask()); await p.evaluate(() => { location.href = location.href.replace('#test', '?a=1#test'); }); await p.waitForTimeout(3000); console.log(T(), 'opens another address', await ask());
for (let i = 0; i < 9; i++) { await p.waitForTimeout(15000); const a = await ask(); console.log(T(), a); if (a.startsWith('yes')) break; }
await p.reload(); await p.waitForTimeout(2000); console.log(T(), 'person reloads', await ask()); await b.close();
