// Small helpers. All user text goes in as text nodes, never as HTML.
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
}
export const put = (el, ...kids) => { el.replaceChildren(...kids.flat(9).filter(k => k != null && k !== false)); return el; };

/** Canvas text needs its emoji loaded before the first draw. */
export const emojiReady = document.fonts.load('20px "Quest Emoji"', '🪴💡').catch(() => {});

const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
export const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };
export const load = read;
export const tab = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } }, del: k => { try { sessionStorage.removeItem(k); } catch { /* ignore */ } } };

export const prefs = { calm: read('zlq-calm') != null ? read('zlq-calm') === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches, mute: read('zlq-mute', '1') === '1' };
const apply = () => document.documentElement.classList.toggle('calm', prefs.calm); apply();
export const setPref = (k, v) => { prefs[k] = v; save('zlq-' + k, v ? '1' : '0'); apply(); };

let ac;
const NOTES = { tap: [[660, 0, .05]], join: [[523, 0, .09], [784, .09, .14]], done: [[523, 0, .1], [659, .1, .1], [784, .2, .2]], plank: [[196, 0, .07], [392, .07, .12]], lantern: [[587, 0, .2], [880, .15, .35], [1175, .35, .5]], open: [[392, 0, .12], [523, .12, .12], [659, .24, .12], [784, .36, .3]], party: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .5], [784, .36, .5]] };
export function sfx(k) {
  if (prefs.mute) return;
  try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); for (const [f, at, len] of NOTES[k] || []) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .015); g.gain.exponentialRampToValueAtTime(.0008, t + len + .08); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .1); } } catch { /* sound is optional */ }
}
export function toast(text, kind = 'info') {
  let box = $('#toasts'); if (!box) document.body.append(box = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const e = h('div', { class: 'toast ' + kind }, text); box.append(e); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => e.remove(), 5200);
}
export async function copy(text, done = 'Copied') { try { await navigator.clipboard.writeText(text); toast(done); } catch { prompt('Copy this:', text); } }
export function download(blob, name) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20e3); }
/** Accessible two-button question; resolves true or false. */
export function ask(title, text, yes, no = 'Cancel') {
  return new Promise(ok => { const d = h('dialog', { class: 'ask', 'aria-label': title }, h('h2', {}, title), h('p', {}, text), h('div', { class: 'row end' }, h('button', { class: 'btn quiet', onclick: () => d.close('') }, no), h('button', { class: 'btn', onclick: () => d.close('y') }, yes))); d.addEventListener('close', () => { d.remove(); ok(d.returnValue === 'y'); }); document.body.append(d); d.showModal(); });
}
