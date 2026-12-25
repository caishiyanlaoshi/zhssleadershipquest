// Facilitator dashboard.
import { TITLE, TAGLINE, POWERS, PATHS, MISSIONS, REVEAL, SYNTH, LIMITS } from '/shared/constants.js';
import { $, h, put, save, load, tab, prefs, setPref, sfx, toast, ask, copy, download } from './dom.js';
import { avatarCanvas } from './avatar.js';
import { Village } from './village.js';
import { Net } from './net.js';
import { drawPoster } from './poster.js';
import { drawPhoto } from './photo.js';
import { originals } from './originals.js';

const app = $('#app'), qs = new URLSearchParams(location.search);
let code, token, base = location.origin, net, S, V, canvasData, synth, view = 'auto', presenting = false, up = true;
const link = () => `${base}/?room=${code}`, STATUS = { waiting: 'Waiting', progress: 'In progress', completed: 'Completed', closed: 'Closed' };
const png = c => new Promise(ok => c.toBlob(ok, 'image/png'));
const stamp = () => new Date().toISOString().slice(0, 10);

/* ---------- opening a room ---------- */
function door(text = '', pin = false) {
  const p = h('input', { class: 'field', type: 'password', id: 'pin', autocomplete: 'off' }), err = h('p', { class: 'err', role: 'alert' }, text);
  put(app, h('main', { class: 'landing' }, h('form', { class: 'panel door', style: 'width:min(460px,92vw)', onsubmit: e => { e.preventDefault(); create(p.value, err); } }, h('h2', {}, 'Host a Quest'), pin ? h('div', {}, h('label', { class: 'lab', for: 'pin' }, 'Facilitator PIN'), p) : h('p', {}, 'This opens a fresh room with its own six-digit code.'), err, h('button', { class: 'btn' }, 'Create a new room'), h('a', { href: '/' }, 'Back to the start page'))));
}
async function create(pin, err) {
  const r = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }).catch(() => null), j = await r?.json().catch(() => null);
  if (!r?.ok) { const t = j?.error || 'We could not reach the server. Try again.'; return err ? (err.textContent = t) : door(t, r?.status === 403); }
  if (pin) tab.set('zlq-pin', pin);
  save('zlq-h-' + j.code, j.token); history.replaceState(null, '', '/host?room=' + j.code); location.search === '?room=' + j.code ? open(j.code, j.token) : location.reload();
}
function open(c, t) {
  code = c; token = t; document.title = `Room ${code}: facilitator`;
  fetch('/api/link').then(r => r.json()).then(j => { base = j.base; draw(); }).catch(() => {});
  net = new Net(() => ({ t: 'host', code, token }), {
    status: v => { up = v; const o = $('.offline'); if (o) o.hidden = v; },
    state: m => { const old = S; S = m; if (!V) build(); V.setState(S); if (old && S.people.length > old.people.length) sfx('join'); draw(); },
    pos: m => V?.positions(m.p), ev: e => { V?.event(e); if (['bridge', 'glow', 'reveal'].includes(e.k)) sfx('party'); else if (e.k === 'stage') sfx('open'); else if (e.k === 'plank') sfx('plank'); else if (e.k === 'lantern') sfx('lantern'); },
    canvas: m => { canvasData = m.canvas; draw(); const d = $('dialog.big'); if (d?.dataset.kind === 'poster') fillLook(d, 'poster'); }, synth: m => { synth = m; draw(); fillSummary(); }, export: m => save_(m.data), error: m => toast(m.text, 'bad'), denied: m => { S = null; door(m.text); },
  });
}
const send = m => { if (!net.send(m)) toast('Reconnecting. Try again in a moment.', 'bad'); };

/* ---------- controls ---------- */
const names = ids => ids.map(id => S.people.find(p => p.id === id)?.name).filter(Boolean);
async function next() {
  const st = S.stage, todo = names(S.progress[st - 1].todo);
  if (todo.length && !await ask(`Open ${MISSIONS[st + 1].area}?`, `${todo.length} ${todo.length === 1 ? 'person has' : 'people have'} not finished ${MISSIONS[st].area}: ${todo.slice(0, 6).join(', ')}${todo.length > 6 ? ' and others' : ''}. Their missing responses will simply be left out.`, 'Open it anyway', 'Keep waiting')) return;
  send({ t: 'next', from: st });
}
async function reveal() {
  const st = S.stage, todo = names(S.progress[st - 1].todo), skipped = 5 - st;
  if ((todo.length || skipped) && !await ask('Reveal the Leadership Canvas?', [skipped ? `${skipped} ${skipped === 1 ? 'mission has' : 'missions have'} not been opened.` : '', todo.length ? `${todo.length} ${todo.length === 1 ? 'person has' : 'people have'} not finished this one.` : '', 'The canvas will show only what people have shared so far. You cannot go back to the missions.'].filter(Boolean).join(' '), 'Reveal it now', 'Not yet')) return;
  send({ t: 'reveal' });
}
async function end() { if (await ask('End this quest?', S.status === 'completed' ? 'The room will close and its data will be cleared later. Download anything you want to keep first.' : 'The room will close now and nobody will be able to submit anything else. Shared responses so far will still be in the canvas.', 'End the quest')) send({ t: 'end' }); }
async function another() { if (await ask('Host another quest?', 'You will get a new, empty room with a new code. This room and its responses stay as they are.', 'Open a new room')) { const c = await fetch('/api/config').then(r => r.json()).catch(() => ({})); const pin = tab.get('zlq-pin') || ''; if (c.pin && !pin) { net.stop(); return door('', true); } create(pin); } }

/* ---------- downloads ---------- */
const busy = async (b, f) => { const t = b.textContent; b.disabled = true; b.textContent = 'Preparing…'; try { await f(); } catch (e) { console.error(e); toast('That download did not work. Please try again.', 'bad'); } b.disabled = false; b.textContent = t; };
const savePoster = e => busy(e.target, async () => download(await png(await drawPoster(canvasData, 2)), `Leadership Canvas ${stamp()}.png`));
const saveFull = e => busy(e.target, async () => download(await png(await drawPoster(canvasData, 1.6, { full: true })), `Leadership Canvas with responses ${stamp()}.png`));
const savePhoto = e => busy(e.target, async () => download(await png(await drawPhoto(S.people)), `Group photo ${stamp()}.png`));
const saveCopy = () => download(new Blob([JSON.stringify(canvasData, null, 2)], { type: 'application/json' }), `Leadership Canvas editable ${stamp()}.json`);
const editNow = () => { save('zlq-canvas', JSON.stringify(canvasData)); window.open('/canvas?from=quest', '_blank'); };
function save_(d) {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; // stops spreadsheet formulas hidden in names
  const rows = [['Name', 'Superpower', 'Value 1', 'Value 2', 'Value 3', 'I hope our Zhonghua student leaders will…', 'Path', 'Suggestion'], ...d.participants.map(p => [p.name, p.superpower, p.values[0], p.values[1], p.values[2], p.aspiration, p.path, p.suggestion])];
  download(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }), `Quest responses ${stamp()}.csv`);
}
async function look(kind) { const t = kind === 'photo' ? 'Our group photo' : 'Our Leadership Canvas', d = h('dialog', { class: 'big', 'data-kind': kind, 'aria-label': t }, h('div', { class: 'closebar' }, h('h2', {}, t), h('button', { class: 'btn small', onclick: () => d.close() }, 'Back to the dashboard')), h('div', { class: 'body' })); d.addEventListener('close', () => d.remove()); await fillLook(d, kind); document.body.append(d); d.showModal(); }
async function fillLook(d, kind) { const data = canvasData, c = kind === 'photo' ? await drawPhoto(S.people) : await drawPoster(data, 1.4); if (kind !== 'photo' && data !== canvasData) return; c.className = 'poster'; put($('.body', d), c, kind === 'photo' ? null : originals(data)); }

/* ---------- collective statements ---------- */
const PARTS = { vision: ['vision'], paths: Object.keys(PATHS) };
const answers = k => k === 'vision' ? S.people.filter(p => p.aspiration).map(p => [p.name, p.aspiration]) : S.people.filter(p => p.path === k && p.suggestion).map(p => [p.name, p.suggestion]);
const starter = k => k === 'vision' ? MISSIONS[2].question : PATHS[k].starter;
function summaryLine() {
  if (Object.values(synth.status).includes('busy')) return 'AI is drafting a summary of the responses.';
  if (Object.entries(synth.status).some(([k, v]) => v === 'failed' && !PARTS[k].some(q => synth.text[q]))) return 'The AI draft did not work. Try again or write it yourself. Otherwise the canvas shows the original responses.';
  return SYNTH.some(k => synth.text[k]) ? (S.ai ? 'Ready. Check it before you reveal the canvas.' : 'The final canvas will show your shared statements, and collate the responses for the rest.') : 'The final canvas will collate everyone\'s responses.';
}
function forAssistant() { // no names, so it can be pasted into an approved AI assistant
  return `Below are responses from a team of teachers. Using only ideas found in them, write in plain, warm British English:\n1. Our Aspirations: one sentence of up to 35 words beginning "We aspire to".\n2. For each pathway with suggestions: one sentence of up to 20 words beginning with a verb, as a possible direction.\n\n${SYNTH.filter(k => answers(k).length).map(k => `${k === 'vision' ? 'OUR ASPIRATIONS' : PATHS[k].name.toUpperCase()} (${starter(k)})\n${answers(k).map(([, t]) => '- ' + t).join('\n')}`).join('\n\n')}`;
}
function showSummary() {
  if ($('dialog.sum')) return; const keys = SYNTH.filter(k => answers(k).length && (k === 'vision' ? synth.ready.vision : synth.ready.paths));
  if (!keys.length) return toast('There are no responses to summarise.');
  const field = k => h('div', { class: 'stack tight' }, h('label', { class: 'lab', for: 's-' + k, style: 'margin:0' }, k === 'vision' ? '⛰️ Our Aspirations' : `${PATHS[k].icon} ${PATHS[k].name}`), h('textarea', { class: 'field', id: 's-' + k, maxLength: LIMITS.synth, value: synth.text[k] || '', 'data-was': synth.text[k] || '', placeholder: 'Leave empty to collate everyone\'s responses' }), h('details', {}, h('summary', {}, `Read the ${answers(k).length} original ${answers(k).length === 1 ? 'response' : 'responses'}`), answers(k).map(([n, t]) => h('p', {}, '…' + t, ' ', h('b', {}, n)))));
  const redraft = part => S.ai && keys.some(k => PARTS[part].includes(k)) ? h('button', { class: 'btn quiet small', 'data-part': part, onclick: async () => { if (PARTS[part].some(k => $('#s-' + k)?.value.trim()) && !await ask('Draft this again?', 'The new AI draft will replace the text in this section.', 'Draft again')) return; PARTS[part].forEach(k => { const t = $('#s-' + k); if (t) t.dataset.was = t.value; }); send({ t: 'draft', part }); } }, part === 'vision' ? 'Draft the aspirations again' : 'Draft the possibilities again') : null;
  const d = h('dialog', { class: 'sum', 'aria-label': 'Shared statements for the canvas' }, h('div', { class: 'closebar' }, h('h2', {}, S.ai ? 'Canvas summary' : 'Shared statements'), h('button', { class: 'btn quiet small', onclick: () => d.close() }, 'Close')),
    h('div', { class: 'stack' }, h('p', {}, S.ai ? 'AI drafts these from the responses. Check that they are fair to what people wrote, and edit anything.' : 'Each section will collate everyone\'s responses. If you would rather show one shared statement for a section, type it here.'), h('p', { class: 'note stat', role: 'status' }), keys.map(field),
      h('div', { class: 'row' }, h('button', { class: 'btn jade', onclick: () => { send({ t: 'synth', text: Object.fromEntries(keys.map(k => [k, $('#s-' + k).value])) }); toast('Summary saved to the canvas'); d.close(); } }, 'Save to the canvas'), redraft('vision'), redraft('paths'), S.ai ? null : h('button', { class: 'btn quiet small', onclick: () => copy(forAssistant(), 'Copied, without names') }, 'Copy responses without names'))));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); fillSummary();
}
/** New drafts flow into the open window, but never over text being edited. */
function fillSummary() {
  const d = $('dialog.sum'); if (!d) return; $('.stat', d).textContent = summaryLine();
  for (const t of d.querySelectorAll('textarea')) { const v = synth.text[t.id.slice(2)] || ''; if (t.value === t.dataset.was && v !== t.dataset.was) { t.value = v; t.dataset.was = v; } }
  for (const b of d.querySelectorAll('[data-part]')) b.disabled = synth.status[b.dataset.part] === 'busy';
}

/* ---------- layout ---------- */
function build() {
  const v = h('div', { class: 'v' }, h('canvas', { role: 'img', 'aria-label': 'Live view of the village' }));
  put(app, h('div', { class: 'dash' }, h('header', { class: 'bar' }), h('div', { class: 'cols' }, h('main', { class: 'main' }, h('div', { id: 'now' }), h('div', { class: 'live' }, v, h('div', { class: 'ov' }))), h('aside', { class: 'side' }))), h('div', { class: 'offline', role: 'alert', hidden: up }, 'Connection lost. Reconnecting; nothing is lost.'), h('div', { id: 'present' }));
  V = new Village($('canvas', v), { spectator: true });
}
function primary() {
  const st = S.stage;
  if (S.status === 'waiting') return h('button', { class: 'btn jade', 'data-f': 'main', disabled: !S.people.length, onclick: () => send({ t: 'start' }) }, 'Start Quest');
  if (S.status === 'progress') return st < 5 ? h('button', { class: 'btn jade', 'data-f': 'main', onclick: next }, `Open Next Mission: ${MISSIONS[st + 1].area}`) : h('button', { class: 'btn jade', 'data-f': 'main', onclick: reveal }, 'Reveal Leadership Canvas');
  return null;
}
function collective() {
  const st = S.stage, ppl = S.people;
  if (st === 1) { const n = {}; ppl.forEach(p => p.values?.forEach(v => { n[v] = (n[v] || 0) + 1; })); const l = Object.entries(n).sort((a, b) => b[1] - a[1]), m = l[0]?.[1] || 1; return l.length ? h('div', { class: 'bars' }, l.map(([v, c]) => h('div', { class: 'barv', style: `--w:${c / m * 100}%` }, h('span', {}, v), h('b', {}, c)))) : h('p', { class: 'note' }, 'Values will tally here as people share them.'); }
  if (st === 2) { const l = ppl.filter(p => p.aspiration); return l.length ? h('div', { class: 'stack tight', style: 'max-height:170px;overflow:auto' }, l.map(p => h('p', { style: 'overflow-wrap:anywhere' }, h('b', {}, p.name + ': '), '…' + p.aspiration))) : h('p', { class: 'note' }, 'Aspirations will appear here and on the vision wall.'); }
  if (st === 3) return h('div', { class: 'trio', style: 'width:auto;margin:0;max-height:210px;overflow:auto' }, Object.entries(PATHS).map(([k, p]) => { const l = ppl.filter(q => q.path === k && q.suggestion); return h('div', { style: 'gap:7px' }, h('h3', {}, `${p.icon} ${p.name}: ${l.length}`), l.length ? l.map(q => h('div', { class: 'idea', style: `--p:${p.color}` }, '…' + q.suggestion, h('b', {}, q.name))) : h('p', { class: 'note' }, 'No suggestions yet.')); }));
  if (st === 4) { const b = S.bridge; return h('div', {}, h('div', { class: 'meter', style: 'height:26px' }, Array.from({ length: b.total || 1 }, (_, i) => h('i', { style: b.planks[i] ? `background:${POWERS[b.planks[i]].color}` : '' }))), h('p', {}, b.complete ? 'The bridge is complete, and everyone can cross.' : b.total ? `${b.planks.length} of ${b.total} planks are on the bridge.` : 'This mission needs at least two connected people.')); }
  if (st === 5) { const l = S.lanterns; return h('p', {}, l.complete ? 'Every lantern is lit.' : l.total ? `${l.sent} of ${l.total} lanterns are in the sky. Messages stay private, so you will not see them here.` : 'This mission needs at least two connected people.'); }
}
function draw() {
  if (!S || !V) return; const st = S.stage, M = MISSIONS[st], focus = document.activeElement?.dataset?.f, on = S.people.filter(p => p.on).length, finished = ['completed', 'closed'].includes(S.status);
  put($('.bar'), h('h1', {}, TITLE), h('span', { class: 'sp' }), h('span', { class: 'state' }, STATUS[S.status]), h('span', {}, 'Room'), h('span', { class: 'code' }, code), h('button', { class: 'btn small', 'data-f': 'present', onclick: () => { presenting = true; draw(); document.documentElement.requestFullscreen?.().catch(() => {}); } }, 'Project to screen'), h('button', { class: 'btn quiet small', 'data-f': 'mute', 'aria-pressed': String(!prefs.mute), onclick: () => { setPref('mute', !prefs.mute); draw(); } }, prefs.mute ? 'Sound off' : 'Sound on'));
  const pr = M && S.progress[st - 1];
  put($('#now'),
    st === 0 && S.status === 'waiting' ? h('section', { class: 'panel lobby' }, h('img', { src: `/api/qr/${code}.svg`, alt: 'QR code to join this room' }), h('div', { class: 'stack' }, h('div', {}, h('p', {}, 'Room code'), h('div', { class: 'bigcode' }, code)), h('div', { class: 'row' }, h('span', { style: 'overflow-wrap:anywhere' }, link()), h('button', { class: 'btn quiet small', 'data-f': 'copy', onclick: () => copy(link(), 'Joining link copied') }, 'Copy link')), h('div', { class: 'row' }, primary(), h('span', { role: 'status' }, on ? `${on} ${on === 1 ? 'person is' : 'people are'} in the plaza.` : 'Waiting for the first person to join.'))))
    : finished ? h('section', { class: 'panel mission' }, h('div', {}, h('h2', {}, S.status === 'closed' ? 'This quest has ended' : 'The Leadership Canvas is ready'), h('p', { class: 'note' }, 'Room data is temporary. Download what your committee wants to keep.')),
      h('div', { class: 'row' }, h('button', { class: 'btn jade', 'data-f': 'v1', onclick: () => look('poster') }, 'Show the canvas'), h('button', { class: 'btn jade', 'data-f': 'v2', onclick: () => look('photo') }, 'Show the group photo'), h('button', { class: 'btn', 'data-f': 'v3', onclick: showSummary }, synth?.status && Object.values(synth.status).includes('busy') ? 'AI summary: drafting…' : S.ai ? 'Edit the summary' : 'Add a shared statement')),
      h('div', { class: 'row' }, h('button', { class: 'btn small', 'data-f': 'd1', onclick: savePoster }, 'Download canvas (PNG)'), h('button', { class: 'btn small', 'data-f': 'd6', onclick: saveFull }, 'Canvas with all responses'), h('button', { class: 'btn small', 'data-f': 'd2', onclick: savePhoto }, 'Download group photo'), h('button', { class: 'btn small', 'data-f': 'd3', onclick: () => send({ t: 'export' }) }, 'Export responses (CSV)'), h('button', { class: 'btn small', 'data-f': 'd4', onclick: saveCopy }, 'Save editable copy'), h('button', { class: 'btn quiet small', 'data-f': 'd5', onclick: editNow }, 'Edit the canvas now')))
    : h('section', { class: 'panel mission' }, h('div', { class: 'hd' }, h('div', {}, h('h2', {}, `${M.icon} ${M.area}`), h('p', {}, h('b', {}, `${M.practice}: ${M.commitment}. `), M.question)), h('div', { class: 'count' }, `${pr.done.length} of ${pr.done.length + pr.todo.length}`, h('small', {}, `finished, ${pr.todo.length} to go`))),
      collective(), pr.todo.length ? h('p', {}, h('b', {}, 'Not finished: '), names(pr.todo).join(', ')) : pr.done.length ? h('p', { class: 'take' }, M.takeaway) : null,
      h('div', { class: 'row' }, primary(), h('button', { class: 'btn quiet', 'data-f': 'bring', onclick: () => send({ t: 'bring' }) }, 'Bring Everyone to Current Mission'))));
  put($('.live .ov'), [['auto', 'Current area'], ['all', 'Whole village']].map(([k, t]) => h('button', { class: 'btn small ' + (view === k ? '' : 'quiet'), 'data-f': 'view' + k, 'aria-pressed': String(view === k), onclick: () => { view = V.view = k; draw(); } }, t)));
  const side = $('.side'), top = side.scrollTop;
  put(side, h('section', { class: 'stack tight' }, h('h3', {}, 'Missions'), h('div', { class: 'mlist' }, [1, 2, 3, 4, 5].map(i => { const q = S.progress[i - 1], all = q && q.todo.length === 0 && q.done.length; return h('div', { class: 'mi ' + (i === st ? 'now' : i > st ? 'lock' : '') }, h('span', { 'aria-hidden': true }, i <= st ? MISSIONS[i].icon : '🔒'), h('div', {}, h('b', {}, MISSIONS[i].area), h('small', {}, i > st ? 'Locked' : i === st && S.status === 'progress' ? (all ? 'Open, everyone finished' : 'Open now') : all ? 'Everyone finished' : `Closed, ${q.todo.length} incomplete`)), q ? h('span', {}, `${q.done.length}/${q.done.length + q.todo.length}`) : null); })),
      S.status === 'progress' || S.status === 'waiting' ? h('label', { class: 'row', style: 'gap:8px;flex-wrap:nowrap' }, h('input', { type: 'checkbox', 'data-f': 'auto', checked: S.autoBring, onchange: e => send({ t: 'autoBring', on: e.target.checked }) }), 'Bring everyone along each time I open a mission') : null),
    synth && (synth.ready.vision || synth.ready.paths) && !finished ? h('section', { class: 'stack tight' }, h('h3', {}, 'Final canvas'), h('p', { class: 'note', role: 'status' }, summaryLine()), h('button', { class: 'btn small', style: 'justify-self:start', 'data-f': 'sum', onclick: showSummary }, S.ai ? 'Review and edit' : 'Add a shared statement (optional)')) : null,
    h('section', { class: 'stack tight' }, h('h3', {}, `Participants (${on} connected, ${S.people.length} joined)`), S.people.length ? S.people.map(p => { const did = M && pr.done.includes(p.id), need = M && pr.todo.includes(p.id); return h('div', { class: 'who' + (p.ex ? ' dim' : '') }, avatarCanvas(p.avatar, 2), h('div', {}, h('b', {}, `${POWERS[p.power].icon} ${p.name}`), h('small', {}, h('span', { class: 'dot ' + (p.on ? '' : p.away ? 'away' : 'off') }), p.ex ? 'Set aside' : p.on ? (did ? 'Finished' : need ? 'Working on it' : 'Connected') : p.away ? 'Disconnected, not holding anyone up' : 'Reconnecting')), st === 0 ? h('button', { class: 'btn quiet small', 'data-f': 'r' + p.id, onclick: async () => { if (await ask(`Remove ${p.name}?`, 'They can join again with the room code.', 'Remove')) send({ t: 'remove', id: p.id }); } }, 'Remove') : S.status === 'progress' ? h('button', { class: 'btn quiet small', 'data-f': 'x' + p.id, title: p.ex ? 'Count this person again' : 'Stop waiting for this person', onclick: () => send({ t: 'exclude', id: p.id, on: !p.ex }) }, p.ex ? 'Bring back' : 'Set aside') : null); }) : h('p', { class: 'note' }, 'Nobody has joined yet.')),
    h('section', { class: 'stack tight' }, h('h3', {}, 'Room'), h('div', { class: 'row' }, h('button', { class: 'btn quiet small', 'data-f': 'join', onclick: () => window.open(`/?room=${code}`, '_blank') }, 'Join as a participant'), h('button', { class: 'btn quiet small', 'data-f': 'share', title: 'Open this dashboard on another computer', onclick: async () => { if (await ask('Copy the facilitator link?', 'Anyone with this link can control the room. Use it only for your own second screen or a co-facilitator.', 'Copy it')) copy(`${base}/host?room=${code}#k=${token}`, 'Facilitator link copied'); } }, 'Copy facilitator link'), S.status === 'progress' && st < 5 ? h('button', { class: 'btn quiet small', 'data-f': 'early', onclick: reveal }, 'Reveal Leadership Canvas') : null, S.status !== 'closed' ? h('button', { class: 'btn quiet small', 'data-f': 'end', onclick: end }, 'End Quest') : null, h('button', { class: 'btn small', 'data-f': 'new', onclick: another }, 'Host Another Quest'))));
  side.scrollTop = top; present(pr, on);
  if (focus) (presenting ? $(`#present [data-f="${focus}"]`) : $(`[data-f="${focus}"]`))?.focus({ preventScroll: true });
}
function present(pr, on) {
  const box = $('#present'), v = V.el.parentElement; const st = S.stage, M = MISSIONS[st];
  $('.dash').inert = presenting;
  V.padLeft = presenting && st === 0 ? Math.min(660, innerWidth * .42) : 0;
  if (!presenting) { if (box.firstChild) { $('.live').prepend(v); put(box); V.ro.disconnect(); V.ro.observe(v); V.resize(); } return; }
  if (!box.firstChild) { put(box, h('div', { class: 'present' }, h('div', { class: 'top' }), h('div', { class: 'stagebox' }, h('div', { class: 'j' })))); $('.stagebox', box).prepend(v); v.style.cssText = 'position:absolute;inset:0'; V.ro.disconnect(); V.ro.observe(v); V.resize(); }
  put($('.top', box), h('div', {}, h('h2', {}, M ? `${M.icon} ${M.area}` : st === REVEAL ? 'Our Leadership Canvas' : TITLE), h('p', {}, M ? (pr.todo.length === 0 && pr.done.length ? M.takeaway : M.question) : TAGLINE)), h('span', { style: 'flex:1' }), M ? h('div', { class: 'count' }, `${pr.done.length} of ${pr.done.length + pr.todo.length}`, h('small', {}, 'finished')) : null, primary(), finishedBtn(), h('button', { class: 'btn quiet small', 'data-f': 'exit', onclick: () => { presenting = false; if (document.fullscreenElement) document.exitFullscreen(); draw(); } }, 'Exit'));
  put($('.j', box), st === 0 ? h('div', { class: 'panel join' }, h('img', { src: `/api/qr/${code}.svg`, alt: 'QR code to join' }), h('div', {}, h('p', { style: 'font-size:22px;overflow-wrap:anywhere;max-width:460px' }, 'Join at ', h('b', {}, base.replace(/^https?:\/\//, ''))), h('div', { class: 'bigcode' }, code), h('p', { style: 'font-size:22px' }, `${on} ${on === 1 ? 'person' : 'people'} in the plaza`))) : null);
}
const finishedBtn = () => S.status === 'completed' ? h('button', { class: 'btn', 'data-f': 'pshow', onclick: () => look('poster') }, 'Show the canvas') : null;
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && presenting) { presenting = false; draw(); } });

/* ---------- start ---------- */
document.fonts.load('600 20px "Jersey 20"');
const want = (qs.get('room') || '').replace(/\D/g, ''), key = new URLSearchParams(location.hash.slice(1)).get('k');
if (want && key) { save('zlq-h-' + want, key); history.replaceState(null, '', '/host?room=' + want); }
if (want && load('zlq-h-' + want)) open(want, load('zlq-h-' + want));
else if (want) door('This browser is not the facilitator for that room. Use the facilitator link, or create a new room.');
else fetch('/api/config').then(r => r.json()).then(c => c.pin ? door('', true) : qs.get('new') ? create('') : door()).catch(() => door('We could not reach the server. Try again.'));
