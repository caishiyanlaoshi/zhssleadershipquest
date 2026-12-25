// Draws the Leadership Canvas as a tall scroll that travels from mountain dawn to lantern night.
import { POWERS, PATHS, CLOSING } from '/shared/constants.js';
import { emojiReady } from './dom.js';
import { buildVillage, drawPlank, lanternS, mirrorFrame, rand, canvas } from './art.js';

const W = 1600, PAD = 90, DISP = '"Jersey 20"', BODY = '"Atkinson Hyperlegible"', EMO = '"Quest Emoji","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji"', INK = '#14282e';
const NOTE = ['#fbe08c', '#f8bccb', '#b9e2d2', '#c9d6f7', '#fbc8a3'];

export function wrap(c, text, max) {
  const out = []; let line = '';
  for (const word of String(text).split(/\s+/)) {
    let w = word; const next = line ? line + ' ' + w : w;
    if (c.measureText(next).width <= max) { line = next; continue; }
    if (line) out.push(line);
    while (c.measureText(w).width > max) { const chars = [...w]; let k = chars.length; while (k > 1 && c.measureText(chars.slice(0, k).join('')).width > max) k--; out.push(chars.slice(0, k).join('')); w = chars.slice(k).join(''); }
    line = w;
  }
  if (line) out.push(line); return out;
}
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/** full: also print every original response at the end. */
export async function drawPoster(d, scale = 2, { full = false } = {}) {
  await emojiReady; await Promise.all([`600 40px ${DISP}`, `400 20px ${BODY}`, `700 20px ${BODY}`].map(f => document.fonts.load(f)));
  const v = buildVillage(), R = rand(8), n = Math.max(0, d.participants || 0);
  const lay = c => { // one pass measures, the next draws
    let y = 0, quiet = false; const draw = c.draw;
    const T = (t, x, yy, font, col, align = 'left') => { c.font = font; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = col; if (draw && !quiet) c.fillText(t, x, yy); };
    const fill = (x, yy, w, h, col) => { if (draw && !quiet) { c.fillStyle = col; c.fillRect(x, yy, w, h); } };
    const frame = (x, yy, w, h, col, b = 5, line = INK) => { fill(x - b, yy, w + 2 * b, h, line); fill(x, yy - b, w, h + 2 * b, line); fill(x, yy, w, h, col); };
    const img = (im, sx, sy, sw, sh, x, yy, w, h) => { if (draw) c.drawImage(im, sx, sy, sw, sh, x, yy, w, h); };
    const HD = 44, heading = (icon, title, practice, col, sub) => { T(practice, PAD, y + 62, `600 38px ${DISP}`, sub); T(icon, PAD, y + 128, `58px ${EMO}`, col); T(title, PAD + 84, y + 130, `600 72px ${DISP}`, col); y += HD; };
    const syn = d.synthesis?.text || {}, how = (k, count, thing) => `${{ ai: 'Summarised with AI from', edited: 'Drafted with AI and edited by our facilitator, from' }[d.synthesis?.by?.[k]] || 'Drawn together from'} ${plural(count, thing, thing + 's')}`;
    const notes = (list, x0, top, cw, cols, col) => { const gap = 30, hs = Array(cols).fill(0); list.forEach((a, i) => { c.font = `400 28px ${BODY}`; const l = wrap(c, '…' + a.text, cw - 52); c.font = `600 31px ${DISP}`; const nm = wrap(c, a.name, cw - 52), hh = 34 + l.length * 37 + 16 + nm.length * 32 + 18, k = hs.indexOf(Math.min(...hs)), x = x0 + k * (cw + gap), yy = top + hs[k]; hs[k] += hh + gap; fill(x + 8, yy + 8, cw, hh, '#14282e33'); fill(x, yy, cw, hh, col || NOTE[i % 5]); fill(x + cw / 2 - 40, yy - 9, 80, 20, '#ffffffaa'); l.forEach((t, j) => T(t, x + 26, yy + 54 + j * 37, `400 28px ${BODY}`, INK)); nm.forEach((t, j) => T(t, x + 26, yy + 54 + l.length * 37 + 14 + j * 32, `600 31px ${DISP}`, '#1f4a4b')); }); return Math.max(0, ...hs); };
    const measured = f => { quiet = true; const r = f(); quiet = false; return r; };

    /* header */
    img(v.ground, 12 * 16, 0, 534, 66, 0, 0, W, 198 * 1.5 + 6); fill(0, 300, W, 190, '#a9b3ac'); for (let i = 0; draw && i < 240; i++) fill(Math.floor(R() * 530) * 3, 303 + Math.floor(R() * 60) * 3, 12, 3, R() < .5 ? '#bac3ba' : '#97a29d');
    frame(190, 110, W - 380, 320, '#fbfdf9', 8); T(d.title, W / 2, 236, `600 132px ${DISP}`, INK, 'center'); T(d.committee, W / 2, 298, `700 34px ${BODY}`, '#1f4a4b', 'center'); T(d.tagline, W / 2, 354, `600 42px ${DISP}`, '#b13c1c', 'center'); T(plural(n, 'leader', 'leaders') + ' contributed', W / 2, 400, `400 26px ${BODY}`, '#47605f', 'center');
    y = 490;

    /* 1 values: the hall */
    const top = d.values?.top || [], k = Math.min(top.length || 1, top.length > 6 ? 5 : top.length || 1), mw = Math.min(330, (W - 2 * PAD - (k - 1) * 34) / k), mh = top.length > 6 ? 200 : 270, rows = Math.ceil(top.length / k), h1 = 150 + (top.length ? rows * (mh + 34) : 90) + (d.values?.tied ? 56 : 0) + 34;
    for (let j = 0; j * 48 < h1 + HD; j++) for (let i = 0; i < W / 48; i++) fill(i * 48, y + j * 48, 48, Math.min(48, h1 + HD - j * 48), (i + j) % 2 ? '#2b4d56' : '#315862');
    heading('🪞', d.values?.heading || 'Our Common Values', 'Model the Way', '#fff', '#ffd97a');
    top.forEach((q, i) => { const r = Math.floor(i / k), inRow = Math.min(k, top.length - r * k), x = W / 2 - (inRow * mw + (inRow - 1) * 34) / 2 + (i % k) * (mw + 34), yy = y + 142 + r * (mh + 34); frame(x, yy, mw, mh, '#d9a441', 5); fill(x + 6, yy + 6, mw - 12, 6, '#fbe19a'); frame(x + 24, yy + 24, mw - 48, mh - 48, '#cfeaea', 4); if (draw) { c.save(); c.beginPath(); c.rect(x + 24, yy + 24, mw - 48, mh - 48); c.clip(); c.globalAlpha = .55; for (let z = 0; z < mh; z += 6) fill(x + mw * .75 - z * .55, yy + 24 + z, 46, 6, '#fff'); c.restore(); } let fs = 56; c.font = `600 ${fs}px ${DISP}`; while (c.measureText(q.name).width > mw - 72 && fs > 18) c.font = `600 ${--fs}px ${DISP}`; T(q.name, x + mw / 2, yy + mh / 2 + 2, `600 ${fs}px ${DISP}`, INK, 'center'); T(`chosen by ${q.count}`, x + mw / 2, yy + mh / 2 + 42, `400 ${mw < 220 ? 22 : 26}px ${BODY}`, '#1f4a4b', 'center'); });
    if (!top.length) T('No values were shared in this session.', PAD, y + 180, `400 30px ${BODY}`, '#fff');
    if (d.values?.tied) T(`Tied values are all shown: ${top.filter(q => q.count === top.at(-1).count).length} share the same count of ${top.at(-1).count}.`, W / 2, y + h1 - 40, `400 26px ${BODY}`, '#fff', 'center');
    y += h1;

    /* 2 aspirations: the summit. One shared statement if there is one, otherwise everyone's own words */
    const A = d.aspirations || [], cols = A.length <= 2 ? Math.max(1, A.length) : A.length <= 6 ? 3 : 4, cw = Math.min(620, (W - 2 * PAD - (cols - 1) * 30) / cols), x0 = W / 2 - (cols * cw + (cols - 1) * 30) / 2;
    c.font = `600 58px ${DISP}`; const vl = syn.vision ? wrap(c, syn.vision, W - 2 * PAD - 120) : null, vh = vl ? 96 + vl.length * 68 : 0;
    const h2 = vl ? 150 + vh + 112 : 214 + (A.length ? measured(() => notes(A, x0, 0, cw, cols)) : 90) + 24, g2 = ['#cfe6e2', '#d9ebe2', '#e3efdf', '#ecf1da']; g2.forEach((q, i) => fill(0, y + Math.floor(i * (h2 + HD) / 4), W, Math.ceil((h2 + HD) / 4) + 1, q));
    heading('⛰️', 'Our Aspirations', 'Inspire a Shared Vision', INK, '#1f5a5b');
    if (vl) { frame(PAD, y + 142, W - 2 * PAD, vh, '#fbfdf9', 6); fill(PAD, y + 142, W - 2 * PAD, 10, '#f5b83d'); vl.forEach((t, i) => T(t, W / 2, y + 142 + 88 + i * 68, `600 58px ${DISP}`, INK, 'center')); T(how('vision', A.length, 'aspiration') + '.', W / 2, y + 142 + vh + 56, `400 26px ${BODY}`, '#1f4a4b', 'center'); }
    else { T('I hope our Zhonghua student leaders will…', PAD, y + 152, `700 34px ${BODY}`, '#1f4a4b'); if (A.length) notes(A, x0, y + 194, cw, cols); else T('No aspirations were shared in this session.', PAD, y + 220, `400 30px ${BODY}`, INK); }
    y += h2;

    /* 3 possibilities: the forest. A direction per path, or that path's own suggestions */
    const G = d.suggestions || [], pw = (W - 2 * PAD - 80) / 3, P = Object.entries(PATHS).map(([k, m]) => { const own = G.filter(q => q.path === k); c.font = `600 40px ${DISP}`; const dir = syn[k] ? wrap(c, syn[k], pw - 60) : null; c.font = `400 27px ${BODY}`; const rows = dir ? [] : own.flatMap(q => { c.font = `400 27px ${BODY}`; const l = wrap(c, '…' + q.text, pw - 60).map(t => [t, 0]); c.font = `600 28px ${DISP}`; return [...l, ...wrap(c, q.name, pw - 60).map(t => [t, 1]), ['', 2]]; }); c.font = `400 23px ${BODY}`; return { k, m, own, dir, rows, foot: dir ? wrap(c, how(k, own.length, 'suggestion') + '.', pw - 60) : [] }; });
    const ch = Math.max(...P.map(q => 96 + (q.dir ? 44 + q.dir.length * 47 + 22 + q.foot.length * 31 + 14 : q.rows.length ? 34 + q.rows.length * 36 : 100))), h3 = 150 + ch + 96;
    fill(0, y, W, h3 + HD, '#2f6b57'); for (let i = 0; draw && i < 300; i++) fill(Math.floor(R() * 530) * 3, y + Math.floor(R() * (h3 + HD) / 3) * 3, 9, 3, R() < .5 ? '#3a7a64' : '#285d4c');
    heading('🌳', 'Our Possibilities', 'Challenge the Process', '#fff', '#c5efb0');
    P.forEach((q, i) => { const x = PAD + i * (pw + 40), yy = y + 146; frame(x, yy, pw, ch, '#fbfdf9', 5); fill(x, yy, pw, 84, q.m.color); T(q.m.icon, x + 24, yy + 58, `46px ${EMO}`, INK); T(q.m.name, x + 92, yy + 58, `600 52px ${DISP}`, INK); T(String(q.own.length || d.paths?.[q.k] || 0), x + pw - 26, yy + 60, `600 54px ${DISP}`, INK, 'right');
      if (q.dir) { q.dir.forEach((t, j) => T(t, x + 30, yy + 140 + j * 47, `600 40px ${DISP}`, INK)); q.foot.forEach((t, j) => T(t, x + 30, yy + 140 + q.dir.length * 47 + 14 + j * 31, `400 23px ${BODY}`, '#47605f')); }
      else if (q.rows.length) q.rows.forEach(([t, b], j) => T(t, x + 30, yy + 132 + j * 36, b ? `600 28px ${DISP}` : `400 27px ${BODY}`, b ? '#1f4a4b' : INK));
      else T('No suggestions this time.', x + 30, yy + 140, `400 27px ${BODY}`, '#47605f'); });
    T('Possible directions for our future work, not final decisions. The number on each path is how many of us chose it.', PAD, y + h3 - 26, `400 26px ${BODY}`, '#fff');
    y += h3;

    /* 4 strengths: the bridge */
    const sw = (W - 2 * PAD - 5 * 20) / 6, S = Object.entries(POWERS).map(([q, p]) => { const names = d.strengths?.[q] || []; c.font = `400 24px ${BODY}`; return { p, names, l: names.flatMap(t => wrap(c, t, sw - 32)) }; }), sh = 176 + Math.max(1, ...S.map(q => q.l.length)) * 32 + 20, planks = d.bridge?.planks || [], h4 = 150 + sh + 60 + 200 + 90;
    fill(0, y, W, h4 + HD, '#7fb069'); for (let i = 0; draw && i < 160; i++) fill(Math.floor(R() * 530) * 3, y + Math.floor(R() * (h4 - 290) / 3) * 3, 3, 9, R() < .5 ? '#8cbb72' : '#6b9c5a');
    heading('🌉', 'Our Collective Strengths', 'Enable Others to Act', INK, '#1b4a36');
    S.forEach((q, i) => { const x = PAD + i * (sw + 20), yy = y + 140; frame(x, yy, sw, sh, '#fbfdf9', 5); fill(x, yy, sw, 96, q.p.color); T(q.p.icon, x + 16, yy + 66, `48px ${EMO}`, INK); T(String(q.names.length), x + sw - 18, yy + 68, `600 56px ${DISP}`, INK, 'right'); T(q.p.short, x + 16, yy + 140, `600 35px ${DISP}`, INK); q.l.forEach((t, j) => T(t, x + 16, yy + 178 + j * 32, `400 24px ${BODY}`, INK)); if (!q.l.length) T('–', x + 16, yy + 178, `400 24px ${BODY}`, '#47605f'); });
    const by = y + 150 + sh + 40; fill(0, by - 12, W, 12, '#8a7354'); fill(0, by, W, 236, '#3f8ea8'); for (let i = 0; draw && i < 130; i++) fill(Math.floor(R() * 530) * 3, by + Math.floor(R() * 76) * 3, 18, 3, '#7cc2d0');
    const bt = Math.max(planks.length, d.bridge?.total || 0), bw = W; fill(0, by + 42, bw, 8, '#5b3b2b'); if (draw && bt) { const pwid = bw / bt; for (let i = 0; i < bt; i++) { const x = Math.round(i * pwid), w = Math.round((i + 1) * pwid) - x; if (planks[i]) { const p = POWERS[planks[i]]; fill(x, by + 56, w, 76, p.dark); fill(x, by + 56, w - 4, 70, p.color); fill(x, by + 56, w - 4, 6, '#ffffff88'); if (w > 50) T(p.icon, x + (w - 4) / 2, by + 104, `${Math.min(40, w * .5)}px ${EMO}`, INK, 'center'); } else { fill(x + 2, by + 56, w - 6, 3, '#ffffff88'); fill(x + 2, by + 123, w - 6, 3, '#ffffff88'); } } }
    fill(0, by + 158, W, 60, '#3f8ea8'); const pw4 = bt ? W / bt * Math.ceil(bt / 10) : 160; for (let x = 0; x < W + 1; x += pw4) { fill(x - 9, by + 14, 24, 134, INK); fill(x - 5, by + 18, 16, 126, '#a97447'); fill(x - 5, by + 18, 16, 10, '#e2b24d'); } fill(0, by + 132, bw, 8, '#5b3b2b');
    T(planks.length ? `${d.bridge?.complete ? 'We completed this bridge with' : 'We placed'} ${plural(planks.length, 'plank', 'planks')}, each lent by a colleague. Together, our different strengths carry us further.` : 'Different strengths, side by side, carry a team further.', W / 2, by + 196, `700 28px ${BODY}`, '#fff', 'center');
    y = by + 236;

    /* 5 encouragement: lantern night */
    const e = d.encouragements || 0, h5 = 560; if (draw) { const g = c.createLinearGradient(0, y, 0, y + h5 + HD); g.addColorStop(0, '#181a49'); g.addColorStop(1, '#2c2a63'); fill(0, y, W, h5 + HD, g); for (let i = 0; i < 150; i++) fill(Math.floor(R() * 530) * 3, y + 170 + Math.floor(R() * 80) * 3, R() < .2 ? 6 : 3, R() < .2 ? 6 : 3, R() < .3 ? '#ffe9b8' : '#ffffffaa'); }
    heading('🏮', 'Our Encouragement', 'Encourage the Heart', '#fff', '#ffd97a');
    if (draw) { const L = lanternS(), im = Math.min(e, 60), s = im > 30 ? 4 : im > 12 ? 5 : 6; for (let i = 0; i < im; i++) { const cl = Math.ceil(Math.sqrt(im * 3.6)), rw = Math.ceil(im / cl), r = Math.floor(i / cl), inR = Math.min(cl, im - r * cl), x = W / 2 + (i % cl - (inR - 1) / 2) * Math.min(170, 1360 / cl), yy = y + 255 + (r - (rw - 1) / 2) * Math.min(90, 190 / rw) + Math.sin(i * 2.1) * 14, g = c.createRadialGradient(x, yy, 0, x, yy, 24 * s); g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(1, 'rgba(255,190,90,0)'); fill(x - 24 * s, yy - 24 * s, 48 * s, 48 * s, g); c.drawImage(L, x - 6 * s, yy - 8 * s, 12 * s, 16 * s); } }
    fill(0, y + h5 - 40, W, 40, '#1d3a3c'); T(e ? `${plural(e, 'encouragement message', 'encouragement messages')} exchanged` : 'No encouragement messages were recorded', W / 2, y + 420, `600 58px ${DISP}`, '#ffd97a', 'center'); T(e ? 'Thank you for lighting the way for one another.' : 'There is always time to send the first one.', W / 2, y + 472, `400 30px ${BODY}`, '#fff', 'center');
    y += h5;

    /* committee notes, added later in the editor */
    if (d.notes?.trim()) { c.font = `400 30px ${BODY}`; const l = d.notes.split('\n').flatMap(t => t.trim() ? wrap(c, t, W - 2 * PAD) : ['']), hh = 160 + l.length * 42 + 30; fill(0, y, W, hh, '#e8f0e6'); T('Our journey since', PAD, y + 88, `600 62px ${DISP}`, INK); l.forEach((t, j) => T(t, PAD, y + 150 + j * 42, `400 30px ${BODY}`, INK)); y += hh; }

    /* every original response, on request */
    if (full && (A.length || G.length)) {
      const sect = [['⛰️ I hope our Zhonghua student leaders will…', A, null], ...Object.entries(PATHS).map(([k, m]) => [`${m.icon} ${m.starter}`, G.filter(q => q.path === k), m.color])].filter(q => q[1].length), fw = (W - 2 * PAD - 90) / 4;
      const tall = sect.reduce((t, q) => t + 96 + measured(() => notes(q[1], PAD, 0, fw, 4, q[2])), 190); fill(0, y, W, tall, '#dfe9dc'); T('In our own words', PAD, y + 104, `600 72px ${DISP}`, INK); T('Every original response, exactly as it was shared', PAD, y + 148, `400 28px ${BODY}`, '#47605f'); let q = y + 190;
      for (const [t, l, col] of sect) { T(t, PAD, q + 34, `700 32px ${BODY},${EMO}`, '#1f4a4b'); q += 66 + notes(l, PAD, q + 66, fw, 4, col) + 30; } y += tall;
    }

    /* closing */
    fill(0, y, W, 330, INK); T(CLOSING[0], W / 2, y + 100, `600 50px ${DISP}`, '#fff', 'center'); T(CLOSING[1], W / 2, y + 162, `400 31px ${BODY}`, '#fff', 'center'); T(CLOSING[2], W / 2, y + 234, `600 44px ${DISP}`, '#ffd97a', 'center');
    const day = d.created && new Date(d.created); if (day && !isNaN(day)) T('Zhonghua Leadership Quest, ' + day.toLocaleDateString('en-SG', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, y + 290, `400 22px ${BODY}`, '#bfd8d0', 'center');
    return y + 330;
  };
  const m = canvas(1, 1).getContext('2d'), height = lay(m), out = canvas(Math.round(W * scale), Math.round(height * scale)), c = out.getContext('2d'); c.imageSmoothingEnabled = false; c.scale(scale, scale); c.draw = true; lay(c); return out;
}
