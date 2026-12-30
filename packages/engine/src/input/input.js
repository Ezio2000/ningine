// ningine/input — unified pointer gestures (tap / drag / pinch + twist / wheel; right-button drags are flagged ptr.alt) for touch-first games
import { Emitter } from '../core/engine.js';

export class Input extends Emitter {
  constructor(el) {
    super(); this.el = el; this.pointers = new Map(); this.enabled = true; this._pinch = 0; this._ang = 0;
    const pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return; const p = pos(e); try { el.setPointerCapture(e.pointerId); } catch (_) {}
      // a release the browser never delivered (system gesture, app switch, lost capture) would leave a ghost finger behind,
      // and every later one-finger drag would be read as a pinch against it. A primary pointer starts a fresh gesture: nothing else can still be down.
      if (e.isPrimary !== false || e.pointerType === 'mouse') this.cancelAll();
      const ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now(), moved: 0, target: e.target, data: null, alt: e.button === 2, touch: e.pointerType !== 'mouse' };
      this.pointers.set(e.pointerId, ptr);
      if (this.pointers.size === 2) { this._pinch = this._dist(); this._ang = this._angle(); this.emit('pinchstart'); for (const q of this.pointers.values()) q.pinched = true; }
      this.emit('down', ptr, e); e.preventDefault();
    }, { passive: false });
    el.addEventListener('pointermove', (e) => {
      const ptr = this.pointers.get(e.pointerId); if (!ptr) return; if (e.pointerType === 'mouse' && e.buttons === 0) { drop(ptr, true); return; }
      const p = pos(e), dx = p.x - ptr.x, dy = p.y - ptr.y; ptr.seen = performance.now();
      ptr.x = p.x; ptr.y = p.y; ptr.moved += Math.abs(dx) + Math.abs(dy);
      if (this.pointers.size >= 2) { const d = this._dist(), a = this._angle(); let da = a - this._ang; if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2; if (this._pinch > 0) this.emit('pinch', this._pinch / d, dx / 2, dy / 2, p.h, da); this._pinch = d; this._ang = a; }
      else this.emit('move', ptr, dx, dy, p.h);
      e.preventDefault();
    }, { passive: false });
    const drop = (ptr, cancelled) => {
      if (this.pointers.get(ptr.id) !== ptr) return; this.pointers.delete(ptr.id); ptr.cancelled = cancelled;
      const dt = performance.now() - ptr.t; this.emit('up', ptr);
      if (!cancelled && !ptr.pinched && ptr.moved < 12 && dt < 450) this.emit('tap', ptr);
      this._pinch = 0;
    };
    this._drop = drop;
    const up = (e) => { const ptr = this.pointers.get(e.pointerId); if (ptr) drop(ptr, e.type !== 'pointerup'); };
    // releases are heard on the window too: a finger lifted over an overlay, or after capture was lost, still ends its gesture
    for (const t of [el, window]) { t.addEventListener('pointerup', up, true); t.addEventListener('pointercancel', up, true); }
    el.addEventListener('lostpointercapture', up);
    addEventListener('blur', () => this.cancelAll()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancelAll(); });
    el.addEventListener('wheel', (e) => { if (e.shiftKey) this.emit('pinch', 1, 0, 0, 1, (e.deltaY || e.deltaX) * 0.0016); else this.emit('pinch', Math.exp(e.deltaY * 0.0012), 0, 0, 1, 0); e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** forget every finger that is down (their gestures end as cancelled: no tap, no release action) */
  cancelAll() { for (const ptr of [...this.pointers.values()]) this._drop(ptr, true); }
  _angle() { const [a, b] = [...this.pointers.values()]; return Math.atan2(b.y - a.y, b.x - a.x); }
  _dist() { const [a, b] = [...this.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
}
