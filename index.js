import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { Store } from './store.js';
import { GameError, hash } from './room.js';
import { PATHS } from '../shared/constants.js';
import { makeSynthesiser } from './synthesis.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const PAGES = { '/': 'index.html', '/host': 'host.html', '/canvas': 'canvas.html' };

export function createApp(env = process.env) {
  const num = (k, d) => { const v = Number(env[k]); return env[k] && Number.isFinite(v) && v >= 0 ? v : d; };
  const graceMs = num('AWAY_GRACE_SECONDS', 20) * 1000;
  const pin = env.FACILITATOR_PIN || '', ai = makeSynthesiser(env);
  const store = new Store({ dir: env.DATA_DIR === 'off' ? null : env.DATA_DIR || join(ROOT, 'data'), idleHours: num('ROOM_IDLE_HOURS', 12), completedHours: num('ROOM_COMPLETED_HOURS', 24), closedHours: num('ROOM_CLOSED_HOURS', 2) });
  const live = new Map(); // room -> { socks:Set, dirty:boolean, moved:Set, timers:Map }
  const session = room => { let s = live.get(room); if (!s) { s = { socks: new Set(), moved: new Set(), timers: new Map() }; live.set(room, s); room.out = (to, m) => send(room, to, m); } return s; };

  /* ---------- limits ---------- */
  const hits = new Map();
  const limited = (key, max, per = 60e3) => { const now = Date.now(); let h = hits.get(key); if (!h || now - h.t > per) hits.set(key, h = { t: now, n: 0 }); return ++h.n > max; };
  const ipOf = req => (env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;

  /* ---------- HTTP ---------- */
  const lanIp = () => Object.values(networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address;
  const baseUrl = req => {
    if (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL) return (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL).replace(/\/+$/, '');
    const host = /^[\w.:[\]-]+$/.test(req.headers.host || '') ? req.headers.host : 'localhost';
    const proto = env.TRUST_PROXY === '1' && req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const m = host.match(/^(localhost|127\.0\.0\.1)(:\d+)?$/); // a localhost link is useless to other laptops
    return `${proto}://${m && lanIp() ? lanIp() + (m[2] || '') : host}`;
  };
  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const body = req => new Promise((ok, bad) => { let s = ''; req.on('data', d => { s += d; if (s.length > 4096) { bad(new Error('too big')); req.destroy(); } }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); req.on('error', bad); });
  const lookup = code => {
    const r = store.get(code);
    if (r) return { room: r };
    return { error: store.expired.has(code) ? 'expired' : 'invalid' };
  };
  const MSG = {
    invalid: 'We could not find a room with that code. Check the six digits and try again.',
    expired: 'That room has expired. Ask your facilitator for a new code.',
    closed: 'That quest has ended and the room is closed. Ask your facilitator for a new code.',
    completed: 'That quest has already finished, so it is not taking new participants.',
  };

  const server = http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('x-frame-options', 'SAMEORIGIN');
    res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'");
    try {
      const url = new URL(req.url, 'http://x'); const path = url.pathname;
      if (path === '/healthz') return json(res, 200, { ok: true, rooms: store.rooms.size });
      if (path === '/api/config') return json(res, 200, { pin: !!pin, ai: !!ai });
      if (path === '/api/rooms' && req.method === 'POST') {
        if (limited('new' + ipOf(req), num('ROOMS_PER_MINUTE', 20))) return json(res, 429, { error: 'Too many rooms created just now. Wait a minute and try again.' });
        const b = await body(req).catch(() => ({}));
        if (pin && hash(b.pin || '') !== hash(pin)) return json(res, 403, { error: 'That facilitator PIN is not right.' });
        const made = store.create(); if (!made) return json(res, 503, { error: 'The server has too many open rooms. Close one and try again.' });
        return json(res, 201, { code: made.room.code, token: made.token });
      }
      let m = path.match(/^\/api\/rooms\/(\d{6})$/);
      if (m) {
        if (limited('look' + ipOf(req), 240)) return json(res, 429, { error: 'Too many tries. Wait a minute and try again.' });
        const { room, error } = lookup(m[1]);
        if (error) return json(res, 404, { reason: error, error: MSG[error] });
        const shut = MSG[room.status];
        return shut ? json(res, 410, { reason: room.status, error: shut }) : json(res, 200, { status: room.status, count: room.people.size });
      }
      if (path === '/api/link') return json(res, 200, { base: baseUrl(req) });
      m = path.match(/^\/api\/qr\/(\d{6})\.svg$/);
      if (m) { res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }); return res.end(await QRCode.toString(`${baseUrl(req)}/?room=${m[1]}`, { type: 'svg', margin: 2, color: { dark: '#14282e', light: '#ffffff' } })); }
      if (path.startsWith('/api/') || (req.method !== 'GET' && req.method !== 'HEAD')) return json(res, 404, { error: 'Not found' });
      // static files
      const rel = PAGES[path] ? join('public', PAGES[path]) : path.startsWith('/shared/') ? path.slice(1) : join('public', path);
      const file = normalize(join(ROOT, decodeURIComponent(rel)));
      if (!file.startsWith(join(ROOT, 'public') + sep) && !file.startsWith(join(ROOT, 'shared') + sep)) return json(res, 404, { error: 'Not found' });
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': extname(file) === '.woff2' ? 'public, max-age=604800' : 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (e) { if (!res.headersSent) json(res, ['ENOENT', 'EISDIR'].includes(e.code) || e instanceof URIError ? 404 : 500, { error: 'Not found' }); else res.end(); }
  });

  /* ---------- WebSocket ---------- */
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
  const tx = (ws, m) => { if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  function send(room, to, m) {
    const s = JSON.stringify(m);
    for (const ws of session(room).socks) if (to === 'all' || (to === 'hosts' && ws.host) || (ws.p && ws.p.id === to)) tx(ws, s);
  }
  const canvasFor = room => room.status === 'completed' || room.status === 'closed' ? room.canvas : null;
  /** Coalesces changes; every change in one tick goes out as a single consistent snapshot. */
  const changed = room => {
    const s = session(room); store.touch(room);
    if (s.dirty) return; s.dirty = true;
    setImmediate(() => {
      s.dirty = false; const pub = JSON.stringify({ ...room.publicState(), ai: !!ai });
      for (const ws of s.socks) { tx(ws, pub); if (ws.host) tx(ws, room.hostState()); if (ws.p) tx(ws, room.privateState(ws.p)); }
    });
  };
  const welcome = (ws, room, extra) => {
    ws.room = room; session(room).socks.add(ws);
    tx(ws, { t: 'welcome', ...extra }); tx(ws, { ...room.publicState(), ai: !!ai });
    if (ws.p) tx(ws, room.privateState(ws.p));
    const c = canvasFor(room); if (c) tx(ws, { t: 'canvas', canvas: c });
    changed(room);
  };
  const attach = (ws, room, p) => {
    const s = session(room);
    clearTimeout(s.timers.get(p.id)); s.timers.delete(p.id);
    for (const o of s.socks) if (o.p === p && o !== ws) { s.socks.delete(o); tx(o, { t: 'replaced' }); o.close(4001, 'replaced'); }
    ws.p = p; p.budget = undefined; p.last = undefined;
    room.connect(p);
  };

  /** Drafts one part in the background. The game never waits for it. */
  function draft(room, part) {
    const input = room.synthInput(part); if (!ai || !input || room.synth.status[part] === 'busy') return;
    const apply = room.beginDraft(part); changed(room);
    ai(part, input).catch(e => { console.warn('AI summary failed:', e.message); return null; }).then(out => { if (store.get(room.code) !== room) return; apply(out); changed(room); const c = canvasFor(room); if (c) send(room, 'all', { t: 'canvas', canvas: c }); });
  }
  /** Each part is drafted once, as soon as its mission has closed. */
  const autoDraft = room => { for (const [part, after] of [['vision', 2], ['paths', 3]]) if (room.stage > after && !room.synth.status[part] && !(part === 'vision' ? ['vision'] : Object.keys(PATHS)).some(k => room.synth.by[k])) draft(room, part); };

  const PLAYER = { move: 1, emote: (r, p, m) => r.emote(p, m), values: (r, p, m) => r.submitValues(p, m), aspiration: (r, p, m) => r.submitAspiration(p, m), path: (r, p, m) => r.submitSuggestion(p, m), give: (r, p, m) => r.givePlank(p, m), place: (r, p) => r.placePlank(p), lantern: (r, p, m) => r.sendLantern(p, m), read: (r, p, m) => r.readLantern(p, m) };
  const HOST = { start: r => r.start(), next: (r, m) => { r.next(m); autoDraft(r); }, bring: r => r.bring(), reveal: r => { r.reveal(); autoDraft(r); r.refreshCanvas(); }, end: r => { r.end(); r.refreshCanvas(); },
    synth: (r, m) => r.editSynth(m),
    draft: (r, m) => { if (!ai) throw new GameError('AI summaries are not set up on this site.'); if (!['vision', 'paths'].includes(m.part) || r.stage < (m.part === 'vision' ? 3 : 4)) throw new GameError('Wait until that mission has closed.'); if (r.synth.uses >= 12) throw new GameError('This room has used all its AI drafts. You can still edit the text yourself.'); draft(r, m.part); },
    autoBring: (r, m) => { r.autoBring = !!m.on; }, exclude: (r, m) => r.setExcluded(m.id, !!m.on),
    remove: (r, m) => { r.remove(m.id); const s = session(r); clearTimeout(s.timers.get(m.id)); for (const o of [...s.socks]) if (o.p?.id === m.id) { s.socks.delete(o); tx(o, { t: 'removed' }); o.close(4002, 'removed'); } } };

  function handle(ws, m) {
    if (m.t === 'hb') return tx(ws, { t: 'hb' });
    if (!ws.room) { // first message must identify the connection
      const code = String(m.code || ''), { room, error } = lookup(code);
      if (error) { if (limited('look' + ws.ip, 240)) return ws.close(); return tx(ws, { t: 'denied', reason: error, text: MSG[error] }); }
      if (m.t === 'host') { if (!room.isHost(m.token)) return tx(ws, { t: 'denied', reason: 'host', text: 'This browser is not the facilitator for that room.' }); ws.host = true; return welcome(ws, room, { role: 'host' }); }
      if (m.t === 'resume') { const p = room.byToken(m.token); if (!p) return tx(ws, { t: 'denied', reason: 'token', text: 'We could not find your place in that room. Please join again.' }); attach(ws, room, p); return welcome(ws, room, { role: 'player', id: p.id }); }
      if (m.t === 'join') { const { p, token } = room.join(m); attach(ws, room, p); return welcome(ws, room, { role: 'player', id: p.id, token, code }); }
      return;
    }
    const room = ws.room;
    if (ws.p && m.t === 'move') { if (room.move(ws.p, m, Date.now())) session(room).moved.add(ws.p); else tx(ws, { t: 'snap', x: ws.p.x, y: ws.p.y }); return; }
    if (ws.p && Object.hasOwn(PLAYER, m.t)) { PLAYER[m.t](room, ws.p, m); if (m.t !== 'emote') changed(room); return m.t !== 'emote' && m.t !== 'read' && tx(ws, { t: 'ok', of: m.t }); }
    if (ws.host && Object.hasOwn(HOST, m.t)) { HOST[m.t](room, m); changed(room); const c = canvasFor(room); if (c && ['reveal', 'end', 'synth', 'draft'].includes(m.t)) send(room, 'all', { t: 'canvas', canvas: c }); return; }
    if (ws.host && m.t === 'export') return tx(ws, { t: 'export', data: room.exportData() });
    throw new GameError(ws.host ? 'That is not something the dashboard can do.' : 'Only the facilitator can do that.');
  }

  wss.on('connection', (ws, req) => {
    ws.ip = ipOf(req); ws.alive = true; ws.tokens = 60; ws.tick = Date.now();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', raw => {
      ws.alive = true;
      const now = Date.now(); ws.tokens = Math.min(60, ws.tokens + (now - ws.tick) / 1000 * 30); ws.tick = now;
      if (--ws.tokens < 0) return;
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try { handle(ws, m); } catch (e) {
        if (e instanceof GameError) { tx(ws, { t: 'error', of: m.t, text: e.message }); if (ws.p) tx(ws, ws.room.privateState(ws.p)); } else { console.error(e); tx(ws, { t: 'error', of: m.t, text: 'Something went wrong. Please try again.' }); }
      }
    });
    ws.on('close', () => {
      const room = ws.room; if (!room) return; const s = session(room);
      if (!s.socks.delete(ws) || !ws.p) return; // replaced connections were already detached
      const p = ws.p; room.disconnect(p); changed(room);
      s.timers.set(p.id, setTimeout(() => { s.timers.delete(p.id); if (room.people.has(p.id) && room.markAway(p)) changed(room); }, graceMs));
    });
  });

  // After a restart, everyone starts as disconnected; give them the same grace period.
  for (const room of store.rooms.values()) { const s = session(room); for (const p of room.list) if (!p.away) s.timers.set(p.id, setTimeout(() => { s.timers.delete(p.id); if (room.markAway(p)) changed(room); }, graceMs * 2)); }

  const loops = [
    setInterval(() => { for (const [room, s] of live) if (s.moved.size) { send(room, 'all', { t: 'pos', p: [...s.moved].map(p => [p.id, p.x, p.y, p.d, p.m ? 1 : 0, p.tp]) }); s.moved.clear(); } }, 66),
    setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 10e3),
    setInterval(() => store.flush(), 1000),
    setInterval(() => { store.sweep(Date.now(), r => { const s = live.get(r); if (s) { for (const ws of s.socks) { tx(ws, { t: 'denied', reason: 'expired', text: MSG.expired }); ws.close(4003, 'expired'); } for (const t of s.timers.values()) clearTimeout(t); live.delete(r); } }); for (const [k, h] of hits) if (Date.now() - h.t > 120e3) hits.delete(k); }, 60e3),
  ];
  const stop = () => new Promise(ok => { loops.forEach(clearInterval); for (const s of live.values()) for (const t of s.timers.values()) clearTimeout(t); store.flush(); for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(ok); });
  return { server, store, stop, lanIp };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000, app = createApp();
  app.server.listen(port, '0.0.0.0', () => {
    console.log(`Zhonghua Leadership Quest is running.\n  On this computer: http://localhost:${port}`);
    if (app.lanIp()) console.log(`  On the same network: http://${app.lanIp()}:${port}`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => app.stop().then(() => process.exit(0)));
}
