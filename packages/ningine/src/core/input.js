// ningine/core/input — unified pointer gestures (tap / drag / pinch + twist / wheel; right-button drags are flagged ptr.alt) for touch-first games
import { Emitter } from './engine.js';

export class Input extends Emitter {
  constructor(el) {
    super(); this.el = el; this.pointers = new Map(); this.enabled = true; this._pinch = 0; this._ang = 0;
    const pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return; const p = pos(e); try { el.setPointerCapture(e.pointerId); } catch (_) {}
      const ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now(), moved: 0, target: e.target, data: null, alt: e.button === 2 };
      this.pointers.set(e.pointerId, ptr);
      if (this.pointers.size === 2) { this._pinch = this._dist(); this._ang = this._angle(); this.emit('pinchstart'); for (const q of this.pointers.values()) q.pinched = true; }
      this.emit('down', ptr, e); e.preventDefault();
    }, { passive: false });
    el.addEventListener('pointermove', (e) => {
      const ptr = this.pointers.get(e.pointerId); if (!ptr) return; const p = pos(e), dx = p.x - ptr.x, dy = p.y - ptr.y;
      ptr.x = p.x; ptr.y = p.y; ptr.moved += Math.abs(dx) + Math.abs(dy);
      if (this.pointers.size >= 2) { const d = this._dist(), a = this._angle(); let da = a - this._ang; if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2; if (this._pinch > 0) this.emit('pinch', this._pinch / d, dx / 2, dy / 2, p.h, da); this._pinch = d; this._ang = a; }
      else this.emit('move', ptr, dx, dy, p.h);
      e.preventDefault();
    }, { passive: false });
    const up = (e) => {
      const ptr = this.pointers.get(e.pointerId); if (!ptr) return; this.pointers.delete(e.pointerId);
      const dt = performance.now() - ptr.t; this.emit('up', ptr);
      if (!ptr.pinched && ptr.moved < 12 && dt < 450) this.emit('tap', ptr);
      this._pinch = 0;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { if (e.shiftKey) this.emit('pinch', 1, 0, 0, 1, (e.deltaY || e.deltaX) * 0.0016); else this.emit('pinch', Math.exp(e.deltaY * 0.0012), 0, 0, 1, 0); e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _angle() { const [a, b] = [...this.pointers.values()]; return Math.atan2(b.y - a.y, b.x - a.x); }
  _dist() { const [a, b] = [...this.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
}
