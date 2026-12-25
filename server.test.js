// Real server, real WebSocket connections.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import WebSocket from 'ws';
import { createApp } from '../server/index.js';
import { ZONES, canStand, findPath, formation, spots } from '../shared/world.js';
import { Room } from '../server/room.js';
import { SPEED } from '../shared/constants.js';

const dir = mkdtempSync(join(tmpdir(), 'zlq-')); let app, base;
const env = { DATA_DIR: dir, AWAY_GRACE_SECONDS: '0.4', ROOMS_PER_MINUTE: '1000' };
const boot = async () => { app = createApp(env); await new Promise(ok => app.server.listen(0, ok)); base = `http://localhost:${app.server.address().port}`; };
before(boot); after(async () => { await app.stop(); rmSync(dir, { recursive: true, force: true }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Client {
  constructor(first) { this.log = []; this.ws = new WebSocket(base.replace('http', 'ws') + '/ws');
    this.ws.on('open', () => this.send(first)); this.ws.on('error', () => {});
    this.ws.on('message', d => { const m = JSON.parse(d); this.log.push(m); this[m.t] = m; if (m.token) this.token = m.token; if (m.t === 'welcome') this.id = m.id; }); }
  send(m) { this.ws.send(JSON.stringify(m)); }
  async until(f, what = '') { for (let i = 0; i < 300; i++) { const v = f(this); if (v) return v; await sleep(10); } throw new Error('timed out: ' + (what || f)); }
  close() { this.ws.close(); }
}
const makeRoom = async () => (await fetch(base + '/api/rooms', { method: 'POST' })).json();
const POWERS = ['visionary', 'strategist', 'connector', 'innovator', 'nurturer', 'doer'];
const joinRoom = async (code, name, power = 'doer') => { const c = new Client({ t: 'join', code, name, power, avatar: {} }); await c.until(x => x.me && x.state, name + ' joins'); return c; };
const session = async (n, power) => { const r = await makeRoom(), host = new Client({ t: 'host', code: r.code, token: r.token }); await host.until(h => h.state);
  const ps = await Promise.all(Array.from({ length: n }, (_, i) => joinRoom(r.code, 'Teacher ' + (i + 1), power || POWERS[i % 6]))); await host.until(h => h.state.people.length === n); return { ...r, host, ps }; };
const advance = async (s, to) => { while (s.host.state.stage < to) { const f = s.host.state.stage; s.host.send(f ? { t: 'next', from: f } : { t: 'start' }); await s.host.until(h => h.state.stage === f + 1); } await Promise.all(s.ps.map(p => p.ws.readyState === 1 && p.until(x => x.state.stage === to))); await sleep(20); };
const playBridge = async (ps) => { for (const p of ps) { await p.until(x => x.me.plank.gaveTo || x.me.plank.eligible.length); if (!p.me.plank.gaveTo) { p.send({ t: 'give', to: p.me.plank.eligible[0] }); await p.until(x => x.me.plank.gaveTo); await sleep(8); } } await Promise.all(ps.map(async p => { await p.until(x => x.me.plank.from); if (!p.me.plank.placed) p.send({ t: 'place' }); await p.until(x => x.me.plank.placed); })); };

test('room codes are six digits, unique, and unknown codes are refused clearly', async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, makeRoom));
  rs.forEach(r => assert.match(r.code, /^\d{6}$/)); assert.equal(new Set(rs.map(r => r.code)).size, 6);
  const bad = rs.some(r => r.code === '999999') ? '999998' : '999999', res = await fetch(`${base}/api/rooms/${bad}`);
  assert.equal(res.status, 404); assert.match((await res.json()).error, /could not find/);
});

test('two rooms run at once without seeing each other', async () => {
  const a = await session(3), b = await session(2);
  a.host.send({ t: 'start' }); await a.host.until(h => h.state.stage === 1);
  a.ps[0].send({ t: 'values', values: ['Trust', 'Care', 'Growth'] }); await a.ps[1].until(p => p.state.people.some(q => q.values));
  a.ps[0].send({ t: 'emote', k: 'wave' }); await a.ps[1].until(p => p.ev?.k === 'emote');
  await sleep(60);
  assert.equal(b.host.state.stage, 0); assert.equal(b.host.state.people.length, 2);
  const ids = new Set(a.ps.map(p => p.id));
  for (const c of [b.host, ...b.ps]) { const s = JSON.stringify(c.log); for (const id of ids) assert.ok(!s.includes(id)); assert.ok(!c.ev); }
});

test('movement reaches other devices; teleporting and walking through walls are refused', async () => {
  const { ps: [a, b] } = await session(2); const me = a.state.people.find(p => p.id === a.id);
  a.send({ t: 'move', x: me.x + 10, y: me.y, d: 1, m: 1, tp: me.tp });
  await b.until(x => x.pos?.p.some(q => q[0] === a.id && q[1] === me.x + 10));
  a.send({ t: 'move', x: 60 * 16, y: 8 * 16, d: 0, m: 1, tp: me.tp }); await a.until(x => x.snap);
  assert.equal(a.snap.x, me.x + 10); assert.ok(SPEED > 0);
});

test('only the facilitator can run the quest, and participants cannot act for others', async () => {
  const { ps: [a, b], host, code } = await session(2);
  for (const t of ['start', 'next', 'reveal', 'end', 'bring', 'exclude', 'export']) { a.error = null; a.send({ t, id: b.id, on: true }); await a.until(x => x.error); assert.match(a.error.text, /Only the facilitator/); }
  assert.equal(host.state.stage, 0);
  const fake = new Client({ t: 'host', code, token: a.token }); await fake.until(f => f.denied); assert.equal(fake.denied.reason, 'host');
  host.send({ t: 'start' }); await a.until(x => x.state.stage === 1);
  a.send({ t: 'values', values: ['Trust', 'Care', 'Growth'], id: b.id }); await a.until(x => x.state.people.find(p => p.id === a.id).values);
  assert.equal(a.state.people.find(p => p.id === b.id).values, null);
  assert.ok(!JSON.stringify(host.log).includes(a.token)); assert.ok(!JSON.stringify(b.log).includes(a.token));
});

test('values need exactly three, can be revised, and close when the mission ends', async () => {
  const s = await session(2), [a] = s.ps; await advance(s, 1);
  a.send({ t: 'values', values: ['Trust', 'Trust', 'Care'] }); await a.until(x => x.error); assert.match(a.error.text, /exactly three/);
  const mine = () => s.host.state.people.find(p => p.id === a.id).values;
  a.send({ t: 'values', values: ['Trust', 'Care', 'Growth'] }); await s.host.until(mine); a.send({ t: 'values', values: ['Service', 'Care', 'Growth'] }); await s.host.until(() => mine().includes('Service'));
  assert.equal(s.host.state.progress[0].done.length, 1); await advance(s, 2);
  a.error = null; a.send({ t: 'values', values: ['Trust', 'Care', 'Growth'] }); await a.until(x => x.error); assert.ok(mine().includes('Service'));
});

test('a full quest with 7 people acting at the same time gives an accurate canvas and keeps messages private', async () => {
  const s = await session(7); await advance(s, 1);
  s.ps.forEach((p, i) => p.send({ t: 'values', values: ['Trust', 'Care', i % 2 ? 'Growth' : 'Service'] })); await s.host.until(h => h.state.progress[0].todo.length === 0);
  await advance(s, 2); s.ps.slice(0, 6).forEach((p, i) => p.send({ t: 'aspiration', text: `dream number ${i} <b>x</b>` })); await s.host.until(h => h.state.progress[1].done.length === 6);
  assert.equal(s.host.state.progress[1].todo.length, 1);
  await advance(s, 3); s.ps.forEach((p, i) => p.send({ t: 'path', path: ['experiment', 'rethink', 'enhance'][i % 3], text: `idea ${i}` })); await s.host.until(h => h.state.progress[2].todo.length === 0);
  s.ps[0].send({ t: 'path', path: 'rethink', text: 'changed idea' }); await s.host.until(h => h.state.people.filter(p => p.path === 'rethink').length === 3);
  await advance(s, 4); await playBridge(s.ps); await s.host.until(h => h.state.bridge.complete); assert.equal(s.host.state.bridge.planks.length, 7);
  await advance(s, 5);
  s.ps.forEach((p, i) => { assert.equal(p.me.duties.length, 1); assert.notEqual(p.me.duties[0].to, p.id); p.target = p.me.duties[0].to; p.send({ t: 'lantern', to: p.target, text: `SECRET-${i}-` }); });
  await s.host.until(h => h.state.lanterns.complete); await Promise.all(s.ps.map(p => p.until(x => x.me.inbox.length === 1 && x.mail)));
  s.ps.forEach((p, i) => s.ps.forEach(q => { const sees = JSON.stringify(q.log).includes(`SECRET-${i}-`); assert.equal(sees, q === p || q.id === p.target, 'only sender and recipient see a message'); }));
  s.host.send({ t: 'reveal' }); await s.host.until(h => h.canvas); const c = s.host.canvas.canvas;
  assert.deepEqual(c.values.top.map(v => [v.name, v.count]), [['Care', 7], ['Trust', 7], ['Service', 4]]);
  assert.equal(c.aspirations.length, 6); assert.deepEqual(c.paths, { experiment: 2, rethink: 3, enhance: 2 }); assert.equal(c.suggestions.length, 7); assert.ok(c.suggestions.some(q => q.text === 'changed idea' && q.path === 'rethink')); assert.ok(!c.suggestions.some(q => q.text === 'idea 0')); assert.deepEqual(Object.values(c.synthesis.text), ['', '', '', '']); assert.equal(c.encouragements, 7); assert.equal(c.bridge.planks.length, 7);
  assert.equal(Object.values(c.strengths).flat().length, 7);
  s.host.send({ t: 'export' }); await s.host.until(h => h.export); await s.host.until(h => h.state.status === 'completed'); assert.ok(!JSON.stringify(s.host.log).includes('SECRET'), 'the facilitator never receives message text');
  assert.equal((await fetch(`${base}/api/rooms/${s.code}`)).status, 410);
  const again = await makeRoom(); assert.notEqual(again.code, s.code); const h2 = new Client({ t: 'host', ...again }); await h2.until(h => h.state); assert.equal(h2.state.people.length, 0); assert.equal(h2.state.stage, 0);
  s.host.send({ t: 'end' }); await s.host.until(h => h.state.status === 'closed'); assert.match((await (await fetch(`${base}/api/rooms/${s.code}`)).json()).error, /ended/);
});

for (const n of [2, 3, 8, 9]) test(`Bridge Builders with ${n} people who all chose the same superpower`, async () => {
  const s = await session(n, 'connector'); await advance(s, 4); await playBridge(s.ps); await s.host.until(h => h.state.bridge.complete); assert.equal(s.host.state.bridge.planks.length, n);
});

test('two people offering to the same colleague at the same moment: exactly one succeeds', async () => {
  const s = await session(5); await advance(s, 4); const [a, b, c] = s.ps;
  a.send({ t: 'give', to: c.id }); b.send({ t: 'give', to: c.id }); a.send({ t: 'give', to: b.id });
  await sleep(120); assert.equal([a, b].filter(p => p.me.plank.gaveTo === c.id).length, 1); assert.ok(b.error || a.error);
});

test('refreshing reconnects to the same avatar with no duplicate', async () => {
  const s = await session(3), [a] = s.ps; await advance(s, 1); a.send({ t: 'values', values: ['Trust', 'Care', 'Growth'] }); await a.until(x => x.state.people.find(p => p.id === a.id).values);
  a.close(); await s.host.until(h => h.state.people.some(p => !p.on));
  const back = new Client({ t: 'resume', code: s.code, token: a.token }); await back.until(x => x.me); assert.equal(back.id, a.id);
  await s.host.until(h => h.state.people.length === 3 && h.state.people.every(p => p.on)); assert.deepEqual(back.state.people.find(p => p.id === a.id).values, ['Trust', 'Care', 'Growth']);
  const second = new Client({ t: 'resume', code: s.code, token: a.token }); await second.until(x => x.me); await back.until(x => x.replaced); await sleep(30); assert.ok(s.host.state.people.every(p => p.on));
});

test('dropouts in Bridge Builders and Circle of Light never block the rest', async () => {
  const s = await session(5); await advance(s, 4); const [a, b, ...rest] = s.ps;
  a.send({ t: 'give', to: b.id }); await b.until(x => x.me.plank.from); b.close(); // b holds a plank and still owes one
  await s.host.until(h => h.state.people.some(p => p.away)); await sleep(30); await playBridge([a, ...rest]); await s.host.until(h => h.state.bridge.complete); assert.equal(s.host.state.bridge.planks.length, 5);
  await advance({ host: s.host, ps: [a, ...rest] }, 5); rest[0].close(); await s.host.until(h => h.state.people.filter(p => p.away).length === 2); await sleep(30);
  const left = [a, ...rest.slice(1)]; left.forEach(p => p.send({ t: 'lantern', to: p.me.duties[0].to, text: 'hello' })); await s.host.until(h => h.state.lanterns.complete);
  await Promise.all(left.map(p => p.until(x => x.me.inbox.length === 1)));
});

test('the facilitator can set someone aside and advance with unfinished work', async () => {
  const s = await session(3); await advance(s, 1); assert.equal(s.host.state.progress[0].todo.length, 3);
  s.host.send({ t: 'exclude', id: s.ps[0].id, on: true }); await s.host.until(h => h.state.progress[0].todo.length === 2); await advance(s, 5);
  s.host.send({ t: 'reveal' }); await s.host.until(h => h.canvas); const c = s.host.canvas.canvas; assert.deepEqual(c.values.top, []); assert.deepEqual(c.aspirations, []); assert.equal(c.encouragements, 0);
});

test('Bring Everyone moves every avatar into the current area', async () => {
  const s = await session(6); await advance(s, 3); s.host.send({ t: 'bring' }); await s.host.until(h => h.state.people.every(p => p.tp === 1));
  const z = ZONES[3]; s.host.state.people.forEach(p => assert.ok(p.x >= z.x * 16 && p.y < (z.y + z.h) * 16));
});

test('a full room of 60 stays in sync', async () => {
  const s = await session(60); await assert.rejects(joinRoom(s.code, 'One too many')); await advance(s, 1);
  s.ps.forEach(p => p.send({ t: 'values', values: ['Trust', 'Care', 'Growth'] })); await s.host.until(h => h.state.progress[0].done.length === 60); s.ps.forEach(p => p.close());
});

test('there are no timed transitions: a mission stays open until the facilitator acts', async () => {
  const s = await session(2); await advance(s, 1); s.ps.forEach(p => p.send({ t: 'values', values: ['Trust', 'Care', 'Growth'] })); await s.host.until(h => h.state.progress[0].todo.length === 0); await sleep(1200); assert.equal(s.host.state.stage, 1);
});

test('a server restart keeps the session, and expired rooms are erased with a clear message', async () => {
  const s = await session(3); await advance(s, 1); s.ps[0].send({ t: 'values', values: ['Trust', 'Care', 'Growth'] }); await s.host.until(h => h.state.progress[0].done.length === 1);
  await app.stop(); assert.ok(!readdirSync(dir).some(f => readFileSync(join(dir, f), 'utf8').includes(s.ps[0].token)), 'only token hashes are stored'); await boot();
  const back = new Client({ t: 'resume', code: s.code, token: s.ps[0].token }); await back.until(x => x.me); assert.equal(back.state.stage, 1); assert.ok(back.state.people.find(p => p.id === back.id).values);
  app.store.sweep(Date.now() + 13 * 3600e3); const r = await fetch(`${base}/api/rooms/${s.code}`); assert.equal((await r.json()).reason, 'expired'); assert.ok(!readdirSync(dir).some(f => readFileSync(join(dir, f), 'utf8').includes(`"code":"${s.code}"`)), 'its file is deleted');
});

test('server files and secrets are not served', async () => {
  for (const p of ['/server/index.js', '/package.json', '/..%2fpackage.json', '/shared/..%2fserver/room.js', '/data/']) assert.equal((await fetch(base + p)).status, 404, p);
});

test('honest walking is never refused, even with delayed or bunched updates (600 random walks)', () => {
  let seed = 5; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const room = new Room({ code: '123456' }), { p } = room.join({ name: 'A', power: 'doer' }); room.stage = 5; room.status = 'progress';
  const all = [0, 1, 2, 3, 4, 5].flatMap(i => spots(i, 60)); let now = 1e6, x = p.x, y = p.y, sent = 0;
  for (let k = 0; k < 600; k++) {
    const route = findPath(x, y, ...all[Math.floor(r() * all.length)], room.ctx); let next = now + 70, held = [];
    while (route.length) {
      const dt = .008 + r() * .05; now += dt * 1000; let step = SPEED * dt;
      while (route.length && step > 0) { const [tx, ty] = route[0], d = Math.hypot(tx - x, ty - y), m = Math.min(1, step / (d || 1)); x += (tx - x) * m; y += (ty - y) * m; step -= d; assert.ok(canStand(x, y, room.ctx)); if (m >= 1) route.shift(); }
      if (now >= next || !route.length) { held.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); next = now + 70; if (r() < .8 || held.length > 25 || !route.length) { for (const [a, b] of held) { sent++; assert.ok(room.move(p, { x: a, y: b, d: 0, m: 1, tp: p.tp }, now), `refused ${a},${b} from ${p.x},${p.y}`); } held = []; } }
    }
  }
  assert.ok(sent > 5000);
});

test('group photo places are always standable, for 1 to 60 people', () => { for (let n = 1; n <= 60; n++) { const f = formation(n); assert.equal(f.length, n); assert.ok(f.every(p => canStand(...p, { stage: 6, bridgeOpen: true })), String(n)); } });

test('a path cannot be chosen without a suggestion', async () => {
  const s = await session(2), [a] = s.ps; await advance(s, 3); a.send({ t: 'path', path: 'enhance', text: '   ' }); await a.until(x => x.error); a.error = null; a.send({ t: 'path', path: 'empower', text: 'x' }); await a.until(x => x.error);
  assert.equal(s.host.state.people.find(p => p.id === a.id).path, null); assert.equal(s.host.state.progress[2].done.length, 0);
});

test('without an AI key the facilitator can still write the statements, and only the facilitator can', async () => {
  const s = await session(2), [a] = s.ps; await advance(s, 2); a.send({ t: 'aspiration', text: 'lead kindly' }); await s.host.until(h => h.state.progress[1].done.length === 1); await advance(s, 4);
  s.host.send({ t: 'draft', part: 'vision' }); await s.host.until(h => h.error); assert.match(s.host.error.text, /not set up/);
  a.send({ t: 'synth', text: { vision: 'hacked' } }); await a.until(x => x.error); assert.match(a.error.text, /Only the facilitator/);
  s.host.send({ t: 'reveal' }); await a.until(x => x.canvas); s.host.send({ t: 'synth', text: { vision: 'We aspire to lead kindly.', rethink: 'Nobody suggested this.' } });
  await a.until(x => x.canvas.canvas.synthesis.text.vision === 'We aspire to lead kindly.'); assert.equal(a.canvas.canvas.synthesis.by.vision, 'person'); assert.equal(a.canvas.canvas.synthesis.text.rethink, '', 'a path nobody chose stays empty'); assert.equal(a.canvas.canvas.aspirations[0].text, 'lead kindly');
});

test('AI statements: drafted once each mission closes, no names sent, edits win, failures fall back to originals', async () => {
  const calls = []; let fail = false, hold = null;
  const fake = http.createServer((req, res) => { let b = ''; req.on('data', d => { b += d; }); req.on('end', async () => { const q = JSON.parse(b); calls.push({ q, auth: req.headers.authorization, raw: b }); if (hold) await hold; if (fail) { res.writeHead(400); return res.end('{"error":{"type":"invalid_request_error","message":"no"}}'); } const keys = q.output_config.format.schema.required; res.end(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(Object.fromEntries(keys.map(k => [k, 'AI ' + k]))) }] })); }); });
  await new Promise(ok => fake.listen(0, ok));
  const old = [app, base]; env.ANTHROPIC_API_KEY = 'sk-secret-test'; env.ANTHROPIC_BASE_URL = `http://localhost:${fake.address().port}`; const d2 = env.DATA_DIR; env.DATA_DIR = 'off'; await boot();
  try {
    const run = async () => { const s = await session(4); await advance(s, 2); s.ps.forEach((p, i) => p.send({ t: 'aspiration', text: 'hope ' + i })); await s.host.until(h => h.state.progress[1].todo.length === 0); await advance(s, 3); s.ps.forEach((p, i) => p.send({ t: 'path', path: i % 2 ? 'rethink' : 'experiment', text: 'idea ' + i })); await s.host.until(h => h.state.progress[2].todo.length === 0); return s; };
    const s = await run(); await s.host.until(h => h.synth?.text.vision === 'AI vision'); await advance(s, 4); await s.host.until(h => h.synth.text.rethink === 'AI rethink');
    assert.equal(calls.length, 2); assert.equal(calls[0].auth, 'Bearer sk-secret-test'); assert.deepEqual(calls[1].q.output_config.format.schema.required, ['experiment', 'rethink'], 'no statement is requested for a path nobody chose');
    calls.forEach(c => { assert.doesNotMatch(c.raw, /Teacher \d/, 'names are never sent'); assert.ok(!c.raw.includes(s.code)); }); assert.ok(calls[0].raw.includes('hope 3') && calls[1].raw.includes('idea 2'));
    let go; hold = new Promise(ok => { go = ok; }); s.host.send({ t: 'draft', part: 'vision' }); await s.host.until(h => h.synth.status.vision === 'busy'); s.host.send({ t: 'synth', text: { vision: 'My own words.' } }); await s.host.until(h => h.synth.text.vision === 'My own words.'); go(); hold = null; await s.host.until(h => h.synth.status.vision === ''); assert.equal(s.host.synth.text.vision, 'My own words.'); assert.equal(s.host.synth.by.vision, 'edited');
    s.host.send({ t: 'reveal' }); await s.ps[0].until(p => p.canvas); const c = s.ps[0].canvas.canvas; assert.deepEqual(c.synthesis.text, { vision: 'My own words.', experiment: 'AI experiment', rethink: 'AI rethink', enhance: '' }); assert.equal(c.aspirations.length, 4); assert.equal(c.suggestions.length, 4);
    fail = true; const t = await run(); t.host.send({ t: 'reveal' }); await t.host.until(h => h.canvas && !h.canvas.canvas.synthesis.drafting && h.synth.status.paths === 'failed'); assert.equal(t.host.canvas.canvas.synthesis.text.vision, ''); assert.equal(t.host.canvas.canvas.aspirations.length, 4);
    for (const x of [...s.ps, s.host]) assert.ok(!JSON.stringify(x.log).includes('sk-secret'), 'the key never leaves the server');
  } finally { await app.stop(); fake.closeAllConnections(); fake.close(); [app, base] = old; delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_BASE_URL; env.DATA_DIR = d2; }
});
