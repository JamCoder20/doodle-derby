// Random tracks, and tracks that players keep.
import { buildTrack, resample, PEN, SCALE } from './track.js';
import { goodPaint } from './paint.js';
const round = p => p.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
export const tidy = pts => round(resample(pts, 4).p); // the exact points that get saved, so a saved track always comes back the same

// ---- Surprise tracks --------------------------------------------------------
const T = Math.PI * 2, curve = (n, f) => Array.from({ length: n }, (_, i) => f(i / n)), corners = c => { const p = []; c.forEach((a, i) => { const b = c[(i + 1) % c.length], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 40)); for (let k = 0; k < n; k++) p.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); return p; };
// Each kind returns a closed shape of any size; it is turned, flipped and stretched to fill the paper afterwards.
const KINDS = {
  wobble(r) { const b = [2, 3, 4, 5, 6].map(k => [k, r() * T, (0.12 + r() * 0.26) / Math.sqrt(k / 2)]); return curve(260, t => { let q = 1; for (const [k, f, h] of b) q += h * Math.sin(k * t * T + f); return [q * Math.cos(t * T), q * Math.sin(t * T)]; }); },
  eight(r) { const l = 0.2 + r() * 0.35, w = r() * 0.25, f = r() * T; return curve(260, t => [(1 + l * Math.sin(t * T)) * Math.sin(t * T), (1 + w * Math.sin(t * T * 3 + f)) * Math.sin(2 * t * T)]); },
  curls(r) { const k = 3 + (r() * 3 | 0), s = 0.24 + r() * 0.12, f = r() * T; return curve(320, t => [Math.cos(t * T) * 1.3 + s * Math.cos(t * T * (k + 1) + f), Math.sin(t * T) * 0.75 + s * Math.sin(t * T * (k + 1) + f)]); },
  star(r) { const n = 4 + (r() * 3 | 0), d = 0.42 + r() * 0.16; return corners(Array.from({ length: n * 2 }, (_, i) => { const q = (i % 2 ? d : 1) * (0.9 + r() * 0.2), a = i * Math.PI / n; return [q * Math.cos(a), q * Math.sin(a)]; })); },
  snake(r) { const n = 3 + (r() * 2 | 0), c = []; for (let i = 0; i < n; i++) { const x = i / n * 2 - 1, w = 1 / n, h = 0.35 + r() * 0.55; c.push([x, -0.35], [x + w * 0.1, h], [x + w, h], [x + w * 1.1, -0.35]); } c.push([1.15, -0.35], [1.15, -1], [-1.15, -1], [-1.15, -0.35]); return corners(c); },
  flower(r) { const n = 3 + (r() * 3 | 0), h = 0.32 + r() * 0.1; return curve(320, t => { const q = 0.66 + h * Math.cos(n * t * T); return [q * Math.cos(t * T), q * Math.sin(t * T)]; }); },
  spiral(r) { const n = 1.6 + r() * 0.8; return [...curve(260, t => { const a = t * n * T, q = 1 - 0.66 * t; return [q * Math.cos(a), q * Math.sin(a)]; }), ...curve(30, t => { const a = n * T, q = 0.34, u = t; return [q * Math.cos(a) * (1 - u) + u, q * Math.sin(a) * (1 - u)]; }).slice(2)]; },
  pretzel(r) { const k = r() < 0.5; return curve(340, t => k ? [Math.sin(t * T) + 2 * Math.sin(2 * t * T), Math.cos(t * T) - 2 * Math.cos(2 * t * T)] : [Math.sin(2 * t * T + 0.5), Math.sin(3 * t * T)]); },
  heart() { return curve(260, t => [16 * Math.sin(t * T) ** 3, -(13 * Math.cos(t * T) - 5 * Math.cos(2 * t * T) - 2 * Math.cos(3 * t * T) - Math.cos(4 * t * T))]); },
  city(r) { const n = 3 + (r() * 2 | 0), top = [], low = []; for (let i = 0; i < n; i++) { const a = 0.3 + r() * 0.7, b = 0.3 + r() * 0.7, x = i / n * 2 - 1, w = 2 / n; top.push([x, -a], [x + w, -a]); low.unshift([x + w, b], [x, b]); } return corners([...top, ...low]); },
  scribble(r) { const n = 6 + (r() * 3 | 0), c = Array.from({ length: n }, (_, i) => { const a = i / n * T * 2 + r() * 0.9, q = 0.45 + r() * 0.55; return [q * Math.cos(a), q * Math.sin(a)]; }); return curve(340, t => { const f = t * n, i = Math.floor(f), u = f - i, [a, b, d, e] = [n - 1, 0, 1, 2].map(k => c[(i + k) % n]); return [0, 1].map(k => 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u ** 3)); }); },
};
export const kinds = Object.keys(KINDS);
let bag = [], latest = '';
export function randomDrawing(rng = Math.random, only) {
  for (let t = 0; t < 60; t++) {
    // Kinds come out of a shuffled bag, so every kind gets a turn and none comes up twice in a row.
    if (!bag.length) bag = kinds.map(k => [rng(), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]).filter((k, i, a) => k !== latest || a.length === 1);
    const kind = only || (latest = bag.pop()); let p = KINDS[kind](rng);
    const turn = (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * (kind === 'city' || kind === 'snake' ? 0.15 : 0.7), flip = rng() < 0.5 ? -1 : 1, c = Math.cos(turn), s = Math.sin(turn);
    p = p.map(([x, z]) => [(x * c - z * s) * flip, x * s + z * c]); if (rng() < 0.5) p.reverse();
    const lo = [0, 1].map(k => Math.min(...p.map(q => q[k]))), hi = [0, 1].map(k => Math.max(...p.map(q => q[k]))), w = PEN.x * (0.82 + rng() * 0.18), h = PEN.z * (0.88 + rng() * 0.12);
    p = p.map(q => [((q[0] - lo[0]) / (hi[0] - lo[0]) * 2 - 1) * w, ((q[1] - lo[1]) / (hi[1] - lo[1]) * 2 - 1) * h]);
    const go = rng() * p.length | 0; p = tidy([...p.slice(go), ...p.slice(0, go)]);
    const track = buildTrack(p); if (track.path && track.path.len > 700 * SCALE && track.path.len < 2200 * SCALE && track.bridges < 8) return { pts: p, track, kind };
  }
  const pts = tidy(curve(200, t => [150 * Math.cos(t * T), 78 * Math.sin(t * T)])); return { pts, track: buildTrack(pts), kind: 'oval' };
}

// ---- Names ------------------------------------------------------------------
export const CITIES = 'London, Tokyo, Cairo, Lima, Oslo, Nairobi, Toronto, Sydney, Mumbai, Paris, Reykjavik, Havana, Seoul, Marrakesh, Lisbon, Dakar, Caracas, Helsinki, Hanoi, Denver, Mombasa, Kyoto, Prague, Quito, Accra, Auckland, Istanbul, Tbilisi, Chicago, Montevideo, Kathmandu, Naples, Cusco, Bergen, Samarkand, Cape Town, Manila, Warsaw, Timbuktu, Honolulu, Antananarivo, Dublin, Ulaanbaatar, Santiago, Bangkok, Krakow, Windhoek, Perth, Tulsa, Muscat, Salzburg, Tallinn, Jakarta, Athens, Almaty, Kigali, Winnipeg, Galway, Osaka, Suva, Chattanooga, Frankfurt, New Braunfels, Charlotte'.split(', ');

// ---- Saved tracks -----------------------------------------------------------
const KEY = 'doodle-derby-tracks'; export const MOST = 80;
let list = null; export const store = { lasting: true };
// Tracks from before the city names get a city too, once. Only the name changes: the drawing and the paint stay as they are.
const isCity = n => CITIES.includes(n.replace(/ \d+$/, ''));
function modern(v) {
  const old = Array.isArray(v) ? v.filter(t => t && typeof t.name === 'string' && !isCity(t.name)) : []; if (!old.length) return;
  for (const t of old) { const free = CITIES.filter(c => !v.some(o => o?.name === c)), from = free.length ? free : CITIES, c = from[Math.random() * from.length | 0]; let n = 1, s = c; while (v.some(o => o?.name === s)) s = `${c} ${++n}`; t.name = s; }
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* they get a city again next time */ }
}
export function saved() {
  if (!list) { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); modern(v); list = Array.isArray(v) ? v.filter(t => t && typeof t.name === 'string' && Number.isInteger(t.color) && t.color >= 0 && t.color < 8 && Array.isArray(t.pts) && t.pts.length > 7 && t.pts.every(q => Array.isArray(q) && q.length >= 2 && Number.isFinite(q[0]) && Number.isFinite(q[1])) && goodPaint(t.paint)).map(t => ({ ...t, pts: t.pts.map(q => [q[0], q[1]]) })) : []; } catch { list = []; store.lasting = false; } }
  return list;
}
function write() { try { localStorage.setItem(KEY, JSON.stringify(list)); store.lasting = true; } catch { store.lasting = false; } }
// A second track with the same name becomes "London 2", then "London 3" and so on.
const fresh = name => { let n = 1, s = name; while (saved().some(t => t.name === s)) s = `${name} ${++n}`; return s; };
export function save(t) { if (saved().length >= MOST) return false; t.name = fresh(t.name); list.unshift({ name: t.name, color: t.color, pts: t.pts, paint: t.paint || [] }); write(); return true; }
// Settings that are remembered: abilities, cars, music, sounds, and the last Grand Prix rules
export function setting(name, usual) { try { return localStorage.getItem('doodle-derby-' + name) ?? usual; } catch { return usual; } }
export function keepSetting(name, v) { try { localStorage.setItem('doodle-derby-' + name, v); } catch { /* only for this game, then */ } return v; }
export function forget(i) { saved().splice(i, 1); write(); }
