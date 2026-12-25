// Participant side: landing, avatar setup, the village and the five missions.
import { TITLE, TAGLINE, POWERS, VALUES, PATHS, MISSIONS, SUGGESTED, EMOTES, AVATAR, HAIR_NAMES, LIMITS, REVEAL } from '/shared/constants.js';
import { $, h, put, save, load, tab, prefs, setPref, sfx, toast, ask } from './dom.js';
import { avatarCanvas } from './avatar.js';
import { Village } from './village.js';
import { Net } from './net.js';
import { drawPoster } from './poster.js';
import { buildVillage, canvas, bridgeSlots, bridgeFrame, drawPlank, drawFire } from './art.js';
import { originals } from './originals.js';

const app = $('#app'), EMO = { wave: 'Wave', cheer: 'Cheer', five: 'High-five', smile: 'Smile', heart: 'Heart', clap: 'Clap' };
const STICKY = ['#fbe08c', '#f8bccb', '#b9e2d2', '#c9d6f7', '#fbc8a3'];
/** Phones and other small screens: the village comes first and the activity sits in a bar at the bottom. */
const small = matchMedia('(max-width: 760px), (max-height: 500px)');
const cap = s => s[0].toUpperCase() + s.slice(1);
const qs = new URLSearchParams(location.search);

/* ================= landing ================= */
function backdrop() {
  const c = h('canvas', { class: 'backdrop', 'aria-hidden': true }), v = buildVillage();
  const paint = () => { if (!c.isConnected) return removeEventListener('resize', paint); const S = Math.max(1, Math.round(innerWidth / 690)), w = c.width = Math.ceil(innerWidth / S), hh = c.height = Math.ceil(innerHeight / S), ox = Math.round(35 * 16 - w / 2), oy = 0, x = c.getContext('2d'); c.style.imageRendering = 'pixelated'; x.translate(-Math.max(0, ox), -oy); x.drawImage(v.ground, 0, 0); for (const i of v.items) if (!['sign', 'board', 'telescope'].includes(i.p.t) && i.y < hh + 20) x.drawImage(i.img, i.x, i.y); for (const i of v.items) if (i.p.t === 'lamp') { const g = x.createRadialGradient(i.x + 8, i.y + 9, 0, i.x + 8, i.y + 9, 40); g.addColorStop(0, 'rgba(255,205,110,.5)'); g.addColorStop(1, 'rgba(255,205,110,0)'); x.fillStyle = g; x.fillRect(i.x - 40, i.y - 40, 96, 96); } };
  requestAnimationFrame(paint); addEventListener('resize', paint); return c;
}
/** The game's own village, seen from above, with each area named. */
function villageMap() {
  const v = buildVillage(), c = h('canvas', { width: 1120, height: 864, class: 'px', 'aria-hidden': true }), x = c.getContext('2d');
  x.drawImage(v.ground, 0, 0); bridgeSlots(6).forEach((r, i) => { const p = Object.values(POWERS)[i]; drawPlank(x, r, p.color, p.dark); }); bridgeFrame(x);
  for (const i of v.items) if (!['sign', 'path'].includes(i.p.t)) { x.drawImage(i.img, i.x, i.y); if (i.p.t === 'fire') drawFire(x, i.x + 18, i.y + 10, 1); }
  const g = x.createLinearGradient(0, 610, 0, 730); g.addColorStop(0, 'rgba(28,34,84,0)'); g.addColorStop(1, 'rgba(28,34,84,.42)'); x.fillStyle = g; x.fillRect(0, 610, 1120, 254);
  for (const [lx, ly, r] of [[35, 47.4, 130], ...v.items.filter(i => i.p.t === 'lamp').map(i => [i.p.x, i.p.y - 1.6, 46])]) { const q = x.createRadialGradient(lx * 16, ly * 16, 0, lx * 16, ly * 16, r); q.addColorStop(0, 'rgba(255,196,96,.55)'); q.addColorStop(1, 'rgba(255,196,96,0)'); x.fillStyle = q; x.fillRect(lx * 16 - r, ly * 16 - r, 2 * r, 2 * r); }
  const tag = (px, py, name, line, cls = '', style = '') => h('li', { class: 'spot ' + cls, style: `left:${px / 70 * 100}%;top:${py / 54 * 100}%;${style}` }, h('b', {}, name), line ? h('span', {}, line) : null);
  const at = [null, [11.5, 26], [29, 10], [52.6, 23], [35, 35.4], [35, 50.2]], mid = { experiment: 9, rethink: 18, enhance: 28.6 };
  return h('figure', { class: 'map' }, h('figcaption', {}, h('b', {}, 'The Leadership Village'), h('span', {}, 'Five practices, one team')), h('div', { class: 'land' }, c,
    h('ul', {}, tag(35, 25.4, 'Village Plaza', 'Leaders Growing Leaders', 'mid'), [1, 2, 3, 4, 5].map(i => tag(...at[i], MISSIONS[i].area, MISSIONS[i].practice)), Object.entries(PATHS).map(([k, p]) => tag(62.5, mid[k], p.name, '', 'path', `background:${p.color}`)))));
}
function landing(message = '', code = '') {
  document.title = TITLE;
  const input = h('input', { class: 'field codebox', id: 'code', inputMode: 'numeric', autocomplete: 'off', maxLength: 6, value: code, 'aria-describedby': 'codeerr', placeholder: '000000', oninput: () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); err.textContent = ''; } });
  const err = h('p', { class: 'err', id: 'codeerr', role: 'alert' }, message);
  const join = async e => {
    e.preventDefault(); const c = input.value; if (c.length !== 6) { err.textContent = 'Enter all six digits of the room code.'; return input.focus(); }
    openRoom(c, err);
  };
  const doors = h('div', { class: 'row doors' }), show = asking => {
    put(doors, asking ? h('form', { class: 'joinform', onsubmit: join, novalidate: true }, h('label', { class: 'lab', for: 'code' }, 'Room code from your facilitator'), h('div', { class: 'row' }, input, h('button', { class: 'go primary' }, 'Join this room')), err, h('button', { type: 'button', class: 'linkish', onclick: () => { err.textContent = ''; show(false); } }, 'Back'))
      : [h('a', { class: 'go primary', href: '/host?new=1' }, 'Host a Quest'), h('button', { class: 'go', onclick: () => { show(true); input.focus(); } }, 'Join a Quest')]);
  };
  show(!!(message || code));
  put(app, h('main', { class: 'front' }, h('section', { class: 'intro' },
    h('p', { class: 'brand' }, TITLE), h('h1', {}, 'Different strengths. ', h('em', {}, 'Shared purpose.')),
    h('p', { class: 'lead' }, 'Step into a shared village, discover what makes your team unique, and build something together.'), h('p', { class: 'motto' }, 'Leaders Growing Leaders. Serve by leading.'), doors,
    h('a', { class: 'saved', href: '/canvas' }, 'Open a saved Leadership Canvas')), villageMap()));
}
async function openRoom(code, err) {
  let r, j; try { r = await fetch('/api/rooms/' + code); j = await r.json(); } catch { err.textContent = 'We could not reach the server. Check your connection and try again.'; return; }
  const token = load('zlq-p-' + code);
  if (!r.ok && !(token && ['completed', 'closed'].includes(j.reason))) { if (err.isConnected) err.textContent = j.error; else landing(j.error, code); return; }
  if (token) return welcomeBack(code, token);
  setup(code);
}
function welcomeBack(code, token) {
  const who = load('zlq-n-' + code, 'your avatar');
  put(app, backdrop(), h('main', { class: 'landing' }, h('div', { class: 'panel door', style: 'width:min(460px,92vw)' }, h('h2', {}, 'You have been here before'), h('p', {}, `This browser already joined room ${code} as ${who}.`), h('button', { class: 'btn jade', onclick: () => play(code, { t: 'resume', code, token }) }, `Continue as ${who}`), h('button', { class: 'btn quiet', onclick: () => setup(code) }, 'Join as someone else'))));
}

/* ================= avatar and superpower ================= */
function setup(code, problem = '') {
  document.title = 'Create your avatar — ' + TITLE;
  const any = a => a[Math.floor(Math.random() * a.length)];
  let a; const shuffle = () => { a = Object.fromEntries(Object.entries(AVATAR).map(([k, v]) => [k, any(k === 'hairColor' ? v.slice(0, 5) : k === 'extra' ? ['none', 'none', ...v] : v)])); }; shuffle();
  let power = null;
  const pv = h('div', { class: 'preview' }), opts = h('div', { class: 'stack tight' }), cards = h('div', { class: 'powers', role: 'group', 'aria-label': 'Leadership superpowers' }), err = h('p', { class: 'err', role: 'alert' }, problem);
  const name = h('input', { class: 'field', id: 'nm', maxLength: LIMITS.name, autocomplete: 'name', placeholder: 'e.g. Mdm Lim', value: load('zlq-name', '') });
  const pick = (label, k, show) => h('div', { class: 'opt', role: 'group', 'aria-label': label }, h('span', {}, label), h('div', { class: 'sw' }, AVATAR[k].map((v, i) => { const colour = v[0] === '#'; return h('button', { type: 'button', class: colour ? 'c' : '', style: colour ? `background:${v}` : '', 'aria-label': colour ? `${label} ${i + 1}` : null, 'aria-pressed': String(a[k] === v), onclick: e => { a[k] = v; draw(); opts.querySelector(`[data-k=${k}]`)?.children[i]?.focus(); } }, colour ? '' : show?.[v] || cap(v)); })));
  const draw = () => {
    put(pv, avatarCanvas(a, 6));
    put(opts, pick('Hairstyle or headwear', 'hair', HAIR_NAMES), pick('Hair or headwear colour', 'hairColor'), pick('Skin tone', 'skin'), pick('Outfit', 'outfit'), pick('Outfit colour', 'color'), pick('Accessory', 'extra'));
    ['hair', 'hairColor', 'skin', 'outfit', 'color', 'extra'].forEach((k, i) => { opts.children[i].querySelector('.sw').dataset.k = k; });
  };
  const drawPowers = () => put(cards, Object.entries(POWERS).map(([k, p]) => h('button', { type: 'button', class: 'power', style: `--p:${p.color};--p2:${p.color}55`, 'aria-pressed': String(power === k), onclick: () => { power = k; err.textContent = ''; drawPowers(); cards.querySelector('[aria-pressed=true]').focus(); sfx('tap'); } }, h('span', { class: 'ic', 'aria-hidden': true }, p.icon), h('b', {}, p.name), h('small', {}, p.desc))));
  draw(); drawPowers();
  const go = e => {
    e.preventDefault(); const n = name.value.trim(); if (!n) { err.textContent = 'Enter your name so colleagues can find you.'; return name.focus(); } if (!power) { err.textContent = 'Choose the superpower that fits you best.'; return cards.firstChild.focus(); }
    save('zlq-name', n); play(code, { t: 'join', code, name: n, avatar: a, power });
  };
  put(app, backdrop(), h('main', { class: 'setup' }, h('form', { class: 'panel', onsubmit: go, novalidate: true },
    h('div', { class: 'stack me', style: 'align-content:start' }, h('h2', {}, 'Create your avatar'), pv, h('button', { type: 'button', class: 'btn quiet small', onclick: () => { shuffle(); draw(); } }, 'Surprise me'), h('p', { class: 'note' }, 'Room ' + code)),
    h('div', { class: 'stack', style: 'align-content:start' }, h('div', {}, h('label', { class: 'lab', for: 'nm' }, 'Your name'), name), opts),
    h('div', { class: 'stack wide', style: 'align-content:start' }, h('h2', {}, 'What is one leadership strength you bring to this team?'), cards, err, h('button', { class: 'btn jade' }, 'Enter the village')))));
}

/* ================= the village ================= */
let net, V, S, me, canvasData, code, zone = 0, path = null;
const draft = { values: null, aspiration: null, idea: {}, lantern: {} };
const person = id => S.people.find(p => p.id === id), self = () => person(me.id);
const act = m => { if (!net.send(m)) toast('You are offline for a moment. Try again when you are reconnected.', 'bad'); };

function play(c, hello) {
  code = c; let first = hello, token = hello.token;
  const status = up => { const o = $('.offline'); if (o) o.hidden = up; };
  net = new Net(() => token ? { t: 'resume', code, token } : first, {
    status,
    welcome: m => { if (m.token) { token = m.token; save('zlq-p-' + code, token); } tab.set('zlq-tab', JSON.stringify({ code, token })); },
    state: m => { const prev = S; S = m; if (me) { V || build(); V.setState(S); refresh(prev); unveil(); } },
    me: m => { const prev = me; me = m; if (!V) { build(); V.setState(S); } V.me = m.id; refresh(S, prev); },
    pos: m => V?.positions(m.p), snap: m => V?.snap(m.x, m.y),
    ev: onEvent, canvas: m => { canvasData = m.canvas; refresh(S); unveil(); const d = $('dialog.big'); if (d) fillCanvas(d); },
    toast: m => { toast(m.text); sfx(m.kind === 'plank' ? 'plank' : 'tap'); }, mail: () => { sfx('lantern'); toast('A lantern has arrived for you.'); },
    error: m => { if (!V) { net.stop(); return setup(code, m.text); } toast(m.text, 'bad'); },
    denied: m => { tab.del('zlq-tab'); if (m.reason !== 'token' || token) save('zlq-p-' + code, null); leave(m.text); },
    replaced: () => { tab.del('zlq-tab'); leave('Your avatar is now open in another tab or device.'); }, removed: () => { save('zlq-p-' + code, null); tab.del('zlq-tab'); leave('The facilitator removed this avatar from the lobby. You can join again.'); },
  });
}
/** Give everyone a moment to see the group gathered, then open the canvas once. */
let unveiled = false;
function unveil() { if (unveiled || !canvasData || canvasData.synthesis?.drafting || !V || S?.stage !== REVEAL) return; unveiled = true; setTimeout(showCanvas, 2600); }
function leave(text) { if (V) { cancelAnimationFrame(V.raf); V = null; } S = me = null; document.querySelectorAll('dialog').forEach(d => d.remove()); history.replaceState(null, '', '/'); landing(text, code); }

function build() {
  document.title = `Room ${code} — ${TITLE}`; history.replaceState(null, '', '/?room=' + code);
  mode = ''; const cv = h('canvas', { tabIndex: -1, 'aria-label': 'The leadership village. Move with the arrow keys or W A S D, or click where you want to walk.' });
  put(app, h('div', { class: 'game' }, h('div', { class: 'view' }, cv),
    h('header', { class: 'hud rail' }), h('nav', { class: 'hud tools', 'aria-label': 'Tools' }),
    h('div', { class: 'hud dock' }), h('div', { class: 'hud mini' }, h('canvas', { width: 420, height: 324, role: 'img', 'aria-label': 'Map of the village. Click to walk there.', onclick: e => { const r = e.target.getBoundingClientRect(); V.go((e.clientX - r.left) / r.width * 70 * 16, (e.clientY - r.top) / r.height * 54 * 16); } })),
    h('button', { class: 'hud emo-open', 'aria-label': 'Wave, cheer and other emotes', onclick: () => $('.emotes').classList.toggle('open') }, '👋'), h('div', { class: 'hud emotes', role: 'group', 'aria-label': 'Emotes' }, Object.entries(EMOTES).map(([k, v]) => h('button', { title: EMO[k], 'aria-label': EMO[k], onclick: () => { act({ t: 'emote', k }); $('.emotes').classList.remove('open'); } }, v))),
    h('div', { id: 'card' }), h('div', { class: 'offline', role: 'alert', hidden: true }, 'Connection lost. Reconnecting you now; your progress is saved.')));
  V = new Village(cv, { on: { move: m => net.send({ t: 'move', ...m }), person: showPerson, ground: () => { put($('#card')); $('.emotes').classList.remove('open'); }, board: showWall, zone: (z, p) => { zone = z; path = p; refresh(S); } } });
  setInterval(() => V?.minimap($('.mini canvas')), 200);
  if (!load('zlq-hint')) { toast('Walk with the arrow keys or W A S D, or click where you want to go.'.replace(/^.*$/, t => small.matches ? 'Tap anywhere to walk there. Tap a colleague to say hello.' : t)); save('zlq-hint', '1'); }
}

function onEvent(e) {
  V?.event(e);
  if (e.k === 'emote' && e.to === me?.id) toast(e.e === 'five' ? `${person(e.id)?.name} gave you a high-five!` : `${person(e.id)?.name} waved to you.`);
  if (e.k === 'emote' && e.id === me?.id) sfx('tap');
  if (e.k === 'stage') { put($('#card')); sfx('open'); if (!small.matches) toast(`${MISSIONS[e.stage].area} is open.`); }
  if (e.k === 'plank') sfx('plank'); if (e.k === 'lantern') sfx('lantern');
  if (e.k === 'bridge') { sfx('party'); toast('The bridge is complete. Cross it together!'); }
  if (e.k === 'glow') { sfx('party'); toast('Every lantern is lit.'); } if (e.k === 'reveal') sfx('party');
}

/* ---------- side panels ---------- */
let panelKey = '';
const near = () => S.stage >= 1 && S.stage <= 5 && (zone === S.stage || (S.stage === 4 && zone === 5));
function refresh(prev) {
  if (!V || !S || !me || !self()) return;
  if (prev && prev !== S && S.people.length > prev.people.length && S.stage === 0) sfx('join');
  const st = S.stage, M = MISSIONS[st];
  put($('.rail'), h('div', { class: 'pips', role: 'img', 'aria-label': st ? `Mission ${Math.min(st, 5)} of 5` : 'Waiting to start' }, [1, 2, 3, 4, 5].map(i => h('span', { class: 'pip ' + (i < st ? 'done' : i === st ? 'now' : ''), title: MISSIONS[i].area }, i <= st ? MISSIONS[i].icon : '🔒'))),
    h('div', {}, h('b', {}, M ? M.area : st === REVEAL ? 'Our Leadership Canvas' : 'Central Village Plaza'), h('small', {}, M ? `${S.progress[st - 1].done.length} of ${S.progress[st - 1].done.length + S.progress[st - 1].todo.length} finished` : st ? 'The five missions are complete' : 'Waiting for the facilitator')));
  const here = S.people.filter(p => p.on).length, unread = me.inbox.filter(m => !m.read).length;
  const tool = (long, short, props) => h('button', { class: 'tool', 'aria-label': long, ...props }, h('span', { class: 'long' }, long), h('span', { class: 'short', 'aria-hidden': true }, short));
  put($('.tools'), me.inbox.length || me.sent.length ? h('button', { class: 'tool', 'aria-label': 'My lanterns', onclick: showMail }, h('span', { class: 'long' }, 'My lanterns'), h('span', { class: 'short', 'aria-hidden': true }, '🏮'), unread ? h('span', { class: 'n' }, unread) : null) : null,
    tool(`${here} ${here === 1 ? 'person' : 'people'} here`, `👥 ${here}`, { onclick: showPeople }),
    tool(prefs.mute ? '🔇 Sound off' : '🔊 Sound on', prefs.mute ? '🔇' : '🔊', { 'aria-pressed': String(!prefs.mute), onclick: () => { setPref('mute', !prefs.mute); sfx('tap'); refresh(S); } }),
    h('button', { class: 'tool long', 'aria-pressed': String(prefs.calm), title: 'Reduces animation', onclick: () => { setPref('calm', !prefs.calm); refresh(S); } }, prefs.calm ? 'Motion reduced' : 'Reduce motion'));
  V.guide = st >= 1 && st <= 5 && !near() ? st : null;
  V.highlight = new Set(st === 4 ? me.plank.eligible : st === 5 ? me.duties.map(d => d.to) : []);
  drawPanel();
  const c = $('#card .card'); if (c) person(c.dataset.id) ? showPerson(c.dataset.id) : put($('#card'));
  const w = $('dialog.vision'); if (w) fillWall(w); const i = $('dialog.ideas'); if (i) fillIdeas(i);
}
let shown = true, mode = '', lastPath = null;
const setShown = v => { shown = v; drawPanel(); };
/** The slim bar shown when the activity is tucked away. */
function peek(p) {
  const st = S.stage, on = st >= 1 && st <= 5 && S.status !== 'closed', unread = me.inbox.some(m => !m.read);
  const [title, line, button] = S.status === 'closed' ? ['Thank you for playing', 'This quest has ended', null] : st === 0 ? [`Welcome, ${p.name}`, 'Waiting for your facilitator to start', null] : st === REVEAL ? ['We made this together', canvasData?.synthesis?.drafting ? 'Our canvas is being put together' : 'Our Leadership Canvas is ready', null]
    : !near() ? [`${MISSIONS[st].icon} ${MISSIONS[st].area}`, done(st) ? 'You have finished this one' : 'Now open', h('button', { class: 'btn jade', 'data-f': 'go', onclick: () => V.goZone(st) }, 'Walk me there')]
    : [MISSIONS[st].activity, unread ? 'A lantern is waiting for you' : done(st) ? 'You have finished this one' : st === 3 && !path ? 'Walk to a path to add your idea' : 'Your turn', null];
  return h('section', { class: 'panel peek', 'aria-label': 'Activity' }, h('div', {}, h('b', {}, title), h('small', {}, line)), button || h('button', { class: 'btn' + (on && !done(st) ? ' jade' : ''), 'data-f': 'open', onclick: () => setShown(true) }, on && !done(st) ? 'Take part' : 'Open'));
}
function drawPanel() {
  const st = S.stage, p = self(), dock = $('.dock');
  const now = `${S.status === 'closed'}${st}${near()}`;
  if (now !== mode) { mode = now; shown = !small.matches || (near() && !done(st) && st !== 3); }
  if (path !== lastPath) { lastPath = path; if (small.matches && st === 3 && path) shown = p.path !== path; }
  const focus = document.activeElement?.dataset?.f;
  let key, make;
  if (S.status === 'closed') { key = 'end'; make = endPanel; }
  else if (st === 0) { key = 'lobby'; make = lobbyPanel; }
  else if (st === REVEAL) { key = 'reveal' + !!canvasData + canvasData?.synthesis?.drafting + me.inbox.map(m => m.read); make = revealPanel; }
  else if (!near()) { key = `go${st}${done(st)}`; make = travelPanel; }
  else { make = [, valuesPanel, visionPanel, forestPanel, bridgePanel, circlePanel][st];
    key = st + ':' + [, () => `${p.values}|${draft.values}|${S.people.map(q => q.values)}`, () => `${p.aspiration}|${S.people.filter(q => q.aspiration).length}|${editing}`, () => `${path}|${ideaOpen}|${JSON.stringify(S.people.map(q => [q.path, q.suggestion]))}`, () => JSON.stringify([me.plank, S.bridge]), () => JSON.stringify([me.duties, me.inbox, S.lanterns])][st](); }
  key += shown + small.matches + (shown ? '' : done(st) + me.inbox.some(m => !m.read) + p.name + path);
  if (key === panelKey && dock.firstChild) return; panelKey = key;
  const ta = $('textarea', dock), sel = ta && document.activeElement === ta ? [ta.selectionStart, ta.selectionEnd] : null, top = dock.firstChild?.scrollTop || 0;
  $('.game').classList.toggle('sheet', shown);
  put(dock, shown ? h('section', { class: 'panel act', 'aria-label': 'Activity' }, h('button', { class: 'btn quiet small tuck', 'data-f': 'tuck', onclick: () => setShown(false) }, 'See village'), make(p)) : peek(p));
  dock.firstChild.scrollTop = top; if (sel) { const t = $('textarea', dock); if (t) { t.focus(); t.setSelectionRange(...sel); } } else if (focus) $(`[data-f="${focus}"]`, dock)?.focus({ preventScroll: true });
  place();
}
/** Keep the player's own avatar in the part of the village that is not covered. */
function place() {
  if (!V) return; const dock = $('.dock'), wide = innerWidth > innerHeight; V.close = small.matches;
  V.pan = !shown ? 0 : small.matches ? (wide ? dock.offsetWidth : 0) : innerWidth > 1000 ? 390 : 0;
  V.panY = small.matches && !(wide && shown) ? dock.offsetHeight : 0;
}
addEventListener('resize', () => { if (V && S && me) refresh(S); });
/** Lift the activity above the on-screen keyboard. */
const vv = window.visualViewport, fit = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop), st = document.documentElement.style; st.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); st.setProperty('--vvh', vv.height + 'px'); $('.game')?.classList.toggle('typing', kb > 80); };
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
const done = st => S.progress[st - 1]?.done.includes(me.id);
const head = st => [h('div', {}, h('h2', {}, MISSIONS[st].activity), h('p', { class: 'prac' }, `${MISSIONS[st].practice}: ${MISSIONS[st].commitment}`))];
const take = st => h('p', { class: 'take' }, MISSIONS[st].takeaway);

function lobbyPanel(p) { return [h('h2', {}, `Welcome, ${p.name}`), h('p', {}, 'Your facilitator will start the quest when everyone is ready. Until then, explore the plaza.'), h('ul', { style: 'margin:0;padding-left:20px' }, h('li', {}, `${small.matches ? 'Tap' : 'Click'} a colleague to see who they are.`), h('li', {}, small.matches ? 'Tap 👋 to wave, cheer or high-five.' : 'Use the buttons below to wave, cheer or high-five.')), h('p', { class: 'note' }, 'Leaders Growing Leaders. Serve by leading.')]; }
function travelPanel() {
  const st = S.stage, m = MISSIONS[st];
  return [h('h2', {}, `${m.icon} ${m.area} is open`), done(st) ? h('p', { class: 'ok' }, 'You have finished this one. Wander back whenever you like.') : h('p', {}, 'Follow the golden trail, or let your avatar find the way.'), h('button', { class: 'btn jade', 'data-f': 'go', onclick: () => V.goZone(st) }, 'Walk me there'), done(st) ? take(st) : null];
}
function valuesPanel(p) {
  const cur = draft.values ||= [...(p.values || [])], same = p.values && cur.length === 3 && cur.every(v => p.values.includes(v));
  const flip = v => { const i = cur.indexOf(v); if (i >= 0) cur.splice(i, 1); else if (cur.length < 3) cur.push(v); sfx('tap'); drawPanel(); };
  const others = S.people.filter(q => q.id !== me.id && q.values).map(q => [q, q.values.filter(v => p.values?.includes(v))]).sort((a, b) => b[1].length - a[1].length);
  return [head(1), h('p', { class: 'q' }, MISSIONS[1].question),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Values' }, VALUES.map(v => h('button', { class: 'chip', 'data-f': v, 'aria-pressed': String(cur.includes(v)), disabled: cur.length >= 3 && !cur.includes(v), onclick: () => flip(v) }, v))),
    h('div', { class: 'row between' }, h('span', { class: 'note', role: 'status' }, `${cur.length} of 3 chosen`), h('button', { class: 'btn jade', 'data-f': 'send', disabled: cur.length !== 3 || same, onclick: () => { act({ t: 'values', values: cur }); sfx('done'); } }, p.values ? 'Update my values' : 'Share my values')),
    p.values ? [h('p', { class: 'ok' }, 'Shared. You can change them until this mission ends.'), take(1),
      h('h3', {}, 'Compare with colleagues'), others.length ? h('div', { class: 'stack tight' }, others.map(([q, both]) => who(q, both.length ? 'You both chose ' + both.join(' and ') : 'A different set from yours. Ask why.'))) : h('p', { class: 'note' }, 'Colleagues appear here as they share. Click any avatar to see their values.')] : null];
}
let editing = false;
function visionPanel(p) {
  if (draft.aspiration == null) draft.aspiration = p.aspiration || '';
  const n = S.people.filter(q => q.aspiration).length, form = !p.aspiration || editing;
  const left = h('span', { class: 'note' }, `${LIMITS.aspiration - draft.aspiration.length} characters left`);
  return [head(2), h('label', { class: 'q', for: 'asp' }, MISSIONS[2].question),
    form ? [h('textarea', { class: 'field', id: 'asp', maxLength: LIMITS.aspiration, placeholder: 'Complete the sentence in your own words', value: draft.aspiration, oninput: e => { draft.aspiration = e.target.value; left.textContent = `${LIMITS.aspiration - e.target.value.length} characters left`; } }),
      h('div', { class: 'row between' }, left, h('button', { class: 'btn jade', 'data-f': 'send', onclick: () => { if (!draft.aspiration.trim()) return toast('Write a short aspiration first.', 'bad'); act({ t: 'aspiration', text: draft.aspiration }); editing = false; sfx('done'); panelKey = ''; } }, p.aspiration ? 'Update the wall' : 'Add to the vision wall')), aiNote()]
      : [h('p', { style: 'overflow-wrap:anywhere' }, `“…${p.aspiration}”`), h('p', { class: 'ok' }, 'Your aspiration is on the wall.'), h('button', { class: 'linkish', style: 'justify-self:start', onclick: () => { draft.aspiration = p.aspiration; editing = true; drawPanel(); } }, 'Edit mine'), take(2)],
    h('button', { class: 'btn quiet', onclick: showWall }, `Read the vision wall (${n})`)];
}
let ideaOpen = false;
const ideas = k => S.people.filter(q => q.path === k && q.suggestion);
const aiNote = () => S.ai ? h('p', { class: 'note' }, 'An AI tool will help summarise everyone\'s responses for our canvas. It receives the words only, not names.') : null;
function forestPanel(p) {
  const m = path && PATHS[path], mine = p.suggestion && p.path === path, form = m && (!mine || ideaOpen), total = S.people.filter(q => q.suggestion).length;
  let card = h('p', {}, 'Walk down the path that speaks to you, then add one suggestion there. Every path is a good one.');
  if (m) {
    draft.idea[path] ??= mine ? p.suggestion : '';
    const left = h('span', { class: 'note' }, `${LIMITS.suggestion - draft.idea[path].length} characters left`), here = path;
    card = h('div', { class: 'stack tight' }, h('div', { class: 'plank', style: `--p:${m.color}` }, h('b', {}, `${m.icon} ${m.name}`), h('span', {}, m.desc)),
      form ? [h('label', { class: 'q', for: 'idea' }, m.starter), h('textarea', { class: 'field', id: 'idea', maxLength: LIMITS.suggestion, placeholder: 'Complete the sentence in your own words', value: draft.idea[here], oninput: e => { draft.idea[here] = e.target.value; left.textContent = `${LIMITS.suggestion - e.target.value.length} characters left`; } }),
        p.suggestion && !mine ? h('p', { class: 'note' }, `This will replace your suggestion on ${PATHS[p.path].name}.`) : null,
        h('div', { class: 'row between' }, left, h('button', { class: 'btn jade', 'data-f': 'choose', onclick: () => { if (!draft.idea[here].trim()) return toast('Write a short suggestion first.', 'bad'); act({ t: 'path', path: here, text: draft.idea[here] }); ideaOpen = false; sfx('done'); } }, p.suggestion ? (mine ? 'Update my suggestion' : `Move to ${m.name}`) : 'Share my suggestion')), aiNote()]
        : [h('p', { style: 'overflow-wrap:anywhere' }, `“…${p.suggestion}”`), h('p', { class: 'ok' }, 'Your suggestion is shared.'), h('button', { class: 'linkish', style: 'justify-self:start', onclick: () => { draft.idea[here] = p.suggestion; ideaOpen = true; drawPanel(); } }, 'Edit mine')]);
  }
  const others = m ? ideas(path).filter(q => q.id !== me.id) : [];
  return [head(3), m && small.matches ? null : h('p', { class: 'q' }, MISSIONS[3].question), card,
    p.suggestion ? take(3) : null,
    others.length ? h('div', { class: 'stack tight', 'aria-live': 'polite' }, h('h3', {}, 'Also on this path'), others.map(q => h('div', { class: 'idea', style: `--p:${m.color}` }, '…' + q.suggestion, h('b', {}, q.name)))) : null,
    h('div', { class: 'stack tight' }, Object.entries(PATHS).map(([k, q]) => h('button', { class: 'pathbtn', 'data-f': k, style: `--p:${q.color}`, 'aria-current': String(p.path === k), onclick: () => { V.goPath(k); if (small.matches && path !== k) setShown(false); } }, h('span', { class: 'ic', 'aria-hidden': true }, q.icon), h('span', {}, h('b', {}, q.name), h('br'), h('small', {}, path === k ? 'You are here' : 'Walk there')), h('span', { class: 'num', 'aria-label': ideas(k).length + ' suggestions' }, ideas(k).length)))),
    h('button', { class: 'btn quiet', 'data-f': 'all', onclick: showIdeas }, `Read all suggestions (${total})`)];
}
const plankCard = (title, k) => h('div', { class: 'plank', style: `--p:${POWERS[k].color}` }, h('b', {}, `${POWERS[k].icon} ${title}`), h('span', {}, POWERS[k].msg));
function bridgePanel(p) {
  const k = me.plank, b = S.bridge, offer = q => h('button', { class: 'btn small', 'data-f': 'o' + q.id, 'aria-label': `Offer your plank to ${q.name}`, onclick: () => { act({ t: 'give', to: q.id }); sfx('plank'); } }, 'Offer');
  const meter = h('div', {}, h('div', { class: 'meter', role: 'img', 'aria-label': `${b.planks.length} of ${b.total} planks placed` }, Array.from({ length: b.total || 1 }, (_, i) => h('i', { style: b.planks[i] ? `background:${POWERS[b.planks[i]].color}` : '' }))), h('p', { class: 'note' }, b.complete ? 'The bridge is complete.' : `${b.planks.length} of ${b.total} planks placed`));
  if (!k.member) return [head(4), h('p', {}, b.complete ? 'The bridge was finished before you arrived. Cross it with your colleagues.' : 'You need at least one colleague here to exchange planks with.'), meter];
  return [head(4), meter,
    k.gaveTo ? h('p', { class: 'ok' }, `You lent your strength to ${person(k.gaveTo)?.name || 'a colleague'}.`) : [plankCard(`Your ${POWERS[p.power].short} plank`, p.power), h('p', { class: 'q' }, 'Offer it to a colleague'), h('p', { class: 'note' }, `${small.matches ? 'Tap' : 'Click'} someone with a golden ring, or choose from this list. You cannot use your own plank.`), h('div', { class: 'stack tight' }, k.eligible.map(id => person(id)).filter(Boolean).map(q => who(q, POWERS[q.power].name + (q.on ? '' : ', stepped away'), offer(q))))],
    k.from ? [plankCard(`From ${person(k.from)?.name || 'a colleague'}`, k.power), k.placed ? h('p', { class: 'ok' }, 'You placed it on the bridge.') : h('button', { class: 'btn jade', 'data-f': 'place', onclick: () => act({ t: 'place' }) }, 'Place it on the bridge')] : k.gaveTo ? h('p', {}, 'A colleague will lend you a plank soon. Say hello while you wait.') : null,
    done(4) ? take(4) : null];
}
function circlePanel() {
  const L = S.lanterns, d = me.duties[0], q = d && person(d.to);
  const prog = h('p', { class: 'note' }, L.complete ? 'Every lantern is lit.' : `${L.sent} of ${L.total} lanterns in the sky`);
  let form = null;
  if (q) {
    const ta = h('textarea', { class: 'field', id: 'lan', maxLength: LIMITS.lantern, value: draft.lantern[q.id] || '', placeholder: 'Write your own, or pick one below', oninput: e => { draft.lantern[q.id] = e.target.value; } });
    form = [d.cover ? h('p', { class: 'ok' }, `One more, please: ${q.name} is still waiting for a lantern.`) : null, h('div', { class: 'who' }, avatarCanvas(q.avatar, 2), h('div', {}, h('b', {}, q.name), h('small', {}, POWERS[q.power].name)), h('button', { class: 'btn quiet small', onclick: () => { V.goPerson(q.id); if (small.matches) setShown(false); } }, 'Find')),
      h('label', { class: 'q', for: 'lan' }, `Your message to ${q.name}`), ta,
      h('div', { class: 'stack tight' }, SUGGESTED.map(s => h('button', { class: 'chip', style: 'text-align:left', onclick: () => { ta.value = draft.lantern[q.id] = s; ta.focus(); } }, s))),
      h('button', { class: 'btn jade', 'data-f': 'send', onclick: () => { if (!ta.value.trim()) return toast('Write or choose a message first.', 'bad'); act({ t: 'lantern', to: q.id, text: ta.value }); } }, 'Light the lantern'), h('p', { class: 'note' }, `Only ${q.name} will be able to read this.`)];
  } else form = me.sent.length ? h('p', { class: 'ok' }, 'Your lantern is in the sky.') : h('p', {}, L.complete ? 'All the lanterns were lit before you arrived. Enjoy the view.' : 'You need at least one colleague here to send a lantern to.');
  return [head(5), prog, inbox(), form, me.sent.length && !d ? take(5) : null];
}
const inbox = () => me.inbox.map(m => m.read ? h('div', { class: 'mail' }, h('p', {}, m.text), h('small', {}, m.from && person(m.from) ? `From ${person(m.from).name}` : 'From a colleague')) : h('button', { class: 'btn', 'data-f': 'm' + m.id, onclick: () => { act({ t: 'read', id: m.id }); sfx('lantern'); } }, '🏮 Open the lantern you received'));
function revealPanel() { return [h('h2', {}, 'We made this together'), h('p', {}, 'Everyone is gathered for the group photo. Your facilitator can save it.'), canvasData?.synthesis?.drafting ? h('p', { class: 'ok', role: 'status' }, 'Our canvas is being put together. It will open in a moment.') : canvasData ? h('button', { class: 'btn jade', onclick: showCanvas }, 'See our Leadership Canvas') : null, inbox(), h('p', { class: 'take' }, 'Before we grow our student leaders, we begin by growing together as leaders.')]; }
function endPanel() { return [h('h2', {}, 'Thank you for playing'), h('p', {}, 'This quest has ended. The shared journey is just beginning.'), canvasData ? h('button', { class: 'btn jade', onclick: showCanvas }, 'See our Leadership Canvas') : null, inbox()]; }

/* ---------- profiles and windows ---------- */
function who(q, line, extra) { return h('div', { class: 'who' + (q.on ? '' : ' dim') }, avatarCanvas(q.avatar, 2), h('div', {}, h('button', { class: 'nm', onclick: () => showPerson(q.id) }, q.name), h('small', {}, line)), extra || h('span', { 'aria-hidden': true }, POWERS[q.power].icon)); }
function showPerson(id) {
  const q = person(id); if (!q) return; const p = POWERS[q.power], mine = self().values || [], self_ = id === me.id, can = S.stage === 4 && me.plank.eligible.includes(id), was = $('#card .card')?.dataset.id === id && document.activeElement?.dataset?.f;
  put($('#card'), h('section', { class: 'panel card', 'data-id': id, 'aria-label': `${q.name}'s profile` }, h('button', { class: 'linkish x', onclick: () => put($('#card')) }, 'Close'),
    h('div', { class: 'top' }, avatarCanvas(q.avatar, 3), h('div', {}, h('h2', {}, q.name), q.on ? null : h('small', { class: 'note' }, 'Not connected right now'))),
    h('p', {}, h('b', {}, `${p.icon} ${p.name}`), h('br'), p.desc),
    q.values ? h('div', { class: 'chips' }, q.values.map(v => h('span', { class: 'tag' + (!self_ && mine.includes(v) ? ' both' : '') }, v))) : S.stage >= 1 ? h('p', { class: 'note' }, 'No values shared yet.') : null,
    !self_ && q.values && q.values.some(v => mine.includes(v)) ? h('p', { class: 'note' }, 'Gold values are ones you share.') : null,
    can ? h('button', { class: 'btn', 'data-f': 'co', onclick: () => { act({ t: 'give', to: id }); sfx('plank'); } }, 'Offer my plank') : null,
    self_ ? null : h('div', { class: 'row' }, h('button', { class: 'btn quiet small', 'data-f': 'cw', onclick: () => act({ t: 'emote', k: 'wave', to: id }) }, '👋 Wave'), h('button', { class: 'btn quiet small', 'data-f': 'cf', onclick: () => act({ t: 'emote', k: 'five', to: id }) }, '✋ High-five'), h('button', { class: 'btn quiet small', onclick: () => { V.goPerson(id); if (small.matches) { put($('#card')); setShown(false); } } }, 'Walk over'))));
  if (was) $(`#card [data-f="${was}"]`)?.focus();
}
function modal(cls, label, ...kids) { const d = h('dialog', { class: cls, 'aria-label': label }, kids); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); return d; }
const closebar = (t, d) => h('div', { class: 'closebar' }, h('h2', {}, t), h('button', { class: 'btn small', onclick: e => e.target.closest('dialog').close() }, d || 'Back to the village'));
function showPeople() { modal('', 'People in this room', closebar('People in this room'), h('div', { class: 'stack tight', style: 'width:min(420px,78vw)' }, S.people.filter(p => !p.ex).map(q => h('div', { onclick: e => { if (e.target.closest('.nm')) $('dialog[open]')?.close(); } }, who(q, POWERS[q.power].name + (q.id === me.id ? ' (you)' : q.on ? '' : ', not connected')))))); }
function showMail() { const d = modal('', 'My lanterns', closebar('My lanterns')), body = h('div', { class: 'stack', style: 'width:min(460px,80vw)' }); const fill = () => put(body, me.inbox.length ? me.inbox.map(m => { if (!m.read) act({ t: 'read', id: m.id }); return h('div', { class: 'mail' }, h('p', {}, m.text), h('small', {}, `From ${person(m.from)?.name || 'a colleague'}`)); }) : h('p', {}, 'No lanterns yet.'), me.sent.map(m => h('p', { class: 'note', style: 'overflow-wrap:anywhere' }, `You wrote to ${person(m.to)?.name || 'a colleague'}: “${m.text}”`))); fill(); d.append(body); }
function showWall() { if ($('dialog.vision')) return; const d = modal('vision', 'Vision wall', closebar('I hope our Zhonghua student leaders will…'), h('div', { class: 'wall' })); fillWall(d); }
function fillWall(d) { const l = S.people.filter(p => p.aspiration); put($('.wall', d), l.length ? l.map((p, i) => h('div', { class: 'sticky', style: `--s:${STICKY[i % 5]}` }, h('span', {}, '…' + p.aspiration), h('b', {}, p.name))) : h('p', {}, 'The wall is waiting for its first note.')); }
function showIdeas() { if ($('dialog.ideas')) return; const d = modal('ideas', 'Suggestions from the three paths', closebar('Suggestions from the three paths'), h('div', { class: 'trio' })); fillIdeas(d); }
function fillIdeas(d) { put($('.trio', d), Object.entries(PATHS).map(([k, p]) => h('div', {}, h('h3', {}, `${p.icon} ${p.name}`), h('p', { class: 'note' }, p.starter), ideas(k).length ? ideas(k).map(q => h('div', { class: 'sticky', style: `--s:${p.color}66` }, h('span', {}, '…' + q.suggestion), h('b', {}, q.name))) : h('p', { class: 'note' }, 'No suggestions here yet.')))); }
async function showCanvas() { if (!canvasData || $('dialog.big')) return; const d = modal('big', 'Our Leadership Canvas', closebar('Our Leadership Canvas'), h('div', { class: 'body' })); await fillCanvas(d); }
async function fillCanvas(d) { const data = canvasData, c = await drawPoster(data, 1.4); if (data !== canvasData) return; c.className = 'poster'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Our Leadership Canvas poster'); put($('.body', d), c, originals(data)); }

/* ================= start ================= */
document.fonts.load('600 20px "Jersey 20"');
const saved = (() => { try { return JSON.parse(tab.get('zlq-tab')); } catch { return null; } })(), want = (qs.get('room') || '').replace(/\D/g, '').slice(0, 6);
if (saved?.token && (!want || want === saved.code)) play(saved.code, { t: 'resume', code: saved.code, token: saved.token });
else if (want.length === 6) { landing('', want); openRoom(want, $('#codeerr')); }
else landing('', want);
if (location.hash === '#test') window.__zlq = { get S() { return S; }, get me() { return me; }, get V() { return V; } };
