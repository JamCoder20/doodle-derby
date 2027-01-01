// Controllers (up to 4 and more) plus two keyboard players as a fallback.
const down = new Set(), prev = new Map(), hold = new Map();
addEventListener('keydown', e => { if (/^(Arrow|Space|Enter|Backspace)/.test(e.code)) e.preventDefault(); down.add(e.code); });
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
export const status = { blocked: false };

function pads() {
  try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected); }
  catch { status.blocked = true; return []; }
}
const dz = v => Math.abs(v) < 0.18 ? 0 : Math.sign(v) * (Math.abs(v) - 0.18) / 0.82;
// Some controllers report the d-pad as one number that goes round clockwise from up.
function hat(v) {
  if (v === undefined || v < -1.05 || v > 1.05) return [0, 0];
  const i = Math.round((v + 1) * 3.5) % 8;
  return [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]][i];
}
// Where each button is: [bottom, right, left, top, left bumper, right bumper, left trigger, right trigger, view, start, left stick, right stick].
const STANDARD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], WIRED = [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10];
// 8BitDo controllers number their buttons in two ways when the browser doesn't sort them out: newer models with
// Xbox letters, and models with Nintendo letters. The model numbers come from the SDL game controller database.
const LETTERS_X = [0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14], LETTERS_N = [1, 0, 4, 3, 6, 7, 8, 9, 10, 11, 13, 14];
const has = (list, id) => list.split(' ').includes(id);
const NINTENDO = '5109 5104 9000 9015 3810 5112 5111 9020 2865 6006 6009 2830 9012 2840 9018 9001 3101 3102 3103 3104 6001 6101 6002 6102 5103 3230 6000 2862 3820 3010 6100 6007 ab21';
const XPAD = '3106 200a 2000 310b 310a 2025 2003 2019', SMALL = '5109 5104 9025 9026 2830 2840 9018 ab12 2820 5103 3230 ab21'; // small ones have no triggers
const rest = new Set(), pull = (id, v = 0) => { if (v < -0.5) rest.add(id); return rest.has(id) ? Math.max(0, (v + 1) / 2) : Math.max(0, v); }; // triggers that rest at -1
function readPad(p) {
  const val = i => { const q = p.buttons[i]; return q ? Math.max(q.value || 0, q.pressed ? 1 : 0) : 0; }, b = i => val(i) > 0.4, ax = i => p.axes[i] || 0, n = p.axes.length, std = p.mapping === 'standard';
  const [, v1, p1, v2, p2] = /vendor: (\w+) product: (\w+)|^(\w+)-(\w+)-/i.exec(p.id)?.map(q => q?.toLowerCase()) || [], model = p2 || p1, bitdo = (v1 || v2) === '2dc8' || /8bitdo/i.test(p.id);
  const wired = !std && (bitdo ? has(XPAD, model) : n >= 8 && n < 10), L = std ? STANDARD : wired ? WIRED : bitdo ? has(NINTENDO, model) ? LETTERS_N : LETTERS_X : STANDARD, small = !std && bitdo && has(SMALL, model);
  const lb = b(L[4]), rb = b(L[5]); let dx = 0, dy = 0, lt = val(L[6]), rt = val(L[7]);
  if (std) { dx = b(15) - b(14); dy = b(13) - b(12); }
  else {
    // The d-pad shows up as one number, or as the last two axes. Triggers can be axes too.
    if (n >= 10) [dx, dy] = hat(p.axes[9]); else if (n >= 8) { dx = Math.round(ax(6)); dy = Math.round(ax(7)); }
    const [l, r] = wired ? [2, 5] : bitdo ? n >= 10 ? [4, 3] : n >= 8 ? [5, 4] : [] : [];
    if (l !== undefined) { lt = Math.max(lt, pull(p.index + p.id + 'l', p.axes[l])); rt = Math.max(rt, pull(p.index + p.id + 'r', p.axes[r])); }
    if (small) { lt = val(L[4]); rt = val(L[5]); }
  }
  const sx = dz(ax(0)), sy = dz(ax(1)), f = v => v > 0.12 ? v : 0; lt = f(lt); rt = f(rt);
  return { x: dx || sx, y: dy || sy, steer: Math.max(-1, Math.min(1, dx || Math.sign(sx) * Math.abs(sx) ** 1.3)), a: b(L[0]), b: b(L[1]), drift: b(L[2]), pen: b(L[2]), top: b(L[3]), view: b(L[8]), start: b(L[9]),
    gas: rt, brake: lt, paint: rt > 0.3, lt: lt > 0.3, lb, rb, prev: lb, next: !small && rb, look: b(L[3]), small, both: lb && rb, higher: small ? b(L[3]) : rb, lower: small ? b(L[2]) : lb, lock: b(L[small ? 8 : 2]), cloud: !small && b(L[10]), giant: !small && b(L[11]), // on small controllers the bumpers are gas and brake, so a helicopter goes up and down with the top and left buttons, and minus locks it on
    left: dx < 0 || sx < -0.5, right: dx > 0 || sx > 0.5, up: dy < 0 || sy < -0.5, down: dy > 0 || sy > 0.5 };
}
const KEYS = [
  { id: 'keys1', l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', a: 'Enter', b: 'Backspace', s: 'Escape', f: 'Space', prev: 'Comma', next: 'Period', pen: 'Slash' },
  { id: 'keys2', l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', a: 'KeyE', b: 'KeyX', s: 'KeyP', f: 'ShiftLeft', prev: 'KeyQ', next: 'KeyR', pen: 'KeyZ' },
];
function readKeys(k) {
  const h = c => down.has(c), l = h(k.l), r = h(k.r), u = h(k.u), d = h(k.d), f = h(k.f);
  return { x: r - l, y: d - u, steer: r - l, a: h(k.a), b: h(k.b), start: h(k.s), view: h(k.s), gas: u ? 1 : 0, brake: d ? 1 : 0, drift: f, pen: h(k.pen), top: f, paint: f, lt: h(k.prev), lb: d, rb: u, prev: h(k.prev), next: h(k.next), look: h(k.next), higher: h(k.next), lower: h(k.prev), orange: k.id === 'keys1' && h('KeyO'), pink: k.id === 'keys1' && h('KeyM'), green: k.id === 'keys1' && h('KeyG'), fly: k.id === 'keys1' && h('KeyH'), secret: k.id === 'keys1' && h('KeyT'), lock: k.id === 'keys1' && h('KeyL'), cloud: k.id === 'keys1' && h('KeyK'), giant: k.id === 'keys1' && h('KeyG'), left: l, right: r, up: u, down: d };
}
const BTN = ['a', 'b', 'drift', 'pen', 'top', 'start', 'view', 'paint', 'lt', 'lb', 'rb', 'prev', 'next', 'left', 'right', 'up', 'down', 'orange', 'pink', 'green', 'fly', 'secret', 'lock', 'cloud', 'giant'];
// Returns every device with its held state plus "hit": buttons pressed this frame.
export function poll(now) {
  const out = new Map();
  for (const p of pads()) out.set('pad' + p.index, { ...readPad(p), pad: p });
  for (const k of KEYS) out.set(k.id, readKeys(k));
  for (const [id, d] of out) {
    const was = prev.get(id) || {}; d.hit = {}; // browsers reveal a controller on its first press, so that press counts
    for (const n of BTN) d.hit[n] = d[n] && !was[n];
    if (d.pad) { // the secrets: the left trigger (minus without triggers) twice, the left button twice, the left trigger with the left button held, and both bumpers, then the right button
      const click = d.small ? d.hit.view : d.hit.lt; d.hit.green = click && d.drift; const again = t => now - (t ?? -1e9) < 500;
      d.hit.orange = click && !d.drift && again(was.clicked); d.clicked = d.hit.orange || d.hit.green ? -1e9 : click ? now : was.clicked;
      d.hit.pink = d.hit.drift && !d.hit.green && again(was.tapped); d.tapped = d.hit.pink || d.hit.green ? -1e9 : d.hit.drift ? now : was.tapped;
      d.held = d.both ? now : was.held; d.hit.fly = d.hit.b && now - (d.held ?? -1e9) < 1000;
    }
    // Holding a direction repeats in menus.
    for (const n of ['left', 'right', 'up', 'down']) {
      const key = id + n;
      if (!d[n]) hold.delete(key); else if (d.hit[n]) hold.set(key, now + 450); else if (now > (hold.get(key) ?? Infinity)) { d.hit[n] = true; hold.set(key, now + 200); }
    }
    prev.set(id, d);
  }
  for (const id of prev.keys()) if (!out.has(id)) prev.delete(id);
  return out;
}
export function rumble(dev, strong, ms) {
  try { dev?.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong })?.catch?.(() => {}); } catch { /* not supported */ }
}
