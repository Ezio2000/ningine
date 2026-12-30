// Motion — one step of a body's way through the world, whatever moves it: the pieces of motor.js put together in the one order that works. Off its feet it falls, and lands; on the
// wing it keeps its height over what is below it; on the ground a liquid that nearly covers it carries it off, one it can stand in drags at it, and it strides — walking is kept to
// walkable ground, a shove is not. What it wants comes in, what the world does to it comes back in its own words; what a landing or a blow means to it is not known here.
import { angleDelta, damp, dampAngle, sat } from 'ningine';
import { bump, contacts, fall, separation, stride } from './motor.js';

const _land = { vy: 0, y: 0 }, _out = { x: 0, z: 0 }, _sep = { x: 0, z: 0 }, _n = { x: 0, y: 1, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; } };

/**
 * a: an agent (see motor.js) — and yaw, fly (metres above ground it keeps; 0: it walks), swims (deep water does not take it), wade (what it stands in: null | 'water' | 'lava', kept here), foot (the height under it, kept here)
 * stage: the engine's; nav: the NavField it finds its way by (what is walkable for it)
 * want: {x, z: its heading (no longer than 1), pace: metres a second, stiff: it cannot brace (frozen, stunned in the air: it falls)}
 * o: {others: who it keeps apart from, floor: the height below which it is out of the world, drown: how deep, as a share of its height, a liquid has to be to carry it off, drag: its pace in
 *   one it can stand in, climb: [pace lost per unit of grade, least, most], turn: how quickly it comes round,
 *   landed(a, vy, y), lost(a), sunk(a, liquid), struck(a, body, closing, nrm), skip(a, body), shoulder(body, vx, vy, vz)}
 * → how fast it went by its own will (metres a second)
 */
export function move(a, stage, nav, dt, want, o) {
  const P = a.pos, G = stage.ground; let flies = a.fly > 0 && !want.stiff, over = a.fly * (a.aloft ?? 1);
  if (a.swims && !flies && !a.airborne) { const lq = stage.liquidAt(P.x, P.z); if (lq && !lq.frozen && lq.depth > a.height * o.drown) { flies = true; over = -0.4 * a.height; } }   // (who can swim keeps to the top of deep water, as a flier keeps to its height)
  if (a.airborne || (a.fly > 0 && want.stiff)) {
    const how = fall(a, G, dt, o.floor, _land); a.wade = null; a.goX = a.goZ = 0; if (!how) { _hit.a = a; _hit.o = o; bump(a, stage.physics, P.y + a.height * 0.4, _hit); } if (how > 0) { a.foot = _land.y; o.landed(a, _land.vy, _land.y); } else if (how < 0) o.lost(a); return 0;
  }
  separation(a, o.others, _sep); let wx = want.x + (want.pace > 0 ? _sep.x : _sep.x * 0.6), wz = want.z + (want.pace > 0 ? _sep.z : _sep.z * 0.6); const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  if (flies) {
    const dr = Math.exp(-3 * dt); a.goX = damp(a.goX ?? 0, wx * want.pace, 3.4, dt); a.goZ = damp(a.goZ ?? 0, wz * want.pace, 3.4, dt); const x = P.x + a.goX * dt, z = P.z + a.goZ * dt; a.vel.x *= dr; a.vel.z *= dr; a.vel.y *= dr; P.x = x + a.vel.x * dt; P.z = z + a.vel.z * dt; let gy = stage.yAt(P.x, P.z); a.wade = null;
    if (gy < -1e8) { if (o.edge) o.edge(a); gy = a.foot ?? 0; } else { const lq = stage.liquidAt(P.x, P.z, gy); if (lq) gy = lq.level; } a.foot = gy; if (stage._surf) a.surf = stage._surf; P.y = damp(P.y, gy + over, 3, dt) + a.vel.y * dt;
    _hit.a = a; _hit.o = o; bump(a, stage.physics, P.y + a.height * 0.4, _hit);   // (a tree is in the way of whoever flies no higher than it stands)
    if (Math.hypot(wx, wz) > 0.05 && want.pace > 0) a.yaw = dampAngle(a.yaw, Math.atan2(wx, wz), o.turn ?? 6, dt); return Math.hypot(a.goX, a.goZ);
  }
  const s = a.surf, gy = G.heightOf(s, P.x, P.z), lq = s === stage.groundSurf && gy > -1e8 ? stage.liquidAt(P.x, P.z, gy) : null; a.foot = gy;
  if (lq && lq.depth > a.height * o.drown) { o.sunk(a, lq); return 0; } a.wade = lq && lq.depth > 0.12 ? lq.kind : null; let pace = want.pace * (a.wade ? o.drag : 1);
  if (pace > 0 && (wx || wz)) { G.normalOf(s, P.x, P.z, _n); const grade = -(_n.x * wx + _n.z * wz) / Math.max(0.4, _n.y), c = o.climb; pace *= Math.max(c[1], Math.min(c[2], 1 - grade * c[0])); }
  if (pace > 0 && (want.x || want.z)) pace *= 0.12 + 0.88 * sat(0.25 + 0.75 * Math.cos(angleDelta(a.yaw, Math.atan2(want.x, want.z))));   // (it goes where it faces: first it turns, then it is off)
  stride(a, G, nav, dt, wx, wz, pace, want.stiff, _out); if (a.dead) return 0;
  _hit.a = a; _hit.o = o; contacts(a, stage.physics, nav, dt, P.y + Math.min(a.height * 0.45, a.radius + 0.2), _hit);
  if (want.pace > 0 && (want.x || want.z)) a.yaw = dampAngle(a.yaw, Math.atan2(want.x, want.z), o.turn ?? 7, dt); return Math.hypot(_out.x, _out.z);
}
const _hit = { a: null, o: null, skip(b) { return this.o.skip ? this.o.skip(this.a, b) : false; }, shove(b, vx, vy, vz) { this.o.shoulder(b, vx, vy, vz); }, struck(b, closing, nrm) { this.o.struck(this.a, b, closing, nrm); } };

/** what is left of a body once nobody is at home in it, for one step: it falls if it is off the ground, slides to a stop if not → false once it is out of the world */
export function settle(a, stage, dt, floor) {
  const P = a.pos, G = stage.ground; if (a.airborne || a.fly > 0) { a.fly = 0; const how = fall(a, G, dt, floor, _land); if (how > 0) a.foot = _land.y; return how >= 0; }
  const dr = Math.exp(-4 * dt); a.vel.x *= dr; a.vel.z *= dr; const nx = P.x + a.vel.x * dt, nz = P.z + a.vel.z * dt, h = G.heightOf(a.surf, nx, nz); if (h > -1e8 && Math.abs(h - P.y) < 1.4) { P.x = nx; P.z = nz; P.y = damp(P.y, h, 20, dt); } else { P.x = nx; P.z = nz; a.airborne = true; a.vel.y = 0; } return true;
}

