// The view — a land, and whoever is in it, as they are seen. It builds the place, shows the herds while they are being set out, and shows a battle while it runs: it reads the battle (battle.js) and
// hears what happens in it (`tell`), and changes nothing there. Its own dice are the effects' (fx.rng): a battle that is watched and one that is not unfold alike.
import * as N from 'ningine';
import { ElbowRoom } from '@ningine/gameplay';
import { Creature, Growths, EL, groundTex, cloudBank, loadSkies, dressing, makeProp, creatureLod, loadProps } from '@ningine/assets';
import { BALANCE, THINGS } from '../balance.js';
import { BEASTS } from '../bestiary.js';
import { Battle } from '../battle.js';
import { Bars } from './bars.js';
import { Mark } from './mark.js';
import { Doings } from './doings.js';
import { Country, wide } from '../country.js';
const { THREE, COVER, SPR: S } = N, F = BALANCE.field, hash = (k) => { const s = Math.sin(k * 12.9898) * 43758.5453; return s - Math.floor(s); };
Object.assign(N.Stage.prototype, dressing);

/** what is shown of things, besides what a land has: loaded once, before anything is shown */
export const THING_PROPS = ['seed', 'gem', 'bamboo', 'pillar', 'snowball', 'quill', 'firebloom', 'spring', 'frostbloom', 'voltbloom', 'windseed', 'boulder', 'bouncer', 'berrybush', 'nest'];
/** the names of all that is always there */
export const THINGS_THERE = [...THING_PROPS, ...['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'].map((e) => 'growth_' + e)];
export const loadThings = () => Promise.all([loadProps(THING_PROPS), Growths.load(), loadSkies()]);
const GOLD = [1.0, 0.86, 0.52], CORAL = [1.0, 0.52, 0.46], SIDE = [GOLD, CORAL];   // (the only thing that is drawn differently for one side and the other: the line over a head)
const JOLT = { overload: 0.55, burgeon: 0.5, shatter: 0.25, burst: 0.2, aggravate: 0.25, hyperbloom: 0.3 };
const SOUND = { vaporize: 'hiss', melt: 'plip', overload: 'boom', charged: 'zap', superconduct: 'shatter', frozen: 'freeze', shatter: 'shatter', swirl: 'gust', crystal: 'star', burning: 'ignite', bloom: 'puff', burst: 'puff', burgeon: 'boom', hyperbloom: 'zap', quicken: 'zap', aggravate: 'thunder', spread: 'puff', condense: 'plip' };

/** somebody, as they are seen: a creature, and where it stands */
class Figure {
  /** c: the creature it is, if there is one already (it comes off the ledge) */
  constructor(view, unit, side, c = null) {
    const B = BEASTS[unit.kind], T = BALANCE.tiers[(unit.tier || 1) - 1]; this.view = view; this.unit = unit; this.side = side; this.size = (B.size || BALANCE.size) * T.size; const el = unit.nature !== undefined ? unit.nature : B.el; this.c = c || new Creature(view.atm, unit.kind, { scale: this.size, element: el }); this.c.setScale(this.size); this.c.group.rotation.x = 0; view.root.add(this.c.group); this.poke = 0; this.trip = null; this.picked = false;   // (poke: it has just been touched; trip: it is on its way by itself, through the air)
    this.grown = el ? 1 : 0; this.el = el; this.pos = new THREE.Vector3(unit.x || 0, 0, unit.z || 0); this.prev = this.pos.clone(); this.yaw = side || c ? 0 : Math.PI; this.wet = this.char = this.rime = 0; this.flash = 0; this.shift = new THREE.Vector3(); this.held = false; this.age = Math.random() * 9; this.fly = B.fly || 0; this.m = { ground: view.footAt, wind: [0, 0], look: null }; this.see = new THREE.Vector3(); this.c.body.onStep = (p, l, v) => view.step(this, p, v);
  }
  /** it has turned: what it had grown falls away, and the other comes */
  turn(el) { this.el = el; this.grown = 0; this.c.wear(el, this.view.eng.tweens, 0.9); }
  /** what a battle has done to it is over: it is whole, dry and on its feet */
  fresh() { const B = BEASTS[this.unit.kind], T = BALANCE.tiers[(this.unit.tier || 1) - 1], U = this.c.mat.uniforms; this.a = null; this.leaves = false; this.gone = this.wet = this.char = this.rime = this.flash = 0; this.tongue = undefined; this.shed = this.sinks = false; if (this.c.bones.husk) this.c.bones.husk.scale.setScalar(1); U.uDissolve.value = U.uFrost.value = U.uFlash.value = 0; U.uSoak.value.set(0, 0, 0, 0); this.shift.set(0, 0, 0); this.size = (B.size || BALANCE.size) * T.size; this.c.setScale(this.size); this.c.group.visible = true; this.c.body.fresh(); this.c.play(this.mood || 'idle', 0); }
  dispose() { this.c.dispose(); }
}

export class View {
  /** app: {eng, atm, post, particles, ribbons, icons, rig, audio, opt}; def: a land (lands.js: makeLand) */
  constructor(app, def) {
    Object.assign(this, { app, def, eng: app.eng, atm: app.atm, rig: app.rig, audio: app.audio, fx: app.fx }); const th = def.theme, p = th.post || {}; app.post.params.set(p.bloom ?? 0.7, p.saturation ?? 1.12, p.contrast ?? 1.06, (p.vignette ?? 0.3) + 0.16); app.post.mBright.uniforms.th.value = p.threshold ?? 0.84;   // (the corners a little darker: the board is what one looks at)
    this.stage = new N.Stage(app, def, { groundTexture: groundTex, cloudBank }); this.root = this.stage.root; this.eng.scene.add(this.root); this.stage.setQuality(this.eng.quality); this.fx.wetAt = (x, z, y) => this.stage.liquidAt(x, z, y - 0.1)?.kind; this.fx.icyAt = (x, z) => { const L = this.battle && this.battle.land, k = L ? L.index(x, z) : -1; return k >= 0 && L.kind[k] === 'ice'; }; this.atm.bend([]);
    this.growths = new Growths(this.atm, this.root, { level: () => (this.eng.quality < 0.8 ? 2 : 1) }); this.bars = new Bars(this.root, this.atm); this.elbow = new ElbowRoom(this.stage, { solid: (a, b) => !b.sensor }); this.mark = new Mark(this.stage, this.root); this.doings = new Doings(this); this.country = new Country(this.stage, def); this.figures = new Map(); this.objects = new Map(); this.flying = new Map(); this.battle = null; this.running = false; this.painted = new Set(); this.scar = null; this.cry = 0; this.t = 0; this.decor = []; this.leaving = new Set();
    for (const f of def.fixtures || []) { const { mesh } = makeProp(this.atm, f.look, { scale: THINGS[f.look] && THINGS[f.look].r && f.look === 'boulder' ? THINGS.boulder.r : 1 }); this.stage.addProp(mesh, { x: f.x, z: f.z }); this.decor.push(mesh); }
    this.beds = this.country.nests.map((q) => { const { mesh } = makeProp(this.atm, 'nest', { lod: () => 1 }); mesh.userData.loose = true; mesh.visible = false; this.stage.addProp(mesh, { x: q.x, z: q.z, rot: q.i * 2.1 }); return { mesh, q, y: mesh.position.y, k: 0, v: 0, fit: 1 }; }); this.offered = false;   // (see bedsFrame)
    this.paint = new N.GroundPaint(this.atm, { x0: -F.w / 2 - F.margin, z0: -F.d / 2 - F.margin, nx: Math.ceil((F.w + 2 * F.margin) / F.cell), nz: Math.ceil((F.d + 2 * F.margin) / F.cell), cell: F.cell }); this.last = {};
  }
  dispose() { for (const f of this.leaving) f.dispose(); this.leaving.clear(); this.clearBattle(); for (const f of this.figures.values()) f.dispose(); this.figures.clear(); this.growths.dispose(); this.bars.dispose(); this.mark.dispose(); this.paint.dispose(); this.app.words.clear(); this.app.particles.clear(); this.app.ribbons.clear(); this.stage.dispose(); }

  // ── before a battle: who stands where ──
  yAt(x, z) { const y = this.stage.yAt(x, z), lq = this.stage.liquidAt(x, z, y); return lq && !lq.frozen ? Math.max(y, lq.level - 0.35) : y; }
  /** the herds as they are set out just now: [[units], [units]], and the things among them; each is known by its id */
  setOut(herds, gifts = [], hide = null) {
    const keep = new Set(); herds.forEach((h, side) => h.forEach((u) => { keep.add(u.id); let f = this.figures.get(u.id); if (!f) { this.figures.set(u.id, (f = new Figure(this, u, side))); if (hide === u.id) { f.hidden = true; f.c.group.visible = false; } else f.c.fire('land'); f.pos.set(u.x, this.yAt(u.x, u.z) + f.fly, u.z); } if (!f.held && (f.pos.x !== u.x || f.pos.z !== u.z)) { f.pos.set(u.x, this.yAt(u.x, u.z) + f.fly, u.z); f.prev.copy(f.pos); } f.unit = u; f.mood = u.rest ? 'sleep' : null; f.look = u.rest ? 0.35 : undefined; const el = u.nature !== undefined ? u.nature : BEASTS[u.kind].el; if (el !== f.el) f.turn(el); }));
    for (const [id, f] of this.figures) if (!keep.has(id)) { f.dispose(); this.figures.delete(id); }
    const have = new Set(gifts.map((g) => g.id)); for (const [id, o] of this.objects) if (!have.has(id)) { o.mesh.removeFromParent(); this.objects.delete(id); } for (const g of gifts) { let o = this.objects.get(g.id); if (!o) { const { mesh } = makeProp(this.atm, g.kind, { scale: g.kind === 'boulder' ? THINGS.boulder.r : 1 }); mesh.receiveShadow = false; this.root.add(mesh); this.objects.set(g.id, (o = { mesh, kind: g.kind, at: new THREE.Vector3() })); mesh.position.set(g.x, this.yAt(g.x, g.z), g.z); } o.at.set(g.x, this.yAt(g.x, g.z), g.z); }
  }
  /** how high the ground is under a foot (null: there is none) */
  footAt = (x, z) => { const y = this.stage.markAt(x, z); return y < -1e8 ? null : y; };
  /** somebody has put a foot down: what is under it says what comes of that, and how heavy it is how much */
  step(f, p, v) {
    const W = BEASTS[f.unit.kind].mass, big = W >= 12, fx = this.fx, r = fx.rng; if (!f.c.group.visible) return; const lq = this.stage.liquidAt(p.x, p.z, p.y); if (lq && !lq.frozen) { if (r.next() < 0.6) fx.splash(p.x, lq.level, p.z, 0.22 + Math.min(0.5, W * 0.05)); return; }
    if (big) { fx.dust(p.x, p.y, p.z, 9, 0xd8ccb0, 1.1); this.shake(0.10); this.say('thud', p, 0.7, 0.55); } else if (v > 1 && r.next() < 0.25 + W * 0.06) fx.dust(p.x, p.y, p.z, 1, this.def.dust ?? 0xd8d0b8, 0.22 + W * 0.02);
  }
  figure(id) { return this.figures.get(id) || null; }
  // ── in the hand ──
  /** whoever stood on the ledge stands in the world now, at a point of it: that one, not another like it */
  adopt(u, c, at) { const f = new Figure(this, { ...u, x: at.x, z: at.z }, 0, c); f.pos.set(at.x, at.y + 0.3, at.z); f.c.group.position.copy(f.pos); this.figures.set(u.id, f); return f; }
  disown(f) { for (const [id, q] of this.figures) if (q === f) this.figures.delete(id); f.c.group.removeFromParent(); return f.c; }
  rename(f, u) { this.disown(f); this.root.add(f.c.group); this.figures.set(u.id, f); f.unit = u; }
  /** somebody, or some thing, is taken up (H: hand.js: {f} or {o}) */
  lift(H) { const f = H.f; if (f) { f.held = true; f.trip = null; f.look = 0; this.offered = true; } }
  /** how many pixels a metre is, where the camera looks */
  get metre() { return this.eng.height / (2 * this.rig.dist * Math.tan((this.rig.camera.fov * Math.PI) / 360)); }
  /** how tall it is on the screen just now, in pixels */
  tallOn(H) { return (H.f ? H.f.c.tall : 1) * this.metre * Math.cos(this.rig.pitch); }
  spotOf(o, out = {}) { this.rig.project(this._v.copy(o.mesh.position).setY(o.mesh.position.y + 0.5), this.eng.width, this.eng.height, out); out.r = 26; return out; }
  /** it hangs over a point of the ground, drawn a little toward the place that is meant */
  carry(H, x, z, to) { const k = to ? 0.38 : 0, X = N.lerp(x, to ? to.x : x, k), Z = N.lerp(z, to ? to.z : z, k), y = Math.max(-0.6, this.yAt(X, Z)) + 0.75; if (H.f) H.f.pos.set(X, y + H.f.fly * 0.5, Z); else if (H.o) (H.o.to = H.o.to || new THREE.Vector3()).set(X, y, Z); this.over = to ? this._over.set(to.x, Math.max(-0.6, this.yAt(to.x, to.z)) + 1.2, to.z) : null; }
  _over = new THREE.Vector3();
  unhand(H) { if (H.f) H.f.held = false; if (H.o) H.o.to = null; this.over = null; this.offered = false; }
  /** a nest is only there while somebody lies in it, or somebody is in the hand who might (offered): it comes up out of the grass, the blades make way for it, it is as wide as whoever lies in it needs, and once it is gone there is nothing but grass again */
  bedsFrame(dt) {
    const used = new Map(); if (!this.battle) for (const f of this.figures.values()) if (f.unit.rest && !f.side) used.set(f.unit.nest, f.unit);
    for (const b of this.beds) { const u = used.get(b.q.nest), want = !this.battle && (this.offered || !!u), m = b.mesh; if (want !== m.visible) { if (want) { m.visible = true; b.k = b.v = 0; this.stage.lay(b, b.q.x, b.q.z, 0.78); } else if (b.k < 0.05) { m.visible = false; this.stage.lay(b); } } if (!m.visible) continue; b.v += (((want ? 1 : 0) - b.k) * 340 - b.v * 24) * dt; b.k += b.v * dt; b.fit = N.damp(b.fit, u ? N.clamp(wide(u) * 1.5, 1, 1.3) : 1, 9, dt); m.scale.setScalar(Math.max(0.05, 0.3 + 0.7 * b.k) * 0.86 * b.fit); m.position.y = b.y - 0.3 * (1 - b.k); }
  }
  /** it goes where it belongs by itself, from where it is: in a jump `high` metres high, or let fall */
  hop(id, high = 1.1) { const f = this.figures.get(id), o = this.objects.get(id); if (f) { f.held = false; f.trip = { a: f.c.group.position.clone(), t: 0, T: high ? 0.20 + f.c.group.position.distanceTo(f.pos) * 0.020 : 0.10, high }; } else if (o) { o.to = null; o.hop = 1; } }
  /** it has been given its place, and comes down on it with all it weighs */
  settle(id, high = 0) { this.hop(id, high); }
  /** it is down */
  landed(f) { const P = f.pos; f.trip = null; f.c.fire('land'); f.c.body.thump(5, f.size); this.fx.dust(P.x, P.y - f.fly, P.z, 7, 0xe8e2d4, 0.7); this.say('thud', P, 1.45, 0.5); }
  /** it goes its own way, toward whoever looks on, and is gone */
  sendOff(f) { this.disown(f); this.root.add(f.c.group); this.leaving.add(f); f.held = false; f.look = 0; f.mood = 'air'; const a = f.c.group.position.clone(); this.eng.uiTweens.run(0.5, (k) => { f.pos.set(a.x, a.y + Math.sin(k * Math.PI * 0.8) * 1.1 - k * k * 2.6, a.z + k * 3.2); }, { ease: (u) => u, onDone: () => { this.leaving.delete(f); f.dispose(); } }); }
  /** the point of the ground under a pixel → {x, z, y} */
  ground(px, py) { const E = this.eng, o = this._o1, d = this._o2; this.rig.ray(px, py, E.width, E.height, o, d); let y = 0, x = 0, z = 0; for (let k = 0; k < 4; k++) { const t = d.y < -0.02 ? (y - o.y) / d.y : 60; x = o.x + d.x * t; z = o.z + d.z * t; const h = this.yAt(x, z); y = h > -5 ? h : 0; } return { x, y, z }; }
  _o1 = new THREE.Vector3(); _o2 = new THREE.Vector3();
  /** where a figure is on the screen: the middle of it, and how large (r) */
  spot(f, out = {}) { const E = this.eng, g = f.c.group.position, h = f.c.tall; this.rig.project(this._v.set(g.x, g.y + h * 0.5, g.z), E.width, E.height, out); const a = out.x, b = out.y; this.rig.project(this._v.set(g.x, g.y + h, g.z), E.width, E.height, out); out.r = Math.max(18, Math.abs(b - out.y) * 1.1); out.x = a; out.y = b; return out; }
  /** who, or which thing, is under a pixel. mine: only one's own; but: not that one; near: how close to its middle, of 1 → {f, id} | {o, id} | null */
  pick(px, py, mine = false, but = null, near = 1) {
    let best = null, bd = near; const q = {}; for (const [id, f] of this.figures) { if (id === but || (mine && f.side) || (f.a && !f.a.alive)) continue; this.spot(f, q); const d = Math.hypot(px - q.x, (py - q.y) * 0.9) / Math.max(q.r * 1.15, 26); if (d < bd) { bd = d; best = { f, id }; } }
    for (const [id, o] of this.objects) { if (typeof id !== 'string' || id === but) continue; const p = o.mesh.position; this.rig.project(this._v.set(p.x, p.y + 0.5, p.z), this.eng.width, this.eng.height, q); const d = Math.hypot(px - q.x, py - q.y) / 34; if (d < bd) { bd = d; best = { o, id }; } } return best;
  }
  /** three have become one: they run together, and there it stands. (Said before the three are taken out of the herds: it is they who run) */
  grow({ into, of }) {
    const x = into.x, z = into.z, y = this.yAt(x, z), T = this.eng.uiTweens; for (const id of of) { const f = this.figures.get(id); if (!f) continue; this.figures.delete(id); this.leaving.add(f); const a = f.c.group.position.clone(); f.held = false; f.trip = null; f.look = Math.atan2(x - a.x, z - a.z); f.mood = 'walk'; T.run(0.34, (k) => { f.pos.set(N.lerp(a.x, x, k), N.lerp(a.y, y, k) + Math.sin(k * Math.PI) * 0.9, N.lerp(a.z, z, k)); }, { ease: N.Ease.cubicIn, onDone: () => { this.leaving.delete(f); f.dispose(); } }); }
    const el = into.nature !== undefined ? into.nature : BEASTS[into.kind].el, c = EL[el || 'phys']; T.delay(0.33, () => { if (!this.figures.has(into.id)) return; const f = this.figures.get(into.id); f.c.group.visible = true; f.hidden = false; f.c.fire('grow'); f.c.body.thump(7, f.size); this.fx.m({ pos: [x, y + 0.8, z], count: 18, frame: [S.star, S.petal], life: [0.6, 1.1], speed: [2, 5.5], ringOut: 0.7, drag: 1.6, size: [0.18, 0.36], color: c.hi, colorEnd: c.color, spin: 4 }); this.fx.dust(x, y, z, 12, 0xf0e8d8, 1); this.shake(0.25); this.say('grow', f.pos); this.say('cry_' + into.kind, f.pos, 0.86); });
  }

  // ── a battle ──
  /** setup: {seed, herds, gifts}; rest: those who sit it out: they trot off. The figures that stand there already are the ones that fight */
  begin(setup, rest = []) {
    this.mark.hide(); this.offered = false; this.setOut([[...setup.herds[0], ...rest], setup.herds[1]], []); for (const o of this.objects.values()) o.mesh.removeFromParent(); this.objects.clear(); for (const d of this.decor) d.visible = false; this.eng.reset(); const n = this.paint.nx * this.paint.nz; this.scar = new Float32Array(n); this.painted.clear(); this.paint.clear();
    this.battle = new Battle({ stage: this.stage, def: this.def, seed: setup.seed, herds: setup.herds, things: setup.gifts || [], tell: (what, d) => this.hear(what, d) }); for (const a of this.battle.beasts) { const f = this.figures.get(a.unit.id); a.fig = f; f.a = a; a.shift = f.shift; a.girth = f.c.girth; f.pos.copy(a.pos); f.prev.copy(a.pos); } for (const u of rest) { const f = this.figures.get(u.id); if (f) f.leaves = true; } this.running = true; return this.battle;
  }
  clearBattle() { if (!this.battle) return; for (const o of this.flying.values()) this.unshow(o); this.flying.clear(); for (const o of this.objects.values()) o.mesh.removeFromParent(); this.objects.clear(); for (const f of this.figures.values()) f.fresh(); this.battle.dispose(); this.battle = null; this.running = false; this.bars.clear(); this.app.words.clear(); this.app.particles.clear(); this.app.ribbons.clear(); for (const d of this.decor) d.visible = true; this.paint.clear(); this.doings.clear(); }
  fixed(h) { const B = this.battle; if (!B || !this.running) return; for (const f of this.figures.values()) f.prev.copy(f.pos); for (const o of this.objects.values()) if (o.prev) o.prev.copy(o.t.pos); B.step(h); for (const a of B.beasts) a.fig.pos.copy(a.pos); }
  say(name, p, pitch = 1, vol = 1) { if (!this.audio || this.silent) return; const o = this.rig.project(this._v.set(p.x, p.y ?? 0, p.z), 1, 1); this.audio.play(name, pitch, vol, N.clamp((o.x - 0.5) * 1.2, -0.8, 0.8)); }
  _v = new THREE.Vector3();
  shake(k) { if (!this.silent && this.app.opt.shake) this.rig.shake(k); }

  /** something has happened in the battle that may be worth showing */
  hear(what, d) {
    if (this.silent) return this.unseen(what, d); if (this.app.onTell) this.app.onTell(what, d); if (this.doings.hear(what, d)) return; const fx = this.fx, r = fx.rng;
    switch (what) {
      case 'react': { const { rx, at } = d, el = d.d.with === 'wind' || d.d.with === 'stone' ? d.d.el : d.d.with; if (at.host && at.host.ground && !JOLT[rx]) { if (!this.often(rx, at)) { fx.stir(rx, at.x, at.y, at.z, el); if (SOUND[rx] && r.next() < 0.3) this.say(SOUND[rx], at, 1.1, 0.35); } break; } else if (this.often(rx, at)) { /* (one flourish in one place is enough) */ } else if (rx === 'burst') { fx.hit('flora', at.x, at.y + 0.4, at.z, 1.3); fx.kick(at.x, at.y, at.z, 2.4, 0xb8d890); } else fx.reaction(rx, at.x, at.y, at.z, el); if (JOLT[rx]) this.shake(JOLT[rx]); if (SOUND[rx]) this.say(SOUND[rx], at, 1, rx === 'burning' ? 0.6 : 1); this.app.words.say(rx, at); break; }
      case 'gush': { const now = this.t, k = N.clamp(d.units * 0.5, 0.35, 1.1); if (d.el === 'wind' && now - (this.last.wind || 0) < 0.04) break; this.last[d.el] = now; if (d.r > 2.4) { const n = Math.round(d.r * 3); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, q = d.r * (0.35 + 0.6 * r.next()); this.spit(d.el, d.x + Math.cos(a) * q, d.y, d.z + Math.sin(a) * q, k * 0.7); } fx.kick(d.x, d.y - 0.2, d.z, d.r, EL[d.el].hi); } else this.spit(d.el, d.x, d.y, d.z, k); if (d.from) for (let i = 1; i < 5; i++) this.spit(d.el, N.lerp(d.from[0], d.x, i / 5), N.lerp(d.from[1], d.y, i / 5), N.lerp(d.from[2], d.z, i / 5), 0.5); this.say('shot_' + d.el, d, 0.9 + r.next() * 0.2, 0.7); break; }
      case 'deed': { const f = d.a.fig, D = d.a.act.d; f.shot = f.c.fire('act', { dur: D.takes }); if (this.t - this.cry > 0.5 && r.next() < 0.6) { this.cry = this.t; this.say('cry_' + d.a.kind, d.a.pos, 1.16 - d.a.tier * 0.12); } break; }
      case 'mimic': { const f = d.a.fig, clip = f.c.anim.clips[CLIP[d.name] || d.name] ? CLIP[d.name] || d.name : null; if (clip) { f.c.anim.stop(f.shot, 0.1); f.shot = f.c.fire(clip, { dur: d.a.act.d.takes }); f.shot.t = d.a.act.t; } break; }
      case 'borne': case 'thrown': { const a = d.a, v = a.vel; if (what === 'borne') { fx.whirl(a.pos.x, a.pos.y - 0.8, a.pos.z, 1.3 + (a.radius || 0.4), 18, 0xf4fbff, { speed: 7, h: 2.4, rise: 9 }); fx.puff(a.pos.x, a.pos.y - 0.4, a.pos.z, 7, 1.4, 0xffffff, 0.5, 0.9); this.say('gust', a.pos, 1.25, 0.8); if (!a.fig) break; } const g = this.footAt(a.pos.x, a.pos.z), h = g === null ? 3 : Math.max(0, a.pos.y - g), down = Math.sqrt(Math.max(0, v.y * v.y + 48 * h)); a.fig.hard = !a.fly && down > BALANCE.blow.fall[0]; a.fig.c.body.toss(v.x, v.y, v.z, (v.y + down) / 24, a.fig.hard); break; }
      case 'hurt': { const f = d.a.fig; if (!f) break; f.flash = Math.max(f.flash, Math.min(0.85, d.n / 16)); { const by = d.how.by && d.how.by.pos, P = d.a.pos, q = r.next() * 6.283; if (d.n > 2.5) f.c.body.kick(by ? P.x - by.x : Math.cos(q), by ? P.z - by.z : Math.sin(q), Math.min(1.5, 0.25 + d.n / 16)); } if (d.n > 7 && !f.c.anim.has('hurt')) { f.c.fire('hurt'); this.say('thud', d.a.pos, 1.1, Math.min(1, d.n / 22)); } if (d.how.by && d.n > 4) fx.sparks(d.a.pos.x, d.a.mid, d.a.pos.z, 4, 0xfff0d0, 5); break; }
      case 'mend': if (r.next() < 0.35) fx.m({ pos: [d.a.pos.x, d.a.mid, d.a.pos.z], count: 1, frame: S.star, radius: d.a.radius, life: [0.6, 0.9], vel: [0, 1.2, 0], size: [0.14, 0.24], color: EL[d.a.own] ? EL[d.a.own].hi : 0xffffff, alpha: 0.9 }); break;
      case 'turned': { const P = d.a.pos, f = d.a.fig; f.turn(d.el); if (d.el) { fx.turn(d.el, P.x, d.a.mid, P.z, d.a.radius * 2.2, P.y); this.say('nature', P); this.app.words.name(d.el, d.a); f.c.fire('grow'); } else fx.spent(d.was, P.x, d.a.mid, P.z, P.y); break; }
      case 'pop': fx.explosion(d.a.pos.x, d.a.pos.y, d.a.pos.z, 1.8, 0xd06a20, 0xffe0a0); this.shake(0.3); this.say('break', d.a.pos); d.a.fig.shed = true; break;
      case 'quills': this.say('whoosh', d.a.pos, 1.3); fx.dust(d.a.pos.x, d.a.pos.y, d.a.pos.z, 5); break;
      case 'stomp': { const P = d.x !== undefined ? { x: d.x, y: d.a.pos.y, z: d.z } : d.a.pos, big = d.big ? 1.6 : 1; fx.kick(P.x, P.y, P.z, d.r, 0xd8ccb0, Math.round(d.r * 8)); fx.spray(P.x, P.y + 0.2, P.z, 9 * big, S.chunk, 0x9a8a78, { speed: [2, 6], gravity: 17, size: [0.14, 0.34], spin: 9 }); const q = this.battle.land.at(P.x, P.z), icy = q && q.icy; fx.decal(S.crack, P.x, P.y, P.z, d.r * 1.5, icy ? 0xf0fbff : 0x2a1c10, 2.6, { alpha: icy ? 0.75 : 0.5 }); this.shake(0.28 * big); this.say(d.big ? 'rumble' : 'thud', P, d.big ? 1 : 0.8, 1.2); break; }
      case 'pulse': fx.crawl(d.a.pos.x, d.a.pos.y, d.a.pos.z, d.r, 9, d.a.nature === 'volt' ? 0x9a68ff : EL[d.a.nature || 'phys'].color, 0.12); fx.arcs(d.a.pos.x, d.a.mid, d.a.pos.z, d.r * 0.7, 5, 0xb890ff, 0.12, 0.18); this.say('zap', d.a.pos, 0.8, 1.3); this.shake(0.2); break;
      case 'streak': { const c = EL[d.el || 'phys']; if (d.el === 'volt') this.app.ribbons.bolt(d.from, d.to, { width: 0.3, color: c.color, life: 0.26, jag: 0.3, forks: 1 }); else for (let i = 0; i < 7; i++) this.spit(d.el || 'phys', N.lerp(d.from[0], d.to[0], i / 6), N.lerp(d.from[1], d.to[1], i / 6), N.lerp(d.from[2], d.to[2], i / 6), 0.45); this.say('whoosh', d.a.pos, 1.2, 0.8); break; }
      case 'rush': this.say('whoosh', d.a.pos, 0.8); break; case 'hop': this.say('whoosh', d.a.pos, 1.1, 0.7); fx.dust(d.a.pos.x, d.a.pos.y, d.a.pos.z, 5); break;
      case 'landed': d.a.fig.c.body.thump(d.vy, d.a.fig.size); if (d.vy > 4) { d.a.fig.c.fire('land'); fx.dust(d.a.pos.x, d.a.pos.y, d.a.pos.z, 4); if (d.vy > 7) this.say('thud', d.a.pos, 0.9, 0.7); } break;
      case 'gust': { const [ux, uz] = d.dir || [0, 0]; for (let i = 0; i < 22; i++) { const a = d.all ? r.next() * 6.283 : Math.atan2(uz, ux) + r.range(-0.55, 0.55), s = r.range(7, 14), q = r.range(0.2, 1.6); fx.p.emit({ pos: [d.x + Math.cos(a) * q, d.y + r.range(-0.4, 0.7), d.z + Math.sin(a) * q], count: 1, frame: [S.gust, S.leaf, S.gust, S.dust], blend: 'alpha', life: [0.35, 0.65], vel: [Math.cos(a) * s, r.range(0, 1.4), Math.sin(a) * s], drag: 1.8, size: [0.3, 0.75], color: d.el && d.el !== 'wind' ? EL[d.el].hi : 0xe4fff4, alpha: 0.75, spin: 6 }); } this.say('gust', d, 1, 1.3); break; }
      case 'whirl': this.say('gust', d.w.pos, 0.7, 1.2); break;
      case 'arc': this.app.ribbons.bolt(d.from, d.to, { width: d.big ? 0.3 : 0.2, color: 0xb48cff, life: 0.2, jag: 0.5 }); fx.forks(d.to[0], d.to[1], d.to[2], 2, 0xb088ff, 0.7, 0.4); this.say('zap', { x: d.to[0], y: d.to[1], z: d.to[2] }, 1.1, 0.7); break;
      case 'bolt': { const [x, y, z] = d.to, top = [x + r.range(-2, 2), y + (d.small ? 6 : 18), z + r.range(-2, 2)]; for (const [w, c] of [[d.small ? 0.35 : 0.6, 0xa070ff], [0.14, 0xffffff]]) this.app.ribbons.bolt(top, [x, y, z], { width: w, color: c, life: 0.24, jag: 0.9, forks: 2 }); if (!d.small) { fx.hit('volt', x, y + 0.6, z, 2); fx.kick(x, y, z, 2.6); this.shake(0.4); this.say('thunder', { x, y, z }, 1, 1); } break; }
      case 'omen': { const c = d.volt ? 0xc8a8ff : d.fire ? 0xffa050 : 0xd8c8a8, y = this.stage.yAt(d.x, d.z); fx.decal(S.dust, d.on ? d.on.pos.x : d.x, y, d.on ? d.on.pos.z : d.z, d.r * 2.2, c, d.t, { alpha: 0.42, grow: 0.5 }); if (d.fire) fx.p.emit({ pos: [d.x + 3, y + 14, d.z - 5], count: 1, frame: S.chunk, blend: 'alpha', life: [d.t, d.t], vel: [-3 / d.t, -13.6 / d.t, 5 / d.t], size: [0.5, 0.5], color: 0xff8030, spin: 8, fadeOut: 0.05 }); break; }
      case 'weather': this.app.onWeather(d); this.say('gale', { x: 0, y: 0, z: 0 }); break;
      case 'knock': fx.sparks(d.x, d.y, d.z, 6 * d.k, 0xfff0d0, 6); fx.dust(d.x, d.y - 0.4, d.z, 4); this.say('knock', d, 0.9, d.k); this.shake(0.12 * d.k); break;
      case 'boing': this.say('puff', d.t.pos, 1.5, 1.2); break; case 'throw': this.say('whoosh', d.a.pos, 0.9); break;
      case 'stiff': if (d.on) this.say('freeze', d.a.pos, 1.1, 0.8); else fx.hit('ice', d.a.pos.x, d.a.mid, d.a.pos.z, 0.7); break;
      case 'frail': fx.forks(d.a.pos.x, d.a.mid, d.a.pos.z, 2, 0xc8b8ff, 0.7, 0.5); break;
      case 'down': { const f = d.a.fig, P = d.a.pos; const by = d.how.by && d.how.by.pos; f.c.play('down', 0.3); f.c.body.topple(d.a.vel.x + (by ? P.x - by.x : 0), d.a.vel.z + (by ? P.z - by.z : 0)); f.gone = 0; fx.puff(P.x, P.y + 0.4, P.z, 5, 1, 0xf4f0ff, 0.4, 0.8); this.say('cry_' + d.a.kind, P, 0.72, 0.8); this.app.words.clearOf(d.a); break; }
      case 'lost': { const P = d.a.pos; if (d.how === 'sank') { const r = d.a.radius, y = Math.max(P.y, -0.3); d.a.fig.sinks = true; fx.splash(P.x, y, P.z, 1.1 + r * 1.3); fx.drops(P.x, y + 0.3, P.z, Math.round(10 + r * 16), 1.1 + r * 0.4, 0xd8f0ff); if (this.def.water[0].frozen) { fx.spray(P.x, y + 0.2, P.z, Math.round(8 + r * 10), S.crystal, 0xe4f6ff, { speed: [2.5, 5 + r * 1.6], up: 0.9, spread: 0.8, gravity: 15, size: [0.22, 0.4 + r * 0.16], colorEnd: 0x8cd0f4, spin: 9, radius: r }); this.say('break', P); } this.shake(0.2 + r * 0.25); } else if (d.how === 'burnt') fx.hit('fire', P.x, P.y + 0.6, P.z, 1.6); this.say(d.how === 'fell' ? 'fall' : 'splash', P); break; }
      case 'thing': this.show(d.t); break; case 'gone': this.drop(d.t, d.how); break;
      case 'shot': this.shoot(d.s); break; case 'missed': case 'burst': case 'popped': { const o = this.flying.get(d.s); if (o) { this.flying.delete(d.s); this.unshow(o); } if (what === 'popped') { fx.m({ pos: d.s.pos.toArray(), count: 14, frame: S.bubble, radius: d.s.r * 0.8, life: [0.4, 0.8], speed: [0.5, 2.2], size: [0.1, 0.3], color: d.s.el ? EL[d.s.el].hi : 0xe8f8ff, alpha: 0.8 }); this.say('plip', d.s.pos, 1.4, 1.6); } if (what === 'burst' && d.s.look === 'shoot') fx.hit('flora', d.s.pos.x, d.s.pos.y, d.s.pos.z, 0.9); if (what === 'burst' && d.s.look === 'snowball') this.say('thud', d.s.pos, 1.5, 0.6); break; }
      case 'shut': this.say('puff', d.a.pos, 1.2); d.a.fig.c.play('held', 0.2); break;
      case 'tongue': d.a.fig.tongue = { to: d.b, t: 0.28 }; this.say('whoosh', d.a.pos, 1.6, 0.7); break;
      case 'tie': this.say('link', d.t.a.pos, 1.3, 0.7); break; case 'grab': if (d.b.fig) d.b.fig.c.play('held', 0.15); break;
      case 'magnet': fx.gather(d.a.pos.x, d.a.pos.y, d.a.pos.z, d.r * 0.8, 22, S.chunk, 0x8a86a8, { lift: 0.9, life: 0.4, size: [0.1, 0.22] }); this.say('gust', d.a.pos, 0.6); break;
      case 'sip': { const el = Object.keys(d.M).sort((a, b) => d.M[b] - d.M[a])[0]; if (el) fx.gather(d.a.pos.x, d.a.pos.y, d.a.pos.z, d.r * 0.8, 3, fx.bit(el), EL[el] ? EL[el].color : 0xffffff, { lift: d.a.height * 0.5, life: 0.3, size: [0.14, 0.26] }); break; }
      case 'froze': if (r.next() < 0.2) this.say('freeze', d, 1.3, 0.3); break; case 'broke': if (r.next() < 0.3) fx.splash(d.x, d.y, d.z, 0.9); break;   // (a whole sheet of it breaks up at once)
      case 'end': this.app.onEnd(d); break;
    }
  }
  /** has the same reaction just been drawn, close by? */
  often(rx, at) { const L = this.drawn || (this.drawn = {}), o = L[rx]; if (o && this.t - o.t < 0.4 && Math.hypot(o.x - at.x, o.z - at.z) < 2.6) return true; L[rx] = { t: this.t, x: at.x, z: at.z }; return false; }
  /** the same while nobody looks (a battle being run to where it is wanted): only what is there afterwards counts */
  unseen(what, d) { switch (what) { case 'thing': this.show(d.t); break; case 'gone': { const o = this.objects.get(d.t); if (o) { this.objects.delete(d.t); o.mesh.removeFromParent(); } break; } case 'shot': this.shoot(d.s); break; case 'missed': case 'burst': case 'popped': { const o = this.flying.get(d.s); if (o) { this.flying.delete(d.s); this.unshow(o); } break; } case 'turned': d.a.fig.turn(d.el); break; case 'pop': d.a.fig.shed = true; break; case 'down': d.a.fig.c.play('down', 0); d.a.fig.gone = 9; break; } }
  /** everything stands where it has got to */
  catchUp() { for (const f of this.figures.values()) if (f.a) { f.pos.copy(f.a.pos); f.prev.copy(f.pos); f.yaw = f.a.yaw; } for (const o of this.objects.values()) { if (o.prev && o.t && o.t.pos) o.prev.copy(o.t.pos); o.age = 9; } this.app.words.clear(); }
  /** a mouthful of an element comes down at a point: enough to see what it is, not so much that one sees nothing else */
  spit(el, x, y, z, k) {
    const fx = this.fx, r = fx.rng; if (el === 'fire') { fx.flames(x, y, z, Math.ceil(4 * k), 0.9, 0xffd070, 0xb02808, { spread: 0.7 }); if (r.next() < 0.4) fx.embers(x, y, z, 2); } else if (el === 'water') { fx.drops(x, y, z, Math.ceil(6 * k), 0.8, 0x7cc8ff); if (r.next() < 0.5) fx.splash(x, y - 0.2, z, 0.5 * k); } else if (el === 'ice' || el === 'frozen') { fx.m({ pos: [x, y, z], count: Math.ceil(4 * k), frame: [S.flake, S.crystal], life: [0.4, 0.8], speed: [0.6, 2.4], drag: 2, size: [0.14, 0.3], color: 0xf0fbff, colorEnd: 0x9adcf8, spin: 4 }); fx.puff(x, y, z, 1, 0.8, 0xd8f0fa, 0.34, 0.3); }
    else if (el === 'volt') { fx.forks(x, y, z, Math.ceil(2 * k), 0xb088ff, 0.8 * k + 0.2, 0.4); fx.sparks(x, y, z, 3 * k, 0xc8a8ff, 5, 3); } else if (el === 'wind') { fx.whirl(x, y - 0.4, z, 0.7 + 0.5 * k, Math.ceil(5 * k), 0xdcfff0, { speed: 6, h: 1.1 }); } else if (el === 'stone') { fx.spray(x, y, z, Math.ceil(4 * k), S.chunk, 0xd8b878, { speed: [1.5, 4], gravity: 15, size: [0.12, 0.28], spin: 8 }); fx.dust(x, y - 0.3, z, 2, 0xd8c8a0, 0.5); } else if (el === 'flora' || el === 'quicken') fx.spray(x, y, z, Math.ceil(5 * k), [S.leaf, S.petal], 0xa8e050, { speed: [0.8, 2.8], gravity: 3, drag: 1.5, size: [0.14, 0.28], spin: 6, colorEnd: 0x5a9a28 }); else if (el === 'steam') fx.steam(x, y, z, Math.ceil(3 * k), 0.8); else fx.sparks(x, y, z, 3 * k, 0xfff0d0, 4);
  }

  // ── things ──
  show(t) {
    const o = { t, prev: t.pos.clone ? t.pos.clone() : new THREE.Vector3(t.pos.x, t.pos.y, t.pos.z), age: 0 }; const own = t.look === 'gem', scale = t.look === 'boulder' ? t.reach : 1; const { mesh } = makeProp(this.atm, t.look, { scale, el: own ? t.el : undefined }); o.mesh = mesh; mesh.receiveShadow = false; this.root.add(mesh); o.loose = !!(t.body && t.body.invMass > 0); if (!o.loose) { mesh.position.set(t.x, t.y, t.z); mesh.rotation.y = t.yaw || 0; } if (t.look === 'pillar' || t.look === 'bamboo' || t.lasts) { o.rise = t.look === 'pillar' ? 0.28 : t.lasts ? 0.34 : 0.6; if (t.look === 'pillar' && !this.silent) { this.fx.kick(t.x, t.y, t.z, 1.8, 0xc8b898); this.say('rumble', t.pos, 1.7, 0.5); this.shake(0.25); } } this.objects.set(t, o);
  }
  drop(t, how) {
    const o = this.objects.get(t); if (!o) return; this.objects.delete(t); o.mesh.removeFromParent(); const P = t.pos, fx = this.fx; if (how === 'crumbled') { fx.spray(P.x, P.y, P.z, 7, S.chunk, 0x9a8f98, { speed: [1, 3], gravity: 15, size: [0.12, 0.3], spin: 7 }); fx.dust(P.x, P.y - t.reach, P.z, 6, 0xc8bca8, 0.7); } else if (how === 'broke') { if (t.look === 'gem') { fx.spray(P.x, P.y, P.z, 10, S.facet, EL[t.el].hi, { speed: [2, 6], gravity: 14, size: [0.16, 0.34], spin: 9 }); this.say('shatter', P, 1.2, 0.8); } else { fx.spray(P.x, P.y, P.z, 14, t.look === 'bamboo' ? S.leaf : S.chunk, t.look === 'bamboo' ? 0x9acc48 : 0x9a8f98, { speed: [2, 6], gravity: 15, size: [0.2, 0.44], spin: 9 }); fx.dust(P.x, t.y, P.z, 9, 0xc8bca8, 0.8); this.say('break', P); } }
    else if (how === 'pop') { fx.explosion(P.x, t.y, P.z, 2.2, 0xe0303c, 0xffd0b0); this.shake(0.4); this.say('boom', P, 1.15); } else if (how === 'burnt') { fx.smoke(P.x, P.y, P.z, 6, 1.1); fx.embers(P.x, P.y, P.z, 8); } else if (how === 'sunk') fx.dust(P.x, t.y, P.z, 10, 0xc8bca8, 0.9);
  }
  shoot(s) {
    if (this.flying.has(s)) return; const o = { s }; if (s.look === 'bubble') { o.mesh = new THREE.Mesh(BALL, this.film(s.el)); o.mesh.renderOrder = 3; } else if (s.look === 'sprout') o.trail = this.app.ribbons.trail({ width: 0.24, color: 0xb8f060, length: 12 }); else { const look = s.look === 'shoot' ? 'seed' : s.look; o.mesh = makeProp(this.atm, look).mesh; if (s.el && s.el !== 'ice') o.tint = s.el; } if (o.mesh) { o.mesh.position.copy(s.pos); this.root.add(o.mesh); } this.flying.set(s, o); if (s.look !== 'quill' && !this.silent) this.say(s.look === 'bubble' ? 'plip' : 'whoosh', s.pos, 1, 0.8);
  }
  unshow(o) { if (o.mesh) o.mesh.removeFromParent(); if (o.trail) o.trail.dead = true; }
  /** the skin of a bubble: clear in the middle, and at its rim the colour of what it is of */
  film(el) { const M = this.films || (this.films = {}), k = el || 'none'; return M[k] || (M[k] = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(el ? EL[el].hi : 0xe8f6ff) }, t: this.atm.uniforms.uTime }, vertexShader: 'varying vec3 n, v; uniform float t; void main(){ vec3 p = position; p += normal * (sin(p.x * 4.0 + t * 5.0) + sin(p.y * 5.0 + t * 4.0)) * 0.012; vec4 w = modelMatrix * vec4(p, 1.0); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 n, v; uniform vec3 c; void main(){ float f = 1.0 - max(dot(normalize(n), normalize(v)), 0.0), g = smoothstep(0.990, 0.997, dot(normalize(n), normalize(v + vec3(-0.55, 0.85, 0.1)))) * 0.7 + smoothstep(0.996, 0.999, dot(normalize(n), normalize(v + vec3(0.75, -0.55, 0.0)))) * 0.5; float w = 0.5 + 0.5 * sin(n.y * 5.0 + n.x * 3.0 + f * 7.0); vec3 k = mix(c, mix(vec3(1.0, 0.80, 0.94), vec3(0.80, 1.0, 0.92), w), smoothstep(0.25, 0.8, f) * 0.55); gl_FragColor = vec4(mix(k, vec3(1.0), g), clamp(0.07 + f * f * 0.80 + g, 0.0, 0.95)); }', transparent: true, depthWrite: false })); }

  // ── a frame ──
  frame(dt, rdt) {
    this.t += rdt; const B = this.battle, st = this.stage, k = B && this.running ? N.clamp(this.eng._acc / this.eng.fixedStep, 0, 1) : 1, busy = B && dt > 0; st.update(dt || rdt * 0.0001); creatureLod.level = this.eng.quality < 0.75 || this.metre < 46 ? 1 : 0; if (busy) this.elbow.settle(B.beasts.filter((a) => a.alive || !a.gone), dt);
    this.growths.begin(); this.bars.begin(this.eng.camera); const bend = []; { const U = this.atm.uniforms.uWind.value, k = U.z * (0.55 + 0.45 * Math.sin(this.t * 1.3) * Math.sin(this.t * 0.47 + 1)); this.gustX = U.x * k; this.gustZ = U.y * k; }
    for (const f of this.figures.values()) this.figureFrame(f, dt, rdt, k, bend); for (const f of this.leaving) this.figureFrame(f, dt, rdt, k, bend);
    this.mark.frame(rdt); this.bedsFrame(Math.min(rdt, 0.05));
    this.doings.frame(dt, rdt); this.atm.bend(bend); if (B) { this.groundFrame(rdt); this.thingFrame(dt, rdt, k); this.tieFrame(); } else this.idleThings(rdt); this.paint.update(rdt); this.growths.end(); this.bars.end();
    const th = this.def.theme; this.fx.ambient(th.ambient, rdt, this.rig.target); for (const v of this.stage.vents || NONE) this.fx.vent(v.kind, v.x, v.y, v.z, v.k, rdt); this.skyFrame(rdt);
  }
  /** what the sky is doing: how hard the wind leans on the grass, and what comes down */
  skyFrame(dt) {
    const B = this.battle, w = B ? B.exchange.wind : null, W0 = this.def.theme.atm.wind, U = this.atm.uniforms.uWind.value, v = w ? Math.hypot(w.x, w.z) : 0, on = v > 0.05, hard = on ? Math.max(1, 0.7 + v * 0.9) : 1; U.x = N.damp(U.x, on ? w.x / v : W0[0], 1.2, dt); U.y = N.damp(U.y, on ? w.z / v : W0[1], 1.2, dt); U.z = N.damp(U.z, W0[2] * hard, 1.2, dt);
    if (B && this.running) { for (const w of B.weather.kinds) if (FALLS[w]) this.fx.ambient(FALLS[w], dt * (0.25 + 1.6 * B.weather.fierce), this.rig.target); }
  }
  figureFrame(f, dt, rdt, k, bend) {
    const a = f.a, c = f.c, g = c.group, now = a ? dt : rdt, M = f.m; let speed = 0, still = false; f.age += now; M.air = M.falling = M.down = M.hang = M.hard = M.calm = false; M.look = null; M.wind[0] = this.gustX; M.wind[1] = this.gustZ;
    if (a) {
      const P = f.pos, Q = f.prev; g.position.set(N.lerp(Q.x, P.x, k) + f.shift.x, N.lerp(Q.y, P.y, k) + f.shift.y, N.lerp(Q.z, P.z, k) + f.shift.z); f.yaw = N.dampAngle(f.yaw, a.yaw, 14, dt); g.rotation.y = f.yaw; speed = a.alive ? a.speed : 0; still = a.frozenT > 0; if (Math.abs(a.scale - f.size) > 0.01) { f.size = N.damp(f.size, a.scale, 4, dt); c.setScale(f.size); a.girth = c.girth; }
      const gy = this.footAt(a.pos.x, a.pos.z), high = gy === null ? 9 : a.pos.y - gy, laid = a.downT > 0 || (a.fly > 0 && a.alive && a.stiff && high < 0.25), free = a.alive && !still; M.hang = !!(a.grip || a.bubble); M.air = a.airborne || (!a.alive && high > 0.3 && !f.sinks); M.falling = M.air && !(a.onLand && !a.tossed); M.left = (a.vel.y + Math.sqrt(Math.max(0, a.vel.y * a.vel.y + 48 * Math.max(0, high)))) / 24; M.hard = !!f.hard; M.down = laid && (a.fly > 0 || a.downT > 0.30);
      if (free) { c.play(M.hang ? 'held' : M.air ? 'air' : M.down ? 'down' : speed > 0.35 || a.drive ? 'walk' : B_ENDED(this.battle) ? 'cheer' : a.eyes ? 'ready' : 'idle', speed > 0.35 ? 0.16 : 0.26); const e = a.act && a.act.aim && a.act.aim.pos ? a.act.aim : a.eyes; if (e && e.pos && !laid) M.look = f.see.set(e.pos.x, e.pos.y + (e.height || 0.6) * 0.6, e.pos.z); if (a.stunT > 0 && dt > 0 && this.fx.rng.next() < dt * 13) c.body.kick(this.fx.rng.range(-1, 1), this.fx.rng.range(-1, 1), 0.4); } if (!a.alive) { f.gone = (f.gone || 0) + dt; if (f.sinks) g.position.y -= N.sat(f.gone / 1.3) ** 1.5 * c.tall * 1.2; const q = f.sinks ? N.sat((f.gone - 1.0) / 0.4) : a.gone ? N.sat((f.gone - 0.2) / 0.5) : N.sat((f.gone - 2.2) / 1.1); c.mat.uniforms.uDissolve.value = q * 1.05; g.visible = q < 1; }
      const o = a.vessel.out, U = c.mat.uniforms; f.wet = N.damp(f.wet, N.sat((o.water || 0) / 1.6), 4, dt); f.char = N.damp(f.char, a.alive ? N.sat((o.fire || 0) * 0.4) * (a.own === 'fire' ? 0 : 0.55) : 0.15, o.fire > 0.2 ? 1.2 : 0.35, dt); f.rime = N.damp(f.rime, still ? 1 : N.sat(((o.ice || 0) + (o.frozen || 0)) * 0.3), still ? 14 : 5, dt); U.uSoak.value.set(f.wet, f.char, 0, 0); U.uFrost.value = f.rime; f.flash = Math.max(0, f.flash - dt * 5); U.uFlash.value = f.flash * 0.75;
      if (a.alive) { if (o.fire > 0.3 && a.own !== 'fire') this.growths.on(c, 'fire', Math.min(1.1, 0.45 + o.fire * 0.4)); if (dt > 0 && this.fx.rng.next() < dt * 5) { const el = top(o, a.own); if (el) { const q = this.fx.rng.next() * 6.283, r = a.radius * 0.8; this.fx.cling(el, a.pos.x + Math.cos(q) * r, a.pos.y + a.height * (0.3 + 0.5 * this.fx.rng.next()), a.pos.z + Math.sin(q) * r); } } if (a.stunT > 0.05 && !still && this.fx.rng.next() < dt * 14) this.fx.forks(a.pos.x, a.pos.y + a.height * 0.8, a.pos.z, 1, 0xc0a0ff, 0.6, 0.3); /* (whoever is over the edge and under it has no line any more: nobody follows it down there) */ if (!(gy === null && a.pos.y < -0.6)) this.bars.put(g.position.x, g.position.y + c.tall + 0.28, g.position.z, a.hp / a.maxHp, SIDE[f.side], a.spec.giant ? 132 : 34 + a.tier * 12); if (a.brittleT > 0) U.uFlash.value = Math.max(U.uFlash.value, 0.10 + 0.08 * Math.sin(this.t * 14)); }
      if (f.tongue && (f.tongue.t -= dt) > 0) { const b = f.tongue.to, y = a.pos.y + a.height * 0.62, h = a.radius * 1.1; this.app.ribbons.beam([a.pos.x + Math.sin(a.yaw) * h, y, a.pos.z + Math.cos(a.yaw) * h], [b.pos.x, b.mid ?? b.pos.y + 0.3, b.pos.z], { width: 0.16, color: 0xf08aa0, life: 0.05 }); }
    } else {
      if (f.leaves) { if (f.pos.z < F.d / 2 + 6) { f.pos.z += rdt * 4.4; f.pos.y = this.yAt(f.pos.x, f.pos.z) + f.fly; f.mood = 'walk'; f.look = 0; speed = 4.4; } else f.hidden = true; } else if (f.hidden && f.unit.rest) f.hidden = false;   // (it gets out of the way while the others are at it)
      const K = f.trip, size = (BEASTS[f.unit.kind].size || BALANCE.size) * BALANCE.tiers[(f.unit.tier || 1) - 1].size * (f.unit.rest && !f.held ? 0.8 : 1); if (Math.abs(size - f.size) > 0.004) c.setScale((f.size = N.damp(f.size, size, 14, rdt)));
      if (K) { const u = Math.min(1, (K.t += rdt) / K.T), e = K.high ? u : u * u; g.position.lerpVectors(K.a, f.pos, e); g.position.y += K.high * 4 * u * (1 - u); M.air = u < 1 && K.high > 0; if (u >= 1) this.landed(f); } else if (f.held) { g.position.lerp(f.pos, 1 - Math.exp(-52 * rdt)); } else g.position.lerp(f.pos, 1 - Math.exp(-26 * rdt));
      if (f.poke > 0) { if (f.poke === 1) c.body.thump(3.2, f.size); f.poke = Math.max(0, f.poke - rdt * 6); }
      g.rotation.y = f.yaw = N.dampAngle(f.yaw, f.look ?? (f.picked ? 0 : f.side ? -f.pos.x * 0.07 : Math.PI + (f.pos.x > 0.1 ? 0.62 : -0.62)), f.held ? 14 : 7, rdt); M.hang = !!f.held; M.calm = !f.picked && (!f.mood || f.mood === 'idle'); if (this.over && !f.held) M.look = f.see.copy(this.over); c.play(f.held ? 'held' : M.air ? 'air' : f.picked ? 'cheer' : f.mood || 'idle', 0.16); g.visible = !f.hidden;
    }
    M.speed = speed; M.still = still; c.update(now, M); if (f.shed && c.bones.husk) c.bones.husk.scale.setScalar(0.02); f.grown = N.damp(f.grown, f.el && (!a || a.alive) ? 1 : 0, 3.5, now || rdt); if (f.el && f.grown > 0.04 && g.visible) { g.updateMatrixWorld(true); this.growths.on(c, f.el, f.grown * (0.85 + 0.15 * Math.sin(f.age * 3))); } else if (a && a.vessel.out.fire > 0.3) g.updateMatrixWorld(true);
    if (bend.length < 8 && g.visible && !f.fly) bend.push([g.position.x, g.position.y, g.position.z, (a ? a.radius : 0.7) * 1.5]);
  }
  /** what has come over the ground: written into the paint, and standing on it */
  groundFrame(dt) {
    const L = this.battle.land, P = this.paint, G = this.growths, fx = this.fx, seen = new Set(), r = fx.rng, scar = this.scar; let fires = 0;
    for (const q of L.live) {
      const o = q.vessel.out, k = q.k, m = q.vessel.m; seen.add(k); const fire = q.over === 'lava' ? 0 : o.fire || 0, ice = (o.ice || 0) + (o.frozen || 0), made = m.made.flora; let char = made ? N.sat(1 - (q.vessel.in.flora || 0) / made) : 0; if (fire > 0.3) scar[k] = Math.min(0.75, scar[k] + dt * 0.5); char = Math.max(char * 0.95, q.afloat ? 0 : scar[k]);
      P.set(k, COVER.wet, q.afloat ? 0 : N.sat((o.water || 0) / 1.0)); P.set(k, COVER.rime, q.over === 'ice' ? 0 : N.sat(ice / 0.9)); P.set(k, COVER.char, char); P.set(k, COVER.green, N.sat(((o.flora || 0) + (o.quicken || 0)) / 1.3)); P.set(k, COVER.heat, N.sat(fire)); P.set(k, COVER.charge, N.sat((o.volt || 0) * 0.8)); P.set(k, COVER.undone, q.afloat && ((this.def.water[0] && this.def.water[0].frozen && q.over === 'water' && ice < 0.3) || (q.over === 'lava' && q.solid)) ? 1 : 0);
      const h = hash(k), h2 = hash(k + 77); if (fire > 0.22) { fires++; const s = 0.7 + Math.min(1.3, fire) * 1.15; if (h > 0.22) G.at('fire', q.x + (h - 0.5) * 0.6, q.y - 0.05, q.z + (h2 - 0.5) * 0.6, s * (0.7 + 0.6 * h), h * 6.283 + this.t * 0.5, 0.9 + 0.3 * Math.sin(this.t * 9 + k)); if (h2 > 0.6) G.at('fire', q.x + (h2 - 0.5) * 0.9, q.y - 0.05, q.z - (h - 0.5) * 0.9, s * 0.6, h2 * 6.283, 0.85 + 0.35 * Math.sin(this.t * 11 + k * 2)); if (r.next() < dt * 0.7) fx.smoke(q.x, q.y + 0.9, q.z, 1, 0.9, 0x4a424c); if (r.next() < dt * 0.9) fx.embers(q.x, q.y + 0.5, q.z, 1, 0xffb050, 3); }
      if (ice > 0.8 && h > (q.afloat ? 0.93 : 0.76) && q.over !== 'ice') G.at('ice', q.x + (h2 - 0.5) * 0.4, q.y - 0.03, q.z, 0.35 + Math.min(1, ice * 0.35) * 0.5, h2 * 6.283); if ((o.flora || 0) > 0.5 && h2 > 0.55) G.at('flora', q.x, q.y - 0.02, q.z + (h - 0.5) * 0.5, 0.5 + Math.min(1.4, o.flora) * 0.45, h * 6.283); if ((o.steam || 0) > 0.25 && r.next() < dt * 2.4) fx.steam(q.x, q.y + 0.3, q.z, 1, 1.1); if ((o.volt || 0) > 0.3 && r.next() < dt * 1.6) fx.crawl(q.x, q.y, q.z, 0.9, 1, 0xa070ff, 0.07);
    }
    for (const k of this.painted) if (!seen.has(k)) for (let c = 0; c < 7; c++) P.set(k, c, c === COVER.char && scar[k] > 0 ? scar[k] : c === COVER.undone && L.kind[k] === 'water' && this.def.water && this.def.water[0].frozen ? 1 : 0); this.painted = seen; if (fires > 5 && this.t - (this.last.crackle || 0) > 1.4) { this.last.crackle = this.t; this.say('ignite', this.rig.target, 0.7, Math.min(0.7, fires / 40)); }
  }
  thingFrame(dt, rdt, k) {
    for (const o of this.objects.values()) {
      const t = o.t, m = o.mesh; o.age += dt; if (o.loose) { const P = t.pos, Q = o.prev; m.position.set(N.lerp(Q.x, P.x, k), N.lerp(Q.y, P.y, k), N.lerp(Q.z, P.z, k)); m.quaternion.copy(t.body.quat); m.position.sub(_o.set(0, t.look === 'boulder' ? 0.8 * t.reach : t.look === 'gem' ? 0.22 : 0.18, 0).applyQuaternion(m.quaternion)); if (t.look === 'seed') { const u = o.age / t.fuse; m.scale.setScalar(1 + (u > 0.6 ? Math.sin(o.age * (14 + u * 16)) * 0.10 * u : 0)); } if (t.grip && t.grip.act) this.inHand(m.position, t.grip); }
      else if (o.rise) { const u = N.Ease.backOut(N.sat(o.age / o.rise)); if (t.look === 'pillar') m.position.y = t.y - 2.4 * (1 - u) - (t.t > t.until - 0.5 ? 2.4 * N.sat((t.t - t.until + 0.5) / 0.5) : 0); else m.scale.set(0.6 + 0.4 * u, u, 0.6 + 0.4 * u); } if (t.look === 'bouncer') m.scale.set(1 + t.bent * 0.12, 1 - t.bent * 0.4 * Math.cos(t.bent * 9), 1 + t.bent * 0.12); if (t.vessel && t.own !== 'fire' && (t.vessel.out.fire || 0) > 0.25 && t.vessel.m.own !== 'fire') this.growths.at('fire', t.pos.x, (t.y ?? t.pos.y) + 0.2, t.pos.z, 1.5, o.age * 0.7, 1.2);
    }
    for (const [s, o] of this.flying) { const m = o.mesh, P = s.pos; if (o.trail) o.trail.push(P.x, P.y, P.z); if (!m) continue; m.position.copy(P); if (s.look === 'bubble') m.scale.setScalar(s.r * (s.inside ? 1 : 0.6 + 0.4 * N.sat(s.t * 2))); else if (s.look === 'quill') m.quaternion.setFromUnitVectors(_z, _o.copy(s.vel).normalize()); else { m.rotation.x += dt * 9; m.rotation.z += dt * 5; } if (o.tint && dt > 0) this.spit(o.tint, P.x, P.y, P.z, 0.3); }
    for (const w of this.battle.whirls) { if (!(dt > 0)) continue; const el = top(w.vessel.out, null), P = w.pos, fx = this.fx, q = N.sat(w.t * 2) * N.sat((w.last - w.t) * 2); fx.whirl(P.x, P.y, P.z, w.r * 0.75 * q, 3, 0xe4fff6, { speed: 9, h: 3.0, rise: 3.2 }); fx.whirl(P.x, P.y, P.z, w.r * 0.4 * q, 1, 0xc8f4e0, { frame: S.leaf, speed: 7, h: 3, rise: 3, stretch: 0, spin: 6, size: [0.16, 0.28] }); if (el) { const c = EL[el] || EL.phys; if (el === 'fire') for (let i = 0; i < 2; i++) { const a = this.t * 9 + i * 3.1, h = fx.rng.next() * 2.6, r = w.r * (0.25 + h * 0.13) * q; fx.flames(P.x + Math.cos(a) * r, P.y + h, P.z + Math.sin(a) * r, 1, 1.1); } else fx.whirl(P.x, P.y, P.z, w.r * 0.6 * q, 2, c.color, { frame: fx.bit(el), speed: 8, h: 2.6, rise: 2.8, stretch: 0, spin: 5, size: [0.2, 0.36] }); } if (this.t - (this.last.w || 0) > 0.8) { this.last.w = this.t; this.say('gust', P, 0.8, 0.5); } }
  }
  /** what somebody holds over its head before it throws it */
  inHand(p, by) { const u = N.sat(by.act.t / by.act.d.takes / 0.35), P = by.pos; p.set(N.lerp(p.x, P.x, u), N.lerp(p.y, P.y + by.height * 1.15, u), N.lerp(p.z, P.z, u)); }
  tieFrame() { for (const t of this.battle.ties) { const a = t.a, b = t.b, p = [a.pos.x, a.mid ?? a.pos.y + 0.4, a.pos.z], q = [b.pos.x, b.mid ?? b.pos.y + 0.4, b.pos.z], slack = Math.max(0, t.long - Math.hypot(p[0] - q[0], p[2] - q[2])), live = (a.on?.('volt') || 0) + (b.on?.('volt') || 0) > 0.3; let was = p; for (let i = 1; i <= 6; i++) { const u = i / 6, c = [N.lerp(p[0], q[0], u), N.lerp(p[1], q[1], u) - Math.sin(u * Math.PI) * (0.15 + slack * 0.25), N.lerp(p[2], q[2], u)]; this.app.ribbons.beam(was, c, { width: live ? 0.13 : 0.08, color: live ? 0xc8a0ff : 0xfff4e4, life: 0.03 }); was = c; } } }
  idleThings(dt) { for (const o of this.objects.values()) { if (o.kind === 'windseed') o.mesh.rotation.y += dt * 0.6; const P = o.mesh.position, to = o.to || o.at; if (to) { if (o.hop > 0) o.hop = Math.max(0, o.hop - dt * 5); P.lerp(to, 1 - Math.exp(-(o.to ? 52 : 24) * dt)); if (o.hop > 0) P.y += Math.sin(o.hop * Math.PI) * 0.25; } } }
  /** nothing is shown and nothing is heard, while a battle that has been fought already is run to where it is wanted */
  quiet(on) { this.silent = on; }
}
/** what is seen in the air of each weather, more of it the worse it gets */
const NONE = [], FALLS = { gale: 'leaves', storm: 'rain', sprout: 'motes', crack: 'snow', melt: 'embers' };
const CLIP = { bubble: 'breath', frost: 'breath', gust: 'breath', spores: 'spray', plant: 'toss', throw: 'toss', snowball: 'scoop', pillar: 'stomp', thread: 'spin', magnet: 'pinch', echo: 'mimic', pound: 'pound', roar: 'roar' };
const BALL = new THREE.IcosahedronGeometry(1, 4), _o = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), B_ENDED = (B) => B && B.ended && B.quiet > 0.4;
const top = (o, own) => { let b = null, v = 0.3; for (const e in o) if (e !== own && o[e] > v) { v = o[e]; b = e; } return b; };

