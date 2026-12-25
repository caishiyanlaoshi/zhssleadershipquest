// Keeps rooms in memory, with a small on-disk copy so a restart does not lose a session.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { join } from 'node:path';
import { Room } from './room.js';

const HOUR = 3600e3;
export class Store {
  constructor({ dir, idleHours = 12, completedHours = 24, closedHours = 2, maxRooms = 200 }) {
    Object.assign(this, { dir, maxRooms, ttl: { waiting: idleHours * HOUR, progress: idleHours * HOUR, completed: completedHours * HOUR, closed: closedHours * HOUR } });
    this.rooms = new Map(); this.expired = new Map(); this.dirty = new Set();
    if (dir) {
      try {
        mkdirSync(dir, { recursive: true });
        for (const f of readdirSync(dir)) if (/^room-[\w-]+\.json$/.test(f)) {
          try { const r = Room.from(JSON.parse(readFileSync(join(dir, f), 'utf8'))); this.rooms.set(r.code, r); } catch (e) { console.warn('Skipped unreadable room file', f, e.message); }
        }
      } catch (e) { console.warn('Saving to disk is off:', e.message); this.dir = null; }
    }
  }
  create() {
    if (this.rooms.size >= this.maxRooms) return null;
    let code; do code = String(randomInt(100000, 1000000)); while (this.rooms.has(code) || this.expired.has(code));
    const made = Room.create(code); this.rooms.set(code, made.room); this.touch(made.room); return made;
  }
  get(code) { return this.rooms.get(String(code)); }
  touch(room) { room.touched = Date.now(); if (this.dir) this.dirty.add(room); }
  file(room) { return join(this.dir, `room-${room.id}.json`); }
  flush() {
    for (const r of this.dirty) {
      if (!this.rooms.has(r.code)) continue;
      try { const f = this.file(r); writeFileSync(f + '.tmp', JSON.stringify(r), { mode: 0o600 }); renameSync(f + '.tmp', f); } catch (e) { console.warn('Could not save a room:', e.message); }
    }
    this.dirty.clear();
  }
  drop(room) { this.rooms.delete(room.code); this.expired.set(room.code, Date.now()); if (this.dir) rmSync(this.file(room), { force: true }); }
  sweep(now = Date.now(), onDrop = () => {}) {
    for (const r of [...this.rooms.values()]) if (now - r.touched > this.ttl[r.status]) { onDrop(r); this.drop(r); }
    for (const [c, t] of this.expired) if (now - t > 24 * HOUR) this.expired.delete(c);
  }
}
