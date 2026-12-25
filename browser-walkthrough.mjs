// Plays a whole quest in real browsers: one facilitator and five participants in separate sessions.
// Needs a running server and Playwright (npm i -D playwright). Usage: node test/browser-walkthrough.mjs http://localhost:3000 ./shots
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
const base = process.argv[2] || 'http://localhost:3000', out = process.argv[3] || './shots'; mkdirSync(out, { recursive: true });
const b = await chromium.launch(), errors = [], ok = m => console.log('ok  ' + m);
const open = async (w = 1366, h = 768) => { const c = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true }); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/WebSocket|ERR_|status of 4/.test(m.text()) && errors.push(m.text())); return p; };
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const T = 15000;

const host = await open(); await host.goto(base); await shot(host, '01-landing');
await host.getByRole('link', { name: 'Host a new room' }).click(); await host.locator('.bigcode').waitFor({ timeout: T });
const code = (await host.locator('.bigcode').innerText()).trim(); assert.match(code, /^\d{6}$/); ok('room ' + code);

const bad = await open(800, 600); await bad.goto(base); await bad.getByLabel(/Room code/).fill(code === '123456' ? '123457' : '123456'); await bad.getByRole('button', { name: 'Join this room' }).click(); await bad.getByText(/could not find a room/).waitFor({ timeout: T }); await bad.context().close(); ok('wrong code explained');

const who = [['Mdm Lim', 'The Nurturer'], ['Mr Rajan', 'The Strategist'], ['Ms Siti Aminah', 'The Connector'], ['Mr Tan Wei Ming', 'The Connector'], ['Ms Grace Ong', 'The Doer']], ps = [];
for (const [i, [name, power]] of who.entries()) {
  const p = await open(i ? 1100 : 1366, i ? 640 : 768); p.name = name; ps.push(p);
  if (i % 2) await p.goto(`${base}/?room=${code}#test`); else { await p.goto(base + '/#test'); await p.getByLabel(/Room code/).fill(code); await p.getByRole('button', { name: 'Join this room' }).click(); }
  await p.getByLabel('Your name').fill(name); await p.getByRole('button', { name: power }).click(); if (!i) await shot(p, '02-avatar'); await p.getByRole('button', { name: 'Enter the village' }).click(); await p.locator('.act').waitFor({ timeout: T });
}
await host.getByText('5 people are in the plaza.').waitFor({ timeout: T }); ok('five participants joined by code and by link');
const Z = (p, f) => p.evaluate(f);
const before = await Z(ps[1], () => { const z = window.__zlq, q = z.S.people.find(p => p.name === 'Mdm Lim'); return z.V.people.get(q.id).x; });
await ps[0].locator('.view canvas').focus(); await ps[0].keyboard.down('d'); await ps[0].waitForTimeout(700); await ps[0].keyboard.up('d'); await ps[0].waitForTimeout(500);
const after = await Z(ps[1], () => { const z = window.__zlq, q = z.S.people.find(p => p.name === 'Mdm Lim'); return z.V.people.get(q.id).x; }); assert.ok(after - before > 30, `moved ${after - before}`); ok('WASD movement seen on another device');
await ps[0].getByRole('button', { name: 'Cheer' }).click(); await ps[1].getByRole('button', { name: 'Wave' }).first().click(); await ps[0].waitForTimeout(350); await shot(ps[0], '03-lobby'); await shot(host, '04-host-lobby');
await host.getByRole('button', { name: 'Project to screen' }).click(); await host.waitForTimeout(900); await shot(host, '05-projector-lobby'); await host.getByRole('button', { name: 'Exit' }).click();

const each = f => Promise.all(ps.map(f)), walk = () => each(async p => { await p.getByRole('button', { name: 'Walk me there' }).click(); });
await host.getByRole('button', { name: 'Start Quest' }).click(); await ps[0].getByRole('button', { name: 'Walk me there' }).waitFor({ timeout: T }); await ps[0].waitForTimeout(900); await shot(ps[0], '06-mission-open');
await walk();
const vals = [['Integrity', 'Care', 'Growth'], ['Trust', 'Care', 'Service'], ['Empathy', 'Care', 'Trust'], ['Trust', 'Growth', 'Courage'], ['Teamwork', 'Care', 'Respect']];
await each(async (p, i) => { for (const v of vals[i]) await p.getByRole('button', { name: v, exact: true }).click({ timeout: T }); await p.getByRole('button', { name: 'Share my values' }).click(); await p.getByText(/Shared. You can change/).waitFor({ timeout: T }); });
await ps[0].waitForTimeout(1200); await ps[0].locator('.act .nm').first().click(); await shot(ps[0], '07-hall-of-mirrors'); await shot(host, '08-host-values'); ok('values shared by all five at once');

await host.getByRole('button', { name: /Open Next Mission/ }).click(); await ps[0].getByRole('button', { name: 'Walk me there' }).waitFor({ timeout: T }); await walk();
const asp = ['lead with empathy and stand up for one another', 'see leadership as service, not status', 'have the courage to try, fail and try again, knowing we are right behind them', 'discover strengths they never knew they had', 'leave the school kinder than they found it'];
await each(async (p, i) => { const t = p.getByRole('textbox', { name: /I hope our Zhonghua/ }); await t.waitFor({ timeout: T }); const x = await Z(p, () => window.__zlq.V.people.get(window.__zlq.me.id).x); await p.waitForTimeout(300); await t.pressSequentially(asp[i], { delay: 4 }); assert.equal(await t.inputValue(), asp[i], 'typing is not interrupted by colleagues'); await p.getByRole('button', { name: 'Add to the vision wall' }).click(); await p.getByText('Your aspiration is on the wall.').waitFor({ timeout: T }); });
await ps[0].waitForTimeout(1500); await shot(ps[0], '09-vision-summit'); await ps[0].getByRole('button', { name: /Read the vision wall/ }).click(); await ps[0].getByText(asp[4]).waitFor(); await shot(ps[0], '10-vision-wall'); await ps[0].getByRole('button', { name: 'Back to the village' }).click(); ok('five aspirations typed at the same time');

await host.getByRole('button', { name: /Open Next Mission/ }).click(); await ps[0].getByRole('button', { name: 'Walk me there' }).waitFor({ timeout: T }); await walk();
const paths = ['Experiment', 'Rethink', 'Enhance', 'Experiment', 'Enhance'], idea = ['let student leaders run the CCA briefings', 'that leaders need a title before they can lead', 'set aside ten minutes to reflect after every event', 'hand each new leader one small project in their first month', 'pair seniors with juniors as mentors'];
await each(async (p, i) => { await p.locator('.pathbtn', { hasText: paths[i] }).click({ timeout: T }); const t = p.getByRole('textbox', { name: /^One / }); await t.waitFor({ timeout: T }); await t.pressSequentially(idea[i], { delay: 4 }); assert.equal(await t.inputValue(), idea[i]); if (i === 2) await shot(p, '11a-forest-writing'); await p.getByRole('button', { name: 'Share my suggestion' }).click(); await p.getByText('Your suggestion is shared.').waitFor({ timeout: T }); });
await ps[0].getByText(idea[3]).waitFor({ timeout: T }); await ps[0].getByRole('button', { name: 'Read all suggestions (5)' }).click(); await ps[0].getByText(idea[4]).waitFor({ timeout: T }); await shot(ps[0], '11b-suggestions'); await ps[0].getByRole('button', { name: 'Back to the village' }).click();
await ps[0].waitForTimeout(700); await shot(ps[0], '11-forest'); await shot(host, '12-host-forest'); ok('suggestions added on three paths and read by colleagues in real time');

await host.getByRole('button', { name: /Open Next Mission/ }).click(); await ps[0].getByRole('button', { name: 'Walk me there' }).waitFor({ timeout: T }); await host.getByRole('button', { name: 'Bring Everyone to Current Mission' }).click();
await ps[0].locator('.act .who button', { hasText: 'Offer' }).first().waitFor({ timeout: T }); await ps[0].waitForTimeout(900); await shot(ps[0], '13-bridge-offer');
for (const p of ps) { await p.locator('.act .who button', { hasText: 'Offer' }).first().click({ timeout: T }); await p.getByText(/You lent your strength/).waitFor({ timeout: T }); }
for (const [i, p] of ps.entries()) { await p.getByRole('button', { name: 'Place it on the bridge' }).click({ timeout: T }); if (i === 2) { await ps[0].waitForTimeout(300); await shot(ps[0], '14-bridge-building'); } }
await ps[0].getByText('The bridge is complete.').first().waitFor({ timeout: T }); await ps[0].waitForTimeout(900); await shot(ps[0], '15-bridge-complete'); await shot(host, '16-host-bridge'); ok('bridge finished with five people, two sharing a superpower');

// one participant drops out, then the rest carry on
const token = await Z(ps[4], () => sessionStorage.getItem('zlq-tab')); const keep = ps[4].context();
await host.getByRole('button', { name: /Open Next Mission/ }).click(); await ps[0].getByRole('button', { name: 'Walk me there' }).waitFor({ timeout: T }); await walk(); await ps[0].getByRole('textbox', { name: /Your message to/ }).waitFor({ timeout: T });
await ps[4].reload(); await ps[4].locator('.act').waitFor({ timeout: T }); assert.equal(await Z(ps[4], () => sessionStorage.getItem('zlq-tab')), token); assert.match(await host.locator('.side').innerText(), /5 connected, 5 joined/); ok('refresh keeps the same avatar');
await ps[4].goto('about:blank'); await host.getByText('Disconnected, not holding anyone up').waitFor({ timeout: 45000 }); await ps[0].waitForTimeout(800); await shot(ps[0], '17-circle-write');
for (const [i, p] of ps.slice(0, 4).entries()) { if (i) await p.locator('.act .chip').nth(i).click({ timeout: T }); else await p.getByRole('textbox', { name: /Your message to/ }).fill('Your calm carried us through last term. So glad you are here.'); await p.getByRole('button', { name: 'Light the lantern' }).click(); await p.getByText('Your lantern is in the sky.').waitFor({ timeout: T }); }
await ps[0].getByRole('button', { name: /Open the lantern you received/ }).click({ timeout: T }); await ps[0].waitForTimeout(3600); await shot(ps[0], '18-circle-lit'); await shot(host, '19-host-circle'); ok('four present participants each sent and received; dropout did not block');
await ps[4].goto(`${base}/?room=${code}#test`); await ps[4].locator('.act, .door').first().waitFor({ timeout: T }); if (await ps[4].getByRole('button', { name: /Continue as/ }).count()) await ps[4].getByRole('button', { name: /Continue as/ }).click(); await ps[4].locator('.act').waitFor({ timeout: T }); await host.getByText(/5 connected, 5 joined/).waitFor({ timeout: T }); ok('dropped participant returned to the same avatar');

const ai = await Z(ps[0], () => window.__zlq.S.ai), words = 'We aspire to grow brave, kind leaders. (Edited by the facilitator)';
if (ai) await host.getByText('Ready. Check it before you reveal the canvas.').waitFor({ timeout: 60000 });
if (!ai) { await host.getByText("The final canvas will collate everyone's responses.").waitFor({ timeout: T }); await shot(host, '19b-final-canvas'); }
await host.getByRole('button', { name: ai ? 'Review and edit' : 'Add a shared statement (optional)' }).click(); await host.waitForTimeout(200); await shot(host, '19a-summary'); if (ai) assert.match(await host.locator('#s-vision').inputValue(), /^We aspire/);
await host.locator('#s-vision').fill(words); await host.getByRole('button', { name: 'Save to the canvas' }).click(); ok(ai ? 'AI draft reviewed and edited' : 'summary written by hand');
await host.getByRole('button', { name: 'Reveal Leadership Canvas' }).first().click(); await ps[0].locator('dialog.big canvas').waitFor({ timeout: 25000 }); await ps[0].locator('.orig').getByText(idea[1]).waitFor(); await ps[0].locator('.orig').getByText(asp[2]).waitFor(); await shot(ps[0], '21-canvas-participant'); await ps[0].getByRole('button', { name: 'Back to the village' }).click(); await ps[0].waitForTimeout(500); await shot(ps[0], '20-gathered'); await shot(host, '22-host-finished');
const dl = async (name, file) => { const [d] = await Promise.all([host.waitForEvent('download', { timeout: 30000 }), host.getByRole('button', { name }).click()]); await d.saveAs(`${out}/${file}`); return `${out}/${file}`; };
await dl('Download canvas (PNG)', 'canvas.png'); await dl('Download group photo', 'photo.png'); const csv = readFileSync(await dl('Export responses (CSV)', 'responses.csv'), 'utf8'), js = readFileSync(await dl('Save editable copy', 'canvas.json'), 'utf8');
for (const a of asp) { assert.ok(csv.includes(a)); assert.ok(js.includes(a)); } assert.ok(!csv.includes('calm carried') && !js.includes('calm carried')); const cv = JSON.parse(js); assert.equal(cv.values.top[0].name, 'Care'); assert.equal(cv.values.top[0].count, 4); assert.equal(cv.encouragements, 4); assert.equal(cv.synthesis.text.vision, words); assert.equal(cv.synthesis.by.vision, ai ? 'edited' : 'person'); assert.equal(cv.suggestions.length, 5); for (const a of idea) { assert.ok(csv.includes(a)); assert.ok(js.includes(a)); } await dl('Canvas with all responses', 'canvas-full.png'); ok('downloads are correct and contain no private messages');

const ed = await open(); await ed.goto(base + '/canvas'); await ed.locator('#file').setInputFiles(`${out}/canvas.json`); await ed.getByLabel('Committee notes').fill('Term 1: pilot student-led CCA briefings.\nTerm 2: review our mentoring checklist.'); await ed.waitForTimeout(900); await shot(ed, '23-editor'); ok('saved canvas reopens and can be edited');
await host.getByRole('button', { name: 'Host Another Quest' }).click(); await host.getByRole('button', { name: 'Open a new room' }).click(); await host.getByText('Waiting for the first person to join.').waitFor({ timeout: T }); const c2 = (await host.locator('.bigcode').innerText()).trim(); assert.notEqual(c2, code); ok('new room ' + c2 + ' starts empty');
assert.deepEqual(errors, []); ok('no browser errors'); await b.close();
