// A graphics crash on the painting page, with the game running on its own clock (no test mode)
import { open } from './t.mjs'; const { b, p, errs } = await open(1280, 720, '', true); const s = await b.newBrowserCDPSession(), nap = n => p.waitForTimeout(n);
const key = async (k, n = 120) => { await p.keyboard.down(k); await nap(n); await p.keyboard.up(k); await nap(120); };
await nap(800); await key('Enter'); await key('Enter'); await key('Enter'); await nap(300); await key('ArrowDown'); await key('Enter'); await nap(500); console.log(await p.evaluate(() => derby.s.mode));
await p.screenshot({ path: 'shots/c2-0.png' }); await s.send('Browser.crashGpuProcess').catch(() => {}); await nap(5000); await p.screenshot({ path: 'shots/c2-1.png' });
await key('Escape'); await nap(600); await key('Enter'); await nap(1500); await p.screenshot({ path: 'shots/c2-2.png' }); console.log(await p.evaluate(() => [derby.s.mode, document.querySelector('#gl').getContext('webgl2').isContextLost(), document.querySelector('#gone').hidden])); console.log(errs); await b.close();
