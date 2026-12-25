// One independent game room. All rules live here; nothing in a browser is trusted.
import { randomBytes, createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { POWERS, VALUES, PATHS, MISSIONS, AVATAR, EMOTES, LIMITS, SYNTH, REVEAL, SPEED, commonValues } from '../shared/constants.js';
import { canStand, walkable, spots, ZONES } from '../shared/world.js';
import * as X from './exchange.js';

export const hash = t => createHash('sha256').update(String(t)).digest('hex');
export const newToken = () => randomBytes(24).toString('base64url');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const clean = (s, max) => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const pick = (list, v) => list.includes(v) ? v : list[0];
export const cleanAvatar = a => Object.fromEntries(Object.entries(AVATAR).map(([k, list]) => [k, pick(list, a?.[k])]));

export class GameError extends Error {}
const no = m => { throw new GameError(m); };

export class Room {
  constructor({ code, now = Date.now() }) {
    this.id = randomUUID(); this.code = code;
    this.hostHash = ''; this.status = 'waiting'; this.stage = 0;
    this.autoBring = false; this.created = now; this.touched = now;
    this.people = new Map(); this.seq = 0;
    this.bridge = X.newBridge(); this.lanterns = X.newLanterns();
    this.canvas = null;
    this.synth = { text: {}, by: {}, status: { vision: '', paths: '' }, uses: 0 }; // collective statements for the canvas
    this.out = () => {}; // (target, message): target is 'all', 'hosts' or a participant id
  }

  static create(code) { const r = new Room({ code }); const token = newToken(); r.hostHash = hash(token); return { room: r, token }; }

  toJSON() { const { out, people, ...rest } = this; return { ...rest, people: [...people.values()].map(({ budget, last, ...p }) => p) }; }
  static from(o) {
    const r = Object.assign(new Room({ code: o.code }), o);
    r.people = new Map(o.people.map(p => [p.id, { ...p, connected: false, path: Object.hasOwn(PATHS, p.path ?? '') ? p.path : null, suggestion: p.suggestion || null }]));
    for (const k in r.synth.status) if (r.synth.status[k] === 'busy') r.synth.status[k] = ''; // a draft cannot survive a restart
    return r;
  }

  isHost(token) { return same(hash(token), this.hostHash); }
  byToken(token) { const h = hash(token); for (const p of this.people.values()) if (same(p.tokenHash, h)) return p; return null; }

  get list() { return [...this.people.values()]; }
  active(p) { return !!p && !p.away && !p.excluded; }
  get activeIds() { return this.list.filter(p => this.active(p)).map(p => p.id); }
  get bridgeOpen() { return this.bridge.complete || this.stage >= 5; }
  get ctx() { return { stage: this.stage, bridgeOpen: this.bridgeOpen }; }
  name(id) { return this.people.get(id)?.name || 'A colleague'; }
  toast(to, text, kind = 'info') { this.out(to, { t: 'toast', text, kind }); }

  /* ---------- joining and presence ---------- */

  join({ name, avatar, power }) {
    if (this.status === 'closed') no('This quest has ended, so the room is closed. Ask your facilitator for a new code.');
    if (this.status === 'completed') no('This quest has already finished. Ask your facilitator for a new code.');
    if (this.people.size >= LIMITS.people) no(`This room is full (${LIMITS.people} people).`);
    name = clean(name, LIMITS.name); if (!name) no('Enter your name to join.');
    if (!Object.hasOwn(POWERS, power ?? '')) no('Choose a leadership superpower to join.');
    const taken = new Set(this.list.map(p => p.name.toLowerCase()));
    let unique = name; for (let i = 2; taken.has(unique.toLowerCase()); i++) unique = `${name.slice(0, LIMITS.name - 4)} (${i})`;
    const token = newToken(), n = ++this.seq;
    const all = spots(0, LIMITS.people), [x, y] = all[(n - 1) % all.length];
    const p = { id: randomUUID().slice(0, 13), n, tokenHash: hash(token), name: unique, avatar: cleanAvatar(avatar), power,
      x, y, d: 0, tp: 0, connected: true, away: false, excluded: false, values: null, aspiration: null, path: null, suggestion: null };
    this.people.set(p.id, p);
    this.returned(p);
    return { p, token };
  }

  connect(p) { p.connected = true; if (p.away) { p.away = false; this.returned(p); } }
  disconnect(p) { p.connected = false; }
  /** Called once a dropped connection has outlasted the grace period. */
  markAway(p) { if (p.connected || p.away) return false; p.away = true; this.left(p); return true; }
  setExcluded(id, v) {
    const p = this.people.get(id) || no('That person is no longer in the room.');
    if (p.excluded === v) return;
    const was = this.active(p); p.excluded = v;
    if (was && !this.active(p)) this.left(p); else if (!was && this.active(p)) this.returned(p);
  }
  remove(id) {
    if (this.stage !== 0) no('People can only be removed in the lobby. Use “Set aside” during the quest.');
    if (!this.people.delete(id)) no('That person is no longer in the room.');
  }

  left(p) {
    if (this.stage === 4) this.settle();
    if (this.stage === 5) { const before = this.targets(); X.leaveLanterns(this.lanterns, p.id, this.activeIds); this.announceTargets(before); }
  }
  returned(p) {
    if (this.stage === 4) this.settle();
    if (this.stage === 5) { const before = this.targets(); X.joinLanterns(this.lanterns, p.id, this.activeIds); this.announceTargets(before); }
  }
  targets() { const m = {}; for (const e of this.lanterns.edges) if (!e.sent) (m[e.from] ||= []).push(e.to); return m; }
  announceTargets(before) {
    for (const [id, tos] of Object.entries(this.targets())) {
      const old = before[id] || [], fresh = tos.filter(t => !old.includes(t));
      if (!fresh.length) continue;
      this.toast(id, old.length === tos.length ? `Your lantern will now go to ${this.name(fresh[0])}.` : `${this.name(fresh[0])} still needs a lantern. Could you send one?`);
    }
  }
  settle() {
    const was = this.bridge.complete;
    for (const n of X.settleBridge(this.bridge, this.activeIds)) {
      if (n.k === 'gaveFor') this.toast(n.to, `${this.name(n.id)} stepped away, so their plank has been passed to you.`, 'plank');
      if (n.k === 'woven') { this.toast(n.id, `${this.name(n.from)}'s plank is yours to place.`, 'plank'); this.toast(n.to, `${this.name(n.id)} has a plank for you to place.`, 'plank'); }
      if (n.k === 'placedFor') this.out('all', { t: 'ev', k: 'plank', by: n.id });
    }
    if (!was && this.bridge.complete) this.out('all', { t: 'ev', k: 'bridge' });
  }

  /* ---------- participant actions ---------- */

  move(p, m, now) {
    const x = +m.x, y = +m.y; if (!Number.isFinite(x) || !Number.isFinite(y) || m.tp !== p.tp) return true;
    p.budget = Math.min(SPEED * 4, // room for a few seconds of delayed messages
       (p.budget ?? SPEED) + (now - (p.last ?? now)) / 1000 * SPEED * 1.25); p.last = now;
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist > p.budget + 6 || !canStand(x, y, this.ctx) || !walkable(p.x, p.y, x, y, dist * 1.6 + 26, this.ctx)) return false;
    p.budget = Math.max(0, p.budget - dist);
    p.x = Math.round(x * 10) / 10; p.y = Math.round(y * 10) / 10; p.d = [0, 1, 2, 3].includes(m.d) ? m.d : 0; p.m = !!m.m;
    return true;
  }
  emote(p, m) {
    if (!Object.hasOwn(EMOTES, m.k ?? '')) return;
    const to = this.people.has(m.to) ? m.to : undefined;
    this.out('all', { t: 'ev', k: 'emote', id: p.id, e: m.k, to });
  }
  need(stage) { if (this.stage !== stage || this.status !== 'progress') no('This activity is not open right now.'); }

  submitValues(p, m) {
    this.need(1);
    const v = [...new Set(Array.isArray(m.values) ? m.values : [])].filter(x => VALUES.includes(x));
    if (v.length !== 3) no('Choose exactly three values.');
    p.values = v;
  }
  submitAspiration(p, m) {
    this.need(2);
    const t = clean(m.text, LIMITS.aspiration); if (!t) no('Write a short aspiration first.');
    p.aspiration = t;
  }
  /** A path and its suggestion are saved together, so there is never one without the other. */
  submitSuggestion(p, m) {
    this.need(3);
    if (!Object.hasOwn(PATHS, m.path ?? '')) no('Choose one of the three paths.');
    const t = clean(m.text, LIMITS.suggestion); if (!t) no('Write a short suggestion first.');
    p.path = m.path; p.suggestion = t;
  }

  givePlank(p, m) {
    this.need(4);
    if (this.bridge.gave[p.id]) no('You have already offered your plank.');
    if (!X.give(this.bridge, p.id, m.to)) no('That colleague cannot receive your plank right now. Try someone who is highlighted.');
    this.out('all', { t: 'ev', k: 'give', from: p.id, to: m.to });
    this.settle();
  }
  placePlank(p) {
    this.need(4);
    if (!X.place(this.bridge, p.id)) no(this.bridge.got[p.id] ? 'You have already placed your plank.' : 'You need to receive a plank first.');
    this.out('all', { t: 'ev', k: 'plank', by: p.id });
    this.settle();
  }
  sendLantern(p, m) {
    this.need(5);
    const text = clean(m.text, LIMITS.lantern); if (!text) no('Write or choose a message first.');
    const msg = X.sendLantern(this.lanterns, p.id, m.to, text, randomUUID().slice(0, 8), Date.now());
    if (!msg) no('Your lantern is going to someone else now. Check the name and send again.');
    this.out('all', { t: 'ev', k: 'lantern', from: p.id });
    this.out(msg.to, { t: 'mail', id: msg.id });
    if (this.lanterns.complete) this.out('all', { t: 'ev', k: 'glow' });
  }
  readLantern(p, m) { const g = this.lanterns.msgs.find(x => x.id === m.id && x.to === p.id); if (g) g.read = true; }

  /* ---------- facilitator actions ---------- */

  start() { if (this.status !== 'waiting') no('The quest has already started.'); if (!this.people.size) no('Wait for at least one person to join.'); this.status = 'progress'; this.open(1); }
  next(m) { if (this.status !== 'progress') no('The quest is not in progress.'); if (m.from !== this.stage) return; if (this.stage >= 5) no('All five missions are open. Reveal the Leadership Canvas next.'); this.open(this.stage + 1); }
  open(stage) {
    this.stage = stage;
    if (stage === 4) { this.bridge = X.newBridge(); this.settle(); }
    if (stage === 5) this.lanterns = X.openLanterns(this.activeIds);
    this.out('all', { t: 'ev', k: 'stage', stage });
    if (this.autoBring) this.bring();
  }
  bring() {
    const l = this.list, s = spots(this.stage, l.length);
    l.forEach((p, i) => { [p.x, p.y] = s[i]; p.d = 0; p.m = false; p.tp++; p.budget = SPEED; });
  }
  reveal() {
    if (this.status !== 'progress') no('The quest is not in progress.');
    this.stage = REVEAL; this.status = 'completed'; this.canvas = this.buildCanvas(); this.bring();
    this.out('all', { t: 'ev', k: 'reveal' });
  }
  end() { if (this.status === 'closed') return; this.canvas ||= this.buildCanvas(); this.status = 'closed'; this.out('all', { t: 'ev', k: 'end' }); }

  /* ---------- collective statements ---------- */

  /** Response text only, never names. Null when there is nothing to work from. */
  synthInput(part) {
    if (part === 'vision') { const l = this.list.map(p => p.aspiration).filter(Boolean); return l.length ? l : null; }
    const o = {}; for (const p of this.list) if (p.suggestion) (o[p.path] ||= []).push(p.suggestion);
    return Object.keys(o).length ? o : null;
  }
  /** Marks a draft as started and returns a function that applies its result. */
  beginDraft(part) {
    const s = this.synth, before = { ...s.text }; s.status[part] = 'busy'; s.uses++;
    return out => {
      s.status[part] = out ? '' : 'failed';
      for (const [k, v] of Object.entries(out || {})) if ((s.text[k] || '') === (before[k] || '')) { s.text[k] = clean(v, LIMITS.synth); s.by[k] = 'ai'; } // anything the facilitator typed meanwhile wins
      this.refreshCanvas();
    };
  }
  editSynth(m) {
    if (this.stage < 3) no('Statements can be written once the aspirations are in.');
    for (const k of SYNTH) {
      if (typeof m.text?.[k] !== 'string') continue;
      const t = clean(m.text[k], LIMITS.synth), s = this.synth; if (t === (s.text[k] || '')) continue;
      s.by[k] = !t ? '' : ['ai', 'edited'].includes(s.by[k]) ? 'edited' : 'person'; s.text[k] = t;
    }
    this.refreshCanvas();
  }
  get synthesis() {
    const s = this.synth, has = { vision: !!this.synthInput('vision'), ...Object.fromEntries(Object.keys(PATHS).map(k => [k, this.list.some(p => p.suggestion && p.path === k)])) };
    return { text: Object.fromEntries(SYNTH.map(k => [k, has[k] ? s.text[k] || '' : ''])), by: { ...s.by }, drafting: Object.values(s.status).includes('busy') };
  }
  refreshCanvas() { if (this.canvas) this.canvas.synthesis = this.synthesis; }
  hostState() { return { t: 'synth', ...this.synth, ready: { vision: this.stage > 2 && !!this.synthInput('vision'), paths: this.stage > 3 && !!this.synthInput('paths') } }; }

  /* ---------- views ---------- */

  progress(stage = this.stage) {
    const act = this.list.filter(p => this.active(p)); let req = act, done;
    if (stage === 1) done = p => !!p.values;
    else if (stage === 2) done = p => !!p.aspiration;
    else if (stage === 3) done = p => !!p.suggestion;
    else if (stage === 4) { req = act.filter(p => this.bridge.members.includes(p.id)); done = p => !!this.bridge.gave[p.id] && this.bridge.placed.some(q => q.by === p.id); }
    else if (stage === 5) { req = act.filter(p => this.lanterns.edges.some(e => e.from === p.id)); done = p => !this.lanterns.edges.some(e => e.from === p.id && !e.sent); }
    else return { done: [], todo: [] };
    return { done: req.filter(done).map(p => p.id), todo: req.filter(p => !done(p)).map(p => p.id) };
  }

  /** Everything the whole room may see. Never contains encouragement text or who wrote to whom. */
  publicState() {
    const b = this.bridge;
    return {
      t: 'state', code: this.code, status: this.status, stage: this.stage, autoBring: this.autoBring,
      people: this.list.map(p => ({ id: p.id, n: p.n, name: p.name, avatar: p.avatar, power: p.power, x: p.x, y: p.y, d: p.d, tp: p.tp,
        on: p.connected, away: p.away, ex: p.excluded, values: p.values, aspiration: p.aspiration, path: p.path, suggestion: p.suggestion,
        gave: !!b.gave[p.id], got: !!b.got[p.id] })),
      progress: [1, 2, 3, 4, 5].map(i => i <= this.stage ? this.progress(i) : null),
      bridge: { total: b.members.length, planks: b.placed.map(q => this.people.get(q.owner)?.power), complete: b.complete, open: this.bridgeOpen },
      lanterns: { sent: this.lanterns.msgs.length, total: this.lanterns.edges.length, complete: this.lanterns.complete },
    };
  }
  /** Only for this one participant. */
  privateState(p) {
    const b = this.bridge, got = b.got[p.id], l = this.lanterns;
    return {
      t: 'me', id: p.id,
      plank: { member: b.members.includes(p.id), gaveTo: b.gave[p.id] || null, from: got || null, power: got ? this.people.get(got)?.power : null,
        placed: b.placed.some(q => q.by === p.id), eligible: this.stage === 4 ? X.eligible(b, p.id) : [] },
      duties: l.edges.filter(e => e.from === p.id && !e.sent).map(e => ({ to: e.to, cover: e.orig !== p.id })),
      sent: l.msgs.filter(m => m.from === p.id).map(({ id, to, text }) => ({ id, to, text })),
      inbox: l.msgs.filter(m => m.to === p.id).map(({ id, from, text, read }) => ({ id, from, text, read })),
    };
  }
  /** The Leadership Canvas: only what people actually contributed, and nothing private. */
  buildCanvas() {
    const l = this.list, { top, tied, all } = commonValues(l.map(p => p.values));
    return {
      kind: 'zhonghua-leadership-canvas', version: 2, created: new Date().toISOString(),
      title: 'Our Leadership Canvas', committee: 'Zhonghua Student Leadership Committee 2027', tagline: 'Different Strengths. Shared Purpose.',
      participants: l.length,
      values: { top, tied, all, responses: l.filter(p => p.values).length },
      aspirations: l.filter(p => p.aspiration).map(p => ({ name: p.name, text: p.aspiration })),
      paths: Object.fromEntries(Object.keys(PATHS).map(k => [k, l.filter(p => p.path === k).length])),
      suggestions: l.filter(p => p.suggestion).map(p => ({ name: p.name, path: p.path, text: p.suggestion })),
      synthesis: this.synthesis,
      strengths: Object.fromEntries(Object.keys(POWERS).map(k => [k, l.filter(p => p.power === k).map(p => p.name)])),
      bridge: { planks: this.bridge.placed.map(q => this.people.get(q.owner)?.power).filter(Boolean), total: this.bridge.members.length, complete: this.bridge.complete },
      encouragements: this.lanterns.msgs.length,
      notes: '',
    };
  }
  exportData() {
    return { room: this.code, exported: new Date().toISOString(), note: 'Private encouragement messages are not included.',
      missions: MISSIONS.slice(1).map(m => m.area),
      participants: this.list.map(p => ({ name: p.name, superpower: POWERS[p.power].name, values: p.values || [], aspiration: p.aspiration || '', path: p.path ? PATHS[p.path].name : '', suggestion: p.suggestion || '' })) };
  }
}
