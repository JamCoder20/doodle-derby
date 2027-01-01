import * as THREE from 'three';
import { SCALE, PAGE, PEN, HALF, WALL, MAX_INK, MIN_LEN, buildTrack, closeLine, lengthOf, resample } from './track.js';
import { Race, TOP, YELLOW, GREEN, DRAFT, WIDER } from './race.js';
import { CITIES, randomDrawing, tidy, saved, save, forget, store, setting, keepSetting } from './library.js';
import { WT, wave } from './biomes.js';
import { Zaps } from './jelly.js';
import { mend, THEMES, tile } from './themes.js';
import { zoneGrid, themeAt, randomPaint, BRUSH, LAST, GW, GH, fillGaps } from './paint.js';
import { COLORS, INK, ROAD, DESK, PAPER, DOT, UP, makeCar, makePad, buildWorld, tag } from './world.js';
import { CARS } from './cars.js';
import { Show, slot, lostSlot, picture } from './abilities.js';
import { lookThrough, putBack, forget as forgetView } from './portal.js';
import { KINDS, across, STUN } from './items.js';
import { below, BLAST } from './heli.js';
import { helicopter, shade } from './helilook.js';
import { CODE, HIDDEN } from './secret.js';
import { poll, rumble, status } from './input.js';
import * as audio from './audio.js';

const $ = s => document.querySelector(s), ui = $('#ui'), sheet = $('#pad'), X = sheet.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- Button pictures --------------------------------------------------------
const glyph = (on, big = '') => `<svg class="glyph ${big}" viewBox="0 0 100 100">${[['t', 50, 20], ['l', 20, 50], ['r', 80, 50], ['b', 50, 80]].map(([k, x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="${on === k ? '#ffc21a' : '#fff'}" stroke="${INK}" stroke-width="7"/>`).join('')}</svg>`;
const STICK = `<svg class="glyph" viewBox="0 0 100 100"><path d="M4 50l18-16v32zM96 50 78 34v32z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="50" r="22" fill="#ffc21a" stroke="${INK}" stroke-width="7"/></svg>`;
const KEYCAP = { keys1: { a: 'Enter', back: 'Backspace', go: '↑', steer: '← →', lb: '↓', rb: '↑', drift: 'Space', top: 'Space', pen: '/', paint: 'Space', lt: ',', prev: ',', next: '.', view: 'Esc', move: 'Arrow keys' }, keys2: { a: 'E', back: 'X', go: 'W', steer: 'A D', lb: 'S', rb: 'W', drift: 'Shift', top: 'Shift', pen: 'Z', paint: 'Shift', lt: 'Q', prev: 'Q', next: 'R', view: 'P', move: 'W A S D' } };
const btn = (dev, on) => KEYCAP[dev] ? `<kbd>${KEYCAP[dev][on]}</kbd>` : ({ lb: 'L', rb: 'R', prev: 'L', next: 'R' })[on] ? `<kbd class="bump">${{ lb: 'LB', rb: 'RB', prev: 'LB', next: 'RB' }[on]}</kbd>` : on === 'go' || on === 'paint' ? '<kbd class="trig">RT</kbd>' : on === 'lt' ? '<kbd class="trig">LT</kbd>' : on === 'view' ? '<kbd class="view1">−</kbd>' : on === 'steer' || on === 'move' ? STICK : glyph(on === 'back' ? 'r' : on === 'drift' || on === 'pen' ? 'l' : on === 'top' ? 't' : 'b');
const ord = n => ['1st', '2nd', '3rd'][n - 1] || n + 'th', ordHtml = n => `${n}<small>${ord(n).slice(-2)}</small>`;

// ---- Renderer ---------------------------------------------------------------
let R, canvas = $('#gl'), gone = 0, crashes = 0; // gone: the picture is lost right now. crashes: how often that happened
const start = () => { R = new THREE.WebGLRenderer({ canvas, antialias: !crashes, powerPreference: 'high-performance' }); R.autoClear = false; R.setScissorTest(true); canvas.addEventListener('webglcontextlost', lose); };
// The graphics driver can crash. Then the whole picture turns white, and the browser may refuse to bring it back: after a second crash for about two minutes.
// So everything waits, the game asks for a new canvas until it gets one, and then goes on where it was. The new picture is lighter to draw, so that it doesn't happen again.
function lose(e) { if (gone || e.target !== canvas) return; gone = ++crashes; snd.hum([]); canvas.style.visibility = 'hidden'; $('#gone').hidden = false; setTimeout(wake3d, 700, 1000); }
function wake3d(wait) {
  const old = canvas, was = R, shout = console.error; canvas = old.cloneNode(); console.error = () => {}; // three.js complains about each no
  try { start(); if (R.getContext().isContextLost()) throw 0; } catch { canvas = old; R = was; return setTimeout(wake3d, wait, Math.min(wait * 1.5, 5000)); } finally { console.error = shout; }
  old.replaceWith(canvas); forgetView(); mend(); try { was.dispose(); } catch { /* it is gone anyway */ }
  gone = 0; quality = Math.max(0.5, quality * 0.7); judge = false; slow = 0; resize(); canvas.style.visibility = ''; $('#gone').hidden = true;
}
try { start(); }
catch { ui.innerHTML = '<div class="oops">This game needs 3D graphics (WebGL), and this screen does not have them turned on.</div>'; throw new Error('WebGL is not available'); }
let twice = false, quality = 1, slow = 0, pace = 0, first = 0, late = 0.024, judge = false, SW = 1, SH = 1, scale = 1, dpr = 1;
function resize() {
  SW = innerWidth; SH = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(3.7e6 / (SW * SH)));
  R.setPixelRatio(dpr * quality); R.setSize(SW, SH, false); // never more than about a 1440p picture, even on a 4K TV
  scale = Math.min(SW / (PAGE.x * 2 + 14), SH / (PAGE.z * 2 + 10)); sheet.width = SW * dpr; sheet.height = SH * dpr;
}
addEventListener('resize', resize); resize();
function view(scene, cam, x, y, w, h, bg = '#000', part) { R.setViewport(x, SH - y - h, w, h); R.setScissor(...(part || [x, SH - y - h, w, h])); R.setClearColor(bg); R.clear(); R.render(scene, cam); }
function draw(scene, cam, x, y, w, h, bg) { cam.aspect = w / h; cam.updateProjectionMatrix(); view(scene, cam, x, y, w, h, bg); }
const stage = new THREE.Scene(), stageCam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
stage.add(new THREE.HemisphereLight('#fff', '#ffe3c2', 2.4)); { const l = new THREE.DirectionalLight('#fff', 2); l.position.set(3, 6, 5); stage.add(l); }

// ---- State ------------------------------------------------------------------
let abilities = setting('abilities', 'on') !== 'off', cpus = setting('cars', 'on') !== 'off', hard = setting('drivers', 'normal') === 'hard', gp = null, page = 0, sure = -1, mode = 'join', players = [], artist = 0, D = null, track = null, world = null, race = null, G = null, paused = null, now = 0, since = 0, devs = new Map(), sel = 0, demo = null, lastHtml = '', order = null; // order: how the race before ended, for the next starting grid
const setMode = m => { mode = m; since = now; sheet.hidden = m !== 'draw'; lastHtml = ''; };
const html = h => { if (h !== lastHtml) ui.innerHTML = lastHtml = h; };
const cam = new THREE.PerspectiveCamera(50, 1, 0.5, 2600);
// Beeps are a bit quieter in the menus, but not on the player page or in a race.
const snd = { ...audio, play: n => audio.play(n, ['tick', 'ok', 'back'].includes(n) && mode !== 'join' && (mode !== 'race' || !!paused)) };
const someoneHere = () => players.some(p => devs.has(p.dev));

// ---- Join screen ------------------------------------------------------------
const free = (from, step, me) => { for (let i = 0, c = from; i < 8; i++, c = (c + step + 8) % 8) if (!players.some(p => p !== me && p.color === c)) return c; return from; };
const shown = {}, show = (c, s) => shown[c + '/' + s] ||= (k => { k.visible = false; stage.add(k); return k; })(makeCar(c, 0, CARS[s][0]));
const LOGO = `<div class="logo">Doodle Derby<svg viewBox="0 0 600 60" preserveAspectRatio="none"><path d="M12 34C90 4 150 58 240 32S400 8 470 34s90 10 118-8" fill="none" stroke="#f23a4c" stroke-width="27" stroke-linecap="round"/><path d="M12 34C90 4 150 58 240 32S400 8 470 34s90 10 118-8" fill="none" stroke="${ROAD}" stroke-width="19" stroke-linecap="round"/><path d="M12 34C90 4 150 58 240 32S400 8 470 34s90 10 118-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="14 12"/></svg></div>`;
const STAR = `<svg class="star" viewBox="0 0 100 100"><path d="M50 8l13 27 30 4-22 21 6 30-27-15-27 15 6-30L7 39l30-4z" fill="#fff" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/></svg>`; // learning mode is on
// Secrets on the keyboard go to whoever plays on it, or else to player 1.
const typist = () => players.find(p => KEYCAP[p.dev]) || players[0];
const GIFTS = [['orange', 'stingray'], ['pink', 'monster'], ['green', 'mustang']].map(([hit, car]) => ({ hit, color: COLORS.findIndex(c => c.name.toLowerCase() === hit), car: CARS.findIndex(c => c[0] === car) }));
// Secrets: the orange Corvette, the pink monster truck and the green Mustang, ready to go. Anyone else in that color gets the one that this player had.
function give({ color, car }, p, dev) {
  if (!p) { if (players.length > 3) return; players.push(p = { dev, color: free(players.length, 1), car: 0, wins: 0, learn: false }); }
  const other = players.find(q => q !== p && q.color === color); if (other) other.color = p.color;
  Object.assign(p, { color, car, ready: true }); snd.play('rev');
}
function joinStep() {
  for (const [id, d] of devs) {
    const p = players.find(q => q.dev === id), gift = GIFTS.find(g => d.hit[g.hit]); if (gift) { give(gift, d.pad ? p : typist(), id); continue; }
    if (!p) { if (d.hit.a && players.length < 4) { players.push({ dev: id, color: free(players.length, 1), car: 0, wins: 0, learn: false }); snd.play('ok'); } continue; }
    if (d.hit.b) { if (p.ready) p.ready = false; else players = players.filter(q => q !== p); snd.play('back'); continue; }
    if (!p.ready && (d.hit.left || d.hit.right)) { p.car = (p.car + (d.hit.right ? 1 : CARS.length - 1)) % CARS.length; snd.play('tick'); }
    if (!p.ready && (d.hit.lb || d.hit.rb)) { const s = d.hit.rb ? 1 : -1; p.color = free((p.color + s + 8) % 8, s, p); snd.play('tick'); }
    if (!p.ready && d.hit.top) { p.learn = !p.learn; snd.play(p.learn ? 'green' : 'back'); } // a secret: no words about it, only a star once it is on
    if (!d.hit.a) continue;
    if (!p.ready) { p.ready = true; snd.play('rev'); }
    else if (p === players[0] && players.every(q => q.ready)) { snd.play('ok'); artist = 0; return toMenu(); } // player 1 has the Go button, once everyone is ready
  }
  if (players.some(p => !devs.has(p.dev))) players = players.filter(p => devs.has(p.dev));
  const cards = [0, 1, 2, 3].map(i => {
    const p = players[i];
    if (!p) return `<div class="card empty">${glyph('b', 'big')}<div>Press the<br>bottom button<br>to join</div></div>`;
    return `<div class="card" style="--c:${COLORS[p.color].c}"><div class="stage"><canvas></canvas></div><div class="badge">P${i + 1}</div>${p.learn ? STAR : ''}${p.ready ? '<div class="info ok"><div class="ready">Ready!</div></div>' : `<div class="info pick"><div class="name"><i></i>${CARS[p.car][1]}<i class="r"></i></div><div class="or">${btn(p.dev, 'lb')}<b class="dot"></b>${btn(p.dev, 'rb')} Color</div><div class="or">${btn(p.dev, 'a')} Ready?</div></div>`}</div>`;
  }).join('');
  const pads = [...devs.values()].some(d => d.pad), hint = status.blocked ? 'Controllers are blocked for this page' : pads ? 'Controller found! Press its bottom button' : 'No controller found yet. Press any button on it';
  html(`<div class="screen">${LOGO}<div class="cards">${cards}</div>${players.length && !players.every(p => p.ready) ? `<div class="go wait">Waiting for ${players.map((p, i) => p.ready ? '' : `P${i + 1}`).filter(Boolean).join(', ')}</div>` : players.length ? `<div class="go"><div class="badge" style="--c:${COLORS[players[0].color].c}">P1</div>Go! ${btn(players[0].dev, 'a')}</div>` : `<div class="hint">${hint}</div>`}</div>`);
}
function flyover(t) {
  if (!demo) {
    const p = []; for (let i = 0; i < 200; i++) { const a = i / 200 * 6.283; p.push([150 * Math.sin(a + 1), 78 * Math.sin(2 * a + 2)]); }
    const tr = buildTrack(p); tr.paint = [[1, [-150, -70, -150, 70]], [2, [-50, -80, -40, 80]], [5, [60, 80, 50, -80]], [4, [160, -80, 160, 80]]]; demo = { ...buildWorld(tr), path: tr.path, m: {} };
  }
  const s = calm ? 40 : t * 14, a = demo.path.at(s), b = demo.path.at(s + 42);
  demo.mood(demo.m, demo.look[Math.floor((s % demo.path.len) / demo.path.ds) % demo.path.N], 0.03);
  cam.fov = 52; cam.up.set(0, 1, 0); cam.position.set(a.x, a.y + 15, a.z); cam.lookAt(b.x, b.y + 1, b.z); draw(demo.scene, cam, 0, 0, SW, SH);
}
// Each car is drawn extra big in a corner first and then shrunk into its card, so it stays sharp even when the rest of the picture is softened for speed.
function drawJoin(t) {
  const pr = R.getPixelRatio(), W = R.domElement.width, H = R.domElement.height, sharp = Math.min(devicePixelRatio || 1, 3);
  document.querySelectorAll('.stage').forEach((el, i) => {
    const p = players[i], r = el.getBoundingClientRect(); if (!p) return; const k = show(p.color, p.car); k.visible = true; k.rotation.y = calm ? 0.7 : t * 0.9 + i;
    const w = Math.round(r.width * sharp), h = Math.round(r.height * sharp), z = Math.min(2, W / (w + 4), H / (h + 4)), a = Math.floor(w * z), b = Math.floor(h * z), c = el.firstChild;
    stageCam.position.set(0, 3.6, 8.6); stageCam.lookAt(0, 0.75, 0); draw(stage, stageCam, 0, 0, (a + 2) / pr, (b + 2) / pr, new THREE.Color(COLORS[p.color].c).lerp(new THREE.Color('#fff'), 0.68)); k.visible = false;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 1, 1, a, b, 0, 0, w, h);
  });
  flyover(t);
}
function toJoin() { order = null; players.forEach(p => { p.ready = false; }); endRace(); D = null; gp = null; setMode('join'); }

// ---- Menus ------------------------------------------------------------------
const list = (items, cls = '') => `<div class="menu ${cls}">${items.map((t, i) => `<div class="${i === sel ? 'sel' : ''}">${t}</div>`).join('')}</div>`;
// Lets players move through a list. In the main menu that is only player 1. Returns the row that was picked, or -2 for "go back".
const lead = () => players.find(p => devs.has(p.dev)); // player 1, or the next one along if their controller is off
function choose(count, only = players, bar) {
  for (const p of only) {
    const h = devs.get(p.dev)?.hit; if (!h) continue;
    if ((h.left || h.right) && bar?.(h.right ? 1 : -1)) return -1;
    if (h.up || h.down || h.left || h.right) { sel = (sel + (h.down || h.right ? 1 : count - 1)) % count; snd.play('tick'); }
    if (h.b) { snd.play('back'); return -2; } if (h.a) { snd.play('ok'); return sel; }
  }
  return -1;
}
function toMenu() { order = null; endRace(); D = null; gp = null; sel = 0; setMode('menu'); }
function menuStep() {
  if (!someoneHere()) return toJoin();
  html(`<div class="screen">${LOGO}<div class="panel">${list([`Grand Prix<small>4 races for points</small>`, `Quick race<small>Draw one track</small>`, `Saved tracks<small>${saved().length || 'None yet'}</small>`, 'Settings', 'Change players'], 'wide')}</div></div>`);
  const k = choose(5, [lead()]); if (k === -1) return; if (k === -2 || k === 4) return toJoin(); if (k === 3) { sel = 0; return setMode('settings'); }
  if (k === 0) return toRules(); if (k === 1) return toDraw(); page = 0; sel = 0; sure = -1; setMode('saved');
}
function settingsStep() {
  if (!someoneHere()) return toJoin();
  html(`<div class="screen"><div class="panel"><h1>Settings</h1>${list([`Abilities: ${abilities ? 'default' : 'off'}<small>${abilities ? 'You choose for each Grand Prix' : 'Off in every race'}</small>`, `Computer cars: ${cpus ? 'default' : 'off'}<small>${cpus ? 'You choose for each Grand Prix' : 'Off in every race'}</small>`, `Computer drivers: ${hard ? 'hard' : 'normal'}`, volumeBar('music'), volumeBar('sounds'), 'Back'], 'wide')}</div></div>`);
  const k = choose(6, [lead()], by => (sel === 3 || sel === 4) && turn(sel === 3 ? 'music' : 'sounds', by)); if (k === -1 || k === 3 || k === 4) return;
  if (k === 0) keepSetting('abilities', (abilities = !abilities) ? 'on' : 'off'); else if (k === 1) keepSetting('cars', (cpus = !cpus) ? 'on' : 'off'); else if (k === 2) keepSetting('drivers', (hard = !hard) ? 'hard' : 'normal'); else { toMenu(); sel = 3; }
}
const LOUD = { music: 'Music', sounds: 'Sound effects' }, volumeBar = n => `<span class="vol">${LOUD[n]}<b><i style="width:${snd.volume(n) * 10}%"></i></b></span>`;
for (const n in LOUD) snd.setVolume(n, clamp(Math.round(+setting(n, 7)) || 0, 0, 10));
function turn(n, by) { snd.setVolume(n, keepSetting(n, clamp(snd.volume(n) + by, 0, 10))); snd.play('ok'); return true; }
// A tiny picture of the finished ground, gaps filled in, for the saved tracks page
const grounds = new Map();
function ground(paint) {
  const key = JSON.stringify(paint); if (grounds.has(key)) return grounds.get(key);
  const g = paint.length ? fillGaps(zoneGrid(paint)) : zoneGrid([]).fill(1), c = document.createElement('canvas'); c.width = GW; c.height = GH; const x = c.getContext('2d'), im = x.createImageData(GW, GH), K = THEMES.map(t => new THREE.Color(t.ground).getHex());
  g.forEach((t, i) => im.data.set([K[t] >> 16, K[t] >> 8 & 255, K[t] & 255, 255], i * 4)); x.putImageData(im, 0, 0); const u = c.toDataURL(); grounds.set(key, u); return u;
}
const thumb = t => { const d = 'M' + t.pts.map(q => q.join(' ')).join('L') + 'Z', z = `<image href="${ground(t.paint || [])}" x="-200" y="-112" width="400" height="224"/>`; return `<svg viewBox="-200 -112 400 224">${z}<path d="${d}" fill="none" stroke="${COLORS[t.color].c}" stroke-width="19"/><path d="${d}" fill="none" stroke="${ROAD}" stroke-width="13"/></svg>`; };
const plain = t => t.replace(/[<>&"]/g, '');
// Builds the road of a saved track again. Returns null if it can't be driven.
function revive(t) { const b = buildTrack(t.pts); return b.error ? null : Object.assign(b, { name: t.name, color: t.color, pts: t.pts, paint: t.paint || [], saved: true }); }
const pics = L => L.slice(page * 6, page * 6 + 6).map((t, i) => `<div class="pic ${page * 6 + i === sel ? 'on' : ''}">${thumb(t)}${plain(t.name)}</div>`).join(''), step3 = (h, n) => { const go = (h.right ? 1 : 0) - (h.left ? 1 : 0) + ((h.down ? 1 : 0) - (h.up ? 1 : 0)) * 3; if (!go || sel + go < 0 || sel + go >= n) return false; sel += go; snd.play('tick'); return true; };
// Puts the hidden tracks in the saved ones when the code goes in with the left trigger held. Ones that are already there are not added again.
let typing = [];
function hidden(d) {
  if (!d.lt) typing = []; else for (const n of ['up', 'down', 'left', 'right']) if (d.hit[n]) typing = [...typing, n].slice(-CODE.length);
  if (typing.join() !== CODE.join() && ![...devs.values()].some(q => q.hit.secret)) return false;
  typing = []; const has = t => saved().some(o => JSON.stringify(o.pts) === JSON.stringify(t.pts)); for (const t of [...HIDDEN].reverse()) if (!has(t)) save({ ...t });
  sel = 0; sure = -1; snd.play(HIDDEN.every(has) ? 'green' : 'back'); return true;
}
function savedStep() {
  if (!someoneHere()) return toJoin(); hidden(devs.get(lead().dev));
  const L = saved(), n = L.length; sel = clamp(sel, 0, Math.max(0, n - 1));
  for (const p of [lead()]) {
    const h = devs.get(p.dev)?.hit; if (!h) continue;
    if (h.b) { snd.play('back'); if (sure >= 0) { sure = -1; continue; } return toMenu(); }
    if (!n) { if (h.a) return toMenu(); continue; }
    if (step3(h, n)) sure = -1;
    if (h.top) { snd.play('back'); if (sure === sel) { forget(sel); sure = -1; return; } sure = sel; }
    else if (h.a) { const b = revive(L[sel]); if (!b) { snd.play('back'); continue; } snd.play('ok'); track = b; return startRace(true); }
  }
  page = Math.floor(sel / 6); const dev = lead().dev;
  const cards = pics(L);
  html(`<div class="screen"><div class="panel gallery"><h1>Saved tracks</h1>${n ? `<div class="pics">${cards}</div>` : '<p class="none">Nothing here yet. After a race, pick "Save this track".</p>'}<p>${sure >= 0 ? `Throw it away? ${btn(dev, 'top')} Yes <s></s> ${btn(dev, 'back')} No` : n ? `${btn(dev, 'a')} Race <s></s> ${btn(dev, 'top')} Throw away <s></s> ${btn(dev, 'back')} Back${n > 6 ? ` <s></s> Page ${page + 1} of ${Math.ceil(n / 6)}` : ''}` : `${btn(dev, 'back')} Back`}</p></div></div>`);
}

// ---- Grand Prix -------------------------------------------------------------
const OLD = 0.7; // how many of the races that nobody draws for use a saved track. The others are surprise tracks
const RACES = 4, POINTS = [8, 6, 4, 3, 2, 1], GRID = 6; // cars in a race
const ride = () => Math.random() * CARS.length | 0; // computer cars turn up in any car
// First a little page with the rules. Player 1 picks, like in the main menu.
const rules = { saved: setting('gp-tracks', 'draw') === 'saved', cars: setting('gp-cars', 'on') !== 'off', mode: setting('gp-abilities', 'all'), kinds: setting('gp-kinds', KINDS.join()).replace('shortcut', 'portal').split(',').filter(k => KINDS.includes(k)), at: 0 };
const MODES = ['all', 'custom', 'none'], CALLED = { splat: 'Splat', boost: 'Boost', double: 'Double boost', shield: 'Shield', smoke: 'Smoke cloud', gun: 'Blaster', homing: 'Homing missile', first: 'First place missile', super: 'Super speed', grow: 'Grow', portal: 'Portal' };
if (!MODES.includes(rules.mode)) rules.mode = 'all';
const custom = () => abilities && rules.mode === 'custom';
function toRules() { endRace(); D = null; gp = null; sel = custom() ? 4 : 3; setMode('rules'); }
function rulesStep() {
  if (!someoneHere()) return toJoin();
  const n = saved().length, room = GRID - players.length, on = cpus && rules.cars, m = abilities ? rules.mode : 'off', c = COLORS[lead().color].c, dev = lead().dev;
  const rows = ['tracks', 'cars', 'abilities', ...(custom() ? ['kinds'] : []), 'start'], row = rows[sel];
  const tracks = !rules.saved ? ['draw new ones', players.length < RACES ? `Everyone draws${n ? ' or picks' : ''} one, then ${n ? 'mostly saved' : 'surprise'} tracks` : `Everyone draws${n ? ' or picks' : ''} one`] : ['random saved ones', n >= RACES ? `Picked from your ${n} saved tracks` : n ? `You have ${n} saved, so you draw ${RACES - n}` : `None saved yet, so you draw all ${RACES}`];
  const cars = [on ? 'on' : 'off', !cpus ? 'Turned off in Settings' : on ? `${room} of them join the race` : 'Only players race'];
  const boxes = { all: 'Every ability can turn up', custom: row === 'kinds' ? `${CALLED[KINDS[rules.at]]}: ${rules.kinds.includes(KINDS[rules.at]) ? 'on' : 'off'}` : rules.kinds.length ? `${rules.kinds.length} of ${KINDS.length} picked` : 'None picked, so no mystery boxes', none: 'Just racing, no mystery boxes', off: 'Turned off in Settings' }[m];
  const icons = `<div class="kinds">${KINDS.map((k, i) => `<i class="${rules.kinds.includes(k) ? '' : 'no'} ${row === 'kinds' && i === rules.at ? 'at' : ''}">${picture(k, c)}</i>`).join('')}</div>`;
  const text = { tracks: `Tracks: ${tracks[0]}<small>${tracks[1]}</small>`, cars: `Computer cars: ${cars[0]}<small>${cars[1]}</small>`, abilities: `Abilities: ${m}<small>${boxes}</small>`, kinds: icons, start: 'Start!' };
  html(`<div class="screen"><div class="panel"><h1>Grand Prix</h1>${list(rows.map(r => text[r]), 'wide rules')}<p>${row === 'kinds' ? `${btn(dev, 'move')} Move <s></s> ` : ''}${btn(dev, 'a')} ${row === 'start' ? 'Start' : row === 'kinds' ? 'On or off' : 'Change'} <s></s> ${btn(dev, 'back')} Back</p></div></div>`);
  // Changes the row that is picked. by: 1 for right or A, -1 for left. Returns false when Settings has it switched off.
  const change = by => {
    if (row === 'tracks') keepSetting('gp-tracks', (rules.saved = !rules.saved) ? 'saved' : 'draw');
    else if (row === 'cars') { if (!cpus) return false; keepSetting('gp-cars', (rules.cars = !rules.cars) ? 'on' : 'off'); }
    else { if (!abilities) return false; rules.mode = keepSetting('gp-abilities', MODES[(MODES.indexOf(rules.mode) + by + 3) % 3]); }
    return true;
  };
  const k = choose(rows.length, [lead()], by => {
    if (row === 'start') return false; if (row === 'kinds') { rules.at = (rules.at + by + KINDS.length) % KINDS.length; snd.play('tick'); return true; }
    snd.play(change(by) ? 'tick' : 'back'); return true;
  });
  if (k === -1) return; if (k === -2) return toMenu(); if (row === 'start') return startGP(); if (row !== 'kinds') return change(1);
  const w = KINDS[rules.at]; rules.kinds = KINDS.filter(q => (q === w) !== rules.kinds.includes(q)); keepSetting('gp-kinds', rules.kinds.join());
}
function startGP() {
  const rest = COLORS.map((_, i) => i).filter(i => !players.some(p => p.color === i)).sort(() => Math.random() - 0.5).slice(0, cpus && rules.cars ? GRID - players.length : 0);
  gp = { round: 0, cpus: rest, rides: rest.map(ride), score: {}, drawn: [], kept: [], names: [], draw: players.length, kinds: rules.mode === 'all' || (rules.mode === 'custom' && rules.kinds.length > 0 && rules.kinds) }; [...rest, ...players.map(p => p.color)].forEach(c => { gp.score[c] = 0; });
  order = null; const pile = saved().map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(q => q[1]), old = () => { while (pile.length) { const t = pile.pop(), b = revive(t); if (b) { gp.names.push(t.name); return b; } } return null; }; gp.old = old;
  if (rules.saved) {
    while (gp.kept.length < RACES) { const t = old(); if (!t) break; gp.kept.push(t); }
    gp.draw = RACES - gp.kept.length;
  } else for (let i = players.length; i < RACES; i++) gp.kept.push((Math.random() < OLD && old()) || null); // null: a surprise track
  nextDrawing();
}
// All the drawing happens before the first race. When saved tracks need company, the players take turns until there are four.
function nextDrawing() { if (gp.drawn.length >= gp.draw) return nextRound(); artist = gp.drawn.length % players.length; toDraw(); }
// First the new drawings, then the saved and surprise tracks.
const upNext = () => [...gp.drawn, ...gp.kept][gp.round];
function nextRound() { const t = upNext(); if (!t) return toDraw(true); track = t; startRace(true); }

// ---- Drawing ----------------------------------------------------------------
function toDraw(auto) {
  newPage(); setMode('draw'); if (!auto) return;
  const { pts, track: t } = randomDrawing(); D.auto = pts; D.built = t; D.color = pickOne([0, 1, 2, 3, 4, 5, 6, 7]); D.phase = 'auto'; D.t = now; [D.x, D.z] = pts[0];
}
function newPage() { endRace(); D = { color: players[artist].color, theme: 1, paint: [], line: null, pts: [], ink: 0, x: -60, z: 70, vx: 0, vz: 0, phase: 'pen', note: '', noteT: 0, penT: 0, ask: 0 }; }
const tell = (text, ms = 2600) => { D.note = text; D.noteT = now + ms; };
function drawStep(dt) {
  // The view button (the little minus) leaves the drawing: the artist's, or anyone's while a surprise track draws itself.
  if (players.some((p, i) => (D.auto || i === artist) && devs.get(p.dev)?.hit.view)) { snd.play('back'); return toMenu(); }
  if (D.phase === 'build') { if (now - D.t > 60) finishDrawing(); return; }
  if (D.phase === 'morph') { if (now - D.t > 1000) startPaint(); return; }
  if (D.phase === 'autopaint') return autoPaint();
  if (D.phase === 'auto') { // the pen draws a surprise track by itself
    const k = clamp((now - D.t - 500) / 2600, 0, 1), n = Math.floor(k * D.auto.length); D.pts = D.auto.slice(0, n); [D.x, D.z] = D.auto[Math.min(n, D.auto.length - 1)];
    if (n && now > D.penT) { snd.play('pen'); D.penT = now + 90; }
    if (k >= 1 || (now - D.t > 300 && players.some(p => devs.get(p.dev)?.hit.a))) { D.full = D.auto; finishDrawing(D.built); } return drawHud();
  }
  // If the artist's controller goes away, someone else takes the pen.
  if (!devs.has(players[artist].dev)) {
    const i = players.findIndex(p => devs.has(p.dev)); if (i >= 0) { artist = i; D.color = players[i].color; } else for (const [id, d] of devs) if (d.hit.a) { players[artist].dev = id; break; }
    if (!devs.has(players[artist].dev)) return drawHud();
  }
  const d = devs.get(players[artist].dev), P = D.pts;
  if (D.phase === 'paint') return paintStep(d, dt); if (D.pick) return pickStep(d);
  if (gp && d.hit.lt) { if (choices().length) { D.pick = true; sel = 0; D.vx = D.vz = 0; snd.play('ok'); } else { tell(saved().length ? 'All your saved tracks are in already' : 'No saved tracks yet'); snd.play('back'); } return drawHud(); }
  if (d.b && P.length) { // hold to rub out
    let n = 240 * dt; while (n > 0 && P.length) { const q = P.pop(), o = P[P.length - 1]; D.x = q[0]; D.z = q[1]; if (o) n -= Math.hypot(q[0] - o[0], q[1] - o[1]); }
    D.ink = lengthOf(P); D.vx = D.vz = 0; if (now > D.penT) { snd.play('pen'); D.penT = now + 90; }
    return drawHud();
  }
  glide(d, dt, 92, PEN);
  if (!P.length) { if (d.hit.a) { P.push([D.x, D.z]); snd.play('ok'); D.note = ''; } return drawHud(); }
  const e = P[P.length - 1], step = Math.hypot(D.x - e[0], D.z - e[1]);
  if (step > 3 && !(D.again && D.ink > MAX_INK)) { P.push([D.x, D.z]); D.ink += step; if (now > D.penT) { snd.play('pen'); D.penT = now + 90; } }
  const home = Math.hypot(D.x - P[0][0], D.z - P[0][1]);
  if (D.again && home > 25 && D.ink < MAX_INK) D.again = false; // after painting, a finished line waits until it is changed or A is pressed
  if ((!D.again && ((D.ink > MIN_LEN && home < 15) || D.ink > MAX_INK)) || (d.hit.a && D.ink > MIN_LEN * 0.5)) { D.phase = 'build'; D.t = now; D.full = tidy([...P, ...closeLine(P)]); snd.play('ok'); }
  else if (d.hit.a) { tell('Keep going! Make it bigger first'); snd.play('back'); }
  drawHud();
}
// In a Grand Prix, a saved track can take the place of a drawing. Each one can be picked once.
const choices = () => saved().filter(t => !gp.drawn.some(b => b.saved && b.name === t.name));
function pickStep(d) {
  if (hidden(d)) return drawHud(); const L = choices(), h = d.hit; if (h.b) { D.pick = false; snd.play('back'); return drawHud(); } step3(h, L.length);
  if (h.a) {
    const t = L[sel], b = revive(t); if (!b) { snd.play('back'); return drawHud(); }
    const twin = gp.kept.findIndex(k => k?.name === t.name); if (twin >= 0) { gp.names.push(t.name); gp.kept[twin] = gp.old(); } // it was going to turn up later, so something else does
    snd.play('ok'); gp.names.push(t.name); gp.drawn.push(b); return nextDrawing();
  }
  drawHud();
}
function glide(d, dt, speed, edge) { // the pen glides a little, so even arrow keys make curves
  const l = Math.hypot(d.x, d.y), m = l > 1 ? 1 / l : 1, k = 1 - Math.exp(-8 * dt);
  D.vx += (d.x * m * speed - D.vx) * k; D.vz += (d.y * m * speed - D.vz) * k; D.x = clamp(D.x + D.vx * dt, -edge.x, edge.x); D.z = clamp(D.z + D.vz * dt, -edge.z, edge.z);
}
// ---- Painting themes with the thick marker ----------------------------------
function startPaint() {
  D.paint = D.paint.filter(s => s?.[1].length); D.grid = zoneGrid(D.paint); D.line = null; D.vx = D.vz = 0; D.t = now; D.phase = D.auto ? 'autopaint' : 'paint'; if (D.auto) D.plan = randomPaint(track.path); D.x = clamp(D.x, -PEN.x, PEN.x);
}
function dab(t, q, x, z) { const n = q.length; zoneGrid([[t, n ? [q[n - 2], q[n - 1], x, z] : [x, z]]], D.grid); q.push(x, z); }
const r1 = v => Math.round(v * 10) / 10;
function paintStep(d, dt) {
  if (D.ask) { // "Start the race?" The short wait keeps a double press from answering it
    if (now - D.ask > 250) { if (d.hit.b) { D.ask = 0; snd.play('back'); } else if (d.hit.a) { track.paint = D.paint; snd.play('ok'); if (!gp) return startRace(true); gp.drawn.push(track); return nextDrawing(); } }
    return drawHud();
  }
  if (d.hit.a) { D.ask = now; D.line = null; D.vx = D.vz = 0; snd.play('ok'); return drawHud(); }
  if (d.hit.pen) { D.phase = 'pen'; D.again = true; D.line = null; D.vx = D.vz = 0; D.note = ''; [D.x, D.z] = D.pts[D.pts.length - 1]; snd.play('back'); return drawHud(); } // back to the drawing. The paint stays
  if (d.hit.next || d.hit.prev) { D.theme = (D.theme + (d.hit.next ? 0 : LAST - 2)) % LAST + 1; D.line = null; snd.play('tick'); }
  if (d.hit.b) { if (D.paint.pop()) { D.grid = zoneGrid(D.paint); snd.play('pen'); } D.line = null; } // take back the last stroke
  glide(d, dt, 125, PAGE);
  if (d.hit.paint || (d.paint && !D.line && D.paint.length && (d.hit.next || d.hit.prev))) { D.line = []; D.paint.push([D.theme, D.line]); dab(D.theme, D.line, r1(D.x), r1(D.z)); snd.play('ok'); }
  else if (d.paint && D.line) { const n = D.line.length; if (Math.hypot(D.x - D.line[n - 2], D.z - D.line[n - 1]) > 4) { dab(D.theme, D.line, r1(D.x), r1(D.z)); if (now > D.penT) { snd.play('pen'); D.penT = now + 90; } } }
  if (!d.paint) D.line = null;
  drawHud();
}
// Surprise tracks paint themselves.
function autoPaint() {
  const all = D.plan.reduce((n, s) => n + s[1].length / 2, 0), upTo = Math.ceil(clamp((now - D.t) / 2200, 0, 1) * all); let seen = 0;
  if (now - D.t > 300 && players.some(p => devs.get(p.dev)?.hit.a)) { track.paint = D.plan; return startRace(true); }
  D.plan.forEach(([t, q], i) => { for (let k = 0; k < q.length; k += 2) if (seen++ < upTo) { const s = D.paint[i] ||= [t, []]; if (s[1].length <= k) { dab(t, s[1], q[k], q[k + 1]); D.x = q[k]; D.z = q[k + 1]; D.theme = t; if (now > D.penT) { snd.play('pen'); D.penT = now + 90; } } } });
  if (now - D.t > 2700) { track.paint = D.plan; return startRace(true); } drawHud();
}
function finishDrawing(built) {
  const t = built || buildTrack(D.full);
  if (t.error) { D.phase = 'pen'; snd.play('back'); tell(t.error === 'small' ? 'Too small for cars! Draw it bigger' : 'Too knotty for cars! Rub some out', 4000); return drawHud(); }
  track = t; const n = 260, a = resample(D.full, lengthOf([...D.full, D.full[0]]) / n).p, P = t.path;
  // The wobbly line slides into the finished road, starting from the closest matching point.
  let o = 0, best = 1e9; for (let i = 0; i < P.N; i++) { const q = Math.hypot(P.x[i] / SCALE - a[0][0], P.z[i] / SCALE - a[0][1]) + 0.05 * Math.min(i, P.N - i); if (q < best) { best = q; o = i; } }
  D.from = a; D.to = a.map((_, i) => { const q = P.at(o * P.ds + i / a.length * P.len); return [q.x / SCALE, q.z / SCALE, q.y]; });
  D.phase = 'morph'; D.t = now; t.name = D.name ||= trackName(); t.color = D.color; t.pts = D.full; snd.play('go');
}
const pickOne = a => a[Math.random() * a.length | 0];
const trackName = () => { const n = pickOne(CITIES.filter(c => !gp?.names.includes(c))); gp?.names.push(n); return n; }; // never the same city twice in one Grand Prix
function gallery(dev) {
  const L = choices(), n = L.length; page = Math.floor(sel / 6);
  return `<div class="screen dim"><div class="panel gallery"><h1>Pick a saved track</h1><div class="pics">${pics(L)}</div><p>${btn(dev, 'a')} Pick <s></s> ${btn(dev, 'back')} Draw instead${n > 6 ? ` <s></s> Page ${page + 1} of ${Math.ceil(n / 6)}` : ''}</p></div></div>`;
}
function drawHud() {
  const p = players[artist], dev = p.dev, auto = D.phase === 'auto' || D.built, part = !gp ? '' : auto ? `Race ${gp.round + 1} of ${RACES}: ` : gp.draw > 1 ? `Track ${gp.drawn.length + 1} of ${gp.draw}: ` : '', c = COLORS[D.color].c, on = D.pts.length, more = gp && gp.drawn.length + 1 < gp.draw, note = now < D.noteT && D.note;
  const painting = D.phase === 'paint', tip = auto ? 'This track is a surprise. Get ready!' : !devs.has(dev) ? `Turn the controller back on, or press ${glyph('b')} on another one`
    : painting ? `${btn(dev, 'paint')} Hold to paint <s></s> ${btn(dev, 'prev')}${btn(dev, 'next')} Theme <s></s> ${btn(dev, 'back')} Undo <s></s> ${btn(dev, 'pen')} Back to drawing <s></s> ${btn(dev, 'a')} ${more ? 'Done' : 'Race!'}` : note || (!on ? `${btn(dev, 'move')} Move <s></s> ${btn(dev, 'a')} Start drawing${gp && choices().length ? ` <s></s> ${btn(dev, 'lt')} Pick a saved track` : ''}` : D.ink > MIN_LEN * 0.5 ? `${btn(dev, 'move')} Back to the start <s></s> ${btn(dev, 'a')} Finish for me <s></s> ${btn(dev, 'back')} Rub out` : `${btn(dev, 'move')} Draw a big loop. Cross your line to make a bridge! <s></s> ${btn(dev, 'back')} Rub out`);
  const box = THEMES.map((k, i) => i && i <= LAST ? `<div class="${i === D.theme ? 'on' : ''}" style="--k:${k.ground}"><i></i>${k.name}</div>` : '').join('');
  html(auto ? `<div class="top mid">${part}Surprise track!</div><div class="tip">${tip}</div>` : `<div class="top"><div class="badge" style="--c:${c}">P${artist + 1}</div>${painting ? 'Paint!' : `${part}Draw your track!`}</div>${painting ? `<div class="box">${box}</div>` : `<div class="ink"><b style="background:${c}"></b></div>`}<div class="tip ${note ? 'loud' : ''}">${tip}</div>${D.ask ? `<div class="screen dim"><div class="panel"><h1>${more ? 'Done with your track?' : 'Start the race?'}</h1><p>${btn(dev, 'a')} Yes <s></s> ${btn(dev, 'back')} Keep painting</p></div></div>` : ''}${D.pick ? gallery(dev) : ''}`);
  const b = $('.ink b'); if (b) b.style.width = `${100 * clamp(1 - D.ink / MAX_INK, 0, 1)}%`;
}
const TX = x => SW / 2 + x * scale, TZ = z => SH / 2 + z * scale;
// Draws the line in short pieces, each with its own edge, so a later piece looks like it goes over an earlier one.
function stroke2d(p, closed, c, order) {
  const n = p.length, end = closed ? n : n - 1, list = [], road = i => { const t = p[closed ? (i + n) % n : clamp(i, 0, n - 1)][2] || 0; return t === 1 ? '#f5f0e3' : THEMES[t].road; }; // city roads are off-white here, so they stand out on the page
  for (let a = 0; a < end;) { let b = a + 1; while (b < end && b - a < 8 && road(b) === road(a)) b++; list.push([a, b]); a = b; }
  const run = (a, b, w, s, cap) => { X.beginPath(); for (let i = a; i <= b; i++) { const q = closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]; X[i === a ? 'moveTo' : 'lineTo'](TX(q[0]), TZ(q[1])); } X.lineWidth = w * scale; X.strokeStyle = s; X.lineCap = cap; X.stroke(); };
  X.lineJoin = 'round'; if (order) list.sort((a, b) => order(a[0]) - order(b[0]));
  for (const [a, b] of list) {
    if (b - a > 2 && !(order && order(a) < 700)) run(a + 1, b - 1, 2 * WALL + 2.4, '#fff', 'butt'); run(a - 1, b + (order ? 1 : 0), 2 * WALL + 1.2, c, order ? 'butt' : 'round');
    if (closed || a > 0) for (let i = a - 4; i < a; i++) if (closed || i >= 0) run(i, i + 2, 2 * HALF, road(i), 'butt'); // repaint the end of the piece before
    run(a, b + (order ? 1 : 0), 2 * HALF, road(a), 'butt'); if (!closed && (a === 0 || b === end)) { const q = p[a === 0 ? 0 : end]; X.beginPath(); X.arc(TX(q[0]), TZ(q[1]), HALF * scale, 0, 7); X.fillStyle = road(a); X.fill(); if (a === 0 && b === end) { const e = p[0]; X.beginPath(); X.arc(TX(e[0]), TZ(e[1]), HALF * scale, 0, 7); X.fill(); } }
  }
  if (closed && !order) for (let i = -3; i < 6; i++) run(i, i + 2, 2 * HALF, road(i), 'round'); // tidy the join at the start
}
function drawSheet() {
  const c = COLORS[D.color].c; X.setTransform(dpr, 0, 0, dpr, 0, 0); X.fillStyle = DESK; X.fillRect(0, 0, SW, SH);
  X.fillStyle = PAPER; X.fillRect(TX(-PAGE.x), TZ(-PAGE.z), PAGE.x * 2 * scale, PAGE.z * 2 * scale); X.fillStyle = DOT;
  for (let x = -PAGE.x + 5; x < PAGE.x; x += 10) for (let z = -PAGE.z + 5; z < PAGE.z; z += 10) { X.beginPath(); X.arc(TX(x), TZ(z), 0.7 * scale, 0, 7); X.fill(); }
  const P = D.pts;
  if (D.phase === 'morph') { const k = calm ? 1 : ease(clamp((now - D.t) / 750, 0, 1)), p = D.from.map((q, i) => [q[0] + (D.to[i][0] - q[0]) * k, q[1] + (D.to[i][1] - q[1]) * k]); return stroke2d(p, true, c, i => D.to[Math.min(i + 4, D.to.length - 1)][2] * 1000 + i); }
  if (D.phase === 'paint' || D.phase === 'autopaint') {
    X.save(); X.beginPath(); X.rect(TX(-PAGE.x), TZ(-PAGE.z), PAGE.x * 2 * scale, PAGE.z * 2 * scale); X.clip(); X.lineCap = X.lineJoin = 'round';
    for (const s of D.paint) if (s?.[1].length) { const [t, q] = s, f = X.createPattern(tile(t), 'repeat'); f.setTransform(new DOMMatrix([scale / 16, 0, 0, scale / 16, TX(-PAGE.x), TZ(-PAGE.z)])); X.strokeStyle = f; X.lineWidth = BRUSH * 2 * scale; X.beginPath(); X.moveTo(TX(q[0]), TZ(q[1])); for (let i = 2; i < q.length; i += 2) X.lineTo(TX(q[i]), TZ(q[i + 1])); if (q.length === 2) X.lineTo(TX(q[0]) + 0.1, TZ(q[1])); X.stroke(); }
    X.restore(); stroke2d(D.to.map(q => [q[0], q[1], themeAt(D.grid, q[0], q[1])]), true, c, i => D.to[Math.min(i + 4, D.to.length - 1)][2] * 1000 + i);
    { const q = track.path.at(track.path.ds * 2), u = HALF * 2 * scale; checker(X, TX(q.x / SCALE), TZ(q.z / SCALE), Math.atan2(q.tz, q.tx), u, u * 0.42, 6); } // where the race starts and finishes
    X.beginPath(); X.arc(TX(D.x), TZ(D.z), BRUSH * scale, 0, 7); X.lineWidth = 1.1 * scale; X.strokeStyle = INK; X.setLineDash([4 * scale, 3 * scale]); X.stroke(); X.setLineDash([]); return pen(THEMES[D.theme].ground, 2);
  }
  if (D.phase === 'build') return stroke2d(D.full, true, c);
  if (P.length > 1) stroke2d([...P, [D.x, D.z]], false, c);
  if (P.length) { const ok = D.ink > MIN_LEN, r = (6 + (ok && !calm ? Math.sin(now / 130) * 1.6 : 0)) * scale, x = TX(P[0][0]), y = TZ(P[0][1]); X.beginPath(); X.arc(x, y, r, 0, 7); X.fillStyle = ok ? '#ffc21a' : '#fff'; X.fill(); X.lineWidth = 1.4 * scale; X.strokeStyle = INK; X.stroke(); X.fillStyle = INK; X.font = `${(5 * scale).toFixed(1)}px Marker`; X.textAlign = 'center'; X.fillText('GO', x, y + 1.8 * scale); }
  pen(c, 1.25);
}
function pen(tint, size) {
  const u = scale * size, x = TX(D.x), y = TZ(D.z); X.save(); X.translate(x, y); X.rotate(0.6); X.scale(u, u); X.lineJoin = 'round'; X.lineWidth = 1.2; X.strokeStyle = INK;
  const shape = (f, ...q) => { X.beginPath(); q.forEach(([a, b]) => X.lineTo(a, b)); X.closePath(); X.fillStyle = f; X.fill(); X.stroke(); };
  shape(tint, [0, 0], [-2.4, -5.5], [2.4, -5.5]); shape('#fff', [-3.6, -5.5], [3.6, -5.5], [4.6, -11], [4.6, -30], [-4.6, -30], [-4.6, -11]); shape(tint, [-4.6, -24], [4.6, -24], [4.6, -33], [-4.6, -33]); X.restore();
}

// ---- Race -------------------------------------------------------------------
const LAYOUT = { 1: [[0, 0, 1, 1]], 2: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]], 3: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5]], 4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] };
const SKID = new THREE.PlaneGeometry(0.42, 1).rotateX(-Math.PI / 2), SKIDM = new THREE.MeshBasicMaterial({ color: '#1d2138', transparent: true, opacity: 0.55, depthWrite: false }), SPARK = k => k.charge >= GREEN ? '#2fe06f' : k.charge >= YELLOW ? '#ffd21a' : THEMES[world.look[k.i]].dust;
const TOPCAM = new THREE.PerspectiveCamera();
function endRace() { if (G) { world.scene.remove(G.group); G.show?.dispose(); G.group.traverse(o => o.geometry?.dispose()); G.fx.dispose(); G.skid.dispose(); forgetView(); } G = null; race = null; paused = null; lastHtml = ''; ui.innerHTML = ''; }
// The starting grid. In the first race the players are at the back, player 1 last of all. After that everyone starts where they finished the race before.
const grid = racers => order ? racers.sort((a, b) => order.findIndex(o => o.color === a.color) - order.findIndex(o => o.color === b.color)) : racers;
function startRace(fresh) {
  endRace();
  if (fresh) { world?.dispose(); world = buildWorld(track); }
  const rest = gp ? gp.cpus : order ? order.filter(o => !o.human).map(o => o.color) : COLORS.map((_, i) => i).filter(i => !players.some(p => p.color === i)).sort(() => Math.random() - 0.5);
  race = new Race(track, grid([...rest.slice(0, cpus ? GRID - players.length : 0).map((c, i) => ({ color: c, car: gp ? gp.rides[i] : order?.find(o => o.color === c)?.car ?? ride(), human: false })), ...players.map((p, i) => ({ color: p.color, car: p.car, human: true, player: i, learn: p.learn })).reverse()]), Math.random, world.danger, abilities && (gp ? gp.kinds : true), hard); race.ground = (x, z) => tallest(x, z, world.top(x, z));
  const group = new THREE.Group(); world.scene.add(group);
  const cars = race.karts.map(k => { const m = makeCar(k.color, k.human ? k.player + 1 : 0, CARS[k.car][0]); group.add(m); return m; }); const pads = [1, WIDER].map(size => { const g = new THREE.Group(); race.pads.forEach(p => g.add(makePad(track.path, p, size))); group.add(g); return g; });
  const fx = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 400); fx.frustumCulled = false; fx.count = 0; fx.setColorAt(0, new THREE.Color('#fff')); group.add(fx);
  const skid = new THREE.InstancedMesh(SKID, SKIDM, 500); skid.frustumCulled = false; skid.count = 0; skid.renderOrder = 3; group.add(skid);
  const humans = race.karts.filter(k => k.human).sort((a, b) => a.player - b.player);
  G = { group, cars, pads, fx, skid, skidN: 0, bits: [], wakes: [], humans, count: 3.9, intro: fresh ? 2.9 : 0, cams: humans.map(k => { const c = new THREE.PerspectiveCamera(60, 1, 0.3, 2600); c.userData = { a: k.a, y: k.y + 5, fov: 0 }; return c; }) };
  G.show = new Show(group, race, cars, bit, k => THEMES[world.look[k.i]].dust);
  setMode('race'); G.cams.forEach((c, i) => { for (let n = 0; n < 60; n++) aim(c, humans[i], 0.05); }); syncCars(0);
  if (fresh) { snd.play('turbo'); ui.innerHTML = `<div class="title"><h1>${plain(track.name)}</h1><p>${track.laps} ${track.laps > 1 ? 'laps' : 'lap'}${track.bridges ? `, ${track.bridges} ${track.bridges > 1 ? 'bridges' : 'bridge'}` : ''}</p></div><div id="over"></div>`; } else raceHud();
}
function raceHud() {
  const { humans } = G, n = humans.length;
  ui.innerHTML = `<div class="n${n}">` + humans.map((k, i) => { const [x, y, w, h] = LAYOUT[n][i]; return `<div class="view" style="--c:${COLORS[k.color].c};left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"><div class="haze"></div><div class="lap"></div><div class="pos"></div><div class="msg"></div><div class="item"></div></div>`; }).join('') + '</div>' + (n === 3 ? '<div class="spare"></div>' : '') + '<canvas id="map"></canvas><div id="over"></div>';
  G.huds = [...document.querySelectorAll('.view')].map(el => ({ lap: el.querySelector('.lap'), pos: el.querySelector('.pos'), msg: el.querySelector('.msg'), item: el.querySelector('.item'), haze: el.querySelector('.haze').style, was: {} }));
  const m = $('#map'), P = track.path, wide = { 1: 24, 2: 19, 3: 38, 4: 17 }[n]; m.width = 480; m.height = 280;
  m.style.cssText = `width:${wide}rem;height:${wide * 280 / 480}rem;` + { 1: 'right:2.6rem;bottom:2.4rem', 2: 'right:2.6rem;bottom:51.5%', 3: 'left:75%;top:75%;transform:translate(-50%,-50%)', 4: 'left:50%;top:50%;transform:translate(-50%,-50%)' }[n];
  const x0 = Math.min(...P.x), x1 = Math.max(...P.x), z0 = Math.min(...P.z), z1 = Math.max(...P.z), s = Math.min(430 / (x1 - x0), 230 / (z1 - z0));
  G.map = { c: m.getContext('2d'), f: (x, z) => [240 + (x - (x0 + x1) / 2) * s, 140 + (z - (z0 + z1) / 2) * s], line: new Path2D() }; P.x.forEach((x, i) => { if (i % 2 === 0) G.map.line.lineTo(...G.map.f(x, P.z[i])); }); G.map.line.closePath();
  G.map.spots = [1, 2, 3, 4, 5, 6, 7].map(c => { const q = new Path2D(); P.x.forEach((x, i) => { if (world.look[i] === c) { q.moveTo(...G.map.f(x, P.z[i])); const j = (i + 1) % P.N; q.lineTo(...G.map.f(P.x[j], P.z[j])); } }); return q; });
}
const bit = (x, y, z, c, s = 0.3, life = 0.6, vy = 3, spread = 4) => { if (G.bits.length < 400) G.bits.push({ x, y, z, vx: (Math.random() - 0.5) * spread, vy: vy * (0.5 + Math.random()), vz: (Math.random() - 0.5) * spread, c: new THREE.Color(c), s, t: life, l: life }); };
const RAIN = COLORS.map(c => c.c);
function say(i, text, ms = 1300) { const h = G.huds?.[i]; if (!h) return; h.msg.innerHTML = text; h.msg.classList.remove('pop'); void h.msg.offsetWidth; h.msg.classList.add('pop'); h.until = ms ? now + ms : Infinity; }
const devOf = k => devs.get(players[k.player]?.dev);
const SOUND = { shield: 'shield', splat: 'mud', homing: 'fire', first: 'fire', gun: 'tick', smoke: 'smoke', grow: 'grow', portal: 'portal' };
function handleEvents() {
  for (const e of race.events) {
    const k = e.k, me = k?.human && !(k.done && e.type !== 'finish') ? k : null, i = me ? G.humans.indexOf(me) : -1;
    if (e.type === 'pad' && me) { snd.play('turbo'); rumble(devOf(me), 0.4, 180); }
    if (e.type === 'spark' && me && k.charge >= GREEN) snd.play('green'); // the small boost has only its sparks
    if (e.type === 'boost' && me) { snd.play('turbo'); rumble(devOf(me), e.big ? 0.6 : 0.35, 180); }
    if (e.type === 'draft' && me) { snd.play('turbo'); rumble(devOf(me), 0.5, 180); }
    if (e.type === 'bump' && me && now > (G.bumpT || 0)) { G.bumpT = now + 300; snd.play('bump'); rumble(devOf(me), 0.2, 80); }
    if (e.type === 'prick' && me) { snd.play('bump'); rumble(devOf(me), 0.4, 150); }
    if (e.type === 'mud') { if (me) { snd.play('mud'); rumble(devOf(me), 0.35, 200); } for (let n = 0; n < 12; n++) bit(k.x, k.y + 0.4, k.z, n % 2 ? '#5b3a20' : '#7b4f2b', 0.32, 0.6, 5, 9); }
    if (e.type === 'rescue' && me) say(i, 'This way!');
    if (e.type === 'finish' && me) { say(i, k.done === 1 ? 'You win!' : `${ord(k.done)} place!`, 0); snd.play('finish'); for (let n = 0; n < 40; n++) bit(k.x, k.y + 1.2, k.z, RAIN[n % 8], 0.4, 0.9, 7, 11); }
    if (e.type === 'pop') { G.show.pop(e.box); if (me) snd.play('pop'); }
    if (e.type === 'item' && me) snd.play('ok');
    if (e.type === 'use') { if (me) { snd.play(SOUND[e.what] || 'turbo'); rumble(devOf(me), 0.4, 150); } if (e.what === 'grow') for (let n = 0; n < 24; n++) bit(k.x, k.y + 1, k.z, n % 2 ? '#ffc21a' : COLORS[k.color].c, 0.35, 0.7, 6, 14); }
    if (e.type === 'hop') { for (const r of G.show.rings) if (r.p === e.portal) r.burst(e.B, k.y); if (me) { Object.assign(G.cams[i].userData, { trail: [e.A, e.B], way: 0 }); snd.play(e.back ? 'hopback' : 'hop'); rumble(devOf(me), e.back ? 0.7 : 0.45, 250); } }
    if (e.type === 'jam' && me) { snd.play('knock'); rumble(devOf(me), 0.35, 200); }
    if (e.type === 'jammed' && me) snd.play('back');
    if (e.type === 'lost' && me) { G.huds[i].lost = { what: e.what, t: now }; snd.play('back'); }
    if (e.type === 'flat') { for (let n = 0; n < 20; n++) bit(k.x, k.y + 0.5, k.z, n % 3 ? '#fff' : COLORS[k.color].c, 0.36, 0.6, 5, 15); for (const q of [k, e.by]) if (q.human && !q.done) { q.shake = now; snd.play('squash'); rumble(devOf(q), q === k ? 0.9 : 0.5, 300); } }
    if (e.type === 'soon' && me) snd.play('tick');
    if (e.type === 'shot' && me) snd.play('shot');
    if (e.type === 'splat' && me) { snd.play('mud'); rumble(devOf(me), 0.35, 200); }
    if (e.type === 'warn' && me) snd.play('warn');
    if (e.type === 'hit') { G.show.bang(e); if (me && e.hurt) snd.play('bang'); }
    if (e.type === 'block') { G.show.block(k); if (me) { snd.play('block'); rumble(devOf(me), 0.5, 200); } }
    if (e.type === 'zap') for (let n = 0; n < 26; n++) bit(k.x, k.y + 1.2, k.z, ['#ffe600', '#ffffff', '#19d3ff'][n % 3], 0.24, 0.5, 9, 9);
    if (e.type === 'stun' && me) { snd.play(e.why === 'zap' ? 'zap' : 'bang'); rumble(devOf(me), 0.9, 350); }
    if (e.type === 'takeoff' || e.type === 'land') { for (let n = 0; n < 30; n++) bit(k.x, k.y + 1, k.z, n % 3 ? '#fff' : COLORS[k.color].c, 0.45, 0.7, 5, 16); if (me) { snd.play(e.type === 'land' ? 'rev' : 'lift'); rumble(devOf(me), 0.5, 250); } }
    if (e.type === 'takeoff' && me) { const u = G.cams[i].userData; u.trail = u.way = null; }
    if (e.type === 'land' && k.human) { const c = G.cams[G.humans.indexOf(k)]; Object.assign(c.userData, { a: k.a, y: k.y + 5, up: 0, lock: 0 }); for (let n = 0; n < 60; n++) aim(c, k, 0.05); } // the camera goes straight to the new place
    if (e.type === 'brush' && me && now > (G.brushT || 0)) { G.brushT = now + 500; snd.play('skid'); rumble(devOf(me), 0.15, 80); }
    if (e.type === 'lock' && me) { snd.play(e.on ? 'ok' : 'back'); rumble(devOf(me), 0.3, 120); }
    if ((e.type === 'cloud' || e.type === 'giant') && me) { snd.play(e.type === 'cloud' ? 'smoke' : 'grow'); rumble(devOf(me), 0.3, 150); }
    if (e.type === 'drop' && me) snd.play('drop');
    if (e.type === 'boom') { G.show.bang({ ...e, size: BLAST * 1.7 }); for (let n = 0; n < 50; n++) bit(e.x, e.y, e.z, ['#fff', '#ffc21a', '#ff7a1f', '#5d606c'][n % 4], 0.8, 0.9, 12, 34); if (k.human) { snd.play('boom'); rumble(devOf(k), e.hurt ? 0.9 : 0.4, 300); } }
    if (e.type === 'over') G.endAt = now + 2600;
  }
  race.events = [];
}
const nextArtist = () => (artist + 1) % players.length;
const newTrack = () => players.length > 1 ? `P${nextArtist() + 1} draws a track` : 'Draw a new track';
function pauseMenu() {
  const items = ['Keep racing', 'Start over', ...(gp ? [] : [newTrack()]), gp ? 'Quit Grand Prix' : 'Main menu', volumeBar('music'), volumeBar('sounds')], end = items.length - 3, title = paused.lost ? `P${paused.lost.player + 1}'s controller turned off` : 'Paused';
  const h = `<div class="screen dim"><div class="panel"><h1>${title}</h1>${paused.lost ? `<p>Turn it back on, or press ${glyph('b')} on another one</p>` : ''}${list(items)}</div></div>`;
  if (paused.html !== h) $('#over').innerHTML = paused.html = h;
  const resume = () => { if (paused.lost) players[paused.lost.player].away = true; paused = null; $('#over').innerHTML = ''; };
  for (const [id, d] of devs) {
    if (!players.some(p => p.dev === id)) { if (paused.lost && d.hit.a) { const p = players[paused.lost.player]; p.dev = id; p.away = false; snd.play('ok'); paused.lost = null; return resume(); } continue; }
    if (d.hit.up || d.hit.down) { sel = (sel + (d.hit.down ? 1 : items.length - 1)) % items.length; snd.play('tick'); }
    if ((d.hit.left || d.hit.right) && sel > end) turn(sel === end + 1 ? 'music' : 'sounds', d.hit.right ? 1 : -1);
    if (d.hit.start || d.hit.b) return resume();
    if (d.hit.a && sel <= end) { snd.play('ok'); if (sel === 0) return resume(); if (sel === 1) return startRace(false); if (sel === end) return toMenu(); artist = nextArtist(); return toDraw(); }
  }
  if (paused.lost && devs.has(players[paused.lost.player].dev)) { paused.lost = null; resume(); }
}
function raceStep(dt) {
  if (mode === 'results' || mode === 'final') { race.step(dt, []); race.events = []; world.props.update(dt, race.karts, now); syncCars(dt); return mode === 'final' ? finalStep() : resultsStep(); }
  for (const p of players) if (p.away && devs.has(p.dev)) p.away = false;
  if (!paused) {
    const lost = G.humans.find(k => !k.done && !devs.has(players[k.player].dev) && !players[k.player].away);
    if (lost) { paused = { lost }; sel = 0; } else for (const p of players) if (devs.get(p.dev)?.hit.start && !race.over) { paused = {}; sel = 0; snd.play('tick'); break; }
    if (paused) return; // wait a frame, or the same press would also unpause
  }
  if (paused) return pauseMenu();
  if (G.intro > 0) { if ((G.intro -= dt) <= 0 || [...devs.values()].some(d => d.hit.a)) { G.intro = 0; raceHud(); } else return; }
  if (G.count > 0) {
    const b = Math.ceil(G.count); G.count -= dt; const a = Math.ceil(G.count);
    if (a !== b && a > 0 && a <= 3) { snd.play('count'); G.huds.forEach((_, i) => say(i, a, 950)); }
    // Hitting the gas while the 2 is showing gives a boost at Go. Holding it since before does not count.
    for (const k of G.humans) { const g = (devOf(k)?.gas || 0) > 0.3; if (g && !k.held && a === 2 && !k.launch) { k.launch = true; snd.play('spark'); rumble(devOf(k), 0.3, 120); } k.held = g; }
    if (a <= 0) { race.go = true; snd.play('go'); G.humans.forEach((k, i) => { say(i, 'Go!', 900); if (k.launch) race.launch(k); }); }
  }
  const keyed = n => [...devs.values()].some(d => !d.pad && d.hit[n]) && typist();
  const inputs = race.karts.map(k => { const d = k.human && devOf(k); return d ? { steer: d.steer, gas: d.gas, brake: d.brake, drift: d.drift, use: d.hit.a, fly: (d.pad && d.hit.fly) || keyed('fly') === players[k.player] || (k.heli && d.hit.b), lift: d.higher - d.lower, ...Object.fromEntries(['lock', 'cloud', 'giant'].map(n => [n, (d.pad && d.hit[n]) || keyed(n) === players[k.player]])) } : null; });
  const n = Math.max(1, Math.ceil(dt * 60 - 0.01)); for (let i = 0; i < n; i++) { race.step(dt / n, inputs); for (const q of inputs) if (q) q.use = q.fly = q.lock = q.cloud = q.giant = false; }
  handleEvents();
  G.humans.forEach((k, i) => {
    const d = devOf(k); k.idle = race.go && !k.done && !k.heli && d && !d.gas && Math.abs(k.v) < 2 ? (k.idle || 0) + dt : 0; // remind anyone sitting still which button makes them go
    if (k.idle > 2) { k.idle = -2; say(i, `Hold ${btn(players[k.player].dev, 'go')}`, 1800); }
    chase(G.cams[i], k, dt, !!d?.look && !k.done && !(k.heli && (d.higher || d.lower)));
  });
  if (now > (G.chopT || 0) && G.humans.some(k => k.heli)) { G.chopT = now + 105; snd.play('chop'); }
  if (now > (G.skidT || 0) && G.humans.some(k => k.drift && !k.done)) { G.skidT = now + 95; snd.play('skid'); }
  for (const k of world.props.update(dt, race.karts, now)) if (k.human && !k.done && now > (G.knockT || 0)) { G.knockT = now + 120; snd.play('knock'); }
  syncCars(dt); hud(); drawMap(); if (G.endAt && now > G.endAt) results();
}
const QE = new THREE.Euler(), QQ = new THREE.Quaternion(), QM = new THREE.Matrix4(), QV = new THREE.Vector3(), QS = new THREE.Vector3();
// Cars turn into boats where the road is water, and a dome closes over them before they dive.
const WAKE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), WAKEM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }), FRESH = new THREE.Color('#ffffff'), FADED = new THREE.Color('#1a92d6'), TC = new THREE.Color(), rough = n => (Math.random() - 0.5) * n;
function splash(k, n, y) { for (let i = 0; i < n; i++) bit(k.x + rough(3), y, k.z + rough(3), i % 3 ? '#fff' : '#9fe0fa', 0.5, 0.9, 9, 11); if (k.human && !k.done) snd.play('splash'); }
function afloat(k, m, dt) {
  if (!world.look.includes(6)) return; const u = m.userData, b = u.boat, P = track.path, wet = world.look[k.i] === 6;
  if (k.boat !== undefined && k.boat !== wet) { k.turned = now; if (wet) splash(k, 46, k.y + 0.3); } if (k.boat !== wet) { b.visible = wet; u.sh.visible = !wet; for (const o of u.dry) o.visible = !wet; } k.boat = wet;
  const e = (now - (k.turned ?? -1e5)) / 450; u.tilt.scale.setScalar((wet ? 0.88 : 1) * (e < 1 ? 1 + 0.35 * Math.sin(e * Math.PI) * (1 - e) : 1)); if (!wet) { k.dived = false; return; }
  const low = P.at(k.prog).y, dived = low < -1, c = P.calm[k.i], fx = Math.sin(k.a), fz = Math.cos(k.a), at = (a, s) => wave(k.x + fx * a + fz * s, k.z + fz * a - fx * s) * c, y = at(0, 0); m.position.y += y + 0.05;
  b.rotation.set(-(at(2, 0) - at(-2, 0)) / 4 - 0.09 * clamp(k.v / 30, 0, 1) - (k.boost > 0 ? 0.08 : 0), 0, (at(0, 1) - at(0, -1)) * 0.4 + (k.drift ? k.drift * 0.24 : k.steer * 0.13), 'YXZ');
  k.dome = clamp((k.dome || 0) + (low < -0.15 || P.at(k.prog + 14).y < -1 ? 3.5 : -3.5) * (dt || 0), 0, 1); u.dome.visible = k.dome > 0; u.dome.scale.setScalar(Math.max(0.01, k.dome * (1 + 0.3 * Math.sin(k.dome * Math.PI)))); u.dome.position.z = -0.1 - 1.2 * (1 - k.dome);
  if (!!k.dived !== dived) splash(k, 50, 0.1); k.dived = dived; if (!dt || Math.abs(k.v) < 4) return;
  if (dived) { // bubbles that rise
    for (let n = 0; n < 2; n++) if (Math.random() < 0.8 && G.bits.length < 400) { const l = 0.9 + Math.random() * 0.8; G.bits.push({ x: k.x - fx * 2.7 + rough(1.2), y: k.y + 0.4 + Math.random() * 0.5, z: k.z - fz * 2.7 + rough(1.2), vx: rough(1.5), vz: rough(1.5), vy: 1.5 + Math.random() * 2, g: -2, c: new THREE.Color(Math.random() < 0.5 ? '#ffffff' : '#a8ecff'), s: 0.18 + Math.random() * 0.24, t: l, l }); } return;
  }
  if (world.look[(k.i - 3 + P.N) % P.N] !== 6) return;
  if ((k.trod = (k.trod || 0) + Math.abs(k.v) * dt) > 1.1) { k.trod = 0; for (const s of [-1, 1]) G.wakes.push({ x: k.x - fx * 1.9 + fz * s * 0.9, z: k.z - fz * 1.9 - fx * s * 0.9, y: k.y, c, a: k.m + s * 0.3, vx: fz * s * 2.4, vz: -fx * s * 2.4, t: 0, w: 0.5, l: 2, L: 1.5 }); G.wakes.push({ x: k.x - fx * 2.6, z: k.z - fz * 2.6, y: k.y, c, a: k.m, vx: 0, vz: 0, t: 0, w: 1.3, l: 1.5, L: 0.8 }); }
  for (const s of [-1, 1]) if (Math.random() < 0.6) bit(k.x + fx * 0.9 + fz * s * 1.1, k.y + y + 0.2, k.z + fz * 0.9 - fx * s * 1.1, '#fff', 0.24, 0.4, 3, 3);
  for (let n = 0; n < (k.drift ? 4 : 1); n++) bit(k.x - fx * 2.6 + rough(1), k.y + y + 0.2, k.z - fz * 2.6 + rough(1), n % 2 ? '#bdf0fb' : '#fff', 0.36, 0.5, k.drift ? 6 : 4, 3);
}
// The white trail behind every boat rides on the waves and fades into the water.
function wake(dt) {
  if (!world.look.includes(6)) return; if (!G.wake) { G.wake = new THREE.InstancedMesh(WAKE, WAKEM, 900); G.wake.frustumCulled = false; G.wake.renderOrder = 3; G.wake.setColorAt(0, FRESH); G.group.add(G.wake); }
  G.wakes = G.wakes.filter(o => (o.t += dt) < o.L).slice(-900);
  G.wakes.forEach((o, i) => { const u = o.t / o.L; o.x += o.vx * dt; o.z += o.vz * dt; G.wake.setMatrixAt(i, QM.compose(QV.set(o.x, o.y + UP + 0.12 + wave(o.x, o.z) * o.c, o.z), QQ.setFromEuler(QE.set(0, o.a, 0, 'YXZ')), QS.set(o.w * (1 + u) * (1 - u * u), 1, o.l))); G.wake.setColorAt(i, TC.copy(FRESH).lerp(FADED, u * 0.7)); });
  G.wake.count = G.wakes.length; G.wake.instanceMatrix.needsUpdate = G.wake.instanceColor.needsUpdate = true;
}
// The top of a building at a spot, if it is higher than y. Trees don't count. It reaches a little past the walls (room), so that only a rotor can clip into them. The list is made the first time someone flies.
function tallest(x, z, y, room = 1.5) {
  if (!world.tall) { const m = new THREE.Matrix4(); world.tall = []; world.scene.traverse(o => { if (!o.userData.solid) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const w = o.userData.solid, g = o.geometry.boundingBox.clone(); if (w > 1) { g.min.x = g.min.z = -w; g.max.x = g.max.z = w; } const b = g.clone().applyMatrix4(m); b.w = [0, 8].map(n => Math.hypot(...m.elements.slice(n, n + 3)) * (n ? g.max.z - g.min.z : g.max.x - g.min.x) / 2); b.g = g; b.in = m.clone().invert(); if (b.max.y > 4 && b.min.y < 30) world.tall.push(b); } }); }
  for (const b of world.tall) if (b.max.y > y && within(b, x, z, room)) y = b.max.y; return y;
}
// Is a spot inside a building, or closer to its walls than room?
function within(b, x, z, room) {
  if (x < b.min.x - room || x > b.max.x + room || z < b.min.z - room || z > b.max.z + room) return false; QV.set(x, (b.min.y + b.max.y) / 2, z).applyMatrix4(b.in);
  const f = (v, n, w) => Math.max(0, Math.abs((v - (b.g.min[n] + b.g.max[n]) / 2) / (b.g.max[n] - b.g.min[n]) * 2) * w - w); return f(QV.x, 'x', b.w[0]) ** 2 + f(QV.z, 'z', b.w[1]) ** 2 <= room * room;
}
// The secret helicopter takes the place of the car, and its shadow shows what is right below.
function flying(k, u, m, dt) {
  const on = !!k.heli; if (on && !u.heli) { m.add(u.heli = helicopter(COLORS[k.color].c, k.human && new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), tag(k.player + 1)))); G.group.add(u.shade = shade()); }
  if (!u.heli) return false; if (u.heli.visible !== on || u.tilt.visible === on) { u.heli.visible = u.shade.visible = on; u.tilt.visible = !on; u.sh.visible = !on && !k.boat; u.pitch = 0; } if (!on) return false;
  const h = u.heli, s = h.userData; m.position.set(k.x, k.y + 0.15 * Math.sin(now / 300), k.z); m.rotation.set(0, k.a, 0); h.rotation.x = 0.26 * clamp(k.v / 60, -0.5, 1); h.rotation.y += (0.7 * wrap(k.m - k.a) - h.rotation.y) * Math.min(1, dt * 12); h.rotation.z = k.steer * 0.3 * clamp(Math.abs(k.v) / 20, 0.3, 1);
  s.top.rotation.y += dt * 21; s.tail.rotation.x += dt * 30; u.shade.position.set(k.x, Math.min(k.floor ?? k.y, k.y) + 0.35, k.z); u.shade.scale.setScalar(2.6); return true;
}
const sunk = c => !!world.deep && c.position.y < -0.35; // is this camera under water?
function syncCars(dt) {
  WT.value = now / 1000; world.pods?.update(WT.value, bit); world.deep?.update(WT.value); if (world.jelly) { world.jelly.update(WT.value); (G.zaps ||= new Zaps(G.group)).update(race.karts, STUN); } wake(dt); G.show?.update(dt, now);
  race.karts.forEach((k, i) => {
    if (flying(k, G.cars[i].userData, G.cars[i], dt)) return; const m = G.cars[i], u = m.userData, fx = Math.sin(k.a), fz = Math.cos(k.a), g = race.place(k, 0), slope = (race.place(k, 1.8).y - race.place(k, -1.8).y) / 3.6 * Math.cos(wrap(k.a - Math.atan2(g.tx, g.tz)));
    m.position.set(k.x, k.y + UP + (k.flat > 0 ? 0.05 : 0), k.z); m.rotation.y = k.a; u.pitch = (u.pitch || 0) + (-Math.atan(slope) - (u.pitch || 0)) * (dt ? Math.min(1, dt * 12) : 1); m.rotation.x = u.pitch;
    u.tilt.rotation.z = k.steer * 0.07 * Math.min(1, Math.abs(k.v) / 12); u.tilt.rotation.y = k.drift ? 0 : -k.steer * 0.1;
    u.wheels[0].rotation.y = u.wheels[1].rotation.y = (k.drift ? k.drift * 0.4 : -k.steer * 0.45); u.wheels.forEach(w => { w.children[0].rotation.x += k.v * dt * 2; });
    afloat(k, m, dt);
    if (!dt) return; const bx = k.x - fx * 2, bz = k.z - fz * 2;
    if (k.mud && Math.abs(k.v) > 4 && Math.random() < 0.7) bit(k.x - fx * 1.4 + (Math.random() - 0.5) * 1.8, k.y + 0.2, k.z - fz * 1.4 + (Math.random() - 0.5) * 1.8, Math.random() < 0.5 ? '#5b3a20' : '#7b4f2b', 0.28, 0.5, 4, 3);
    if (k.drift && !k.boat) { // tyre marks, smoke, and sparks that show how big the boost will be
      const c = SPARK(k), sx = Math.cos(k.a), sz = -Math.sin(k.a), len = Math.max(0.5, k.v * dt * 1.25); QE.set(m.rotation.x, k.m, 0, 'YXZ'); QQ.setFromEuler(QE);
      for (const o of [-0.95, 0.95]) { const x = k.x - fx * 1.15 + sx * o, z = k.z - fz * 1.15 + sz * o; G.skid.setMatrixAt(G.skidN++ % 500, QM.compose(QV.set(x, k.y + UP + 0.04, z), QQ, QS.set(1, 1, len))); if (Math.random() < 0.6) bit(x - fx * 0.5, k.y + 0.3, z - fz * 0.5, c, k.charge >= YELLOW ? 0.26 : 0.4, 0.35, k.charge >= YELLOW ? 3.5 : 1.2, 4); }
      G.skid.count = Math.min(500, G.skidN); G.skid.instanceMatrix.needsUpdate = true;
    }
    // Streaks of air slide past while a draft builds up.
    if (k.tow && k.draft > 0.2) for (const o of [-1.25, 1.25]) if (Math.random() < 0.35 + 0.6 * k.draft / DRAFT) { const u = Math.random() * 3; bit(k.x + fx * (3 - u) + Math.cos(k.a) * o, k.y + 0.4 + Math.random() * 1.3, k.z + fz * (3 - u) - Math.sin(k.a) * o, '#dff3ff', 0.2 + 0.12 * k.draft / DRAFT, 0.22, 0.6, 1); }
    if (k.launch && !race.go) bit(bx + (Math.random() - 0.5), k.y + 0.5, bz, '#fff', 0.5, 0.4, 2, 3);
    if (k.boost > 0) for (let q = 0; q < 2; q++) bit(bx + (Math.random() - 0.5), k.y + 0.6, bz, (k.dived ? ['#ffffff', '#8fe9ff', '#4fd0ff'] : ['#ffc21a', '#ff7a1f', '#f23a4c'])[q + (Math.random() > 0.5)], 0.45, 0.35, 1, 2);
    else if (Math.abs(k.steer) > 0.85 && k.v > 17 && !k.drift && Math.random() < 0.35) bit(bx, k.y + 0.2, bz, THEMES[world.look[k.i]].dust, 0.35, 0.4, 1.5, 2);
  });
  const M = new THREE.Matrix4(); let n = 0; G.bits = G.bits.filter(b => (b.t -= dt) > 0);
  for (const b of G.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= (b.g ?? 14) * dt; const s = b.s * (0.3 + 0.7 * b.t / b.l); M.makeScale(s, s, s).setPosition(b.x, b.y, b.z); G.fx.setMatrixAt(n, M); G.fx.setColorAt(n++, b.c); }
  G.fx.count = n; G.fx.instanceMatrix.needsUpdate = true; G.fx.instanceColor.needsUpdate = true;
}
function hud() {
  G.humans.forEach((k, i) => {
    const h = G.huds[i], set = (el, v) => { if (h.was[el] !== v) { h.was[el] = v; h[el].innerHTML = v; } };
    set('pos', k.done ? '' : ordHtml(k.place)); set('lap', k.done ? '' : `Lap ${clamp(Math.floor(k.prog / track.path.len) + 1, 1, race.laps)}/${race.laps}`);
    const gone = h.lost && (now - h.lost.t) / 1000; if (gone > 0.75 || k.item || k.next) h.lost = null;
    set('item', k.done || k.heli ? '' : h.lost ? lostSlot(k, h.lost.what, gone) : slot(k, race.items.kinds)); const fog = (k.fog || 0).toFixed(2); if (h.was.fog !== fog) h.haze.opacity = h.was.fog = fog; if (h.until && now > h.until) { h.until = 0; h.msg.textContent = ''; }
  });
}
// A checkered strip across a road that runs in direction "a"
function checker(c, x, y, a, wide, long, n) {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#fff'; c.fillRect(-long / 2, -wide / 2, long, wide); c.fillStyle = INK;
  for (let i = 0; i < 2; i++) for (let k = i; k < n; k += 2) c.fillRect((i - 1) * long / 2, -wide / 2 + k * wide / n, long / 2, wide / n); c.restore();
}
function drawMap() {
  const { c, f, line } = G.map; c.clearRect(0, 0, 480, 280); c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 32; c.stroke(line); G.map.spots.forEach((q, i) => { c.strokeStyle = THEMES[i + 1].ground; c.stroke(q); }); c.strokeStyle = ROAD; c.lineWidth = 20; c.stroke(line);
  const q = track.path.at(track.path.ds * 2), [x, y] = f(q.x, q.z); checker(c, x, y, Math.atan2(q.tz, q.tx), 20, 10, 4); // the finish line, just as wide as the road
  for (const p of race.items.portals) for (const e of p.ends) { const [x, y] = f(e.x, e.z); c.beginPath(); c.arc(x, y, 15, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 8; c.strokeStyle = COLORS[p.k.color].c; c.stroke(); }
  for (const k of [...race.karts].sort((a, b) => a.human - b.human || b.id - a.id)) { const [x, y] = f(k.x, k.z); c.beginPath(); c.arc(x, y, k.human ? 18 : 11, 0, 7); c.fillStyle = COLORS[k.color].c; c.fill(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); if (k.human) { c.fillStyle = '#fff'; c.font = '24px Marker'; c.textAlign = 'center'; c.fillText(k.player + 1, x - 1, y + 9); } }
}
// The camera is a little behind its car, so it goes through a portal a moment later. Until then it stays where it was, and sees the car through the ring.
function chase(c, k, dt, rear) {
  const u = c.userData, P = track.path; if (!u.trail) return aim(c, k, dt, rear);
  const [A, B] = u.trail, r = A.a - B.a, near = (k.x - B.x) * B.tx + (k.z - B.z) * B.tz, far = k.prog - near, on = q => (q.x - A.x) * A.tx + (q.z - A.z) * A.tz; const over = () => { u.trail = u.way = u.mood = null; u.a -= r; u.y += B.y - A.y; };
  if (rear || Math.abs(near) > 24) { over(); return aim(c, k, dt, rear); }
  const way = u.way ||= Math.sign(on(c.position)) || -1, high = v => { const q = near + v; return q * way > 0 ? P.at(A.s + q).y : P.at(far + q).y + A.y - B.y; };
  aim(c, across(k, B, A, { ...k, a: k.a + r, m: k.m + r }), dt, false, high); if (on(c.position) * way > 0.05) return;
  over(); aim(c, k, 0, false);
}
function aim(c, k, dt, rear, high = v => race.place(k, v).y) {
  const u = c.userData, q = 1 - Math.exp(-6 * dt); u.a += wrap(k.m + wrap(k.a - k.m) * 0.4 - u.a) * q; // look mostly where the car is going, so a drift shows its side
  if (k.done && !calm && !world.tunnel[k.i]) u.a += dt * 0.9;
  u.up = (u.up || 0) + ((k.heli ? 1 : 0) - (u.up || 0)) * (1 - Math.exp(-3 * dt));
  if (k.heli) { // from behind and above, looking down at the road
    const o = k.lock && !rear ? k.prey : null; u.lock = (u.lock || 0) + ((o ? clamp(1.6 - Math.hypot(o.x - k.x, o.z - k.z) / 25, 0, 1) : 0) - (u.lock || 0)) * (1 - Math.exp(-4 * dt)); // locked on, it backs up and looks further down, so that the car below is in view too
    const h = u.up, a = u.a + (rear ? Math.PI : 0), s = Math.sin(a), q = Math.cos(a), back = 8.8 + 8 * h + 10 * u.lock, high = 4.3 + 5.2 * h + 6 * u.lock; u.fov += ((calm ? 0 : 8 * clamp(k.v / 60, 0, 1)) - u.fov) * (1 - Math.exp(-6 * dt)); u.y = k.y + high;
    const clear = o => { for (let n = 2; n <= 12; n++) { const v = n / 12, w = back * v + 1, X = k.x - Math.sin(a + o) * w, Z = k.z - Math.cos(a + o) * w, line = k.y + 0.7 + (high - 1.5) * v; if (world.top(X, Z) > line || tallest(X, Z, line, 0.7) > line) return (n - 1) / 12; } return 1; }; // how far back it sees the helicopter from there
    let to = 0, best = -9; u.swing ??= 0; for (let n = -9; n <= 9; n++) { const o = n * 0.15, p = clear(o) - Math.abs(o) * 0.3 - Math.abs(o - u.swing) * 0.1; if (p > best) { best = p; to = o; } } // with a building or a mountain behind it, the camera swings around to where the view is clear
    u.swing += (to - u.swing) * (1 - Math.exp(-7 * dt)); const near = Math.max(0.5, clear(u.swing)), S = Math.sin(a + u.swing), C = Math.cos(a + u.swing);
    u.near = near < (u.near ?? 1) ? near : (u.near ?? 1) + (near - (u.near ?? 1)) * (1 - Math.exp(-2.5 * dt)); c.position.set(k.x - S * back * u.near, k.y + 1.5 + (high - 1.5) * u.near, k.z - C * back * u.near); c.position.y = Math.max(c.position.y, world.top(c.position.x, c.position.z) + 1.2); const X = c.position.x, Y = c.position.y, Z = c.position.z, tilt = (x, y, z) => Math.atan2(Y - y, Math.max(1, (x - X) * S + (z - Z) * C));
    let down = tilt(k.x + S * 9, k.y + 1.6 - 8.5 * h, k.z + C * 9);
    if (o) u.down = (tilt(k.x, k.y, k.z) + tilt(o.x, o.y, o.z)) / 2; if (u.lock > 0.001) down += ((u.down ?? down) - down) * u.lock;
    return c.lookAt(X + S * Math.cos(down), Y - Math.sin(down), Z + C * Math.cos(down));
  }
  const a = u.a, big = ease(k.grown || 0), back = 8.8 + 5.5 * big, behind = k.done ? k.y : high(-back), y = Math.max(k.y * 0.6 + behind * 0.4, behind);
  const dip = k.dived && track.path.at(k.prog + 8).y < track.path.at(k.prog).y - 0.5; // on the way down the camera goes under quickly, so the boat is not hidden below the waves for long
  u.y += ((dip ? Math.min(y + 4.3, k.y + 3.8) : y + 4.3) + 3.4 * big - u.y) * (1 - Math.exp(-(dip ? 14 : 9) * dt)); u.fov += ((calm ? 0 : k.auto > 0 ? 24 : k.boost > 0 ? 9 : 0) - u.fov) * q;
  if (rear) { // looking back: the camera hops in front of the car and turns around
    const f = high(back), r = high(-8); c.position.set(k.x + Math.sin(a) * back, Math.max(k.y * 0.6 + f * 0.4, f) + 4.3 + 3.4 * big, k.z + Math.cos(a) * back); return c.lookAt(k.x - Math.sin(a) * 6, r * 0.6 + k.y * 0.4 + 1.6, k.z - Math.cos(a) * 6);
  }
  c.position.set(k.x - Math.sin(a) * back, u.y, k.z - Math.cos(a) * back); const ah = k.done ? k.y : high(6); c.lookAt(k.x + Math.sin(a) * 6, ah * 0.6 + k.y * 0.4 + 1.6, k.z + Math.cos(a) * 6);
  const s = (now - (k.shake || -1e4)) / 350; if (s < 1 && !calm) c.position.y += 0.3 * Math.sin(s * 21) * (1 - s);
}
// Mud, cacti and splats are invisible to players in learning mode (jellyfish are not), and they see bigger speed arrows.
const traps = on => { for (const m of world.traps) m.visible = on; G.show?.splats(on); G.pads[0].visible = on; G.pads[1].visible = !on; };
function drawRace() {
  traps(!G.humans.every(k => k.learn));
  if (G.intro > 0) { // swoop down from the drawing to the start line
    const t = ease(clamp((2.9 - G.intro - 0.5) / 2.2, 0, 1)), to = G.cams[0]; world.mood({}, 0, 1); TOPCAM.position.set(0, SCALE * SH / scale / 2 / Math.tan(20 * Math.PI / 180), 0.01); TOPCAM.up.set(0, 0, -1); TOPCAM.lookAt(0, 0, 0.01);
    cam.fov = 40 + 20 * t; cam.position.lerpVectors(TOPCAM.position, to.position, t); cam.position.y = TOPCAM.position.y + (to.position.y - TOPCAM.position.y) * (1 - (1 - t) ** 1.6); cam.quaternion.slerpQuaternions(TOPCAM.quaternion, to.quaternion, t * t); cam.near = Math.max(0.5, (cam.position.y - 90) * 0.5); draw(world.scene, cam, 0, 0, SW, SH); cam.near = 0.5; return; // looking from closer by keeps the ground from flickering through the road
  }
  if (mode === 'results' || mode === 'final') {
    const w = G.star, t = calm ? 0.6 : (now - since) / 2600, a = w.a + 0.55 + Math.sin(t) * 0.35, rx = Math.cos(a), rz = -Math.sin(a);
    cam.fov = 45; cam.up.set(0, 1, 0); cam.position.set(w.x + Math.sin(a) * 9.5, w.y + 3.4, w.z + Math.cos(a) * 9.5); cam.lookAt(w.x - rx * 3, w.y + 1, w.z - rz * 3); (G.mood ||= {}).under = sunk(cam); world.mood(G.mood, world.look[w.i], 0.05); return draw(world.scene, cam, 0, 0, SW, SH);
  }
  const L = LAYOUT[G.humans.length];
  G.humans.forEach((k, i) => {
    const c = G.cams[i], [x, y, w, h] = L[i].map((v, n) => v * (n % 2 ? SH : SW)), smoke = k.fog || 0, look = s => world.look[((Math.round(s / track.path.ds) % track.path.N) + track.path.N) % track.path.N]; traps(!k.learn);
    c.fov = (L.length === 2 ? 44 : 60) + c.userData.fov; c.aspect = w / h; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const clear = v => race.karts.forEach((o, j) => { G.cars[j].visible = (v === c && o === k) || G.cars[j].position.distanceTo(v.position) > (o.big ? 4.2 : 5.2); }); // a car right at the camera would block the view
    if (G.show?.rings.size && lookThrough(R, [...G.show.rings], c, [x, SH - y - h, w, h], quality < 0.7 ? 0 : L.length > 2 ? 75 : 130, G.cars, k.learn, (v, e, n, part) => { clear(v); world.mood({ smoke, under: sunk(v) }, look(e.s + 14 * n), 1); view(world.scene, v, x, y, w, h, '#000', part); })) twice = true; // a slow computer only gets the swirl
    if (world.snow) { const q = world.snow.material.uniforms.on, s = world.look[k.i] === 7 && !world.tunnel[k.i] ? 1 : 0; c.userData.snow = (c.userData.snow ?? s) + (s - (c.userData.snow ?? s)) * 0.06; q.value = c.userData.snow; world.snow.visible = q.value > 0.02; }
    clear(c); (c.userData.mood ||= {}).smoke = smoke; c.userData.mood.under = sunk(c); world.mood(c.userData.mood, c.userData.trail ? look(c.userData.trail[0].s) : world.look[k.i], 0.045); view(world.scene, c, x, y, w, h); putBack();
  });
}

// ---- Results ----------------------------------------------------------------
const row = (k, n, extra) => `<div class="row ${k.human ? 'me' : ''}" style="--c:${COLORS[k.color].c}"><b>${n}</b><u></u><span>${COLORS[k.color].name}</span>${extra ? `<em>${extra}</em>` : ''}${k.human ? `<div class="badge">P${k.player + 1}</div>` : ''}</div>`;
function results() {
  const ends = [...race.karts].sort((a, b) => a.place - b.place), best = ends[0]; order = ends.map(({ color, car, human }) => ({ color, car, human })); if (best.human) players[best.player].wins++;
  setMode('results'); sel = 0; G.star = best; G.cars.forEach(c => { c.visible = true; });
  if (gp) { gp.last = {}; ends.forEach((k, i) => { gp.score[k.color] += POINTS[i]; gp.last[k.color] = i; }); gp.round++; }
  G.rows = ends.map((k, i) => row(k, k.place, gp ? `+${POINTS[i]} <strong>${gp.score[k.color]}</strong>` : k.human && players[k.player].wins ? `${players[k.player].wins} ${players[k.player].wins > 1 ? 'wins' : 'win'}` : '')).join('');
}
const saveLabel = () => G.full ? `Full! Throw one away first` : track.saved ? 'Saved!' : 'Save this track';
function keep() { if (track.saved) return; if (save(track)) { track.saved = true; G.full = false; } else G.full = true; }
const nextUp = () => gp.round >= RACES ? 'See who won' : `Next: ${upNext() ? plain(upNext().name) : 'surprise track'}`;
function resultsStep() {
  const items = gp ? [nextUp(), saveLabel()] : [newTrack(), 'Race again', saveLabel(), 'Main menu'];
  html(`<div class="screen side"><div class="panel"><h1>${COLORS[G.star.color].name} wins!</h1>${gp ? `<p>Race ${gp.round} of ${RACES}</p>` : ''}${G.rows}${list(items)}${track.saved && !store.lasting ? '<p>Kept until you close the game</p>' : ''}</div></div>`);
  if (now - since < 900) return; if (!someoneHere()) { if ([...devs.values()].some(d => d.hit.a)) toJoin(); return; }
  const k = choose(items.length); if (k < 0) return;
  if (gp) { if (k === 1) return keep(); return gp.round >= RACES ? toFinal() : nextRound(); }
  if (k === 0) { artist = nextArtist(); return toDraw(); } if (k === 1) return startRace(false); if (k === 2) return keep(); toMenu();
}
function toFinal() {
  // Most points wins. A tie goes to whoever did better in the last race.
  const order = [...race.karts].sort((a, b) => gp.score[b.color] - gp.score[a.color] || gp.last[a.color] - gp.last[b.color]);
  G.star = order[0]; G.rows = order.map((k, i) => row(k, i + 1, `<strong>${gp.score[k.color]}</strong> points`)).join(''); setMode('final'); sel = 0; snd.play('finish');
}
function finalStep() {
  html(`<div class="screen side"><div class="panel"><p>Grand Prix champion</p><h1>${COLORS[G.star.color].name}!</h1>${G.rows}${list(['New Grand Prix', saveLabel(), 'Main menu'])}</div></div>`);
  if (!calm && Math.random() < 0.5) bit(G.star.x + (Math.random() - 0.5) * 7, G.star.y + 6.5, G.star.z + (Math.random() - 0.5) * 7, pickOne(RAIN), 0.35, 1.5, 1, 2);
  if (now - since < 900) return; if (!someoneHere()) { if ([...devs.values()].some(d => d.hit.a)) toJoin(); return; }
  const k = choose(3); if (k < 0) return; if (k === 0) return toRules(); if (k === 1) return keep(); toMenu();
}

// ---- Main loop --------------------------------------------------------------
let last = 0;
function frame(t, render = true) {
  const raw = (t - last) / 1000, dt = clamp(raw, 0, 0.05); last = t; now = t; devs = poll(now);
  for (const d of devs.values()) if (Object.values(d.hit).some(Boolean)) { snd.unlock(); break; }
  if (gone) return; // nobody can see anything, so everything waits
  if (mode === 'join') joinStep(); else if (mode === 'menu') menuStep(); else if (mode === 'saved') savedStep(); else if (mode === 'settings') settingsStep(); else if (mode === 'rules') rulesStep(); else if (mode === 'draw') drawStep(dt); else raceStep(dt);
  snd.hush(mode === 'race' && !race.go); snd.hum(mode === 'race' && !paused && !G.intro ? G.humans.map(k => k.done ? null : clamp(Math.abs(k.v) / TOP, 0, 1.4)) : []);
  if (!render) return;
  if (mode === 'join') drawJoin(t / 1000); else if (mode === 'menu' || mode === 'saved' || mode === 'settings' || mode === 'rules') flyover(t / 1000); else if (mode === 'draw') drawSheet(); else drawRace();
  if (twice) { twice = false; return; } // looking through a portal takes longer for a moment, which says nothing about the computer
  if (mode === 'draw' || raw >= 0.3) return; // if the computer can't keep up, draw a slightly softer picture
  pace += (raw - pace) * 0.04; slow = raw > late ? slow + 1 : Math.max(0, slow - 1); if (slow <= 90) return; slow = 0;
  if (quality > 0.5 || crashes) { if (quality <= 0.5) return; if (quality === 1) first = pace; quality *= 0.82; judge = quality <= 0.5; resize(); }
  else if (judge) { judge = false; if (pace > first * 0.92) { quality = 1; late = pace * 1.25; resize(); } } // softer did not help, so the screen itself is this slow (many 4K TVs show 30 pictures a second): back to sharp
}
window.derby = { frame, ray(a, d, far, list) { const r = new THREE.Raycaster(a, d, 1, far); return r.intersectObjects(list, false).length; }, get s() { return { mode, world, devs, info: R.info.render, gp, saved: saved(), players, race, paused, artist, D, G, track, sel, quality, mem: R.info.memory }; } };
document.fonts?.load('20px Marker').catch(() => {});
snd.unlock(); // the music starts right away where that is allowed, otherwise with the first button
if (location.hash !== '#test') { const loop = t => { requestAnimationFrame(loop); frame(t); }; requestAnimationFrame(loop); }
