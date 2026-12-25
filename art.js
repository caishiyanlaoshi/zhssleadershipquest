// All village artwork is drawn in code at 1 pixel = 1 world pixel, then scaled up with hard edges.
import { TILE, W, H, G, groundAt, everWalkable, PROPS, BRIDGE } from '/shared/world.js';
import { PATHS } from '/shared/constants.js';

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const rand = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

/** Shaded leafy/rocky mass made of overlapping circles. pal runs dark to light. */
export function blob(c, circles, pal, { noise = .35, outline = '#20303a', seed = 1, ox = 0, oy = 0 } = {}) {
  const x0 = Math.floor(Math.min(...circles.map(q => q[0] - q[2]))) - 1, x1 = Math.ceil(Math.max(...circles.map(q => q[0] + q[2]))) + 1;
  const y0 = Math.floor(Math.min(...circles.map(q => q[1] - q[2]))) - 1, y1 = Math.ceil(Math.max(...circles.map(q => q[1] + q[2]))) + 1;
  const hit = (x, y) => { let b = null, bd = 0; for (const q of circles) { const d = q[2] - Math.hypot(x + .5 - q[0], y + .5 - q[1]); if (d > bd) { bd = d; b = q; } } return b; };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const q = hit(x, y);
    if (!q) { if (outline && (hit(x - 1, y) || hit(x + 1, y) || hit(x, y - 1) || hit(x, y + 1))) { c.fillStyle = outline; c.fillRect(x + ox, y + oy, 1, 1); } continue; }
    const nx = (x + .5 - q[0]) / q[2], ny = (y + .5 - q[1]) / q[2];
    const l = .5 - nx * .32 - ny * .5 + (h2(x + seed * 31, y + seed * 17) - .5) * noise;
    c.fillStyle = pal[Math.max(0, Math.min(pal.length - 1, Math.floor(l * pal.length)))]; c.fillRect(x + ox, y + oy, 1, 1);
  }
}
const GREENS = [['#2f5d43', '#3d7a4f', '#55965a', '#7cb566', '#a5cf78'], ['#2b5a4b', '#36755a', '#4b9068', '#6fae79', '#9bcb8e'], ['#44602f', '#5b7d38', '#7a9b45', '#9db758', '#c3d07a']];
const PINKS = ['#a14f75', '#c96f92', '#e594ae', '#f5b9c8', '#fde0e2'], TEAL = ['#173f49', '#1f5a5b', '#2c776b', '#46967c', '#74b893'];

const sprites = {};
const make = (k, w, h, f) => sprites[k] ||= (() => { const c = canvas(w, h); f(c.getContext('2d')); return c; })();
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const box = (c, x, y, w, h, fill, line = '#231c2b') => { rect(c, x, y, w, h, line); rect(c, x + 1, y + 1, w - 2, h - 2, fill); };
const shadow = (c, x, y, rx, ry) => { c.fillStyle = 'rgba(16,28,40,.28)'; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + .5)) ** 2)); c.fillRect(x - w, y + j, w * 2, 1); } };

function tree(k, pal, v) {
  return make(k, 44, 54, c => {
    shadow(c, 22, 50, 13, 3);
    box(c, 18, 34, 8, 17, '#7a5238'); rect(c, 19, 35, 2, 15, '#94694a'); rect(c, 24, 36, 1, 14, '#5b3b2b'); rect(c, 16, 49, 12, 2, '#5b3b2b');
    blob(c, [[22, 17, 14], [11, 25, 9], [33, 25, 9], [22, 28, 10], [15, 14, 8], [30, 13, 8]], pal, { seed: v });
  });
}
const pine = (k, pal, v) => make(k, 30, 50, c => {
  shadow(c, 15, 46, 9, 2); box(c, 12, 38, 6, 9, '#6b4934');
  for (let y = 2; y < 40; y++) { const t = y < 14 ? (y - 2) / 12 * 7 : y < 26 ? 3 + (y - 14) / 12 * 8 : 5 + (y - 26) / 14 * 9, w = Math.round(t) + 1; for (let x = -w; x <= w; x++) { const e = Math.abs(x) === w || y === 39 || (y === 13 && Math.abs(x) > 4) || (y === 25 && Math.abs(x) > 6); const l = .55 - x / w * .35 - ((y - 2) % 12) / 12 * .35 + (h2(x + v * 9, y) - .5) * .35; rect(c, 15 + x, y, 1, 1, e ? '#1d2f38' : pal[Math.max(0, Math.min(4, Math.floor(l * 5)))]); } }
});
const bush = (k, pal, v, fl) => make(k, 24, 18, c => { shadow(c, 12, 15, 9, 2); blob(c, [[8, 10, 6], [16, 10, 6], [12, 7, 6]], pal, { seed: v }); if (fl) for (const [x, y] of [[6, 8], [12, 5], [17, 9], [10, 11]]) { rect(c, x, y, 2, 2, fl); rect(c, x, y, 1, 1, '#fff5d6'); } });

const cottage = v => make('cottage' + v, 76, 74, c => {
  const roof = [['#1f5a5b', '#2f8583', '#58aaa0'], ['#6d3a34', '#a8503e', '#cf7a58']][v];
  shadow(c, 38, 70, 34, 3);
  box(c, 8, 32, 60, 39, '#e9dcc0'); rect(c, 9, 62, 58, 8, '#b79f80'); for (const x of [8, 26, 47, 64]) box(c, x, 32, 4, 39, '#7a5238');
  for (let y = 6; y < 36; y++) { const w = 22 + Math.round((y - 6) * .5) + (y > 31 ? 2 : 0); for (let x = -w; x <= w; x++) { const e = y === 6 || y === 35 || Math.abs(x) === w; rect(c, 38 + x, y, 1, 1, e ? '#231c2b' : ((x + 80) % 6 === 0 ? roof[0] : y % 6 === 0 ? roof[0] : y % 6 === 1 ? roof[2] : roof[1])); } }
  rect(c, 14, 4, 48, 3, '#231c2b'); rect(c, 15, 5, 46, 1, roof[2]); rect(c, 12, 2, 4, 5, '#231c2b'); rect(c, 60, 2, 4, 5, '#231c2b');
  box(c, 31, 46, 14, 25, '#5b3b2b'); rect(c, 33, 48, 4, 21, '#7a5238'); rect(c, 39, 48, 4, 21, '#7a5238'); rect(c, 42, 58, 1, 2, '#f5c65a');
  for (const x of [14, 52]) { box(c, x, 44, 11, 12, '#f8cf6b'); rect(c, x + 5, 45, 1, 10, '#7a5238'); rect(c, x + 1, 49, 9, 1, '#7a5238'); rect(c, x + 1, 45, 4, 4, '#fde7a6'); }
  for (const x of [28, 46]) { rect(c, x + 1, 36, 1, 3, '#231c2b'); box(c, x - 1, 39, 5, 6, '#e0482f'); rect(c, x + 1, 40, 1, 4, '#f9a04a'); }
});

const lampS = () => make('lamp', 16, 38, c => { shadow(c, 8, 35, 5, 1); box(c, 6, 14, 4, 22, '#3b4354'); rect(c, 7, 15, 1, 20, '#5d6880'); box(c, 4, 33, 8, 3, '#3b4354'); rect(c, 3, 3, 10, 2, '#231c2b'); rect(c, 5, 1, 6, 2, '#231c2b'); box(c, 3, 4, 10, 11, '#e4512f'); rect(c, 5, 5, 6, 9, '#f58a3c'); rect(c, 7, 5, 2, 9, '#ffe08a'); rect(c, 4, 14, 8, 1, '#8b2c1f'); rect(c, 7, 16, 2, 3, '#f5b83d'); });
const bench = () => make('bench', 34, 20, c => { shadow(c, 17, 17, 15, 1); box(c, 2, 3, 30, 5, '#a97447'); rect(c, 3, 4, 28, 1, '#cf9a63'); box(c, 1, 10, 32, 5, '#a97447'); rect(c, 2, 11, 30, 1, '#cf9a63'); for (const x of [4, 27]) box(c, x, 14, 3, 5, '#5b3b2b'); });
const signS = () => make('sign', 34, 32, c => { shadow(c, 17, 29, 6, 1); box(c, 15, 12, 4, 18, '#7a5238'); box(c, 1, 2, 32, 15, '#b98250'); rect(c, 2, 3, 30, 1, '#ddad74'); rect(c, 2, 14, 30, 2, '#8a5b39'); });
const pillar = () => make('pillar', 18, 46, c => { shadow(c, 9, 43, 8, 2); box(c, 4, 6, 10, 36, '#b23f34'); rect(c, 6, 7, 2, 34, '#d8695a'); rect(c, 12, 7, 1, 34, '#7e2a28'); box(c, 1, 1, 16, 6, '#e2b24d'); rect(c, 2, 2, 14, 1, '#fbe19a'); box(c, 1, 39, 16, 6, '#8f7f74'); rect(c, 2, 40, 14, 1, '#b7a699'); });
export const mirrorFrame = () => make('mirror', 30, 42, c => { box(c, 1, 3, 28, 38, '#d9a441'); rect(c, 2, 4, 1, 36, '#fbe19a'); rect(c, 2, 4, 26, 1, '#fbe19a'); rect(c, 27, 5, 1, 35, '#9a6b22'); box(c, 4, 6, 22, 32, '#9ed0d8'); for (let i = 0; i < 30; i++) rect(c, 5, 7 + i, 20, 1, i < 10 ? '#c5e6e6' : i < 20 ? '#a8d5da' : '#8cc0cb'); rect(c, 12, 0, 6, 4, '#231c2b'); rect(c, 13, 1, 4, 3, '#e0482f'); });
const telescope = () => make('telescope', 36, 36, c => { shadow(c, 18, 33, 11, 2); for (let i = 0; i < 16; i++) { rect(c, 17 - (i >> 1), 17 + i, 2, 1, '#5b3b2b'); rect(c, 18 + (i >> 1), 17 + i, 2, 1, '#7a5238'); } for (let i = 0; i < 22; i++) { const x = 6 + i, y = 17 - Math.floor(i * .6), w = i < 7 ? 5 : i < 15 ? 7 : 9; rect(c, x, y - (w >> 1) - 1, 1, w + 2, '#231c2b'); rect(c, x, y - (w >> 1), 1, w, i % 7 === 6 ? '#e2b24d' : '#2f6d7a'); rect(c, x, y - (w >> 1), 1, 2, i % 7 === 6 ? '#fbe19a' : '#5aa3ad'); } });
export const boardS = () => make('board', 180, 60, c => { shadow(c, 90, 56, 84, 2); for (const x of [10, 164]) box(c, x, 8, 6, 49, '#7a5238'); box(c, 0, 6, 180, 42, '#8a5b39'); rect(c, 1, 7, 178, 1, '#c18f5d'); box(c, 4, 10, 172, 34, '#e9dcc0'); for (let x = 4; x < 176; x += 14) rect(c, x, 11, 1, 32, '#dccba9'); box(c, 60, 0, 60, 9, '#b23f34'); });
const rock = v => make('rock' + v, 34, 26, c => { shadow(c, 17, 23, 14, 2); blob(c, v ? [[17, 14, 9], [9, 18, 6]] : [[12, 14, 9], [22, 16, 8], [17, 10, 8]], ['#5c6673', '#75808b', '#919ca3', '#b3bcbd', '#e8eeea'], { noise: .2, seed: 4 + v }); });
const stone = () => make('stone', 18, 34, c => { shadow(c, 9, 31, 8, 2); box(c, 3, 4, 12, 27, '#7f97a5'); rect(c, 4, 3, 10, 2, '#231c2b'); rect(c, 5, 4, 8, 1, '#c3d6da'); rect(c, 4, 5, 2, 24, '#a9c0c8'); rect(c, 12, 6, 2, 24, '#5f7686'); for (const [y, w] of [[10, 4], [14, 6], [18, 3]]) rect(c, 7, y, w > 5 ? 5 : w, 1, '#8ee3ee'); });
const banner = () => make('banner', 20, 44, c => { shadow(c, 10, 41, 5, 1); box(c, 4, 2, 3, 40, '#7a5238'); box(c, 6, 5, 13, 18, '#e0683f'); rect(c, 7, 6, 11, 2, '#f7a072'); for (let j = -4; j <= 4; j++) { const w = [4, 1, 1, 0, 0][Math.abs(j)]; rect(c, 12 - w, 13 + j, w * 2 + 1, 1, '#fff0c9'); } rect(c, 16, 9, 1, 1, '#fff0c9'); rect(c, 8, 17, 1, 1, '#fff0c9'); rect(c, 7, 21, 4, 2, '#0000'); });
const sprouts = () => make('sprouts', 18, 14, c => { for (const [x, y] of [[4, 11], [10, 12], [14, 9]]) { rect(c, x, y - 5, 1, 6, '#3f7a3e'); rect(c, x - 3, y - 7, 3, 2, '#8fd46d'); rect(c, x + 1, y - 8, 3, 2, '#b5e788'); rect(c, x - 2, y - 5, 2, 1, '#5fae57'); } });
const mushroom = () => make('mushroom', 14, 14, c => { rect(c, 5, 6, 4, 7, '#231c2b'); rect(c, 6, 7, 2, 5, '#f5ecd2'); rect(c, 2, 3, 10, 5, '#231c2b'); rect(c, 4, 1, 6, 2, '#231c2b'); rect(c, 3, 4, 8, 3, '#5fd6c8'); rect(c, 5, 2, 4, 2, '#a4f2e2'); rect(c, 5, 4, 1, 1, '#fff'); rect(c, 9, 5, 1, 1, '#fff'); });
const timber = () => make('timber', 40, 20, c => { shadow(c, 20, 17, 17, 2); ['#3f7fd0', '#ecc238', '#ea83ab', '#45a567', '#ea8534'].forEach((q, i) => { const y = 12 - (i >> 1) * 4, x = 3 + (i % 2) * 17 + (i >> 1) * 2; box(c, x, y, 18, 5, q); rect(c, x + 1, y + 1, 16, 1, '#ffffff66'); }); });
const flowers = () => make('flowers', 34, 16, c => { box(c, 1, 8, 32, 7, '#9c8d80'); rect(c, 2, 9, 30, 1, '#c4b6a6'); blob(c, [[7, 7, 4], [14, 6, 5], [21, 7, 4], [27, 6, 4]], GREENS[0], { seed: 5 }); ['#f5b83d', '#ea83ab', '#fff', '#e0683f', '#a98ae0', '#f5b83d', '#ea83ab'].forEach((q, i) => { rect(c, 4 + i * 4, 3 + (i * 7) % 5, 2, 2, q); }); });
const log = () => make('log', 36, 16, c => { shadow(c, 18, 13, 16, 2); box(c, 2, 4, 32, 9, '#7a5238'); rect(c, 3, 5, 30, 2, '#a0714b'); rect(c, 3, 10, 30, 2, '#5b3b2b'); box(c, 1, 4, 7, 9, '#d8ab75'); rect(c, 3, 7, 3, 3, '#a97447'); });
const firebase = () => make('fire', 36, 20, c => { shadow(c, 18, 14, 16, 4); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; box(c, Math.round(15 + Math.cos(a) * 13), Math.round(9 + Math.sin(a) * 5), 6, 5, '#8d959c'); } box(c, 9, 9, 18, 4, '#6b4934'); box(c, 13, 6, 5, 9, '#7a5238'); });
export const lanternS = () => make('skylantern', 12, 16, c => { rect(c, 2, 1, 8, 13, '#a8411f'); rect(c, 1, 3, 10, 8, '#a8411f'); rect(c, 2, 3, 8, 9, '#f58a3c'); rect(c, 3, 2, 6, 11, '#f9ab4a'); rect(c, 4, 5, 4, 7, '#ffe08a'); rect(c, 5, 8, 2, 4, '#fffbe0'); rect(c, 4, 14, 4, 1, '#7e2a28'); });

const PROP = {
  blossom: [() => tree('blossom', PINKS, 3), 22, 51], tree: [() => tree('tree0', GREENS[0], 1), 22, 51], bench: [bench, 17, 18], lamp: [lampS, 8, 36], sign: [signS, 17, 30], flowers: [flowers, 17, 15],
  pillar: [pillar, 9, 44], mirror2: [bench, 17, 18], board: [boardS, 90, 57], telescope: [telescope, 18, 34], rock: [() => rock(0), 17, 24], path: [signS, 17, 30], sprouts: [sprouts, 9, 13],
  stone: [stone, 9, 32], banner: [banner, 6, 42], mushroom: [mushroom, 7, 13], timber: [timber, 20, 18], fire: [firebase, 18, 16], log: [log, 18, 14], cottage: [() => cottage(0), 38, 71],
};

let built;
/** Static ground layer plus a depth-sorted list of standing things. */
export function buildVillage() {
  if (built) return built;
  const ground = canvas(W * TILE, H * TILE), c = ground.getContext('2d'), R = rand(2027), items = [];
  const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  const soft = g => g === G.GRASS || g === G.NIGHT || g === G.FOREST;
  const base = { [G.GRASS]: ['#7fb069', '#76a862', '#8cbb72', '#6b9c5a'], [G.NIGHT]: ['#5f9a68', '#578f62', '#69a56f', '#4e8359'], [G.FOREST]: ['#4c8a68', '#447f61', '#579672', '#3b7258'] };
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const g = groundAt(tx, ty), X = tx * TILE, Y = ty * TILE;
    if (soft(g)) {
      const p = base[g]; rect(c, X, Y, 16, 16, p[0]);
      for (let i = 0; i < 2; i++) { const x = X + Math.floor(R() * 14), y = Y + Math.floor(R() * 14), k = R(); if (k < .4) { rect(c, x, y, 3, 1, p[1]); rect(c, x + 1, y - 1, 1, 1, p[1]); } else if (k < .75) { rect(c, x, y, 1, 2, p[2]); rect(c, x + 2, y - 1, 1, 3, p[2]); } else rect(c, x, y, 2, 2, p[1]); }
      if (R() < .025) { const q = ['#fff3cf', '#f5b83d', '#f3a6bf', '#c8b3ee'][Math.floor(R() * 4)], x = X + 3 + Math.floor(R() * 9), y = Y + 3 + Math.floor(R() * 9); rect(c, x, y + 2, 1, 2, p[3]); rect(c, x - 1, y, 3, 1, q); rect(c, x, y - 1, 1, 3, q); px(x, y, '#e08a33'); }
    } else if (g === G.PLAZA || g === G.PATH || g === G.STAIR) {
      if (g === G.STAIR) { rect(c, X, Y, 16, 16, '#b9ab98'); for (let i = 0; i < 16; i += 5) { rect(c, X, Y + i, 16, 1, '#e3d8c3'); rect(c, X, Y + i + 4, 16, 1, '#7d7168'); } continue; }
      const P = g === G.PLAZA ? ['#d9cbb1', '#d4c5aa', '#dfd2b9', '#c2b296'] : ['#d2bf9c', '#ccb894', '#d9c7a6', '#b8a37f'];
      rect(c, X, Y, 16, 16, P[3]);
      for (let j = 0; j < 2; j++) for (let i = -1; i < 2; i++) { const ox = ((ty * 2 + j) % 2) * 5, w = 10; const x = X + i * 11 + ox, a = Math.max(X, x), b = Math.min(X + 16, x + w); if (b > a) { const q = P[Math.floor(h2(Math.floor((X + i * 11 + ox) / 11), ty * 2 + j) * 3)]; rect(c, a, Y + j * 8, b - a, 7, q); rect(c, a, Y + j * 8, b - a, 1, P[2]); } }
    } else if (g === G.TRAIL) {
      rect(c, X, Y, 16, 16, '#a98d62'); for (let i = 0; i < 3; i++) rect(c, X + Math.floor(R() * 14), Y + Math.floor(R() * 15), 2, 1, R() < .5 ? '#b3986b' : '#a0845b');
    } else if (g === G.HALL) {
      const k = (tx + ty) % 2; rect(c, X, Y, 16, 16, k ? '#31565f' : '#3a6670'); rect(c, X, Y, 16, 1, k ? '#3d6973' : '#4a7b85'); rect(c, X, Y, 1, 16, k ? '#3d6973' : '#4a7b85'); for (let i = 0; i < 5; i++) px(X + 3 + i, Y + 8 - i, k ? '#48757f' : '#588a93');
    } else if (g === G.ROCK) {
      const n = h2(tx, ty); rect(c, X, Y, 16, 16, '#a9b3ac'); for (let i = 0; i < 2; i++) rect(c, X + Math.floor(R() * 13), Y + Math.floor(R() * 15), 3, 1, R() < .5 ? '#b3bcb4' : '#a0aaa4');
      if (n < .1) rect(c, X + 4, Y + 6, 6, 3, '#8cae7b');
    } else if (g === G.CLIFF) {
      const d = ty - 14; rect(c, X, Y, 16, 16, ['#7f8a8c', '#6c777c', '#5a656d'][d]); for (let i = 0; i < 6; i++) { const x = X + Math.floor(R() * 13), y = Y + Math.floor(R() * 12); rect(c, x, y, 3, 1, '#97a29d'); rect(c, x + 1, y + 1, 1, 4, '#4b555e'); } if (!d) { rect(c, X, Y, 16, 3, '#d3dad2'); rect(c, X, Y + 3, 16, 1, '#4b555e'); }
    } else if (g === G.WATER || g === G.BRIDGE) {
      rect(c, X, Y, 16, 16, '#4a9cb3'); const d = (ty - 38) / 4; if (d > .2 && d < .8) rect(c, X, Y, 16, 16, '#3f8ea8'); for (let i = 0; i < 3; i++) rect(c, X + Math.floor(R() * 10), Y + Math.floor(R() * 15), 5, 1, '#63b3c4');
    } else if (g === G.WALL) {
      const top = ty >= 17 && ty <= 19 && tx >= 3 && tx <= 19; rect(c, X, Y, 16, 16, top ? '#8c3b38' : '#2a4249');
      if (top) { rect(c, X, Y, 16, 16, ty === 17 ? '#1f5a5b' : '#e9dcc0'); if (ty === 17) { for (let i = 0; i < 16; i += 4) rect(c, X + i, Y, 1, 16, '#174547'); rect(c, X, Y + 12, 16, 4, '#58aaa0'); rect(c, X, Y + 15, 16, 1, '#231c2b'); } if (ty === 19) { rect(c, X, Y + 9, 16, 7, '#7a5238'); rect(c, X, Y + 9, 16, 1, '#b98250'); } }
      else { rect(c, X + 2, Y + 2, 12, 12, '#36545c'); }
    } else if (g === G.SKY) rect(c, X, Y, 16, 16, '#bfe0e2');
  }
  // Summit view: sky, sun haze and three ranges
  const sx = 12 * TILE, sw = 34 * TILE;
  for (let y = 0; y < 64; y++) rect(c, sx, y, sw, 1, ['#86c1d6', '#98cbd9', '#aed6dc', '#c6e1dc', '#dfe9d8', '#f3e6c8', '#f8dcb4'][Math.min(6, y >> 3)]);
  [['#9fc0cc', 30, 16, 40, 1], ['#7ba6b2', 40, 14, 27, 2], ['#5c8a8c', 52, 9, 19, 3]].forEach(([col, by, amp, wl, s], li) => { for (let x = 0; x < sw; x++) { const t = Math.abs(((x + s * 37) / wl) % 2 - 1), u = Math.abs(((x + s * 11) / (wl * .37)) % 2 - 1), y = Math.round(by - t * amp - u * amp * .35 + 6); rect(c, sx + x, y, 1, 64 - y, col); if (li < 2 && t > .62) rect(c, sx + x, y, 1, Math.round((t - .6) * 13), '#f6faf5'); } });
  rect(c, sx, 62, sw, 2, '#7f8a8c');
  // ragged grass edges over paths; banks along the river
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const g = groundAt(tx, ty), X = tx * TILE, Y = ty * TILE;
    if ([G.PATH, G.PLAZA, G.TRAIL].includes(g)) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const n = groundAt(tx + dx, ty + dy); if (!soft(n)) continue; const p = base[n]; for (let i = 0; i < 16; i++) { const d = 1 + Math.floor(h2(X + i + dx * 7, Y + dy * 5) * 3); for (let k = 0; k <= d; k++) { const x = dx ? (dx < 0 ? X + k : X + 15 - k) : X + i, y = dy ? (dy < 0 ? Y + k : Y + 15 - k) : Y + i; px(x, y, k === d ? '#4d6e4688' : p[0]); } } }
    if (g === G.WATER || g === G.BRIDGE) { if (ty === 38) { rect(c, X, Y, 16, 3, '#8a7354'); rect(c, X, Y, 16, 1, '#6b9c5a'); rect(c, X, Y + 3, 16, 2, '#2f7690'); for (let i = 0; i < 2; i++) rect(c, X + Math.floor(R() * 12), Y + 4, 4, 2, '#a99a80'); } if (ty === 42) { rect(c, X, Y + 13, 16, 3, '#d8ecea'); rect(c, X, Y + 15, 16, 1, '#4e8359'); } }
  }
  // drifts of snow, and soft edges where one kind of ground meets another
  const vn = (x, y, k) => { const X = Math.floor(x / k), Y = Math.floor(y / k), u = x / k - X, v = y / k - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(X, Y) * (1 - a) + h2(X + 1, Y) * a) * (1 - b) + (h2(X, Y + 1) * (1 - a) + h2(X + 1, Y + 1) * a) * b; };
  const snow = (x, y) => vn(x, y * 1.5, 46) * .75 + vn(x + 99, y * 1.5, 13) * .25 + Math.max(0, .16 - (y - 64) / 600) > .66;
  for (let y = 66; y < 14 * TILE; y++) for (let x = sx; x < sx + sw; x++) if (snow(x, y)) px(x, y, !snow(x, y + 2) ? '#c3d5da' : !snow(x, y - 1) || h2(x, y) < .05 ? '#ffffff' : '#ecf3f0');
  for (let y = 0; y < H * TILE; y++) for (const [bx, l, r, y0, y1] of [[46 * TILE, G.GRASS, G.FOREST, 14 * TILE, 33 * TILE]]) if (y >= y0 && y < y1) { const w = Math.round((vn(3, y, 18) - .5) * 26); for (let x = Math.min(0, w); x < Math.max(0, w); x++) { const g = groundAt((bx + x) >> 4, y >> 4); if (soft(g)) px(bx + x, y, base[w > 0 ? l : r][h2(x, y) < .15 ? 1 : 0]); } }
  for (let x = 46 * TILE; x < W * TILE; x++) { const w = Math.round((vn(x, 7, 20) - .5) * 24); for (let k = Math.min(0, w); k < Math.max(0, w); k++) if (soft(groundAt(x >> 4, (33 * TILE + k) >> 4))) px(x, 33 * TILE + k, base[w > 0 ? G.FOREST : G.GRASS][h2(x, k) < .15 ? 1 : 0]); }
  // plaza medallion: five inlaid colours around a compass star
  const mx = 35 * TILE, my = 26 * TILE; for (let y = -34; y <= 34; y++) for (let x = -46; x <= 46; x++) { const d = Math.hypot(x / 46, y / 34); let q = null; if (d < 1 && d > .93) q = '#7d6a54'; else if (d <= .93 && d > .8) q = ['#3f7fd0', '#e0683f', '#45a567', '#ecc238', '#ea83ab'][Math.floor((Math.atan2(y, x) + Math.PI) / (2 * Math.PI) * 5 - 1e-9)]; else if (d <= .8 && d > .76) q = '#7d6a54'; else if (d <= .76) { const a = Math.atan2(y / 34, x / 46), st = .22 + .5 * Math.abs(Math.cos(a * 2)) ** 5; q = d < st ? (((a + 7) * 4 / Math.PI) % 2 > 1 ? '#2f8583' : '#1f5f66') : '#e6dabf'; } if (q) { c.globalAlpha = h2(x, y) < .08 ? .65 : .85; px(mx + x, my + y, q); } } c.globalAlpha = 1;
  // gate posts, hall doorway
  rect(c, 19 * TILE, 24 * TILE, 16, 48, '#8c6a4a'); for (let i = 0; i < 48; i += 6) rect(c, 19 * TILE, 24 * TILE + i, 16, 1, '#6b4934');

  for (const p of PROPS) { const [f, ax, ay] = PROP[p.t]; items.push({ img: p.t === 'cottage' ? cottage(p.x % 2 ? 1 : 0) : f(), x: Math.round(p.x * TILE - ax), y: Math.round(p.y * TILE - ay), z: p.y * TILE - 2, p }); }
  for (let i = 0; i < 5; i++) items.push({ img: mirrorFrame(), x: 4 * TILE + 5 + i * 47, y: 17 * TILE + 2, z: 19 * TILE, p: { t: 'mirror' } });

  for (let y = 5.2; y < 17; y += 2.7) for (const x of [12, 46]) if (x === 12 || y > 13) { const im = rock(Math.floor(R() * 2)); items.push({ img: im, x: Math.round(x * TILE - 17 + R() * 8 - 4), y: Math.round(y * TILE - 22), z: y * TILE, p: { t: 'plant' } }); }
  // Planting: trees where there is room, bushes and flowers beside paths
  const cott = PROPS.filter(p => p.t === 'cottage');
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const g = groundAt(tx, ty); if (!soft(g) || everWalkable(tx, ty) || PROPS.some(p => p.s && tx >= p.s[0] && ty >= p.s[1] && tx < p.s[0] + p.s[2] && ty < p.s[1] + p.s[3])) continue;
    if (cott.some(p => Math.abs(tx + .5 - p.x) < 3.3 && ty > p.y - 5 && ty < p.y + 1.4)) continue;
    const clear = ![0, 1, 2, 3].some(d => [-1, 0, 1].some(i => everWalkable(tx + i, ty - d))) && !(ty > 13 && ty < 20 && tx < 21), k = R();
    const X = tx * TILE + 8 + Math.floor(R() * 7 - 3), Y = ty * TILE + 13 + Math.floor(R() * 4);
    const beside = everWalkable(tx - 1, ty) || everWalkable(tx + 1, ty) || everWalkable(tx, ty + 1) || everWalkable(tx, ty - 1);
    if (clear && !beside && k < (g === G.FOREST ? .24 : .12)) {
      const v = Math.floor(R() * 3), forest = g === G.FOREST, img = forest ? (R() < .55 ? tree('teal' + v, v === 2 ? GREENS[1] : TEAL, 11 + v) : pine('pineT', TEAL, 3)) : (tx < 13 && ty < 20) || g === G.NIGHT && R() < .5 ? pine('pine' + (v % 2), GREENS[v % 2], v) : R() < .16 && g !== G.NIGHT ? tree('blossom', PINKS, 3) : tree('green' + v, GREENS[v], v + 1);
      items.push({ img, x: X - (img.width >> 1), y: Y - img.height + 4, z: Y, p: { t: 'plant' } });
    } else if (beside ? k < .1 : k < .025) { const v = Math.floor(R() * 4), img = bush('bush' + v + g, g === G.FOREST ? TEAL : GREENS[v % 2], v, [null, '#f3a6bf', '#f5b83d', null][v]); items.push({ img, x: X - 12, y: Y - 15, z: beside && everWalkable(tx, ty - 1) ? Y - 12 : Y, p: { t: 'plant' } }); }
  }
  items.sort((a, b) => a.z - b.z);
  return built = { ground, items };
}

export const LIGHTS = [
  ...PROPS.filter(p => p.t === 'lamp').map(p => ({ x: p.x * TILE, y: p.y * TILE - 26, r: 52 })),
  { x: 35 * TILE, y: 47.6 * TILE, r: 120, fire: true },
  ...PROPS.filter(p => p.t === 'mushroom').map(p => ({ x: p.x * TILE, y: p.y * TILE - 8, r: 22, cool: true })),
];
export function drawFire(c, x, y, t) {
  const f = Math.floor(t * 9);
  for (let i = 0; i < 26; i++) { const a = h2(i, f), b = h2(i + 40, f), k = i / 26, w = (1 - k) * 8; rect(c, Math.round(x + (a - .5) * 2 * w), Math.round(y - 3 - k * 20 * (.7 + b * .4)), 3, 3, k < .3 ? '#fff0b0' : k < .6 ? '#ffc24a' : k < .82 ? '#f58a3c' : '#e0482f'); }
}
export function bridgeSlots(total) {
  const cols = total <= 10 ? 1 : total <= 24 ? 2 : 3, rows = Math.ceil(total / cols), X = BRIDGE.x * TILE + 4, Y = BRIDGE.y * TILE, w = BRIDGE.w * TILE - 8, h = BRIDGE.h * TILE, out = [];
  for (let i = 0; i < total; i++) { const r = Math.floor(i / cols), n = Math.min(cols, total - r * cols), q = i % cols, y0 = Math.round(r * h / rows), y1 = Math.round((r + 1) * h / rows), x0 = Math.round(q * w / n), x1 = Math.round((q + 1) * w / n); out.push([X + x0, Y + y0, x1 - x0, y1 - y0]); }
  return out;
}
export function drawPlank(c, [x, y, w, h], col, dark) { rect(c, x, y, w, h, dark); rect(c, x, y, w - 1, Math.max(1, h - 1), col); rect(c, x, y, w - 1, 1, '#ffffff77'); if (h > 4) { rect(c, x + 2, y + (h >> 1), 1, 1, dark); rect(c, x + w - 4, y + (h >> 1), 1, 1, dark); rect(c, x + 8, y + (h >> 1), Math.max(0, w - 20), 1, '#00000012'); } }
export function bridgeFrame(c) {
  const X = BRIDGE.x * TILE, Y = BRIDGE.y * TILE, w = BRIDGE.w * TILE, h = BRIDGE.h * TILE;
  for (const x of [X, X + w - 4]) { rect(c, x, Y - 4, 4, h + 8, '#5b3b2b'); rect(c, x + 1, Y - 4, 1, h + 8, '#94694a'); for (let i = 0; i <= 4; i++) { const y = Y - 10 + Math.round(i * (h + 4) / 4); rect(c, x - 1, y, 6, 10, '#231c2b'); rect(c, x, y + 1, 4, 8, '#a97447'); rect(c, x, y + 1, 4, 2, '#e2b24d'); } }
}
export const pathColor = p => PATHS[p].color;
