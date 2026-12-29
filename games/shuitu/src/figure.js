// Figure — what one of them looks like: the library's model of its kind, in the size and the nature it has, moved by what it is doing. It is only ever shown: on the raft, at the jetty and
// on the land it is the same figure, and a fight that nobody watches has none.
import * as N from 'ningine';
import { makeCreature as made, creatureLod } from '@ningine/assets';
const OLD = { stove: 'sop', parasol: 'bell', beads: 'dash', porcelain: 'dash', bellows: 'blow', bonsai: 'shell', bamboo: 'hex', straw: 'straw', cracker: 'burr', snow: 'nib', clay: 'brute', cloth: 'fox', gourd: 'sop', teapot: 'shell', ox: 'brute', kite: 'ray', lotus: 'hop', tile: 'shell', magnet: 'lode', drum: 'coat', rattan: 'nib', kun: 'ray', candle: 'warden' };   // (stand-ins, until everybody has a body of his own)
const makeCreature = (atm, k, o) => { const c = made(atm, OLD[k], { scale: o.scale * 1.3 }); c.free = () => { c.mat.dispose(); c.mesh.skeleton.dispose(); }; return c; };
import { BALANCE as B } from './balance.js';
import { KINDS } from './bestiary.js';
const { THREE } = N, UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _v = new THREE.Vector3();

export class Figure {
  constructor(atm, rec) { this.atm = atm; this.rec = rec; this.group = new THREE.Group(); this.pos = this.group.position; this.yaw = 0; this.tilt = new THREE.Vector3(0, 1, 0); this.flash = 0; this.lift = 0; this.pop = 0; this.shift = new THREE.Vector3(); this.speed = 0; this.make(); }
  make() {
    const r = this.rec, K = KINDS[r.kind], k = B.size[(r.size || 1) - 1].k; if (this.c) { this.c.group.removeFromParent(); this.c.free(); } this.K = K; this.k = k;
    this.c = makeCreature(this.atm, r.kind, { scale: k, nature: r.nature === undefined ? K.born : r.nature, form: r.form }); this.anim = this.c.anim; this.mat = this.c.mat; this.girth = this.c.girth; this.group.add(this.c.group); this.tall = K.tall * k;
  }
  /** it has another nature, or another form, now */
  become(nature, form) { this.rec = { ...this.rec, nature, form }; this.make(); this.pop = 1; }
  /** a gesture: 'act' (making ready takes `wind` seconds of it), 'bite', 'hit', 'land', 'down' … */
  cue(name, o) { return this.anim.fire(name, o); }
  hit(dx, dz, k = 1) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; this.anim.fire('hit', { ctx: { hx: lx, hz: lz || -1 }, weight: Math.min(1, 0.4 + k) }); this.anim.kick(lx, lz, 0.6 + k); this.flash = Math.min(1, this.flash + 0.7); }
  /** one frame. m: {speed (m/s), air, frozen, dead, wet, ice, soot, up: which way the ground faces} */
  update(dt, m = {}) {
    const a = this.anim, u = this.mat.uniforms, spec = this.c.spec, base = m.dead ? 'rest' : m.air ? 'flail' : m.speed > 0.25 ? 'walk' : m.base || 'idle'; this.speed = N.damp(this.speed, m.speed || 0, 10, dt); a.frozen = !!m.frozen; a.play(a.clips[base] ? base : 'idle', base === 'flail' ? 0.12 : 0.28); a.advance((this.speed * dt) / (spec.stride * this.k));
    const dy = N.wrapAngle(this.yaw - (this._y ?? this.yaw)); this._y = this.yaw; a.update(dt, { speed: this.speed / this.k, turn: dt > 0 ? dy / dt : 0, vx: 0, vz: this.speed });
    this.flash = Math.max(0, this.flash - dt * 5); u.uFlash.value = this.flash * 0.4; u.uFrost.value = N.damp(u.uFrost.value, m.frozen ? 1 : m.ice || 0, 9, dt); u.uWet.value = N.damp(u.uWet.value, m.wet || 0, 5, dt); u.uSoot.value = N.damp(u.uSoot.value, m.soot || 0, 3, dt);
    this.pop = Math.max(0, this.pop - dt * 2.2); const s = 1 + Math.sin(this.pop * Math.PI * 3) * this.pop * 0.22; this.c.group.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.tilt.lerp(m.up ? _n.copy(m.up) : UP, 1 - Math.exp(-6 * dt)).normalize();
    _q.setFromUnitVectors(UP, _v.copy(this.tilt).lerp(UP, 0.25).normalize()); this.group.quaternion.setFromAxisAngle(UP, this.yaw).premultiply(_q); if (this.c.update) this.c.update(dt, a.time);
  }
  dispose() { this.group.removeFromParent(); this.c.free(); }
}
export { creatureLod };
