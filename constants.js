// Content and rules shared by the server and every browser.

export const TITLE = 'Zhonghua Leadership Quest';
export const TAGLINE = 'Different Strengths. Shared Purpose.';

export const POWERS = {
  visionary:  { name: 'The Visionary',  short: 'Visionary',  icon: '🧭', color: '#3f7fd0', dark: '#285493', colorName: 'Blue',   desc: 'I see possibilities and envision new directions.', msg: 'I can help us see new possibilities and directions.' },
  strategist: { name: 'The Strategist', short: 'Strategist', icon: '🧩', color: '#8d62cc', dark: '#5f3f94', colorName: 'Purple', desc: 'I plan effectively and find solutions.', msg: 'I can help us turn ideas into workable plans.' },
  connector:  { name: 'The Connector',  short: 'Connector',  icon: '🤝', color: '#45a567', dark: '#2b7045', colorName: 'Green',  desc: 'I build relationships and bring people together.', msg: 'I can help us build relationships and bring people together.' },
  innovator:  { name: 'The Innovator',  short: 'Innovator',  icon: '💡', color: '#ecc238', dark: '#a98312', colorName: 'Yellow', desc: 'I explore fresh ideas and approaches.', msg: 'I can help us explore fresh ideas and approaches.' },
  nurturer:   { name: 'The Nurturer',   short: 'Nurturer',   icon: '🪴', color: '#ea83ab', dark: '#ad4c74', colorName: 'Pink',   desc: 'I support and develop others.', msg: 'I can help us support and develop one another.' },
  doer:       { name: 'The Doer',       short: 'Doer',       icon: '⚡', color: '#ea8534', dark: '#a85413', colorName: 'Orange', desc: 'I turn ideas into action.', msg: 'I can help us turn our plans into action.' },
};

export const VALUES = ['Integrity', 'Respect', 'Responsibility', 'Resilience', 'Care', 'Harmony', 'Trust', 'Courage',
  'Empathy', 'Fairness', 'Growth', 'Service', 'Teamwork', 'Open-mindedness', 'Innovation'];

export const PATHS = {
  experiment: { name: 'Experiment', icon: '💡', color: '#e9bd45', desc: 'Explore new ideas and approaches.', starter: 'One new approach we could try is…' },
  rethink:    { name: 'Rethink',    icon: '🔍', color: '#74b3da', desc: 'Challenge assumptions about student leadership.', starter: 'One perspective we could rethink is…' },
  enhance:    { name: 'Enhance',    icon: '✨', color: '#ec9270', desc: "Enrich students' leadership development experiences.", starter: "One way we could enhance our students' leadership experiences is…" },
};
/** The parts of the canvas that can hold a synthesised statement. */
export const SYNTH = ['vision', ...Object.keys(PATHS)];

export const MISSIONS = [
  null,
  { key: 'mirrors', area: 'Hall of Mirrors', icon: '🪞', practice: 'Model the Way', commitment: 'Clarify Values', activity: 'Discover Our Values',
    question: 'Which three values guide you as a leader?',
    takeaway: 'Leadership begins with knowing what matters to us and discovering the values we share.' },
  { key: 'summit', area: 'Vision Summit', icon: '⛰️', practice: 'Inspire a Shared Vision', commitment: 'Envision the Future', activity: 'Our Collective Aspiration',
    question: 'I hope our Zhonghua student leaders will…',
    takeaway: 'A shared vision begins when we discover the future we hope to create together.' },
  { key: 'forest', area: 'Uncharted Forest', icon: '🌳', practice: 'Challenge the Process', commitment: 'Search for Opportunities', activity: 'Take a Different Path',
    question: 'What would you like us to explore differently as a Student Leadership Committee this year?',
    takeaway: 'Growth begins when we are willing to explore new possibilities and challenge existing practices.' },
  { key: 'bridge', area: 'Bridge Builders', icon: '🌉', practice: 'Enable Others to Act', commitment: 'Foster Collaboration', activity: 'Lend a Strength',
    question: 'Offer your strength to a colleague, then place the plank you receive.',
    takeaway: "We move further together when we recognise and leverage one another's strengths." },
  { key: 'circle', area: 'Circle of Light', icon: '🏮', practice: 'Encourage the Heart', commitment: 'Recognise Contributions', activity: 'Light a Lantern',
    question: 'Send a few warm words to a colleague.',
    takeaway: 'Every member matters, and a little encouragement goes a long way.' },
];
export const REVEAL = 6; // stage: 0 lobby, 1-5 missions, 6 Leadership Canvas

export const SUGGESTED = [
  'Looking forward to learning and growing together!',
  'Glad to have you on this journey.',
  "Here's to a meaningful and fulfilling year ahead!",
  "Let's support one another and make a difference together.",
  'Looking forward to the experiences we will share.',
  'Together, we can make a positive difference for our student leaders.',
];

export const CLOSING = [
  'Before we grow our student leaders, we begin by growing together as leaders.',
  'Our Leadership Canvas is not a finished picture, but the beginning of our shared journey.',
  'A shared canvas. An evolving journey.',
];

export const EMOTES = { wave: '👋', cheer: '🎉', five: '✋', smile: '😄', heart: '💛', clap: '👏' };

export const AVATAR = {
  hair: ['short', 'parted', 'bob', 'long', 'bun', 'ponytail', 'curly', 'spiky', 'buzz', 'tudung', 'turban'],
  hairColor: ['#2a2230', '#4a2f27', '#7a4a2b', '#b9793a', '#8b8d98', '#d9d6cf', '#7c2f3e', '#2f5d8a', '#2f7d6b'],
  skin: ['#fbdcc0', '#f3c49c', '#dda374', '#bd7f52', '#8f5a3b', '#623c2a'],
  outfit: ['tee', 'polo', 'shirt', 'blazer', 'dress', 'hoodie'],
  color: ['#c8453b', '#e08a33', '#e6bd3f', '#4d9b63', '#2f8583', '#3f73b8', '#6d57ac', '#c8658f', '#ece7da', '#3b4354'],
  extra: ['none', 'glasses', 'shades', 'flower', 'cap', 'headphones', 'scarf', 'lanyard'],
};
export const HAIR_NAMES = { short: 'Short', parted: 'Side part', bob: 'Bob', long: 'Long', bun: 'Bun', ponytail: 'Ponytail', curly: 'Curly', spiky: 'Spiky', buzz: 'Cropped', tudung: 'Tudung', turban: 'Turban' };

export const LIMITS = { name: 24, aspiration: 160, suggestion: 160, synth: 320, lantern: 200, people: 60 };
export const SPEED = 112; // world pixels per second

/** Top values with ties kept: everything at or above the third-highest count. */
export function commonValues(lists) {
  const n = {};
  for (const l of lists) for (const v of l || []) n[v] = (n[v] || 0) + 1;
  const all = Object.entries(n).map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || VALUES.indexOf(a.name) - VALUES.indexOf(b.name));
  if (all.length <= 3) return { top: all, tied: false, all };
  const cut = all[2].count;
  const top = all.filter(v => v.count >= cut);
  return { top, tied: top.length > 3, all };
}
