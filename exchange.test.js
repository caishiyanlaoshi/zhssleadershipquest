// Randomised checks: whatever order people act, leave, return or join late, both exchanges stay fair and always finish.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../server/exchange.js';

const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const any = (r, a) => a[Math.floor(r() * a.length)];

function checkBridge(b) {
  const froms = Object.keys(b.gave), tos = Object.values(b.gave);
  assert.equal(new Set(tos).size, tos.length, 'nobody receives two planks');
  froms.forEach(f => { assert.notEqual(b.gave[f], f, 'nobody gives to themselves'); assert.equal(b.got[b.gave[f]], f); });
  assert.equal(new Set(b.placed.map(p => p.by)).size, b.placed.length, 'nobody places twice');
  assert.equal(new Set(b.placed.map(p => p.owner)).size, b.placed.length, 'no plank is on the bridge twice');
  b.placed.forEach(p => { assert.notEqual(p.by, p.owner, 'nobody places their own plank'); assert.equal(b.got[p.by], p.owner); });
}

test('Bridge Builders finishes for every group size from 2 to 60, odd and even', () => {
  for (let n = 2; n <= 60; n++) for (let s = 0; s < 8; s++) {
    const r = rng(n * 100 + s), ids = Array.from({ length: n }, (_, i) => 'p' + i), b = X.newBridge(); 
    X.settleBridge(b, ids);
    for (const id of [...ids].sort(() => r() - .5)) { const e = X.eligible(b, id); assert.ok(e.length, 'there is always someone to give to'); assert.ok(X.give(b, id, any(r, e))); checkBridge(b); assert.ok(!X.give(b, id, any(r, ids)), 'cannot give twice'); }
    for (const id of ids) { assert.ok(X.place(b, id)); assert.ok(!X.place(b, id), 'cannot place twice'); }
    X.settleBridge(b, ids); assert.ok(b.complete); assert.equal(b.placed.length, n);
  }
});

test('Bridge Builders never gets stuck when people drop out, return and join late (4000 random sessions)', () => {
  for (let s = 0; s < 4000; s++) {
    const r = rng(s + 7), n = 2 + Math.floor(r() * 9), here = new Set(Array.from({ length: n }, (_, i) => 'p' + i)), all = [...here]; let next = n;
    const b = X.newBridge(); X.settleBridge(b, [...here]);
    for (let k = 0; k < 40 && !b.complete; k++) {
      const x = r();
      if (x < .12 && here.size > 1) here.delete(any(r, [...here]));
      else if (x < .2) { const id = any(r, all); if (!here.has(id)) { here.add(id); } }
      else if (x < .25) { const id = 'p' + next++; all.push(id); here.add(id); }
      else { const id = any(r, [...here]); const e = X.eligible(b, id); if (e.length && r() < .7) X.give(b, id, any(r, e)); else X.place(b, id); }
      X.settleBridge(b, [...here]); checkBridge(b);
    }
    for (let k = 0; k < 200 && !b.complete; k++) for (const id of here) { const e = X.eligible(b, id); if (e.length) X.give(b, id, any(r, e)); X.place(b, id); X.settleBridge(b, [...here]); checkBridge(b); }
    if (b.members.length) assert.ok(b.complete, 'seed ' + s);
    else assert.ok(here.size <= 1, 'only a lone participant may be left without an exchange, seed ' + s);
  }
});

test('Circle of Light: with nobody dropping out, everyone sends one and receives one (2 to 60 people)', () => {
  for (let n = 2; n <= 60; n++) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i), l = X.openLanterns(ids, rng(n));
    assert.deepEqual(l.edges.map(e => e.from).sort(), [...ids].sort()); assert.deepEqual(l.edges.map(e => e.to).sort(), [...ids].sort());
    for (const e of [...l.edges]) { assert.notEqual(e.from, e.to); assert.ok(X.sendLantern(l, e.from, e.to, 'hi', 'm', 0)); assert.ok(!X.sendLantern(l, e.from, e.to, 'hi', 'm', 0), 'cannot send twice'); }
    assert.ok(l.complete);
  }
});

test('Circle of Light: nobody present is blocked or left without a lantern when people drop out (4000 random sessions)', () => {
  for (let s = 0; s < 4000; s++) {
    const r = rng(s + 99), n = 3 + Math.floor(r() * 9), here = new Set(Array.from({ length: n }, (_, i) => 'p' + i)), all = [...here]; let next = n;
    const l = X.openLanterns(all, r);
    for (let k = 0; k < 30 && !l.complete; k++) {
      const x = r();
      if (x < .15 && here.size > 2) { const id = any(r, [...here]); here.delete(id); X.leaveLanterns(l, id, [...here]); }
      else if (x < .25) { const id = any(r, all); if (!here.has(id)) { here.add(id); X.joinLanterns(l, id, [...here]); } }
      else if (x < .3) { const id = 'p' + next++; all.push(id); here.add(id); X.joinLanterns(l, id, [...here]); }
      else { const e = any(r, l.edges.filter(e => !e.sent && here.has(e.from))); if (e) X.sendLantern(l, e.from, e.to, 'hi', 'm', 0); }
      l.edges.forEach(e => { assert.notEqual(e.from, e.to); if (!e.sent) assert.ok(here.has(e.from), 'pending lanterns always belong to someone present'); });
      assert.equal(new Set(l.edges.map(e => e.to)).size, l.edges.length, 'nobody receives two');
    }
    const lateAfterFinish = l.complete;
    for (const e of l.edges.filter(e => !e.sent)) assert.ok(X.sendLantern(l, e.from, e.to, 'hi', 'm', 0));
    assert.ok(l.complete, 'seed ' + s);
    if (!lateAfterFinish) for (const id of here) assert.equal(l.msgs.filter(m => m.to === id).length, 1, `${id} got a lantern, seed ${s}`);
  }
});
