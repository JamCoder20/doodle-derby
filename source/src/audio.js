// Sound effects are generated here. The songs are kept inside the game file, next to the script.
const SONGS = [ // even: how loud each one plays, so that they fit together. next: when the following song comes in, in seconds. fade: how long the two overlap.
  { even: 1, next: 128.9, fade: 4 }, // Extreme Racing, always first
  { even: 0.72, next: 103, fade: 6 }, // Game On, whose ending gets thinner and thinner
  { even: 2, next: 193, fade: 4 }, // Iron Electric, a bit louder than the others on purpose
];
let ctx, bus, soft, master, music, quiet, noise, engines = [], playing = null, calm = false;
const vol = { sounds: 7, music: 7 }, loud = { sounds: v => v * v * 0.014, music: v => v * v * 0.0048 };
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -4; limit.ratio.value = 12; limit.knee.value = 4; limit.connect(ctx.destination);
      master = ctx.createGain(); master.gain.value = loud.sounds(vol.sounds); master.connect(limit);
      music = ctx.createGain(); music.gain.value = loud.music(vol.music); music.connect(limit); soft = ctx.createGain(); soft.gain.value = 0.55; soft.connect(master); bus = master; quiet = ctx.createGain(); quiet.gain.value = calm ? HUSH : 1; quiet.connect(music);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      unpack(); load(0); setInterval(mix, 100);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
// Volumes go from 0 to 10.
export const volume = n => vol[n];
export function setVolume(n, v) { vol[n] = v; if (ctx) (n === 'music' ? music : master).gain.setTargetAtTime(loud[n](v), ctx.currentTime, 0.03); }
// Very quiet music while a race gets ready, back to full at Go
const HUSH = 0.1;
export function hush(on) { if (on === calm) return; calm = on; if (ctx) quiet.gain.setTargetAtTime(on ? HUSH : 1, ctx.currentTime, on ? 0.3 : 0.15); }
// Takes the songs out of the page, all at the start, so nothing hitches in the middle of a race.
function unpack() { SONGS.forEach((s, i) => { const el = document.getElementById('song' + i), b = atob(el.textContent), a = s.file = new Uint8Array(b.length); for (let k = 0; k < a.length; k++) a[k] = b.charCodeAt(k); el.remove(); }); }
// An unpacked song takes up to 70 MB, so each one is unpacked shortly before it plays and let go once it has started.
async function load(i) {
  const s = SONGS[i]; if (s.asked) return; s.asked = true;
  try { s.sound = await ctx.decodeAudioData(s.file.slice().buffer); } catch (e) { console.warn('A song would not load', e); }
}
// Starts each song a little before the one that is playing ends, so the music never stops.
function mix() {
  if (ctx.state !== 'running') return; const t = ctx.currentTime;
  if (!playing) return SONGS[0].sound && start(0, t + 0.05);
  const n = (playing.i + 1) % SONGS.length; if (t > playing.t + SONGS[playing.i].next - 25) load(n); if (t > playing.t + SONGS[playing.i].next - 2 && SONGS[n].sound) start(n, Math.max(t + 0.05, playing.t + SONGS[playing.i].next));
}
function start(i, t) {
  const s = SONGS[i], src = ctx.createBufferSource(), g = ctx.createGain(), old = playing, curve = f => Float32Array.from({ length: 33 }, (_, k) => f(k / 32 * Math.PI / 2)); src.buffer = s.sound; s.sound = null; s.asked = false; src.connect(g).connect(quiet); g.gain.value = s.even;
  if (old) { const { even, fade } = SONGS[old.i]; g.gain.setValueCurveAtTime(curve(x => s.even * Math.sin(x)), t, fade / 2); old.g.gain.setValueCurveAtTime(curve(x => even * Math.cos(x)), t, fade); old.src.stop(t + fade); }
  src.start(t); playing = { i, t, src, g };
}
function note(f, t, len, type, vol, out = bus, slide) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(t, len, vol, freq, out = bus) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len);
}
const hz = n => 440 * 2 ** ((n - 69) / 12);
// A quick double rev: two rough engine notes through a filter that opens up as the engine speeds up
function rev(t) {
  const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.connect(g).connect(master);
  const shape = (p, k) => { p.setValueAtTime(48 * k, t); for (const [at, hz] of [[0.16, 150], [0.32, 80], [0.58, 215], [1, 60]]) p.exponentialRampToValueAtTime(hz * k, t + at); };
  g.gain.setValueAtTime(0.0001, t); for (const [at, v] of [[0.05, 0.16], [0.16, 0.27], [0.32, 0.13], [0.58, 0.32], [1.05, 0.0001]]) g.gain.linearRampToValueAtTime(v, t + at); shape(f.frequency, 7);
  for (const [k, type] of [[1, 'sawtooth'], [1.02, 'sawtooth'], [0.5, 'square']]) { const o = ctx.createOscillator(); o.type = type; shape(o.frequency, k); o.connect(f); o.start(t); o.stop(t + 1.1); }
}
// The boost, "Nitro": a deep punch, then a rush of air that opens up and fades, over a low engine growl
function nitro(t) {
  const out = ctx.createGain(); out.gain.value = 0.158; out.connect(master);
  const path = (p, pts, exp) => pts.forEach(([at, v], i) => p[i ? exp ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime' : 'setValueAtTime'](v, t + at));
  const layer = (src, end, loud, type, q, cut) => { const g = ctx.createGain(), f = ctx.createBiquadFilter(); path(g.gain, loud); if (type) { f.type = type; f.Q.value = q; path(f.frequency, cut, true); src.connect(f).connect(g); } else src.connect(g); g.connect(out); src.start(t, ...(src.buffer ? [Math.random()] : [])); src.stop(t + end + 0.02); };
  const tone = (type, pitch) => { const o = ctx.createOscillator(); o.type = type; path(o.frequency, pitch, true); return o; }, wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
  layer(tone('sine', [[0, 150], [0.22, 42]]), 0.28, [[0, 0], [0.008, 0.9], [0.1, 0.5], [0.28, 0]]);
  layer(wind, 1.1, [[0, 0], [0.03, 0.5], [0.16, 0.85], [0.5, 0.35], [1.1, 0]], 'bandpass', 0.8, [[0, 350], [0.16, 2600], [1.1, 500]]);
  layer(tone('sawtooth', [[0, 70], [0.25, 130], [1, 85]]), 1, [[0, 0], [0.05, 0.35], [0.4, 0.22], [1, 0]], 'lowpass', 2, [[0, 200], [0.2, 900], [1, 180]]);
}
const S = {
  tick: t => note(660, t, 0.07, 'triangle', 0.6), ok: t => { note(523, t, 0.1, 'triangle', 0.75); note(784, t + 0.08, 0.16, 'triangle', 0.75); },
  back: t => note(392, t, 0.12, 'triangle', 0.65, bus, 260),
  count: t => note(440, t, 0.25, 'square', 0.22), go: t => note(880, t, 0.6, 'square', 0.25),
  turbo: nitro,
  green: t => { note(1109, t, 0.08, 'triangle', 0.32); note(1480, t + 0.07, 0.12, 'triangle', 0.32); },
  knock: t => { note(300, t, 0.09, 'triangle', 0.3, master, 150); hiss(t, 0.07, 0.2, 900); },
  skid: t => hiss(t, 0.14, 0.13, 1500 + Math.random() * 300),
  pen: t => hiss(t, 0.08, 0.12, 2600 + Math.random() * 900),
  mud: t => { hiss(t, 0.3, 0.7, 420); note(150, t, 0.22, 'sine', 0.4, master, 70); },
  splash: t => { hiss(t, 0.5, 0.55, 800); hiss(t + 0.05, 0.3, 0.3, 2600); note(210, t, 0.2, 'sine', 0.25, master, 80); },
  bump: t => { hiss(t, 0.12, 0.6, 260); note(110, t, 0.12, 'sine', 0.5, master, 60); },
  smoke: t => { hiss(t, 0.9, 0.7, 500); for (let i = 0; i < 3; i++) note(95 - i * 8, t + i * 0.13, 0.1, 'sawtooth', 0.2, master, 60); },
  grow: t => [0, 1, 2, 3].forEach(i => note(200 * 1.26 ** i, t + i * 0.09, 0.14, 'square', 0.16, master, 300 * 1.26 ** i)), squash: t => { hiss(t, 0.2, 0.7, 350); note(420, t, 0.3, 'triangle', 0.5, master, 70); },
  pop: t => { note(700, t, 0.08, 'triangle', 0.35, master, 1300); for (let i = 0; i < 6; i++) note(620 + 90 * i, t + 0.12 + i * 0.13, 0.06, 'triangle', 0.16); },
  shot: t => note(900, t, 0.07, 'square', 0.1, master, 300), fire: t => { hiss(t, 0.5, 0.5, 1400); note(260, t, 0.45, 'sawtooth', 0.16, master, 900); },
  warn: t => { note(880, t, 0.1, 'square', 0.16); note(880, t + 0.16, 0.1, 'square', 0.16); }, bang: t => { hiss(t, 0.45, 0.9, 300); note(140, t, 0.4, 'sine', 0.6, master, 45); },
  zap: t => { for (let i = 0; i < 7; i++) { const a = t + i * 0.075 + Math.random() * 0.02; note(1900 - 190 * i + Math.random() * 500, a, 0.06, 'sawtooth', 0.2, master, 140); hiss(a, 0.05, 0.6, 3800); } note(110, t, 0.6, 'square', 0.22, master, 55); },
  rev,
  lift: t => { [0, 1, 2, 3, 4, 5, 6].forEach(i => hiss(t + i * (0.14 - i * 0.008), 0.09, 0.5, 260 + i * 60)); note(90, t, 0.9, 'sawtooth', 0.16, master, 320); }, chop: t => hiss(t, 0.07, 0.2, 240),
  drop: t => note(1250, t, 0.6, 'sine', 0.2, master, 320), boom: t => { hiss(t, 0.9, 1, 190); hiss(t, 0.3, 0.6, 900); note(110, t, 0.7, 'sine', 0.8, master, 30); },
  shield: t => [523, 659, 784, 1047].forEach((f, i) => note(f, t + i * 0.05, 0.22, 'sine', 0.3)), block: t => { note(1320, t, 0.25, 'triangle', 0.4, master, 660); hiss(t, 0.2, 0.4, 3200); },
  portal: t => { [0, 1, 2, 3, 4].forEach(i => note(392 * 1.19 ** i, t + i * 0.08, 0.16, 'sine', 0.26)); note(588, t + 0.42, 0.5, 'triangle', 0.3, master, 882); hiss(t, 0.45, 0.25, 2600); },
  hop: t => { hiss(t, 0.45, 0.6, 1200); note(260, t, 0.4, 'sine', 0.5, master, 1040); note(1175, t + 0.24, 0.3, 'triangle', 0.25); }, hopback: t => { hiss(t, 0.45, 0.6, 700); note(780, t, 0.5, 'sine', 0.5, master, 150); note(196, t + 0.3, 0.3, 'triangle', 0.35); },
  finish: t => [72, 76, 79, 84, 0, 79, 84].forEach((n, i) => n && note(hz(n), t + i * 0.12, 0.25, 'square', 0.2)),
};
// The very first button press is also what turns the sound on, so its own sound waits a moment for that.
// low: a bit quieter, for the menus.
export function play(n, low = false) { if (!ctx) return; const from = Date.now(), go = () => { if (Date.now() - from < 700) { bus = low ? soft : master; S[n]?.(ctx.currentTime); bus = master; } }; if (ctx.state === 'running') go(); else ctx.resume().then(go).catch(() => {}); }
// One soft engine hum per player. Pass [] to silence them all.
export function hum(speeds) {
  if (!ctx || ctx.state !== 'running') return;
  while (engines.length < speeds.length) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
    o.connect(f).connect(g).connect(master); o.start(); engines.push({ o, g });
  }
  engines.forEach((e, i) => {
    const v = speeds[i];
    e.g.gain.setTargetAtTime(v == null ? 0 : 0.05 + 0.04 * v, ctx.currentTime, 0.08);
    if (v != null) e.o.frequency.setTargetAtTime(48 + i * 5 + v * 85, ctx.currentTime, 0.06);
  });
}
