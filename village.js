// The live village: input, movement, interpolation and drawing. Used by players and (as a spectator) by the dashboard.
import { TILE, W, H, GATES, ZONES, PATH_ZONES, PROPS, canStand, clearLine, findPath, spots, zoneAt, pathAt } from '/shared/world.js';
import { POWERS, MISSIONS, PATHS, EMOTES, SPEED } from '/shared/constants.js';
import { buildVillage, canvas, LIGHTS, drawFire, bridgeSlots, drawPlank, bridgeFrame, lanternS, rand } from './art.js';
import { sprite, drawAvatar } from './avatar.js';
import { prefs } from './dom.js';

const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const ease = t => 1 - (1 - t) ** 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FONT = '"Jersey 20", sans-serif';

export class Village {
  constructor(el, { spectator = false, on = {} } = {}) {
    this.el = el; this.c = el.getContext('2d'); this.on = on; this.spectator = spectator; this.view = 'auto'; this.padLeft = 0;
    this.people = new Map(); this.state = null; this.me = null; this.keys = new Set(); this.route = []; this.pan = 0; this.panY = 0; this.close = false;
    this.buf = canvas(1, 1); this.dark = canvas(1, 1); this.cam = null; this.t = 0; this.zone = -1; this.path = null;
    this.confetti = []; this.rising = []; this.planks = 0; this.plankT = []; this.fx = []; this.highlight = new Set(); this.skyA = 0;
    this.art = buildVillage();
    const r = rand(5); this.stars = Array.from({ length: 90 }, () => [r(), r() ** 1.4, r() < .2 ? 2 : 1, r() * 6]);
    this.clouds = Array.from({ length: 6 }, (_, i) => [i * 95 + r() * 40, 6 + r() * 26, .6 + r() * .7]);
    this.spotsL = Array.from({ length: 60 }, (_, i) => { const a = i * 2.399, d = .35 + .65 * Math.sqrt((i + .5) / 60); return [35 * TILE + Math.cos(a) * d * 235, 44.6 * TILE + Math.sin(a) * d * 82, r() * 6]; });
    if (!spectator) this.bind();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el.parentElement); this.resize();
    let last = performance.now();
    const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; this.t += dt; if (!spectator) this.walk(dt, now); if (this.state && this.el.width > 2) this.draw(dt); };
    this.raf = requestAnimationFrame(loop);
  }
  resize() { const p = this.el.parentElement, d = Math.min(2, devicePixelRatio || 1), w = p.clientWidth, h = p.clientHeight; this.dpr = d; this.el.width = Math.max(1, w * d); this.el.height = Math.max(1, h * d); this.el.style.width = w + 'px'; this.el.style.height = h + 'px'; }

  /* ---------- data in ---------- */
  setState(s) {
    const first = !this.state; this.state = s; this.ctx = { stage: s.stage, bridgeOpen: s.bridge.open };
    const seen = new Set();
    for (const p of s.people) {
      seen.add(p.id); let q = this.people.get(p.id);
      if (!q) { q = { x: p.x, y: p.y, d: p.d, m: 0, tp: p.tp, buf: [], in: this.t }; this.people.set(p.id, q); if (!first) this.fx.push({ k: 'join', id: p.id, t: this.t }); }
      if (q.tp !== p.tp) { Object.assign(q, { x: p.x, y: p.y, d: p.d, m: 0, tp: p.tp, buf: [] }); if (p.id === this.me) { this.route = []; this.on.moved?.(); } this.fx.push({ k: 'join', id: p.id, t: this.t }); }
      q.info = p;
    }
    for (const id of this.people.keys()) if (!seen.has(id)) this.people.delete(id);
    const n = s.bridge.planks.length; if (n > this.planks && !first) for (let i = this.planks; i < n; i++) this.plankT[i] = this.t; this.planks = n; this.plankT.length = n;
  }
  positions(list) {
    const now = performance.now();
    for (const [id, x, y, d, m, tp] of list) { const q = this.people.get(id); if (!q || id === this.me || q.tp !== tp) continue; if (!q.buf.length) q.buf.push({ t: now - 70, x: q.x, y: q.y, d: q.d, m: 0 }); q.buf.push({ t: now, x, y, d, m }); if (q.buf.length > 12) q.buf.shift(); }
  }
  snap(x, y) { const q = this.people.get(this.me); if (!q) return; const goal = this.route.at(-1); q.x = x; q.y = y; this.sent = null; if (goal) this.go(...goal); } // keep walking after a correction
  event(e) {
    if (e.k === 'emote') { const both = e.to && e.e === 'five' ? [e.id, e.to] : [e.id]; both.forEach(id => { const q = this.people.get(id); if (q) q.emote = { e: e.e, t: this.t }; }); if (e.e === 'cheer') this.burst(e.id, 16); }
    if (e.k === 'give') this.fx.push({ k: 'give', from: e.from, to: e.to, t: this.t });
    if (e.k === 'lantern') { const q = this.people.get(e.from); if (q) this.rising.push({ x: q.x, y: q.y - 20, t: this.t, i: Math.max(0, (this.state?.lanterns.sent || 0)) }); }
    if (e.k === 'bridge' || e.k === 'reveal' || e.k === 'glow') this.party();
  }
  party() { if (prefs.calm) return; for (let i = 0; i < 130; i++) this.confetti.push({ x: Math.random(), y: -Math.random() * .5, vx: (Math.random() - .5) * .08, vy: .16 + Math.random() * .22, c: Object.values(POWERS)[i % 6].color, r: Math.random() * 6, s: 5 + Math.random() * 6 }); }
  burst(id, n) { if (prefs.calm) return; this.fx.push({ k: 'burst', id, t: this.t, p: Array.from({ length: n }, (_, i) => [Math.random() * 6.28, 18 + Math.random() * 22, Object.values(POWERS)[i % 6].color]) }); }

  /* ---------- own movement ---------- */
  bind() {
    addEventListener('keydown', e => { if (!KEYS[e.code] || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; e.preventDefault(); this.keys.add(e.code); this.route = []; });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('focusin', e => { if (typing(e.target)) this.keys.clear(); });
    this.el.addEventListener('pointerdown', e => {
      if (!this.state || !this.cam) return; document.activeElement?.blur?.(); const [x, y] = this.toWorld(e), id = this.personAt(x, y);
      if (id && id !== this.me) return this.on.person?.(id);
      const b = PROPS.find(p => p.t === 'board'); if (Math.abs(x - b.x * TILE) < 90 && y < b.y * TILE && y > b.y * TILE - 56 && this.zone === 2) return this.on.board?.();
      this.on.ground?.(); this.go(x, y);
    });
    this.el.addEventListener('pointermove', e => { if (!this.state || !this.cam) return; const [x, y] = this.toWorld(e); const id = this.personAt(x, y); this.hover = id; this.el.style.cursor = id && id !== this.me ? 'pointer' : 'default'; });
  }
  toWorld(e) { const r = this.el.getBoundingClientRect(); return [(e.clientX - r.left) * this.dpr / this.S + this.cam.x, (e.clientY - r.top) * this.dpr / this.S + this.cam.y]; }
  personAt(x, y) { let best = null, by = -1; for (const [id, q] of this.people) if (Math.abs(x - q.x) < 9 && y < q.y + 2 && y > q.y - 27 && q.y > by && !this.gone(q)) { best = id; by = q.y; } return best; }
  gone(q) { return q.info?.ex; }
  go(x, y) { const q = this.people.get(this.me); if (q) { this.route = findPath(q.x, q.y, clamp(x, 8, W * TILE - 8), clamp(y, 8, H * TILE - 4), this.ctx); this.mark = { x: this.route.at(-1)?.[0], y: this.route.at(-1)?.[1], t: this.t }; } }
  goZone(i) { const all = spots(i, 40), [x, y] = all[Math.max(0, this.state.people.findIndex(p => p.id === this.me)) % all.length]; this.go(x, y); }
  goPath(k) { const z = PATH_ZONES[k]; this.go((z.cx + Math.random() * 6 - 3) * TILE, (z.cy + Math.random() * 1.6 - .3) * TILE); }
  goPerson(id) { const t = this.people.get(id); if (t) this.go(t.x + (this.people.get(this.me).x < t.x ? -18 : 18), t.y); }
  walk(dt, now) {
    const q = this.people.get(this.me); if (!q || !this.state) return;
    let vx = 0, vy = 0; for (const k of this.keys) { vx += KEYS[k][0]; vy += KEYS[k][1]; } vx = Math.sign(vx); vy = Math.sign(vy);
    let step = SPEED * dt; const ox = q.x, oy = q.y;
    if (vx || vy) {
      const n = Math.hypot(vx, vy), dx = vx / n * step, dy = vy / n * step;
      if (dx && canStand(q.x + dx, q.y, this.ctx)) q.x += dx; if (dy && canStand(q.x, q.y + dy, this.ctx)) q.y += dy;
      q.d = vx ? (vx > 0 ? 1 : 3) : vy < 0 ? 2 : 0; if (vx && vy && Math.abs(vy) >= Math.abs(vx)) q.d = vx > 0 ? 1 : 3;
    } else while (this.route.length && step > 0) {
      const [tx, ty] = this.route[0], dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy);
      if (d > .5) q.d = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy < 0 ? 2 : 0;
      const m = Math.min(1, step / (d || 1)), nx = q.x + dx * m, ny = q.y + dy * m;
      if (!canStand(nx, ny, this.ctx)) { this.route = []; break; }
      q.x = nx; q.y = ny; step -= d; if (m >= 1) this.route.shift();
    }
    const moving = q.x !== ox || q.y !== oy; if (moving) this.lastMove = now; q.m = now - (this.lastMove || -1e9) < 60 ? 1 : 0;
    const key = `${Math.round(q.x)},${Math.round(q.y)},${q.d},${q.m}`;
    if (key !== this.sent && now - (this.sentAt || 0) > 70) { this.sent = key; this.sentAt = now; this.on.move?.({ x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, d: q.d, m: q.m, tp: q.tp }); }
    const z = zoneAt(q.x, q.y), p = pathAt(q.x, q.y); if (z !== this.zone || p !== this.path) { this.zone = z; this.path = p; this.on.zone?.(z, p); }
    const target = this.guide; if (target != null && z !== target) { if (!this.trail || now - this.trailAt > 400) { const g = ZONES[target]; this.trail = [[q.x, q.y], ...findPath(q.x, q.y, g.cx * TILE, g.cy * TILE, this.ctx)]; this.trailAt = now; } } else this.trail = null;
  }

  /* ---------- drawing ---------- */
  camera(dt) {
    const cw = this.el.width, ch = this.el.height; let S, x, y;
    if (this.spectator) {
      const st = this.state.stage, z = this.view === 'all' ? { x: 0, y: 0, w: W, h: H } : st === 0 || st === 6 ? { x: 23, y: 17, w: 24, h: 17 } : ZONES[st];
      const pl = (this.padLeft || 0) * this.dpr; S = Math.min((cw - pl) / (z.w * TILE), ch / (z.h * TILE)); x = (z.x + z.w / 2) * TILE - (cw + pl) / S / 2; y = (z.y + z.h / 2) * TILE - ch / S / 2;
    } else {
      const css = Math.min(cw / this.dpr / 420, ch / this.dpr / 235); S = this.close ? Math.max(2, Math.round(1.5 * this.dpr)) : Math.max(2, Math.round(css * this.dpr)); const q = this.people.get(this.me); if (!q) return null;
      x = q.x - cw / S / 2 + this.pan * this.dpr / S / 2; y = q.y - 14 - ch / S / 2 + this.panY * this.dpr / S / 2;
    }
    const vw = cw / S, vh = ch / S, px = this.pan * this.dpr / S, py = this.panY * this.dpr / S;
    x = vw - px > W * TILE ? (W * TILE - vw + px) / 2 : clamp(x, 0, W * TILE - vw + px); y = vh > H * TILE ? (H * TILE - vh) / 2 : clamp(y, 0, H * TILE - vh + py);
    if (!this.cam || prefs.calm) this.cam = { x, y, S }; else { const far = Math.hypot(x - this.cam.x, y - this.cam.y) > 420, k = this.spectator ? 1 - Math.exp(-dt * 2.5) : far ? 1 : 1 - Math.exp(-dt * 9); this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k; this.cam.S += (S - this.cam.S) * k; }
    this.S = this.spectator ? this.cam.S : S; return true;
  }
  draw(dt) {
    if (!this.camera(dt)) return;
    const { c, S, t } = this, s = this.state, cw = this.el.width, ch = this.el.height, calm = prefs.calm, T = calm ? 0 : t;
    const bx = Math.floor(this.cam.x), by = Math.floor(this.cam.y), vw = Math.ceil(cw / S) + 2, vh = Math.ceil(ch / S) + 2;
    if (this.buf.width !== vw || this.buf.height !== vh) { this.buf.width = this.dark.width = vw; this.buf.height = this.dark.height = vh; }
    const b = this.buf.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = by > 40 * TILE ? '#3c6b56' : '#6b9c5a'; b.fillRect(0, 0, vw, vh); b.setTransform(1, 0, 0, 1, -bx, -by);
    b.drawImage(this.art.ground, 0, 0);
    // interpolate everyone else
    const at = performance.now() - 130;
    for (const [id, q] of this.people) { if (id === this.me || !q.buf.length) continue; const f = q.buf; while (f.length > 1 && f[1].t <= at) f.shift(); const a = f[0], n = f[1]; if (n && at >= a.t) { const k = (at - a.t) / (n.t - a.t); q.x = a.x + (n.x - a.x) * k; q.y = a.y + (n.y - a.y) * k; q.d = n.d; q.m = Math.hypot(n.x - a.x, n.y - a.y) > .5; } else if (at >= a.t) { q.x = a.x; q.y = a.y; q.d = a.d; q.m = 0; } }
    this.floor(b, s, T);
    // standing things
    const list = [];
    for (const it of this.art.items) if (it.x < bx + vw && it.x + it.img.width > bx && it.y < by + vh && it.y + it.img.height > by) list.push(it);
    for (const [id, q] of this.people) if (q.x > bx - 20 && q.x < bx + vw + 20 && q.y > by - 10 && q.y < by + vh + 40 && !this.gone(q)) list.push({ z: q.y, q, id });
    list.sort((a, b) => a.z - b.z);
    for (const it of list) {
      if (it.q) this.person(b, it.q, it.id, T); else { b.drawImage(it.img, it.x, it.y); this.extra(b, it, T); }
    }
    for (const f of this.fx) if (f.k === 'give') { const a = this.people.get(f.from), z = this.people.get(f.to), k = clamp((t - f.t) / .9, 0, 1); if (a && z) { const e = ease(k), x = a.x + (z.x - a.x) * e, y = a.y - 22 + (z.y - a.y) * e - Math.sin(k * Math.PI) * 26, p = POWERS[a.info.power]; drawPlank(b, [Math.round(x - 9), Math.round(y), 18, 6], p.color, p.dark); } }
    this.lanterns(b, s, T, t); this.night(b, bx, by, vw, vh, s, T);
    c.imageSmoothingEnabled = S < 1; c.drawImage(this.buf, (bx - this.cam.x) * S, (by - this.cam.y) * S, vw * S, vh * S);
    this.overlay(c, s, T, dt, cw, ch);
    this.fx = this.fx.filter(f => t - f.t < 1.2);
  }
  floor(b, s, T) {
    for (const [x, y, k] of this.clouds) { const X = 12 * TILE + ((x + T * 3 * k) % (34 * TILE + 60)) - 30, a = Math.max(12 * TILE, X), z = Math.min(46 * TILE, X + 34); if (z > a) { b.fillStyle = '#ffffffcc'; b.fillRect(a, Math.round(y) + 4, z - a, 4); const m0 = Math.max(12 * TILE, X + 7), m1 = Math.min(46 * TILE, X + 25); if (m1 > m0) b.fillRect(m0, Math.round(y), m1 - m0, 4); } }
    b.fillStyle = '#c9eef0aa'; for (let i = 0; i < 70; i++) { const x = (i * 97 + T * (6 + i % 5)) % (W * TILE), y = 38 * TILE + 8 + (i * 37) % 62, w = 3 + Math.round(3 + 3 * Math.sin(T * 1.6 + i)); b.fillRect(Math.round(x), y, w, 1); }
    // bridge
    const br = s.bridge, slots = bridgeSlots(Math.max(br.total, br.planks.length) || 8), stage = s.stage;
    b.fillStyle = '#1b4a5e55'; b.fillRect(32 * TILE + 2, 38 * TILE, 6 * TILE - 4, 5 * TILE);
    if (br.open && !br.complete) slots.forEach(r => drawPlank(b, r, '#a97447', '#6b4934')); // the facilitator moved everyone on: plain boards fill the gaps
    else if (!br.complete) { slots.forEach(([x, y, w, h], i) => { if (i < br.planks.length) return; b.fillStyle = stage === 4 ? '#fff6d055' : '#fff6d022'; b.fillRect(x + 1, y, w - 2, 1); b.fillRect(x + 1, y, 1, h); b.fillRect(x + w - 2, y, 1, h); }); }
    br.planks.forEach((k, i) => { const p = POWERS[k], r = slots[i]; if (!p || !r) return; const a = this.plankT[i] == null || prefs.calm ? 1 : clamp((this.t - this.plankT[i]) / .8, 0, 1); drawPlank(b, [r[0], Math.round(r[1] - (1 - ease(a)) * 70), r[2], r[3]], p.color, p.dark); });
    bridgeFrame(b);
    for (const g of GATES) if (stage < g.stage) for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const x = (g.x + i) * TILE, y = (g.y + j) * TILE; const v = g.h > 1; b.fillStyle = '#231c2b'; if (v) { b.fillRect(x + 4, y - 2, 8, 18); b.fillStyle = '#a97447'; b.fillRect(x + 5, y - 1, 6, 7); b.fillRect(x + 5, y + 7, 6, 7); b.fillStyle = '#d8ab75'; b.fillRect(x + 5, y - 1, 6, 1); b.fillRect(x + 5, y + 7, 6, 1); } else { b.fillRect(x, y, 16, 14); b.fillStyle = '#a97447'; b.fillRect(x + 1, y + 1, 6, 12); b.fillRect(x + 9, y + 1, 6, 12); b.fillStyle = '#d8ab75'; b.fillRect(x + 1, y + 1, 6, 1); b.fillRect(x + 9, y + 1, 6, 1); b.fillStyle = '#e2b24d'; b.fillRect(x, y + 6, 16, 2); } }
    for (const k in PATH_ZONES) { const z = PATH_ZONES[k], n = s.people.filter(p => p.path === k).length, mine = s.people.find(p => p.id === this.me)?.path === k; b.globalAlpha = .16 + (stage === 3 ? .1 : 0) + (mine ? .16 : 0) + Math.min(.12, n * .015); b.fillStyle = PATHS[k].color; b.beginPath(); b.ellipse(z.cx * TILE, 8 * TILE + (z.y - 4) * TILE, 80, 56, 0, 0, 7); b.fill(); b.globalAlpha = 1; }
    if (this.trail) { let d = -((T * 26) % 16); b.fillStyle = '#ffe9a8'; for (let i = 1; i < this.trail.length; i++) { const [ax, ay] = this.trail[i - 1], [zx, zy] = this.trail[i], L = Math.hypot(zx - ax, zy - ay); for (d += 16; d < L; d += 16) { const x = Math.round(ax + (zx - ax) * d / L), y = Math.round(ay + (zy - ay) * d / L); b.fillStyle = '#7a5238'; b.fillRect(x - 2, y - 2, 5, 4); b.fillStyle = '#ffd766'; b.fillRect(x - 1, y - 2, 3, 3); } d = d - L - 16; } }
    if (this.mark && this.route.length && this.t - this.mark.t < 9) { b.strokeStyle = '#ffffffcc'; b.lineWidth = 1; b.beginPath(); b.ellipse(this.mark.x, this.mark.y, 6, 3, 0, 0, 7); b.stroke(); }
  }
  person(b, q, id, T) {
    const i = q.info, f = q.m ? [1, 0, 2, 0][Math.floor(this.t * 9) % 4] : 0, away = !i.on; const x = Math.round(q.x), y = Math.round(q.y);
    if (zoneAt(q.x, q.y) === 1) { b.save(); b.globalAlpha = .17; b.translate(x, y); b.scale(1, -1); drawAvatar(b, i.avatar, 0, 2, q.d, f); b.restore(); }
    if (this.highlight.has(id)) { b.strokeStyle = '#ffd766'; b.lineWidth = 2; b.beginPath(); b.ellipse(x, y - 1, 11 + Math.sin(T * 4), 5, 0, 0, 7); b.stroke(); }
    if (id === this.me) { b.fillStyle = '#fff8'; b.beginPath(); b.ellipse(x, y - 1, 9, 4, 0, 0, 7); b.fill(); }
    b.fillStyle = 'rgba(16,28,40,.3)'; b.beginPath(); b.ellipse(x, y - 1, 7, 2.5, 0, 0, 7); b.fill();
    if (away) b.globalAlpha = .45; const hop = q.emote && !prefs.calm && this.t - q.emote.t < .7 ? Math.abs(Math.sin((this.t - q.emote.t) * 9)) * 4 : 0;
    drawAvatar(b, i.avatar, x, y - hop, q.d, f); b.globalAlpha = 1;
    if (this.hover === id && id !== this.me) { b.strokeStyle = '#fff'; b.lineWidth = 1; b.strokeRect(x - 10.5, y - 27.5, 21, 29); }
  }
  extra(b, it, T) {
    const p = it.p; if (p.t === 'fire') drawFire(b, it.x + 18, it.y + 10, T);
    if (p.t === 'mirror') { b.save(); b.beginPath(); b.rect(it.x + 5, it.y + 7, 20, 30); b.clip(); const wx = it.x + 15, wy = 20 * TILE; for (const q of this.people.values()) if (Math.abs(q.x - wx) < 18 && q.y - wy < 40 && q.y > wy - 2 && !this.gone(q)) { b.globalAlpha = .6; b.drawImage(sprite(q.info.avatar, q.d === 2 ? 0 : q.d === 0 ? 2 : q.d, 0), Math.round(q.x - 10), Math.round(it.y + 13 + (q.y - wy) * .15)); } b.globalAlpha = .5; b.fillStyle = '#fff'; const k = ((T * 14 + it.x) % 90) - 20; for (let i = 0; i < 32; i++) b.fillRect(it.x + 5 + Math.round(k - i * .5), it.y + 6 + i, 3, 1); b.restore(); }
    if (p.t === 'board') { const n = this.state.people.filter(q => q.aspiration).length, cols = 15, cl = ['#f9d976', '#f5a9b8', '#a9d8c8', '#b9c9f0', '#f7b98b']; for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), x = it.x + 9 + (i % cols) * 11 + (r % 2) * 2, y = it.y + 13 + r * 8 - (n < 16 ? -7 : 0); b.fillStyle = '#231c2b33'; b.fillRect(x + 1, y + 1, 8, 6); b.fillStyle = cl[i % 5]; b.fillRect(x, y, 8, 6); b.fillStyle = '#231c2b77'; b.fillRect(x + 1, y + 2, 6, 1); b.fillRect(x + 1, y + 4, 4, 1); } }
  }
  lanterns(b, s, T, t) {
    const n = s.lanterns.sent, up = this.rising.filter(r => t - r.t < 3.2); this.rising = up; const im = lanternS();
    for (let i = 0; i < n - up.length; i++) { const [x, y, f] = this.spotsL[i % 60]; b.drawImage(im, Math.round(x - 6 + Math.sin(T * .5 + f) * 5), Math.round(y - 8 + Math.sin(T * .9 + f) * 4)); }
    up.forEach((r, j) => { const k = prefs.calm ? 1 : ease(clamp((t - r.t) / 3.2, 0, 1)), [x, y] = this.spotsL[Math.max(0, n - up.length + j) % 60]; r.cx = r.x + (x - r.x) * k + Math.sin(t * 2) * 4 * (1 - k); r.cy = r.y + (y - r.y) * k - Math.sin(k * Math.PI) * 50; b.drawImage(im, Math.round(r.cx - 6), Math.round(r.cy - 8)); });
  }
  night(b, bx, by, vw, vh, s, T) {
    if (by + vh > 38 * TILE) {
      const d = this.dark.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, vw, vh); d.setTransform(1, 0, 0, 1, -bx, -by);
      const lit = s.lanterns.complete, g = d.createLinearGradient(0, 38.5 * TILE, 0, 45 * TILE), a = lit ? .46 : .7; g.addColorStop(0, 'rgba(22,24,66,0)'); g.addColorStop(1, `rgba(22,24,66,${a})`); d.fillStyle = g; d.fillRect(bx, by, vw, vh);
      const glow = (x, y, r, col, k) => { d.globalCompositeOperation = 'destination-out'; let q = d.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = q; d.fillRect(x - r, y - r, r * 2, r * 2); d.globalCompositeOperation = 'source-over'; q = d.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(255,160,60,0)'); d.fillStyle = q; d.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const l of LIGHTS) if (l.y > 36 * TILE) glow(l.x, l.y, l.r * (l.fire ? 1 + Math.sin(T * 7) * .03 : 1), 'rgba(255,176,80,.26)', .92);
      const n = s.lanterns.sent - this.rising.length; for (let i = 0; i < n; i++) { const [x, y, f] = this.spotsL[i % 60]; glow(x + Math.sin(T * .5 + f) * 5, y + Math.sin(T * .9 + f) * 4, lit ? 60 : 38, 'rgba(255,176,80,.24)', .7); } for (const r of this.rising) if (r.cx) glow(r.cx, r.cy, 44, 'rgba(255,190,90,.35)', .8);
      if (s.stage >= 5) for (let i = 0; i < 26; i++) { const x = 18 * TILE + (i * 83) % (34 * TILE) + Math.sin(T * .7 + i) * 9, y = 43 * TILE + (i * 47) % (9 * TILE) + Math.cos(T * .6 + i * 2) * 6; if (Math.sin(T * 2 + i * 1.7) > .1) { d.fillStyle = '#e8ff9a'; d.fillRect(Math.round(x), Math.round(y), 1, 1); } }
      b.drawImage(this.dark, bx, by);
    }
    for (const l of LIGHTS) if (l.y < 38 * TILE && l.x > bx - 60 && l.x < bx + vw + 60 && l.y > by - 60) { const g = b.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * .6); g.addColorStop(0, l.cool ? 'rgba(130,240,220,.35)' : 'rgba(255,205,110,.32)'); g.addColorStop(1, 'rgba(255,205,110,0)'); b.fillStyle = g; b.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
  }
  overlay(c, s, T, dt, cw, ch) {
    const S = this.S, D = this.dpr, X = x => (x - this.cam.x) * S, Y = y => (y - this.cam.y) * S, t = this.t;
    const inCircle = this.spectator ? (s.stage === 5 && this.view !== 'all') : this.zone === 5; this.skyA += ((inCircle ? 1 : 0) - this.skyA) * (prefs.calm ? 1 : Math.min(1, dt * 2));
    if (this.skyA > .01) { const h = ch * .3, g = c.createLinearGradient(0, 0, 0, h); c.globalAlpha = this.skyA; g.addColorStop(0, 'rgba(16,16,52,.95)'); g.addColorStop(.55, 'rgba(24,26,72,.6)'); g.addColorStop(1, 'rgba(24,26,72,0)'); c.fillStyle = g; c.fillRect(0, 0, cw, h); for (const [x, y, r, f] of this.stars) { c.globalAlpha = this.skyA * (.45 + .5 * Math.abs(Math.sin(T * .8 + f))) * (1 - y * .8); c.fillStyle = f > 4 ? '#ffe9b8' : '#fff'; c.fillRect(Math.round(x * cw), Math.round(y * h * .85), r * 1.6 * D, r * 1.6 * D); } c.globalAlpha = 1; }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const tag = (txt, x, y, size, bg, fg, { icon, border, alpha = 1 } = {}) => { c.font = `600 ${size}px ${FONT}`; const iw = icon ? size * 1.45 : 0, w = c.measureText(txt).width + iw + size * .9, h = size * 1.55; x = Math.round(x - w / 2); y = Math.round(y - h / 2); c.globalAlpha = alpha; if (border) { c.fillStyle = border; const o = 2 * D; c.fillRect(x - o, y, w + 2 * o, h); c.fillRect(x, y - o, w, h + 2 * o); } c.fillStyle = bg; c.fillRect(x, y, w, h); c.fillStyle = fg; if (icon) { c.font = `${size}px "Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.fillText(icon, x + size * .45 + iw * .42, y + h / 2 + size * .06); c.font = `600 ${size}px ${FONT}`; } c.textAlign = 'left'; c.fillText(txt, x + size * .45 + iw, y + h / 2 + size * .04); c.textAlign = 'center'; c.globalAlpha = 1; };
    const small = Math.max(12, Math.min(16, S / D * 5.2)) * D, vis = (x, y) => X(x) > -120 * D && X(x) < cw + 120 * D && Y(y) > -60 * D && Y(y) < ch + 90 * D;
    for (const p of PROPS) {
      const x = p.x * TILE, y = p.y * TILE; if (!vis(x, y)) continue;
      if (p.t === 'sign') { const m = MISSIONS[p.m], open = s.stage >= p.m, now = s.stage === p.m || (p.m === 4 && s.stage === 5), name = p.m === 4 && s.stage === 5 ? MISSIONS[5] : m, bob = now && !prefs.calm ? Math.sin(t * 3) * 3 * D : 0; tag(name.area, X(x), Y(y - 24) + bob, small * 1.05, now ? '#ffd766' : '#f3ead6', '#14282e', { icon: open ? name.icon : '🔒', border: '#14282e' }); }
      if (p.t === 'path') { const m = PATHS[p.p], n = s.people.filter(q => q.path === p.p).length; tag(`${m.name}${s.stage >= 3 ? '  ' + n : ''}`, X(x), Y(y - 25), small * 1.2, m.color, '#14282e', { icon: m.icon, border: '#14282e' }); }
      if (p.t === 'board') tag('Our shared vision', X(x), Y(y - 52), small, '#b23f34', '#fff');
    }
    // Name tags: superpower icon and name together, nudged upwards where people stand close.
    const ppl = [...this.people].filter(([, q]) => vis(q.x, q.y) && !this.gone(q)).sort((a, b) => b[1].y - a[1].y), placed = [];
    const tiny = S / D < 1.1, fs = tiny ? 11 * D : small * 1.12, th = fs * 1.5; c.font = `600 ${fs}px ${FONT}`;
    const packed = s.stage === 6 && s.people.length > 12; // tight photo rows: icon only, full name on hover and in the photo
    for (const [id, q] of ppl) { const w = packed && id !== this.me && id !== this.hover ? fs * 1.6 : c.measureText(q.info.name).width + fs * 2.4, x = X(q.x) - w / 2; let y = Y(q.y - 30) - th; for (let k = 0; k < 5; k++) { const hit = placed.find(p => x < p[0] + p[2] + 2 * D && x + w + 2 * D > p[0] && y < p[1] + th + 2 * D && y + th + 2 * D > p[1]); if (!hit) break; y = hit[1] - th - 3 * D; } q.tag = [x, y, w]; placed.push(q.tag); }
    for (const [id, q] of ppl.reverse()) {
      const i = q.info, me = id === this.me, P = POWERS[i.power], nx = X(q.x), [x, y, w] = q.tag.map(Math.round), iw = Math.round(fs * 1.6), o = 2 * D;
      c.globalAlpha = i.on ? 1 : .75; c.fillStyle = '#14282e'; c.fillRect(x - o, y, w + 2 * o, th); c.fillRect(x, y - o, w, th + 2 * o); c.fillStyle = me ? '#ffd766' : i.on ? '#14282e' : '#59676c'; c.fillRect(x, y, w, th); c.fillStyle = P.color; c.fillRect(x, y, iw, th);
      c.fillStyle = '#000'; c.font = `${fs}px "Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.fillText(P.icon, x + iw / 2, y + th / 2 + fs * .07); c.fillStyle = me ? '#14282e' : '#fff'; c.font = `600 ${fs}px ${FONT}`; c.textAlign = 'left'; if (w > iw) c.fillText(i.name, x + iw + fs * .4, y + th / 2 + fs * .02); c.textAlign = 'center'; c.globalAlpha = 1;
      const ny = y + th / 2;
      if (q.emote) { const a = t - q.emote.t; if (a > 2.6) q.emote = null; else { const k = prefs.calm ? 1 : Math.min(1, a * 5), y = ny - small * 2.4 - Math.min(a, 1) * 8 * D, r = 17 * D * k; c.globalAlpha = a > 2.2 ? (2.6 - a) / .4 : 1; c.fillStyle = '#14282e'; c.beginPath(); c.arc(nx, y, r + 2 * D, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(nx, y, r, 0, 7); c.fill(); c.fillStyle = '#000'; c.font = `${20 * D * k}px "Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.fillText(EMOTES[q.emote.e], nx, y + 2 * D); c.globalAlpha = 1; } }
    }
    for (const f of this.fx) { const q = this.people.get(f.id), a = (t - f.t) / 1.2; if (!q || prefs.calm) continue; if (f.k === 'join') { c.strokeStyle = `rgba(255,215,102,${1 - a})`; c.lineWidth = 3 * D; c.beginPath(); c.ellipse(X(q.x), Y(q.y), a * 30 * S, a * 13 * S, 0, 0, 7); c.stroke(); } if (f.k === 'burst') for (const [an, sp, col] of f.p) { c.globalAlpha = 1 - a; c.fillStyle = col; c.fillRect(X(q.x + Math.cos(an) * sp * a * 1.6), Y(q.y - 18 + Math.sin(an) * sp * a * 1.6 + a * a * 18), 2 * S, 2 * S); c.globalAlpha = 1; } }
    this.confetti = this.confetti.filter(p => p.y < 1.1); for (const p of this.confetti) { p.y += p.vy * dt; p.x += p.vx * dt; c.fillStyle = p.c; const w = p.s * D; c.fillRect(p.x * cw, p.y * ch, w * Math.abs(Math.cos(p.r + t * 4)) + 2, w); }
  }
  /** Small overview map. */
  minimap(el) {
    const k = el.width / W, c = el.getContext('2d'), s = this.state; if (!s) return; c.imageSmoothingEnabled = true;
    this.mini ||= (() => { const m = canvas(W * 4, H * 4), x = m.getContext('2d'); x.drawImage(this.art.ground, 0, 0, m.width, m.height); x.fillStyle = 'rgba(20,24,60,.5)'; x.fillRect(0, 43 * 4, m.width, 99); return m; })();
    c.drawImage(this.mini, 0, 0, el.width, H * k);
    ZONES.forEach((z, i) => { if (!i) return; const open = s.stage >= i, now = s.stage === i; c.fillStyle = now ? 'rgba(255,215,102,.35)' : open ? 'rgba(255,255,255,.08)' : 'rgba(20,40,46,.5)'; c.fillRect(z.x * k, z.y * k, z.w * k, z.h * k); if (now) { c.strokeStyle = '#ffd766'; c.lineWidth = 3; c.strokeRect(z.x * k + 1, z.y * k + 1, z.w * k - 2, z.h * k - 2); } c.font = `${el.width / 13}px "Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(open ? MISSIONS[i].icon : '🔒', (z.x + z.w / 2) * k, (z.y + z.h / 2) * k); });
    for (const [id, q] of this.people) { if (this.gone(q)) continue; const me = id === this.me, r = me ? 5 : 3.2; c.fillStyle = '#14282e'; c.beginPath(); c.arc(q.x / TILE * k, q.y / TILE * k, r + 1.5, 0, 7); c.fill(); c.fillStyle = me ? '#fff' : POWERS[q.info.power].color; c.beginPath(); c.arc(q.x / TILE * k, q.y / TILE * k, r, 0, 7); c.fill(); }
  }
}
export { clearLine };
