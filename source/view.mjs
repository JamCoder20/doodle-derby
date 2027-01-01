// Is the road ahead ever hidden by scenery? node view.mjs theme  (paints the whole page in one theme on a few surprise tracks)
import { open } from './t.mjs'; const t = +process.argv[2], { b, p, errs, shot } = await open(800, 450);
await p.evaluate(() => { addPad(0); run(.1); join(1); pick(0, 1); });
for (let n = 0; n < 3; n++) {
  const r = await p.evaluate(([t, n]) => { const L = [[[-150, 60], [-150, -60], [0, 20], [150, -60], [150, 60], [0, 85]], [[-160, 60], [-165, -60], [-60, -80], [0, 0], [60, 75], [160, 70], [165, -70], [70, -75], [-10, 40]], [[-160, 80], [-160, -80], [-90, -80], [-80, 40], [-20, 40], [-10, -80], [70, -80], [80, 40], [160, 40], [160, 85]]][n];
    tap(0, 0); path(0, L); if (derby.s.D.phase === 'pen') tap(0, 0); run(1.3); while (derby.s.D.theme !== t) tap(0, 5); brush(0, [[-190, 0], [190, 0]]); done(0); run(8); let looks = 0, hid = 0, tris = 0, worst = 0, streak = 0, near = 0;
    const V = derby.s.world.scene.position.constructor, things = []; derby.s.world.scene.traverse(o => { if ((o.isInstancedMesh && o.count && !o.userData.x) || o.userData.rock) things.push(o); });
    window.drive = () => { const r = derby.s.race, k = r.karts.find(k => k.human && !k.player); P[0].axes[0] = r.follow(k, 0); set(0, 7, 1); };
    for (let i = 0; i < 160; i++) { run(.15); const s = derby.s, k = s.race.karts.find(k => k.human && !k.player), c = s.G.cams[0], P2 = s.track.path; let bad = 0; for (const d of [12, 22, 32]) { const q = P2.at(k.prog + d), a = c.position, e = new V(q.x, q.y + 1, q.z), dir = e.clone().sub(a), l = dir.length(); const RC = derby.ray; const h = RC(a, dir.normalize(), l - 1, things); looks++; if (h) { hid++; if (d < 30) bad = 1; } } streak = bad ? streak + 1 : 0; worst = Math.max(worst, streak); near += bad; }
    window.drive = null; set(0, 7, 0); P[0].axes[0] = 0; return { looks, hid, near, worstSeconds: worst * .15 }; }, [t, n]); console.log(t, n, JSON.stringify(r)); if (n === 2) { await p.evaluate(() => derby.frame(T += 16, true)); await shot('v' + t); }
  await p.evaluate(() => { tap(0, 9); while (derby.s.sel !== 2) tap(0, 13); tap(0, 0); run(.1); }); }
console.log(errs); await b.close();
