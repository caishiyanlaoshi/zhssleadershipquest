// The two "everyone gives one, everyone receives one" activities.
// Both are plain data + pure functions so they can be saved, restored and tested on their own.

/* ---------------- Bridge Builders ---------------- */
// members: who is part of the exchange. gave[a]=b and got[b]=a describe one plank each. placed lists planks on the bridge.

export const newBridge = () => ({ members: [], gave: {}, got: {}, placed: [], complete: false });

const pendingGive = b => b.members.filter(m => !b.gave[m]);
const pendingGet = b => b.members.filter(m => !b.got[m]);
const hasPlaced = (b, id) => b.placed.some(p => p.by === id);

/** Colleagues that `id` may offer a plank to without leaving anyone stranded. */
export function eligible(b, id) {
  if (b.complete || !b.members.includes(id) || b.gave[id]) return [];
  const g = pendingGive(b).filter(m => m !== id), r = pendingGet(b);
  return r.filter(t => {
    if (t === id) return false;
    const rest = r.filter(m => m !== t);
    return !(g.length === 1 && rest.length === 1 && g[0] === rest[0]); // would leave one person alone with their own plank
  });
}

export function give(b, from, to) {
  if (!eligible(b, from).includes(to)) return false;
  b.gave[from] = to; b.got[to] = from;
  return true;
}

export function place(b, id) {
  if (b.complete || !b.got[id] || hasPlaced(b, id)) return false;
  b.placed.push({ by: id, owner: b.got[id] });
  return true;
}

/**
 * Bring the exchange back to a finishable state after someone leaves, returns or acts.
 * `here` lists everyone present. Returns notes about anything done on people's behalf.
 */
export function settleBridge(b, here) {
  const notes = [], present = new Set(here), isActive = id => present.has(id);
  if (b.complete) return notes;
  for (const id of here) if (!b.members.includes(id)) b.members.push(id); // latecomers, returners, and anyone who was waiting alone
  for (let guard = 0; guard < 500; guard++) {
    // Someone who left with a plank in hand: it goes onto the bridge.
    const holder = b.members.find(m => !isActive(m) && b.got[m] && !hasPlaced(b, m));
    if (holder) { place(b, holder); notes.push({ k: 'placedFor', id: holder }); continue; }
    // Left before giving or receiving: simply not part of this exchange.
    const idle = b.members.find(m => !isActive(m) && !b.gave[m] && !b.got[m]);
    if (idle) { b.members = b.members.filter(m => m !== idle); continue; }
    // Received but left before giving: their plank is passed on so nobody goes without.
    const owes = b.members.find(m => !isActive(m) && b.got[m] && !b.gave[m]);
    if (owes) {
      const opts = eligible(b, owes);
      const to = opts.find(isActive) || opts[0];
      if (to) { give(b, owes, to); notes.push({ k: 'gaveFor', id: owes, to }); continue; }
    }
    // One person left who could only give to themselves: weave them into an earlier exchange.
    const g = pendingGive(b), r = pendingGet(b);
    if (g.length === 1 && r.length === 1 && g[0] === r[0]) {
      const y = g[0];
      const pairs = Object.entries(b.gave).filter(([p, q]) => p !== y && q !== y);
      const pick = pairs.find(([, q]) => !hasPlaced(b, q)) || pairs.at(-1);
      if (!pick) { b.members = b.members.filter(m => m !== y); continue; } // nobody to exchange with
      const [a, c] = pick;
      b.placed = b.placed.filter(p => p.by !== c);
      b.gave[a] = y; b.got[y] = a; b.gave[y] = c; b.got[c] = y;
      notes.push({ k: 'woven', id: y, from: a, to: c });
      continue;
    }
    break;
  }
  b.complete = b.members.length > 0 && b.members.every(m => b.gave[m] && b.got[m] && hasPlaced(b, m));
  return notes;
}

/* ---------------- Circle of Light ---------------- */
// edges: { from, to, orig, sent }. orig is whose turn it was before anyone stepped in for them.

export const newLanterns = () => ({ edges: [], msgs: [], complete: false });

function ring(l, ids) { if (ids.length > 1) ids.forEach((id, i) => { const to = ids[(i + 1) % ids.length]; l.edges.push({ from: id, to, orig: id, sent: false }); }); }

export function openLanterns(ids, rnd = Math.random) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const l = newLanterns(); ring(l, a); return l;
}

const finish = l => { l.complete = l.complete || (l.edges.length > 0 && l.edges.every(e => e.sent)); };

export function sendLantern(l, from, to, text, id, ts) {
  const e = l.edges.find(e => e.from === from && e.to === to && !e.sent);
  if (!e) return null;
  e.sent = true;
  const m = { id, from, to, text, ts, read: false };
  l.msgs.push(m); finish(l);
  return m;
}

export function leaveLanterns(l, x, active) {
  if (l.complete) return;
  for (const e of l.edges.filter(e => e.from === x && !e.sent)) {
    const inc = l.edges.find(i => i.to === x && !i.sent && i !== e);
    if (e.orig === x && inc) { // not received yet either: close the gap in the ring
      inc.to = e.to;
      l.edges = l.edges.filter(q => q !== e && !(q === inc && inc.from === inc.to));
      continue;
    }
    // Someone would miss out: ask a colleague who is here to send this one as well.
    const load = id => l.edges.filter(q => q.from === id).length + (l.edges.some(q => q.from === id && !q.sent) ? .5 : 0);
    const cover = active.filter(id => id !== x && id !== e.to).sort((a, b) => load(a) - load(b))[0];
    if (cover) e.from = cover; else l.edges = l.edges.filter(q => q !== e);
  }
  finish(l);
}

export function joinLanterns(l, x, active) {
  if (l.complete) return;
  const own = l.edges.filter(e => e.orig === x);
  if (own.length) { own.forEach(e => { if (!e.sent) e.from = x; }); return; }
  const free = active.filter(id => !l.edges.some(e => e.orig === id || e.to === id));
  if (free.length > 1) return ring(l, free);
  const e = l.edges.find(e => !e.sent && e.to !== x && e.from !== x);
  if (e) { l.edges.push({ from: x, to: e.to, orig: x, sent: false }); e.to = x; }
}
