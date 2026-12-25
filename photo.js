// The virtual group photo: everyone's avatar, name and superpower in front of the village.
import { POWERS, TITLE, TAGLINE } from '/shared/constants.js';
import { buildVillage, canvas, lanternS } from './art.js';
import { drawAvatar } from './avatar.js';
import { emojiReady } from './dom.js';

export async function drawPhoto(people, S = 5) {
  await emojiReady; await Promise.all(['600 40px "Jersey 20"', '700 20px "Atkinson Hyperlegible"'].map(f => document.fonts.load(f)));
  const W = 480, H = 270, v = buildVillage(), b = canvas(W, H), x = b.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(v.ground, 14 * 16, 0, W, 64, 0, 8, W, 80); x.fillStyle = '#86c1d6'; x.fillRect(0, 0, W, 10);
  x.fillStyle = '#4b9068'; x.fillRect(0, 86, W, 40);
  const find = f => v.items.find(f)?.img, trees = v.items.filter(i => i.p.t === 'plant' && i.img.height > 45 && i.y > 270 && i.x < 700).map(i => i.img), cots = v.items.filter(i => i.p.t === 'cottage').map(i => i.img);
  for (let i = 0; i < 17; i++) x.drawImage(trees[(i * 7) % trees.length], i * 30 - 12, 50 + (i * 13) % 9);
  [[30, 58], [118, 62], [290, 62], [382, 58]].forEach(([a, y], i) => x.drawImage(cots[i % cots.length], a, y));
  const blossom = find(i => i.p.t === 'blossom'); [[-8, 82], [100, 74], [336, 74], [444, 82]].forEach(([a, y]) => x.drawImage(blossom, a, y));
  for (let y = 124; y < H; y += 48) for (let a = 0; a < W; a += 128) x.drawImage(v.ground, 31 * 16, 20 * 16, 128, 48, a, y, 128, 48);
  const bush = v.items.filter(i => i.p.t === 'plant' && i.img.height === 18 && i.x < 700).map(i => i.img); for (let i = 0; i < 26; i++) x.drawImage(bush[i % bush.length], i * 19 - 6, 112 + (i % 3));
  // lantern string
  x.fillStyle = '#231c2b'; for (let i = 0; i < W; i++) x.fillRect(i, Math.round(42 + 13 * (1 - ((i % 120) / 60 - 1) ** 2)), 1, 1);
  for (let i = 20; i < W; i += 40) { const y = 42 + 13 * (1 - ((i % 120) / 60 - 1) ** 2), g = x.createRadialGradient(i, y + 9, 0, i, y + 9, 24); g.addColorStop(0, 'rgba(255,200,100,.55)'); g.addColorStop(1, 'rgba(255,200,100,0)'); x.fillStyle = g; x.fillRect(i - 24, y - 15, 48, 48); x.drawImage(lanternS(), i - 6, Math.round(y)); }
  const n = people.length, big = n <= 5 ? 3 : n <= 10 ? 2 : 1, max = big > 1 ? 5 : n <= 24 ? 8 : n <= 40 ? 10 : 15, rows = Math.ceil(n / max) || 1, per = Math.ceil(n / rows), rowH = big > 1 ? 62 : rows > 3 ? 32 : 40, spots = [];
  people.forEach((p, i) => { const r = Math.floor(i / per), c = Math.min(per, n - r * per), gap = Math.min(big > 1 ? 88 : 52, 452 / c); spots.push({ p, x: W / 2 + (i % per - (c - 1) / 2) * gap, y: (rows === 1 ? 240 : 262 - (rows - 1 - r) * rowH - (big === 2 ? 10 : 8)), gap }); });
  if (big === 2 && rows === 2) spots.forEach(s => { s.y += s.y < 220 ? 4 : 0; });
  spots.forEach(s => { x.fillStyle = 'rgba(16,28,40,.28)'; x.beginPath(); x.ellipse(s.x, s.y - 1, 8 * big, 3 * big, 0, 0, 7); x.fill(); drawAvatar(x, s.p.avatar, s.x, s.y, 0, 0, big); });

  const o = canvas(W * S, H * S), c = o.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(b, 0, 0, W * S, H * S); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; const say = (t, y, f, col, lw) => { c.font = f; c.lineWidth = lw; c.strokeStyle = '#14282e'; c.strokeText(t, W * S / 2, y); c.fillStyle = col; c.fillText(t, W * S / 2, y); };
  say(TITLE, 19 * S, `600 ${23 * S}px "Jersey 20"`, '#fff', 5 * S); say(TAGLINE, 36 * S, `600 ${9.5 * S}px "Jersey 20"`, '#ffe39a', 3 * S);
  spots.forEach(s => { const P = POWERS[s.p.power], X = s.x * S, fs = (big > 1 ? 7.4 : n > 40 ? 4.6 : 5.4) * S, max = (s.gap - 2) * S - fs * .8; c.font = `700 ${fs}px "Atkinson Hyperlegible"`; let t = s.p.name; while (c.measureText(t).width > max && t.length > 2) t = [...t.replace(/…$/, '')].slice(0, -1).join('') + '…'; const w = c.measureText(t).width + fs * .8, y = (s.y + 5) * S; c.fillStyle = '#14282e'; c.fillRect(X - w / 2, y - fs * .7, w, fs * 1.4); c.fillStyle = '#fff'; c.fillText(t, X, y); const r = (big > 1 ? 7.5 : 4.6) * S, iy = (s.y - 27 * big - (big > 1 ? 5 : 1)) * S; c.fillStyle = '#14282e'; c.beginPath(); c.arc(X, iy, r + S, 0, 7); c.fill(); c.fillStyle = P.color; c.beginPath(); c.arc(X, iy, r, 0, 7); c.fill(); c.fillStyle = '#000'; c.font = `${r * 1.15}px "Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.fillText(P.icon, X, iy + r * .06); });
  return o;
}
