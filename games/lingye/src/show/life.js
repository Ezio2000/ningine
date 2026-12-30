// Life — what they do while nothing is asked of them. Whoever stands in a land lives there: it grazes, sits down, sleeps, goes for a drink or to where the ground is good to it, has a roll in the grass, calls
// and is answered, and asks whoever is beside it to play. It keeps near its own place (those who are at home here go further than those who have come), looks at what happens, and jumps when something lands
// next to it. None of it is the battle's business: this is only where they are drawn, and what their bodies are told to want (assets: motion.js says how a body does each of these, whatever its build).
import * as N from 'ningine';
import { BALANCE } from '../balance.js';
import { BEASTS } from '../bestiary.js';
import { WANTS } from '../matter.js';
import { wide } from '../country.js';
const { THREE } = N, F = BALANCE.field, K = BALANCE.life, TAU = Math.PI * 2;

export class Life {
  constructor(view) { this.view = view; this.r = view.fx.rng; this.cry = 0; }
  /** is it its own master just now? */
  free(f) { return !f.a && !f.held && !f.trip && !f.hidden && !f.leaves && !f.picked && !f.unit.rest; }
  of(f) { return f.life || (f.life = { q: [], next: this.r.range(0.4, K.every[1]), t: 0, stuck: 0, answer: 0 }); }
  /** it lets go of whatever it was at, and is as it stands */
  stop(f, wait = null) { const L = this.of(f); L.q.length = 0; L.t = 0; L.stuck = 0; f.mood = null; f.pace = 0; f.look = undefined; L.next = wait ?? this.r.range(...K.every); }
  /** all of them, as the battle takes them over */
  muster() { for (const f of this.view.figures.values()) { if (f.life) this.stop(f); f.watch = null; } }
  /** something has happened at (x, z) that is worth a look: whoever is within `far` looks; whoever is within `jump` jumps, and is awake; by: the one it is about (those of the other herd do not take their eyes off it for a while) */
  notice(x, z, { far = 6, jump = 0, by = null } = {}) {
    const V = this.view, y = V.yAt(x, z) + 0.7; for (const f of V.figures.values()) { if (f === by || f.held || f.hidden) continue; const d = Math.hypot(f.pos.x - x, f.pos.z - z); if (d > far) continue; f.watch = { at: new THREE.Vector3(x, y, z), t: this.r.range(1.2, 2.6) }; if (!this.free(f)) continue;
      const L = this.of(f), face = Math.atan2(x - f.pos.x, z - f.pos.z); if (d < jump) { this.stop(f, 0); f.c.fire('start'); L.q.push({ stay: this.r.range(0.9, 1.6), face }); } else if (by && by.side !== f.side && f.side && d < far * 0.8 && !L.q.some((s) => s.go)) { this.stop(f, 0); L.q.push({ stay: this.r.range(1.6, 3.2), mood: 'ready', face }); } }
  }
  frame(dt) { const V = this.view; if (V.battle) return; this.cry -= dt; this.others = null; for (const f of V.figures.values()) if (f.home) this.one(f, dt); }
  one(f, dt) {
    const L = this.of(f); if (!this.free(f)) { if (L.q.length || f.pace) { L.q.length = 0; f.pace = 0; if (f.mood !== 'sleep') f.mood = null; } return; }
    if (L.answer > 0 && (L.answer -= dt) <= 0 && !f.c.anim.shots.length && (!L.q.length || L.q[0].stay)) this.call(f, false);
    if (L.rest > 0) { L.rest -= dt; return; } const s = L.q[0]; if (!s) { const h = f.home, d = Math.hypot(f.pos.x - h.x, f.pos.z - h.z); if (d > 0.3) { L.q.push({ go: [h.x, h.z], pace: K.walk }); return; } if ((L.next -= dt) <= 0) this.choose(f, L); return; }
    L.t += dt; if (s.go ? this.go(f, L, s, dt) : s.round ? this.round(f, L, s, dt) : this.stay(f, L, s, dt)) { L.q.shift(); L.t = 0; L.stuck = 0; f.pace = 0; if (!L.q.length) { f.mood = null; f.look = undefined; L.next = this.r.range(...K.every); } }
  }
  // ── the three things a body can be about: staying, going somewhere, going round somebody ──
  stay(f, L, s, dt) {
    if (L.t === dt) { f.pace = 0; f.mood = s.mood || null; if (s.face !== undefined) f.look = s.face; if (s.fire) f.c.fire(s.fire); if (s.then) s.then(); } if (s.eyes && s.eyes.pos) f.look = Math.atan2(s.eyes.pos.x - f.pos.x, s.eyes.pos.z - f.pos.z);
    if (s.wet && Math.floor(L.t / 0.8) !== Math.floor((L.t - dt) / 0.8)) { const a = f.c.group.rotation.y, d = wide(f.unit) * 0.9, lq = this.view.stage.liquidAt(f.pos.x + Math.sin(a) * d, f.pos.z + Math.cos(a) * d); if (lq) this.view.fx.splash(f.pos.x + Math.sin(a) * d, lq.level, f.pos.z + Math.cos(a) * d, 0.22); }
    return L.t >= s.stay;
  }
  /** a step toward where it is going: over ground that carries it, and not through anybody */
  step(f, L, x, z, pace, dt, but = null) {
    const V = this.view, P = f.pos, dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, pace * dt), nx = P.x + (dx / l) * k, r = wide(f.unit); f.look = Math.atan2(dx, dz); { const off = Math.abs(Math.atan2(Math.sin(f.look - f.yaw), Math.cos(f.look - f.yaw))); if (off > 0.6) { f.pace = 0; f.mood = null; return; } }   /* (it goes where it faces: first it turns, then it is off) */ const nz = P.z + (dz / l) * k;
    if (!f.fly && !V.country.carries(nx, nz, 0.3)) { L.stuck = 9; return; } for (const o of V.figures.values()) { if (o === f || o === but || o.hidden || o.held) continue; const d = Math.hypot(o.pos.x - nx, o.pos.z - nz), R = (r + wide(o.unit)) * 0.8; if (d < R && d < Math.hypot(o.pos.x - P.x, o.pos.z - P.z)) { L.stuck += dt; f.pace = 0; f.mood = null; return; } }
    L.stuck = 0; P.x = nx; P.z = nz; P.y = V.yAt(nx, nz) + f.fly; f.pace = pace; f.mood = 'walk';
  }
  go(f, L, s, dt) { const [x, z] = s.go, d = Math.hypot(x - f.pos.x, z - f.pos.z); if (d < 0.12) return true; this.step(f, L, x, z, s.pace * f.size * (d < 0.6 ? 0.6 : 1), dt, s.to); if (L.stuck > 0.7) { L.q.length = 0; L.rest = 2.5; f.pace = 0; f.mood = null; } return false; }   // (somebody is in its way: it waits a while, and tries again)
  round(f, L, s, dt) { const o = s.round.pos, w = K.trot * f.size / s.r; s.a += w * dt * s.way; s.left -= w * dt; this.step(f, L, o.x + Math.sin(s.a + s.way * 0.35) * s.r, o.z + Math.cos(s.a + s.way * 0.35) * s.r, K.trot * f.size, dt, s.round); if (L.stuck > 0.4) { L.q.length = 0; f.pace = 0; f.mood = null; return false; } return s.left <= 0; }
  // ── what it might do next ──
  choose(f, L) {
    const r = this.r, S = BEASTS[f.unit.kind], has = (n) => !!f.c.anim.clips[n], W = K.does, air = f.fly > 0, mate = this.mate(f), all = [['stroll', W.stroll], ['call', W.call], ['yawn', W.yawn * (0.4 + 2 * f.feel.tired)], ['play', mate ? W.play : 0], ['visit', air ? 0 : W.visit * (f.side ? 1 : 0.5)], ['graze', air ? 0 : W.graze], ['sit', air || !has('sit') ? 0 : W.sit], ['nap', air || S.giant ? 0 : W.nap * (f.side ? 1 : 0.4)], ['wallow', air || !has('wallow') || S.mass > 6 ? 0 : W.wallow], ['gaze', this.view.fauna && this.view.fauna.near(f.pos.x, f.pos.z, 5) ? W.gaze : 0]];
    let u = r.next() * all.reduce((n, [, w]) => n + w, 0), what = 'stroll'; for (const [k, w] of all) if ((u -= w) < 0) { what = k; break; } const q = L.q, T = (a, b) => r.range(a, b);
    if (what === 'graze') q.push({ stay: T(3.5, 7), mood: 'graze' }); else if (what === 'sit') q.push({ stay: T(5, 10), mood: 'sit', face: r.next() < 0.5 ? undefined : r.next() * TAU }); else if (what === 'nap') q.push({ stay: T(8, 15), mood: 'sleep' }); else if (what === 'wallow') q.push({ stay: 3.1, fire: 'wallow' });
    else if (what === 'gaze') { const m = this.view.fauna.near(f.pos.x, f.pos.z, 5); f.watch = { at: m.pos, t: 4 }; q.push({ stay: T(2.5, 4), eyes: m, fire: r.next() < 0.5 ? 'tilt' : undefined }); }   // (a butterfly has come by: its eyes go where that goes)
    else if (what === 'call') this.call(f, true); else if (what === 'yawn') q.push({ stay: 2.4, fire: 'yawn' }); else if (what === 'stroll') { const p = this.spot(f, 0.5, f.side ? K.roam[1] : K.roam[0]); if (p) q.push({ go: p, pace: K.walk }, { stay: T(1, 3), mood: r.next() < 0.4 ? 'graze' : null }); }
    else if (what === 'visit') { const p = this.well(f); if (p) q.push({ go: [p.x, p.z], pace: K.walk }, { stay: T(4, 7), mood: p.wet || !has('sit') ? 'graze' : 'sit', face: p.face, wet: p.wet }); else q.push({ stay: T(3, 5), mood: 'graze' }); }
    else if (what === 'play') { const g = mate, G = this.of(g), d = Math.hypot(g.pos.x - f.pos.x, g.pos.z - f.pos.z), R = (wide(f.unit) + wide(g.unit)) * 0.9 + 0.5, a = Math.atan2(f.pos.x - g.pos.x, f.pos.z - g.pos.z), way = r.next() < 0.5 ? 1 : -1; this.stop(g, 0);
      if (d > R + 0.4) q.push({ go: [g.pos.x + Math.sin(a) * R, g.pos.z + Math.cos(a) * R], pace: K.walk * 1.6, to: g }); q.push({ stay: 1.5, fire: 'bow', eyes: g }, { round: g, r: R, a, way, left: TAU * T(1, 1.6) }, { stay: 0.9, fire: 'start', eyes: g });
      G.q.push({ stay: d > R + 0.4 ? 1.6 : 0.5, eyes: f }, { stay: 1.2, fire: 'start', eyes: f }, { stay: 1.4, fire: 'bow', eyes: f }, { stay: T(2.5, 4), eyes: f, then: () => g.c.fire(g.c.anim.clips.hop ? 'hop' : 'start') }); }
  }
  /** it calls; whoever hears it looks, and one of them answers */
  call(f, first) { const V = this.view, r = this.r; f.c.fire('call'); if (this.cry <= 0) { this.cry = 1.2; V.say('cry_' + f.unit.kind, f.pos, r.range(0.92, 1.1), first ? 0.5 : 0.36); } if (!first) return; this.notice(f.pos.x, f.pos.z, { far: 8, by: f }); const near = [...V.figures.values()].filter((o) => o !== f && this.free(o) && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 10); if (near.length) this.of(r.pick(near)).answer = r.range(1.0, 1.8); }
  /** somebody of its own herd, beside it, who has nothing on */
  mate(f) { let best = null, bd = K.mates; for (const o of this.view.figures.values()) { if (o === f || o.side !== f.side || o.fly || f.fly || !this.free(o) || (o.life && o.life.q.length) || BEASTS[o.unit.kind].giant || BEASTS[f.unit.kind].giant) continue; const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z); if (d < bd) { bd = d; best = o; } } return best; }
  /** does (x, z) do for it to stand on: its own half of the country, ground that carries it, and nobody there */
  fits(f, x, z) { const V = this.view, r = wide(f.unit); if (Math.abs(x) > F.w / 2 - 1.2 || Math.abs(z) > F.d / 2 - 1.2 || (f.side ? z > -0.9 : z < 0.9 || z > F.mine[1] + 0.4)) return false; if (!f.fly && !V.country.carries(x, z, r * 0.7)) return false; for (const o of V.figures.values()) if (o !== f && !o.hidden && Math.hypot(o.pos.x - x, o.pos.z - z) < (r + wide(o.unit)) * 0.95) return false; for (const t of V.country.things) if (Math.hypot(t.x - x, t.z - z) < r + t.r) return false; return true; }
  /** a place a little way from its own */
  spot(f, a, b) { const r = this.r, h = f.home; for (let k = 0; k < 10; k++) { const q = r.next() * TAU, d = r.range(a, b), x = h.x + Math.sin(q) * d, z = h.z + Math.cos(q) * d; if (this.fits(f, x, z) && this.open(f, x, z)) return [x, z]; } return null; }
  /** can it walk there in a straight line? */
  open(f, x, z) { if (f.fly) return true; const C = this.view.country, P = f.pos, l = Math.hypot(x - P.x, z - P.z), n = Math.ceil(l / 0.4); for (let i = 1; i < n; i++) if (!C.carries(P.x + ((x - P.x) * i) / n, P.z + ((z - P.z) * i) / n, 0.3)) return false; return true; }
  /** where the ground is good to it — what it is of, or what its hide is glad of — or else where there is water to drink: the nearest such place it can walk to → {x, z, face, wet} */
  well(f) {
    const V = this.view, r = this.r, st = V.stage, h = f.home, S = BEASTS[f.unit.kind], el = f.el || WANTS[S.hide] || null, far = (f.side ? K.roam[1] : K.roam[0]) + K.well; let best = null, bd = 1e9;
    for (let k = 0; k < 26; k++) { const q = r.next() * TAU, d = r.range(0.7, far), x = h.x + Math.sin(q) * d, z = h.z + Math.cos(q) * d; if (d > bd || !this.fits(f, x, z)) continue; const lq = st.liquidAt(x, z), drink = lq && lq.kind === 'water' && !lq.frozen && lq.depth < 0.3; if (!(drink || (el && el !== 'water' && V.country.feeds(el, x, z) > 0)) || !this.open(f, x, z)) continue; let face; if (drink) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, w = st.liquidAt(x + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9); if (w && w.depth > lq.depth + 0.04) { face = a; break; } } bd = d; best = { x, z, face, wet: !!drink }; }
    return best;
  }
}
