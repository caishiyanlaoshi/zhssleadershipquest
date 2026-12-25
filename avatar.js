// Pixel-art people, drawn from the player's choices. 20x28 cells, feet at (10, 26).
export const AW = 20, AH = 28;
const cache = new Map();
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))); return `rgb(${c})`; };

/** dir: 0 down, 1 right, 2 up, 3 left. frame: 0 still, 1/2 steps. */
export function sprite(a, dir = 0, frame = 0) {
  const key = `${a.hair}${a.hairColor}${a.skin}${a.outfit}${a.color}${a.extra}|${dir}|${frame}`;
  let c = cache.get(key); if (c) return c;
  const g = Array.from({ length: AH }, () => Array(AW).fill(null));
  const r = (x, y, w, h, col) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i >= 0 && i < AW) g[j][i] = col; };
  const side = dir === 1 || dir === 3, back = dir === 2;
  const sk = a.skin, sk2 = shade(sk, -.16), hr = a.hairColor, hr2 = shade(hr, -.3), hr3 = shade(hr, .22);
  const cl = a.color, cl2 = shade(cl, -.22), cl3 = shade(cl, .2), tr = '#38405c', tr2 = '#2a3048', shoe = '#2b2230';
  const cover = a.hair === 'tudung', dress = a.outfit === 'dress', by = frame ? 1 : 0; // body bobs while stepping

  // legs
  const leg = (x, up, w = 3) => { r(x, 21, w, 4 - up, dress ? sk : tr); if (!dress) r(x, 21, 1, 4 - up, tr2); r(x, 25 - up, w, 1, shoe); };
  if (side) { if (!frame) { leg(8, 0, 4); } else { const f = frame === 1 ? 1 : -1; leg(8 - f * 2, 1); leg(9 + f * 2, 0); } }
  else { leg(6, frame === 1 ? 1 : 0); leg(11, frame === 2 ? 1 : 0); if (!dress) r(9, 21, 2, 1, tr2); }

  // torso and arms
  const t = 14 + by;
  if (side) {
    r(7, t, 6, 7, cl); r(7, t, 2, 7, cl2);
    if (dress) { r(6, t + 5, 8, 4 - by, cl); r(6, t + 5, 2, 4 - by, cl2); }
    const sw = frame === 1 ? 2 : frame === 2 ? -2 : 0;
    r(9 + (sw > 0 ? 1 : 0), t + 1, 3, 2, cl2); r(9 + sw, t + 2, 3, 3, cl2); r(9 + sw, t + 5, 3, 1, sk);
  } else {
    r(5, t, 10, 7, cl); r(5, t, 1, 7, cl2); r(14, t, 1, 7, cl2); r(6, t + 6, 8, 1, cl2);
    if (dress) { r(4, t + 5, 12, 4 - by, cl); r(4, t + 7, 12, 2 - by, cl2); r(5, t + 5, 10, 1, cl3); }
    const l = frame === 1 ? 1 : 0, q = frame === 2 ? 1 : 0;
    r(3, t + 1, 2, 5 - l, cl2); r(3, t + 5 - l, 2, 1, sk); r(15, t + 1, 2, 5 - q, cl2); r(15, t + 5 - q, 2, 1, sk);
    if (a.outfit === 'tee') r(7, t + 2, 6, 1, cl3);
    if (!back) {
      if (a.outfit === 'tee' || dress) r(8, t, 4, 1, sk2);
      if (a.outfit === 'polo') { r(7, t, 6, 1, cl3); r(9, t + 1, 2, 2, cl3); }
      if (a.outfit === 'shirt') { r(6, t, 8, 7, '#f4f1e8'); r(6, t + 6, 8, 1, '#d5d2cb'); r(9, t, 2, 5, cl2); r(9, t + 1, 2, 1, cl); }
      if (a.outfit === 'blazer') { r(8, t, 4, 7, '#f4f1e8'); r(7, t, 1, 4, cl3); r(12, t, 1, 4, cl3); r(9, t + 1, 1, 1, '#d5d2cb'); r(9, t + 4, 2, 1, cl2); }
      if (a.outfit === 'hoodie') { r(7, t, 6, 1, cl2); r(8, t + 1, 1, 2, '#f4f1e8'); r(11, t + 1, 1, 2, '#f4f1e8'); r(7, t + 4, 6, 2, cl2); }
    } else if (a.outfit === 'hoodie') r(6, t, 8, 3, cl2);
    else if (a.outfit === 'shirt') { r(5, t, 10, 7, '#e9e6dd'); r(5, t + 6, 10, 1, '#d5d2cb'); }
  }
  if (a.outfit === 'shirt' && side) { r(7, t, 6, 7, '#e9e6dd'); r(7, t, 2, 7, '#d5d2cb'); r(12, t, 1, 4, cl); r(9, t + 1, 3, 4, '#d5d2cb'); r(9, t + 5, 3, 1, sk); }

  // head
  const h = 4 + by;
  r(5, h, 10, 10, sk); r(4, h + 4, 12, 3, sk);
  const cut = (x, y) => { if (g[y]) g[y][x] = null; };
  if (!back) {
    if (side) { r(12, h + 5, 1, 2, '#2a2230'); r(13, h + 8, 1, 1, sk2); r(11, h + 7, 1, 1, shade(sk, -.08)); r(4, h + 4, 1, 3, null); }
    else { r(7, h + 5, 1, 2, '#2a2230'); r(12, h + 5, 1, 2, '#2a2230'); r(6, h + 7, 1, 1, '#ee9d8f88'); r(13, h + 7, 1, 1, '#ee9d8f88'); r(9, h + 8, 2, 1, sk2); }
  }
  r(5, h + 9, 10, 1, sk2); if (cover) r(5, h + 9, 10, 1, null);

  // hair
  const s = a.hair;
  if (s === 'tudung') {
    const v = cl === hr ? shade(cl, .3) : hr, v2 = shade(v, -.2), v3 = shade(v, .2);
    r(5, h - 1, 10, 3, v); r(4, h, 12, 10, v); r(4, h + 10, 12, 2, v); r(6, h + 12, 8, 2, v2); r(6, h - 1, 6, 1, v3); r(4, h + 9, 1, 3, v2); r(15, h + 9, 1, 3, v2);
    if (!back) { if (side) { r(9, h + 2, 6, 7, sk); r(12, h + 4, 1, 2, '#2a2230'); r(9, h + 1, 5, 1, v2); r(15, h, 1, 9, null); } else { r(6, h + 2, 8, 7, sk); r(7, h + 5, 1, 2, '#2a2230'); r(12, h + 5, 1, 2, '#2a2230'); r(9, h + 8, 2, 1, sk2); r(6, h + 2, 8, 1, v2); r(6, h + 8, 1, 1, v); r(13, h + 8, 1, 1, v); } }
  } else if (s === 'turban') {
    r(4, h - 1, 12, 5, hr); r(5, h - 3, 10, 2, hr); r(5, h - 1, 10, 1, hr3); r(4, h + 1, 12, 1, hr2); if (!side) { r(8, h - 3, 4, 1, hr3); r(9, h + 2, 2, 2, back ? hr : sk2); } if (back) r(4, h + 3, 12, 1, hr2);
  } else {
    const top = () => { r(5, h - 1, 10, 3, hr); r(4, h, 12, 3, hr); r(6, h - 1, 6, 1, hr3); };
    if (s === 'buzz') { r(5, h, 10, 2, hr2); r(4, h + 1, 12, 2, hr2); if (back) r(4, h + 1, 12, 6, hr2); if (side) r(4, h + 1, 5, 5, hr2); }
    else {
      top();
      if (s === 'curly') { r(5, h - 2, 3, 2, hr); r(9, h - 3, 3, 3, hr); r(13, h - 2, 2, 2, hr); r(3, h + 1, 2, 5, hr); r(15, h + 1, 2, 5, hr); r(6, h, 1, 1, hr3); r(10, h - 1, 1, 1, hr3); r(4, h + 3, 1, 1, hr3); r(13, h, 1, 1, hr2); }
      if (s === 'spiky') { for (const x of [4, 7, 10, 13]) r(x, h - 3 + (x % 2), 2, 3, hr); r(8, h - 1, 1, 1, hr3); r(11, h - 1, 1, 1, hr3); }
      if (back) { r(4, h, 12, 8, hr); r(5, h + 8, 10, 1, hr2); r(6, h, 7, 1, hr3); }
      else if (side) { r(4, h, 5, 7, hr); r(9, h + 2, 5, 1, hr); r(4, h + 6, 4, 1, hr2); if (s !== 'short' && s !== 'spiky') r(13, h + 2, 2, 2, hr); }
      else { r(4, h + 2, 1, 4, hr); r(15, h + 2, 1, 4, hr); if (s === 'parted') { r(5, h + 2, 7, 1, hr); r(5, h + 3, 4, 1, hr); r(11, h - 1, 1, 3, hr2); } else r(5, h + 2, 10, 1, hr); if (s === 'bob' || s === 'long') { r(5, h + 3, 2, 1, hr); r(13, h + 3, 2, 1, hr); } }
      if (s === 'bob') { if (side) { r(3, h + 1, 6, 9, hr); r(3, h + 9, 6, 1, hr2); } else { r(3, h + 2, 2, 8, hr); r(15, h + 2, 2, 8, hr); if (back) { r(3, h + 2, 14, 8, hr); r(3, h + 9, 14, 1, hr2); } } }
      if (s === 'long') { if (side) { r(3, h + 1, 5, 13, hr); r(3, h + 13, 5, 1, hr2); r(4, h + 5, 1, 7, hr2); } else if (back) { r(3, h + 2, 14, 12, hr); r(3, h + 13, 14, 1, hr2); r(8, h + 5, 1, 8, hr2); r(12, h + 6, 1, 7, hr2); } else { r(3, h + 2, 2, 12, hr); r(15, h + 2, 2, 12, hr); r(3, h + 13, 2, 1, hr2); r(15, h + 13, 2, 1, hr2); } }
      if (s === 'bun') { const bx = side ? 3 : 8; r(bx, h - 4, 5, 4, hr); r(bx + 1, h - 4, 2, 1, hr3); r(bx, h - 1, 5, 1, hr2); }
      if (s === 'ponytail') { if (side) { r(1, h + 1, 4, 3, hr); r(1, h + 3, 3, 8, hr); r(1, h + 10, 2, 1, hr2); r(4, h + 2, 1, 2, cl); } else if (back) { r(8, h + 2, 5, 10, hr); r(8, h + 2, 5, 1, cl); r(12, h + 4, 1, 7, hr2); r(8, h + 4, 1, 7, hr2); r(9, h + 12, 3, 1, hr2); } else { r(16, h + 2, 2, 7, hr); r(16, h + 8, 2, 1, hr2); r(15, h + 2, 1, 1, cl); } }
    }
  }
  if (s !== 'curly' && s !== 'turban' && s !== 'spiky' && s !== 'bun') { cut(4, h); cut(15, h); }

  // accessories
  const e = a.extra;
  if (e === 'glasses' && !back) { const m = '#3b3040'; if (side) { r(10, h + 4, 5, 1, m); r(11, h + 7, 3, 1, m); r(10, h + 5, 1, 2, m); r(14, h + 5, 1, 2, m); r(11, h + 5, 3, 2, '#dff3f6'); r(12, h + 5, 1, 2, '#2a2230'); } else { r(6, h + 4, 3, 1, m); r(11, h + 4, 3, 1, m); r(6, h + 7, 3, 1, m); r(11, h + 7, 3, 1, m); r(5, h + 5, 1, 2, m); r(9, h + 5, 1, 2, m); r(10, h + 5, 1, 1, m); r(14, h + 5, 1, 2, m); } }
  if (e === 'shades' && !back) { if (side) { r(9, h + 4, 6, 1, '#1c1a26'); r(11, h + 5, 3, 2, '#1c1a26'); } else { r(5, h + 4, 10, 1, '#1c1a26'); r(6, h + 5, 3, 2, '#1c1a26'); r(11, h + 5, 3, 2, '#1c1a26'); r(6, h + 5, 1, 1, '#6c7894'); r(11, h + 5, 1, 1, '#6c7894'); } }
  if (e === 'flower') { const x = side ? 5 : 13; r(x, h, 3, 3, '#f49ab4'); r(x + 1, h + 1, 1, 1, '#fbe27a'); }
  if (e === 'cap') { r(4, h, 12, 3, cl); r(5, h - 2, 10, 2, cl); r(6, h - 2, 5, 1, cl3); if (side) r(13, h + 2, 5, 1, cl2); else if (!back) r(4, h + 3, 12, 1, cl2); }
  if (e === 'headphones') { r(5, h - 2, 10, 1, '#3b4354'); if (side) r(7, h + 3, 4, 4, '#e0564c'); else { r(3, h + 3, 2, 4, '#e0564c'); r(15, h + 3, 2, 4, '#e0564c'); r(4, h - 1, 1, 4, '#3b4354'); r(15, h - 1, 1, 4, '#3b4354'); } }
  if (e === 'scarf') { r(side ? 6 : 5, t, side ? 8 : 10, 2, '#d9552f'); r(side ? 6 : 5, t + 1, side ? 8 : 10, 1, '#b5401f'); if (!back) r(side ? 11 : 11, t + 2, 2, 4, '#d9552f'); }
  if (e === 'lanyard' && !back) { if (side) r(12, t, 1, 4, '#2f8583'); else { r(7, t, 1, 2, '#1f5f66'); r(12, t, 1, 2, '#1f5f66'); r(8, t + 2, 1, 1, '#1f5f66'); r(11, t + 2, 1, 1, '#1f5f66'); r(8, t + 3, 4, 3, '#fbfaf5'); r(9, t + 4, 2, 1, '#2f8583'); } }

  c = document.createElement('canvas'); c.width = AW; c.height = AH; const x = c.getContext('2d');
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(dir === 3 ? AW - 1 - i : i, j, 1, 1); };
  for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) {
    if (g[j][i]) { if (g[j][i].length === 9) put(i, j, sk); put(i, j, g[j][i]); }
    else if (g[j - 1]?.[i] || g[j + 1]?.[i] || g[j][i - 1] || g[j][i + 1]) put(i, j, '#231c2b');
  }
  if (cache.size > 1500) cache.clear();
  cache.set(key, c); return c;
}

/** Draw feet-centred at (px, py) on a context in world pixels. */
export function drawAvatar(ctx, a, px, py, dir = 0, frame = 0, scale = 1) {
  ctx.drawImage(sprite(a, dir, frame), Math.round(px - 10 * scale), Math.round(py - 26 * scale), AW * scale, AH * scale);
}
export function avatarCanvas(a, scale = 4, dir = 0) {
  const c = document.createElement('canvas'); c.width = AW * scale; c.height = AH * scale; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(sprite(a, dir), 0, 0, c.width, c.height); c.setAttribute('role', 'img'); c.className = 'px'; return c;
}
