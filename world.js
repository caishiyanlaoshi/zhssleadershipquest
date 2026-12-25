// The village map. The server uses it to validate movement; browsers use it to draw and to find paths.
export const TILE = 16, W = 70, H = 54;
export const G = { GRASS: 0, PATH: 1, PLAZA: 2, HALL: 3, ROCK: 4, WATER: 5, FOREST: 6, TRAIL: 7, NIGHT: 8, BRIDGE: 9, SKY: 10, WALL: 11, CLIFF: 12, STAIR: 13 };

const walk = new Uint8Array(W * H), ground = new Uint8Array(W * H);
const at = (x, y) => y * W + x;
const each = (x, y, w, h, f) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) f(i, j); };
const paint = (x, y, w, h, g) => each(x, y, w, h, (i, j) => { ground[at(i, j)] = g; });
const carve = (x, y, w, h, g) => each(x, y, w, h, (i, j) => { ground[at(i, j)] = g; walk[at(i, j)] = 1; });

// Scenery regions
paint(46, 2, 24, 31, G.FOREST);
paint(0, 43, W, 11, G.NIGHT);
paint(0, 38, W, 5, G.WATER);
paint(12, 3, 34, 11, G.ROCK);
paint(12, 0, 34, 4, G.SKY);
paint(12, 14, 34, 3, G.CLIFF);
paint(3, 17, 17, 16, G.WALL);
// Plaza (corners trimmed) and its four exits
each(25, 19, 20, 13, (i, j) => { const cx = Math.min(i - 25, 44 - i), cy = Math.min(j - 19, 31 - j); if (cx + cy >= 2) { ground[at(i, j)] = G.PLAZA; walk[at(i, j)] = 1; } });
carve(19, 24, 6, 3, G.PATH);
carve(45, 24, 5, 3, G.PATH);
carve(33, 14, 4, 3, G.STAIR); carve(33, 17, 4, 2, G.PATH);
carve(33, 32, 4, 1, G.PATH);
// 1 Hall of Mirrors
carve(4, 20, 15, 12, G.HALL); carve(19, 24, 1, 3, G.HALL);
// 2 Vision Summit
carve(16, 6, 27, 8, G.ROCK);
// 3 Uncharted Forest: a clearing and three trails, each to its own glade
carve(49, 17, 5, 13, G.TRAIL);
carve(50, 7, 3, 10, G.TRAIL); carve(53, 7, 4, 3, G.TRAIL);
carve(54, 17, 3, 3, G.TRAIL); carve(54, 27, 3, 3, G.TRAIL);
const glade = (y) => each(57, y, 11, 8, (i, j) => { const cx = Math.min(i - 57, 67 - i), cy = Math.min(j - y, y + 7 - j); if (cx + cy >= 2) { ground[at(i, j)] = G.TRAIL; walk[at(i, j)] = 1; } });
glade(4); glade(14); glade(24);
// 4 Bridge Builders: the north bank
carve(22, 33, 26, 5, G.GRASS); carve(33, 33, 4, 5, G.PATH);
// 5 Circle of Light
each(18, 43, 34, 10, (i, j) => { if (((i + .5 - 35) / 16.5) ** 2 + ((j + .5 - 47.6) / 5.1) ** 2 <= 1) { ground[at(i, j)] = G.NIGHT; walk[at(i, j)] = 1; } });
carve(32, 43, 6, 2, G.NIGHT);

export const BRIDGE = { x: 32, y: 38, w: 6, h: 5 };
each(BRIDGE.x, BRIDGE.y, BRIDGE.w, BRIDGE.h, (i, j) => { ground[at(i, j)] = G.BRIDGE; walk[at(i, j)] = 2; });

/** Gates stay shut until their stage opens. */
export const GATES = [
  { stage: 1, x: 21, y: 24, w: 1, h: 3 },
  { stage: 2, x: 33, y: 17, w: 4, h: 1 },
  { stage: 3, x: 46, y: 24, w: 1, h: 3 },
  { stage: 4, x: 33, y: 32, w: 4, h: 1 },
];
GATES.forEach(g => each(g.x, g.y, g.w, g.h, (i, j) => { walk[at(i, j)] = 10 + g.stage; }));

/** Props. x,y = bottom-centre in tiles; s = solid footprint [x,y,w,h]. */
export const PROPS = [
  // plaza
  { t: 'blossom', x: 28, y: 21.6, s: [27, 21, 2, 1] }, { t: 'blossom', x: 42, y: 21.6, s: [41, 21, 2, 1] },
  { t: 'tree', x: 28, y: 30.4, s: [27, 30, 2, 1] }, { t: 'tree', x: 42, y: 30.4, s: [41, 30, 2, 1] },
  { t: 'bench', x: 31, y: 20.8, s: [30, 20, 2, 1] }, { t: 'bench', x: 39.5, y: 20.8, s: [38, 20, 3, 1] },
  { t: 'lamp', x: 25.5, y: 23.9, s: [25, 23, 1, 1] }, { t: 'lamp', x: 44.5, y: 23.9, s: [44, 23, 1, 1] },
  { t: 'lamp', x: 32.5, y: 31.7, s: [32, 31, 1, 1] }, { t: 'lamp', x: 37.5, y: 31.7, s: [37, 31, 1, 1] },
  { t: 'sign', m: 1, x: 26.5, y: 27.9, s: [26, 27, 1, 1] }, { t: 'sign', m: 2, x: 32.5, y: 19.9, s: [32, 19, 1, 1] },
  { t: 'sign', m: 3, x: 43.5, y: 27.9, s: [43, 27, 1, 1] }, { t: 'sign', m: 4, x: 31.5, y: 30.9, s: [31, 30, 1, 1] },
  { t: 'flowers', x: 30, y: 31.9, s: [29, 31, 2, 1] }, { t: 'flowers', x: 40, y: 31.9, s: [39, 31, 2, 1] },
  // hall
  { t: 'pillar', x: 7.5, y: 23.8, s: [7, 23, 1, 1] }, { t: 'pillar', x: 15.5, y: 23.8, s: [15, 23, 1, 1] },
  { t: 'pillar', x: 7.5, y: 29.8, s: [7, 29, 1, 1] }, { t: 'pillar', x: 15.5, y: 29.8, s: [15, 29, 1, 1] },
  { t: 'mirror2', x: 11.5, y: 31.9, s: [10, 31, 3, 1] },
  // summit
  { t: 'board', x: 24.5, y: 6.9, s: [19, 6, 11, 1] },
  { t: 'telescope', x: 39, y: 7.8, s: [38, 7, 2, 1] },
  { t: 'rock', x: 17, y: 12.9, s: [16, 12, 2, 1] }, { t: 'rock', x: 41.5, y: 12.8, s: [41, 12, 1, 1] },
  { t: 'lamp', x: 32.5, y: 13.8, s: [32, 13, 1, 1] }, { t: 'lamp', x: 37.5, y: 13.8, s: [37, 13, 1, 1] },
  // forest
  { t: 'path', p: 'experiment', x: 62.5, y: 5.9, s: [62, 5, 1, 1] },
  { t: 'path', p: 'rethink', x: 62.5, y: 15.9, s: [62, 15, 1, 1] },
  { t: 'path', p: 'enhance', x: 62.5, y: 25.9, s: [62, 25, 1, 1] },
  { t: 'mushroom', x: 59.5, y: 6.8 }, { t: 'mushroom', x: 65.5, y: 9.8 }, { t: 'mushroom', x: 65, y: 6.6 }, { t: 'mushroom', x: 59.2, y: 10.2 },
  { t: 'stone', x: 59.5, y: 16.8, s: [59, 16, 1, 1] }, { t: 'stone', x: 65.5, y: 16.8, s: [65, 16, 1, 1] }, { t: 'stone', x: 65.5, y: 20.6, s: [65, 20, 1, 1] },
  { t: 'banner', x: 59.5, y: 26.8, s: [59, 26, 1, 1] }, { t: 'banner', x: 65.5, y: 26.8, s: [65, 26, 1, 1] },
  { t: 'mushroom', x: 49.6, y: 21.7 }, { t: 'mushroom', x: 53.4, y: 24.8 }, { t: 'mushroom', x: 50.4, y: 12.7 }, { t: 'mushroom', x: 53.6, y: 29.7 },
  // north bank
  { t: 'lamp', x: 31.5, y: 37.8, s: [31, 37, 1, 1] }, { t: 'lamp', x: 38.5, y: 37.8, s: [38, 37, 1, 1] },
  { t: 'timber', x: 28, y: 34.9, s: [27, 34, 2, 1] }, { t: 'timber', x: 42.5, y: 34.9, s: [41, 34, 3, 1] },
  { t: 'flowers', x: 24, y: 34, s: [23, 33, 2, 1] }, { t: 'flowers', x: 46, y: 34, s: [45, 33, 2, 1] },
  // circle
  { t: 'fire', x: 35, y: 48.4, s: [34, 47, 2, 1] },
  { t: 'log', x: 30, y: 48, s: [29, 47, 2, 1] }, { t: 'log', x: 40, y: 48, s: [39, 47, 2, 1] },
  { t: 'lamp', x: 24.5, y: 46.8, s: [24, 46, 1, 1] }, { t: 'lamp', x: 45.5, y: 46.8, s: [45, 46, 1, 1] },
  { t: 'lamp', x: 28.5, y: 50.8, s: [28, 50, 1, 1] }, { t: 'lamp', x: 41.5, y: 50.8, s: [41, 50, 1, 1] },
  // scenery (off the walkable map)
  { t: 'cottage', x: 6, y: 36.8 }, { t: 'cottage', x: 14, y: 36.4 }, { t: 'cottage', x: 55, y: 36.6 }, { t: 'cottage', x: 63, y: 36.9 },
  { t: 'cottage', x: 6, y: 14.5 },
];
PROPS.forEach(p => p.s && each(...p.s, (i, j) => { walk[at(i, j)] = 0; }));

/** Mission areas, in tiles. */
export const ZONES = [
  { stage: 0, x: 25, y: 19, w: 20, h: 13, cx: 35, cy: 26 },
  { stage: 1, x: 3, y: 17, w: 17, h: 16, cx: 11.5, cy: 26.5 },
  { stage: 2, x: 12, y: 0, w: 34, h: 15, cx: 29, cy: 10 },
  { stage: 3, x: 48, y: 2, w: 22, h: 31, cx: 51.5, cy: 24 },
  { stage: 4, x: 20, y: 33, w: 30, h: 10, cx: 35, cy: 35.6 },
  { stage: 5, x: 16, y: 43, w: 38, h: 11, cx: 35, cy: 48.5 },
];
export const PATH_ZONES = {
  experiment: { x: 57, y: 4, w: 11, h: 8, cx: 62.5, cy: 8.7 },
  rethink: { x: 57, y: 14, w: 11, h: 8, cx: 62.5, cy: 18.7 },
  enhance: { x: 57, y: 24, w: 11, h: 8, cx: 62.5, cy: 28.7 },
};
const inRect = (z, px, py) => { const x = px / TILE, y = py / TILE; return x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h; };
export const zoneAt = (px, py) => { for (let i = 1; i <= 5; i++) if (inRect(ZONES[i], px, py)) return i; return 0; };
export const pathAt = (px, py) => Object.keys(PATH_ZONES).find(k => inRect(PATH_ZONES[k], px, py)) || null;

export const groundAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? G.GRASS : ground[at(x, y)];
/** Could this tile ever be walked on? (Ignores gates.) */
export const everWalkable = (x, y) => x >= 0 && y >= 0 && x < W && y < H && walk[at(x, y)] > 0;

/** ctx = { stage, bridgeOpen } */
export function tileOpen(x, y, ctx) {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const v = walk[at(x, y)];
  return v === 1 || (v === 2 && ctx.bridgeOpen) || (v > 10 && ctx.stage >= v - 10);
}
/** Feet box: 10 wide, 4 tall. */
export function canStand(px, py, ctx, pad = 0) {
  const x0 = Math.floor((px - 5 - pad) / TILE), x1 = Math.floor((px + 4.99 + pad) / TILE), y0 = Math.floor((py - 4 - pad) / TILE), y1 = Math.floor((py - .01 + pad) / TILE);
  return tileOpen(x0, y0, ctx) && tileOpen(x1, y0, ctx) && tileOpen(x0, y1, ctx) && tileOpen(x1, y1, ctx);
}
export function clearLine(ax, ay, bx, by, ctx, pad = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
  for (let i = 1; i <= n; i++) if (!canStand(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, ctx, pad)) return false;
  return true;
}
/** Could someone have walked from a to b in about `reach` pixels? Allows for corners turned between two updates. */
export function walkable(ax, ay, bx, by, reach, ctx) {
  if (clearLine(ax, ay, bx, by, ctx)) return true;
  let d = 0, x = ax, y = ay;
  for (const [nx, ny] of findPath(ax, ay, bx, by, ctx)) { d += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
  return Math.hypot(x - bx, y - by) < 1 && d <= reach;
}
const centre = (i) => [(i % W) * TILE + 8, Math.floor(i / W) * TILE + 11];

/** Shortest walk to a point (or the closest reachable tile), as a list of waypoints. */
export function findPath(px, py, tx, ty, ctx) {
  const s = at(Math.floor(px / TILE), Math.floor((py - 2) / TILE));
  const gx = Math.max(0, Math.min(W - 1, Math.floor(tx / TILE))), gy = Math.max(0, Math.min(H - 1, Math.floor((ty - 2) / TILE)));
  const prev = new Int32Array(W * H).fill(-1), q = [s]; prev[s] = s;
  let best = s, bd = Infinity;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % W, y = Math.floor(c / W), d = (x - gx) ** 2 + (y - gy) ** 2;
    if (d < bd) { bd = d; best = c; if (!d) break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!tileOpen(nx, ny, ctx) || prev[at(nx, ny)] >= 0) continue;
      if (dx && dy && (!tileOpen(nx, y, ctx) || !tileOpen(x, ny, ctx))) continue;
      prev[at(nx, ny)] = c; q.push(at(nx, ny));
    }
  }
  const pts = [];
  for (let c = best; c !== s; c = prev[c]) pts.unshift(centre(c));
  pts.unshift(centre(s)); // stepping between tile centres is always safe, so corners are never clipped
  if (bd === 0 && canStand(tx, ty, ctx)) pts.push([tx, ty]);
  // straighten
  const out = []; let ax = px, ay = py, i = 0;
  while (i < pts.length) {
    let k = pts.length - 1;
    while (k > i && !clearLine(ax, ay, pts[k][0], pts[k][1], ctx, 1)) k--;
    out.push(pts[k]); [ax, ay] = pts[k]; i = k + 1;
  }
  return out;
}

/** Standing places for n people around an area's centre. */
export function spots(stage, n) {
  const ctx = { stage: 6, bridgeOpen: true };
  if (stage === 6) return formation(n);
  const z = ZONES[stage], out = [];
  for (let j = z.y; j < z.y + z.h; j++) for (let i = z.x; i < z.x + z.w; i++) {
    const [px, py] = centre(at(i, j));
    if (canStand(px, py, ctx) && walk[at(i, j)] === 1 && zoneAt(px, py) === stage) out.push([px, py, Math.hypot(i + .5 - z.cx, (j + .5 - z.cy) * 1.3)]);
  }
  out.sort((a, b) => a[2] - b[2]);
  // roomy places first, so name tags have space; the gaps fill up only for big groups
  const rank = p => { const i = p[0] >> 4, j = p[1] >> 4; return j % 2 === 0 && (i + (j % 4 ? 2 : 0)) % 4 === 0 ? 0 : (i + j) % 2 === 0 ? 1 : 2; };
  const all = [0, 1, 2].flatMap(k => out.filter(p => rank(p) === k));
  return Array.from({ length: n }, (_, i) => all[i % all.length].slice(0, 2));
}
/** Group photo rows in the plaza. */
export function formation(n) {
  const per = Math.ceil(n / (n <= 5 ? 1 : n <= 12 ? 2 : n <= 24 ? 3 : 4)) || 1;
  const rows = Math.ceil(n / per), gap = Math.min(48, 224 / per), out = [];
  for (let r = 0; r < rows; r++) {
    const c = Math.min(per, n - r * per);
    for (let i = 0; i < c; i++) out.push([Math.round(35 * TILE + (i - (c - 1) / 2) * gap), Math.floor(417.5 + (r - (rows - 1) / 2) * 41)]);
  }
  return out;
}
