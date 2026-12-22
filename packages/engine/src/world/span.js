// ningine/world/span — a crossing between two places on walkable surfaces: a nav link agents walk along, and a solid deck (a few static boxes that follow
// its sag or arch) that things can be set on and rolled across. What it looks like, and what can befall it, belong to whoever owns it; when it is dropped
// the link closes, the deck is gone, and whatever lay on it falls.
import * as THREE from 'three';
import { lerp, sat } from '../core/math.js';
import { Body } from '../physics/physics.js';

const _e = new THREE.Euler(0, 0, 0, 'YZX');

/** the walkable surface that is topmost at (x, z) */
export function surfAt(stage, x, z) { let best = null, by = -1e9; for (const s of stage.walkSurfaces) { const h = s.heightAt(x, z); if (h > by) { by = h; best = s; } } return best || stage.walkSurfaces[0]; }

/**
 * A line a→b ([x, z] each) trimmed to the walkable rims of the two surfaces it joins: → {a, b, sa, sb} with the ends a little way in on firm ground and the surfaces as
 * indices into stage.walkSurfaces. o.sa / o.sb name the surfaces (indices) where the topmost one is not meant
 */
export function fitSpan(stage, a, b, o = {}) {
  const nav = stage.nav, sa = o.sa !== undefined ? stage.walkSurfaces[o.sa] : surfAt(stage, a[0], a[1]), sb = o.sb !== undefined ? stage.walkSurfaces[o.sb] : surfAt(stage, b[0], b[1]);
  let ta = 0, tb = 1; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 0.25);
  for (let i = 0; i <= n; i++) { const t = i / n; if (nav.walkable(sa, lerp(a[0], b[0], t), lerp(a[1], b[1], t)) && sa.heightAt(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) > -1e8) ta = t; else break; }
  for (let i = n; i >= 0; i--) { const t = i / n; if (nav.walkable(sb, lerp(a[0], b[0], t), lerp(a[1], b[1], t)) && sb.heightAt(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) > -1e8) tb = t; else break; }
  const back = 0.15 / L; ta = Math.max(0, ta - back); tb = Math.min(1, tb + back);
  return { a: [lerp(a[0], b[0], ta), lerp(a[1], b[1], ta)], b: [lerp(a[0], b[0], tb), lerp(a[1], b[1], tb)], sa: stage.walkSurfaces.indexOf(sa), sb: stage.walkSurfaces.indexOf(sb) };
}

export class Span {
  /**
   * stage: a Stage ({nav, physics, walkSurfaces}). o: {a: [x, z], b: [x, z], sa?, sb?: surface indices (default: the topmost there), width = 2.2,
   * sag(full) → metres the middle hangs below (−) or arches above (+) the straight line, costMul = 1.1, oneWay, friction = 0.9}
   */
  constructor(stage, o) {
    this.stage = stage; this.o = o; const sa = o.sa !== undefined ? stage.walkSurfaces[o.sa] : surfAt(stage, o.a[0], o.a[1]), sb = o.sb !== undefined ? stage.walkSurfaces[o.sb] : surfAt(stage, o.b[0], o.b[1]);
    this.a = { surf: sa, x: o.a[0], z: o.a[1] }; this.b = { surf: sb, x: o.b[0], z: o.b[1] }; const ya = sa.heightAt(o.a[0], o.a[1]), yb = sb.heightAt(o.b[0], o.b[1]);
    const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], len = Math.hypot(dx, dz), full = Math.hypot(len, yb - ya); this.len = len; this.full = full; this.width = o.width ?? 2.2;
    const sag = o.sag ? o.sag(full) : 0; this.mid = new THREE.Vector3((o.a[0] + o.b[0]) / 2, (ya + yb) / 2, (o.a[1] + o.b[1]) / 2);
    this.link = stage.nav.addLink(this.a, this.b, { cost: len * (o.costMul ?? 1.1), oneWay: !!o.oneWay, user: { width: this.width * 0.5, yAt: (t, y0, y1) => lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag + 0.1 } });
    this.standing = true; this.ya = ya; this.yb = yb; this.sag = sag; this.ux = dx / len; this.uz = dz / len; this.pitch = Math.abs(yb - ya) / len; this.decks = []; this.link.user.span = this;
  }
  /** lay the deck: a few boxes that follow the sag / arch. (Apart from the constructor, so that an owner can put its own things into the world first) */
  layDeck() {
    const o = this.o, n = Math.max(2, Math.ceil(this.full / 3.2)), dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], len = this.len;
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = this.topAt(t0), y1 = this.topAt(t1), sl = len / n; _e.set(0, Math.atan2(-dz, dx), Math.atan2(y1 - y0, sl));
      this.decks.push(this.stage.physics.add(new Body({ shape: 'box', half: [Math.hypot(sl, y1 - y0) / 2 + 0.05, 0.11, this.width / 2], mass: 0, friction: o.friction ?? 0.9, pos: [lerp(o.a[0], o.b[0], (t0 + t1) / 2), (y0 + y1) / 2 - 0.11, lerp(o.a[1], o.b[1], (t0 + t1) / 2)], quat: new THREE.Quaternion().setFromEuler(_e), user: { deck: true, span: this } }))); }
    return this;
  }
  /** height of the walking surface at t∈[0,1] along a→b */
  topAt(t) { return lerp(this.ya, this.yb, t) + Math.sin(t * Math.PI) * this.sag + 0.17; }
  /** project a world point onto the deck → {t, off (signed lateral)} */
  locate(x, z, out = {}) { const a = this.a, rx = x - a.x, rz = z - a.z; out.t = (rx * this.ux + rz * this.uz) / this.len; out.off = rx * this.uz - rz * this.ux; return out; }
  /** is a point within r of the deck (while it stands)? */
  near(x, y, z, r) { if (!this.standing) return false; const a = this.a, b = this.b, dx = b.x - a.x, dz = b.z - a.z, t = sat(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r + this.width * 0.5 && Math.abs(y - this.mid.y) < r + 2.5; }
  /** distance from a point to the deck's edge (negative: over it) */
  distTo(x, y, z) { const a = this.a, b = this.b, dx = b.x - a.x, dz = b.z - a.z, t = sat(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * t - x, Math.max(0, Math.abs(y - lerp(this.ya, this.yb, t)) - 1.2), a.z + dz * t - z) - this.width * 0.5; }
  /** it is no crossing any more: the link closes, the deck goes, and what rested on it is woken to fall */
  drop() {
    if (!this.standing) return false; const ph = this.stage.physics; this.stage.nav.setLinkEnabled(this.link, false); for (const d of this.decks) ph.remove(d); this.decks.length = 0;
    for (const b of ph.bodies) if (b.invMass > 0 && this.near(b.pos.x, b.pos.y, b.pos.z, 2)) b.wake(); this.standing = false; return true;
  }
}
