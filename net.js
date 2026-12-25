// One WebSocket that reconnects by itself. `hello` returns the first message to send each time.
export class Net {
  constructor(hello, on) { this.hello = hello; this.on = on; this.wait = 400; this.open(); this.hb = setInterval(() => { if (this.ws?.readyState === 1) { this.send({ t: 'hb' }); if (Date.now() - this.heard > 26e3) { this.ws.onclose = null; this.ws.close(); this.lost(); } } }, 9e3); addEventListener('online', this.kick = () => { if (this.ws?.readyState !== 1) { clearTimeout(this.timer); this.open(); } }); }
  open() {
    if (this.stopped) return; const old = this.ws; if (old) { old.onclose = old.onmessage = old.onopen = null; old.close(); }
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); this.heard = Date.now();
    ws.onopen = () => ws.send(JSON.stringify(this.hello()));
    ws.onmessage = e => { this.heard = Date.now(); const m = JSON.parse(e.data); if (m.t === 'welcome') { this.wait = 400; this.on.status?.(true); } if (m.t === 'denied' || m.t === 'replaced' || m.t === 'removed') this.stop(); this.on[m.t]?.(m); };
    ws.onclose = () => this.lost();
  }
  lost() { if (this.stopped) return; this.on.status?.(false); clearTimeout(this.timer); this.timer = setTimeout(() => this.open(), this.wait); this.wait = Math.min(4000, this.wait * 1.6); }
  send(m) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  stop() { this.stopped = true; clearInterval(this.hb); clearTimeout(this.timer); removeEventListener('online', this.kick); this.ws.onclose = null; this.ws.close(); }
}
