// The individual responses behind the canvas, always readable beneath it.
import { PATHS } from '/shared/constants.js';
import { h } from './dom.js';
export function originals(d) {
  const say = a => h('p', {}, '…' + a.text, ' ', h('b', {}, a.name)), S = d.suggestions || [];
  return h('section', { class: 'orig' }, h('h2', {}, 'In our own words'), h('p', { class: 'note' }, 'Every original response, exactly as it was shared.'),
    h('h3', {}, '⛰️ I hope our Zhonghua student leaders will…'), d.aspirations?.length ? d.aspirations.map(say) : h('p', { class: 'note' }, 'No aspirations were shared.'),
    Object.entries(PATHS).map(([k, p]) => { const l = S.filter(q => q.path === k); return [h('h3', {}, `${p.icon} ${p.name}: ${p.starter}`), l.length ? l.map(say) : h('p', { class: 'note' }, 'No suggestions on this path.')]; }));
}
