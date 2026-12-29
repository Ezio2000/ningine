// The ledge — who has come by, along the bottom of the screen: the creatures themselves (engine: render/dock), looking about, looking at the hand. Whoever is lifted off it is lifted into the world.
import * as N from 'ningine';
import { Creature, makeProp } from '@ningine/assets';
import { BEASTS, GIFTS } from '../bestiary.js';
const { clamp, damp } = N, MOODS = ['idle', 'idle', 'idle', 'sleep', 'cheer'];

export class Ledge {
  constructor(app) { this.app = app; this.dock = new N.Dock(app.eng, app.atm, { band: 230 }); this.items = []; this.t = 0; }
  get tall() { return this.app.eng.width < this.app.eng.height; }
  /** who stands there: [{kind, price?, says?} | null, …]; hop: they come up one after another */
  fill(list, hop = true) {
    this.clear(); const r = this.app.fx.rng; list.forEach((o, i) => { if (!o) { this.items.push(null); return; } const gift = o.kind in GIFTS, B = BEASTS[o.kind], it = { ...o, i, gift, name: (gift ? GIFTS : BEASTS)[o.kind].name, yaw: r.range(-0.55, 0.55), up: 0, rise: hop ? -0.4 - i * 0.12 : 1, mood: r.pick(MOODS), next: r.range(3, 9), gone: false, x: 0, y: 0, k: 60 };
      if (gift) { const { mesh } = makeProp(this.app.atm, o.kind); mesh.castShadow = mesh.receiveShadow = false; const g = new N.THREE.Group(); g.add(mesh); mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox; it.obj = g; it.tall = Math.max(b.max.y, 0.6); it.wide = Math.max(b.max.x, b.max.z, 0.4); } else { it.c = new Creature(this.app.atm, o.kind, { scale: 1, element: B.el }); it.c.group.traverse((m) => { m.receiveShadow = false; }); it.obj = it.c.group; it.tall = it.c.tall; it.wide = Math.max(...it.c.girth); it.fly = B.fly ? 0.25 : 0; }
      this.dock.add(it.obj, it.wide); this.items.push(it); }); this.layout();
  }
  clear() { for (const it of this.items) if (it) { this.dock.remove(it.obj); if (it.c) it.c.dispose(); } this.items.length = 0; this.app.ui.names(null); }
  /** where each stands, in pixels, and how large it is drawn */
  layout() {
    const E = this.app.eng, W = E.width, H = E.height, tall = this.tall, n = this.items.length || 1, right = tall || !this.items.some((i) => i && i.price) ? 0 : Math.min(300, W * 0.24), room = Math.min(W - right - 24, n * (tall ? 150 : 190)), step = room / n, x0 = (W - right - room) / 2, foot = H - (tall ? 62 : Math.min(74, H * 0.115)), high = tall ? 74 : Math.min(96, H * 0.15);
    this.dock.band = Math.min(H, Math.round(high * 1.9 + (H - foot))); this.foot = foot; this.step = step; document.documentElement.style.setProperty('--ledge', Math.round(H - foot + high + 26) + 'px'); this.items.forEach((it, i) => { if (!it) return; it.x = x0 + step * (i + 0.5); it.y = foot; it.k = Math.min(high / it.tall, (step * 0.80) / (2 * it.wide), high * 0.92); });
  }
  /** whoever is at that point */
  at(x, y) { let best = null, bd = 1e9; for (const it of this.items) { if (!it || it.gone || it.rise < 0.6) continue; const d = Math.abs(x - it.x); if (d < this.step * 0.48 && y > it.y - it.tall * it.k - 26 && y < it.y + 46 && d < bd) { bd = d; best = it; } } return best; }
  /** the visitors step back while somebody is let go among them */
  dim(on) { this.away = on; }
  /** it is lifted off, or put back */
  lift(it, on) { it.gone = on; it.obj.visible = !on; it.shade = !on; const q = this.dock.items.get(it.obj); if (q) q.shade.visible = !on; }
  update(dt, look) {
    this.t += dt; if (!this.items.length) return; const names = [], fruit = this.app.flow.run ? this.app.flow.run.S.fruit : 99;
    for (const it of this.items) {
      if (!it) { names.push({ x: -99, y: -99, name: '', gone: true }); continue; } it.rise = Math.min(1, it.rise + dt * 2.6); const u = clamp(it.rise, 0, 1), pop = u < 1 ? N.Ease.backOut(u) : 1; let up = it.fly || 0; if (it.fly) up += Math.sin(this.t * 1.7 + it.i) * 0.06;
      const gx = look ? clamp((look.x - it.x) / 260, -1, 1) : 0, gy = look ? clamp((it.y - it.tall * it.k * 0.6 - look.y) / 260, -1, 1) : 0; it.turn = damp(it.turn ?? it.yaw, look && Math.abs(look.y - it.y) < 220 ? gx * 0.7 : it.yaw, 4, dt); it.back = damp(it.back || 0, this.away ? 1 : 0, 10, dt); this.dock.put(it.obj, it.x, it.y + (1 - pop) * 40 + it.back * 26, it.k * Math.max(0.01, pop), it.gift ? it.yaw + this.t * 0.35 : it.turn, 0.16, up);
      if (it.c && it.obj.visible) { if ((it.next -= dt) < 0) { it.next = this.app.fx.rng.range(4, 10); it.mood = this.app.fx.rng.pick(MOODS); if (it.mood === 'cheer') it.next = 2.2; } it.c.play(look && Math.hypot(look.x - it.x, look.y - (it.y - 40)) < 90 ? 'cheer' : it.mood, 0.25); it.c.update(dt, { speed: 0, calm: it.mood === 'idle' }, it.mood === 'sleep' || !look ? null : [gx, gy]); }
      names.push({ x: it.x, y: it.y + 8, name: it.name, price: it.price, says: it.says, gone: it.gone || it.rise < 0.4, poor: it.price > fruit });
    }
    this.app.ui.names(names);
  }
}
