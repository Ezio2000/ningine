// Regional mechanics — each land borrows the signature of a real-feeling biome: camp powder kegs on the plains,
// storm-charged boughs in the blossom gorge, standing wind currents on the mill hills, a killing cold and its braziers
// on the snow ridge, fuel vents on the volcano, spring-cap mushrooms in the great tree. All of them are fixtures (fixture.js): matter, a vessel in the
// exchange, with no word of its own for what an element does to it. What is written here is what each does with what it holds, and what that looks like.
import * as N from 'ningine';
import { EL, INK } from '@ningine/assets';
import * as M from '@ningine/assets';
import { Vessel } from '@ningine/gameplay';
import { SCENERY } from '../evolution.js';
import { Fixture } from '../fixture.js';
import { seen } from '../reactions.js';
import { BALANCE } from '../balance.js';
/** the figures of everything set down here are BALANCE.fixtures */
const F = BALANCE.fixtures;
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2, _v = new THREE.Vector3();
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/** a circle of marks laid on the terrain, so that it reads on slopes and beside cliffs (the engine's Gizmos) */
const groundRing = (game, x, z, r, col, a, t = 0) => game.gizmos.ring(x, z, r, col, a, t);
const UNLIT = [0.2, 0.14, 0.3], VOLT = rgb(EL.volt.color), VOLT_HI = rgb(EL.volt.hi), WIND_HI = rgb(EL.wind.hi), ICE_HI = rgb(EL.ice.hi), FLORA_HI = rgb(EL.flora.hi);
/** a small round of eight dots over a fixture, the first k of them lit: how far it is along */
const dial = (game, x, y, z, r, k, col, off = UNLIT, size = 0.14) => game.gizmos.dial(x, y, z, r, k, col, off, size);
/**
 * throw whatever is loose and comes onto a disc of r round a fixture's foot: `up`, and `out` from its middle or along `dir` [x, z] — each thing once in a while, and by its weight.
 * The two have touched, and it is gone the next moment: what either carries passes to the other there and then → how many
 */
function toss(f, r, up, out, dir = null) {
  const g = f.game; let n = 0; g.loose(f.x, f.y + 0.6, f.z, r, (t, dx, dy, dz, d) => { if (t.tossT > g.time) return; t.tossT = g.time + F.draft.again; n++; const k = 1 / (d || 1), q = t.take ? t : t.user; if (q && q.take && q !== f) { g.exchange.touch(f, q); g.exchange.touch(q, f); } g.shove(t, (dir ? dir[0] : dx * k) * out, up, (dir ? dir[1] : dz * k) * out); }); return n;
}

/**
 * 01 · powder kegs: the camp stores of the plains, packed with fire. A little more fire and one goes off — from whatever burns near it, a tap, the next keg — and so it does
 * for a hard knock, or for anything going off in its heart. It is a blast that burns: all the fire that was in it is thrown about. Water puts that fire out, and it is a dud.
 * They are set out again between waves.
 */
class Keg extends Fixture {
  /** is there enough fire left in it to go off? */
  get live() { return this.vessel.inside('fire') > 1; }
  light(t) { if (!(this.fuse > 0) && this.live) this.fuse = t; }
  onTurn() { this.light(F.keg.fuse); }
  onReact(rx, d) { super.onReact(rx, d); if (d.product === 'blast') this.light(0.1); }
  struck(jn) { if (jn > F.keg.knock) this.light(0.12); }
  act() {
    const g = this.game, m = this.mesh; if (this.fuse > 0) return; if (g.phase === 'wave' && this.live) { this.light(F.keg.tapFuse); g.soundAt(this.pos, 'ignite'); return; }
    g.audio.play('tap', 0.7); g.eng.tweens.to(m.scale, { x: 1.12, y: 0.9, z: 1.12 }, 0.08, { onDone: () => g.eng.tweens.to(m.scale, { x: 1, y: 1, z: 1 }, 0.3, { ease: N.Ease.elasticOut }) });
  }
  blow() {
    const g = this.game, { x, y, z } = this; this.gone = true; this.fuse = 0; this.mesh.visible = false; g.stage.physics.remove(this.body); this.body.removed = false;
    g.fx.explosion(x, y + 0.6, z, BLAST, 0xff8038, 0xfff0b0); g.fx.spray(x, y + 0.8, z, 12, S.shard, 0x8a5a38, { speed: [4, 10], gravity: 16, size: [0.2, 0.5], spin: 10 }); g.fx.embers(x, y + 0.8, z, 18, 0xffc060, 7); g.fx.decal(S.scorch, x, y, z, 4.4, 0x201410, 6); g.soundAt(this.pos, 'boom'); g.shake(0.6);
    g.area(x, y + 0.5, z, BLAST, 'fire', g.reactBase * F.keg.dmg, { src: this, dry: true, air: true }); g.blast(x, y, z, BLAST, F.keg.out, F.keg.up); g.burst(this, BLAST);
  }
  rest() {
    const g = this.game, m = this.mesh; this.vessel = new Vessel(this, this.mat); if (!this.gone) return; this.gone = false; m.visible = true; g.stage.physics.add(this.body); m.scale.setScalar(0.01);
    g.eng.tweens.to(m.scale, { x: 1, y: 1, z: 1 }, 0.45, { ease: N.Ease.backOut, delay: 0.3 + (g.fixtures.indexOf(this) % 6) * 0.12 });
  }
  tick(dt) {
    const g = this.game, { x, y, z, mesh } = this, tac = g.app.opt.tac;
    if (this.fuse > 0) { this.fuse -= dt; mesh.scale.setScalar(1 + Math.sin(g.time * 60) * 0.06); if (g.fx.rng.chance(dt * 60)) g.fx.sparks(x, y + 1.2, z, 2, 0xffd080, 4, 6); groundRing(g, x, z, BLAST, [1, 0.45, 0.2], 1, g.time * 2); if (this.fuse <= 0) { if (this.live) this.blow(); else { this.fuse = 0; mesh.scale.setScalar(1); g.fx.smoke(x, y + 1.2, z, 4, 0.9, 0x4a4448); } }   /* (water that got to it while the fuse ran has made a dud of it: there is nothing left to go off) */ return; }
    // who is standing in the blast? the keg beckons: the more there are, the harder it throbs
    this.near = N.damp(this.near || 0, this.live && g.phase === 'wave' ? Math.min(1, this.crowd(3.9) / 3) : 0, 6, dt); if (!this.live) return;
    if (this.near > 0.02 || tac) { const tt = g.eng.realTime, k = this.near, s = 1 + Math.sin(tt * (7 + k * 6)) * 0.05 * k; mesh.scale.set(s, 2 - s, s);
      groundRing(g, x, z, BLAST, [1, 0.62, 0.25], 0.4 + 0.6 * k, tt * 0.25); if (k > 0.02) g.particles.sprite('add', x, y + 1.9 + Math.sin(tt * 6) * 0.12, z, 0.9 + 0.3 * k, S.flame, [1, 0.72, 0.3], 0.5 + 0.5 * k); }
    else if (g.place && !g.place.cancel && g.place.kind === '@fire') groundRing(g, x, z, BLAST, [1, 0.62, 0.25], 0.6, g.eng.realTime * 0.25);   // blast reach while a fire orb is in hand
    if (g.fx.rng.chance(dt * 1.6)) g.fx.p.emit({ pos: [x, y + 1.2, z], count: 1, frame: S.spark, blend: 'add', life: [0.4, 0.7], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.6, size: [0.08, 0.14], color: 0xffb060 });
  }
}
const BLAST = F.keg.r;
export function kegs(game, list) {
  const stg = game.stage;
  for (const k of list) {
    const y = stg.yAt(k.x, k.z), mesh = M.kegMesh(game); mesh.rotation.y = k.x * 3; stg.settleOn(mesh, k.x, k.z, 0.5, 0.6); stg.root.add(mesh);
    const kg = new Keg(game, { env: 'keg', mat: SCENERY.powder, x: k.x, z: k.z, y, h: 0.56, reach: 0.9, mark: 0.7, touch: 40, kind: 'keg', mesh });
    kg.body = stg.physics.add(new N.Body({ shape: 'box', half: [0.45, 0.56, 0.45], mass: 0, pos: [k.x, y + 0.56, k.z], user: kg }));
  }
}

/**
 * 02 · storm boughs: a blossom tree that gathers a charge, and lets all of it go at whoever comes near — the valley lends you an element you do not own yet. Lightning
 * fills it up at once; water on its bark lets the charge run out; fire in it goes off.
 */
class Bough extends Fixture {
  /** how much of the charge it can hold it has, 0..1 */
  get charge() { return this.vessel.inside('volt') / this.vessel.m.store('volt'); }
  act() { if (this.charge < 0.6 || this.game.phase !== 'wave') this.game.audio.play('tap', 0.7); else this.fire(); }
  fire() {
    const g = this.game, { x, y, z, spread } = this, top = [x, y + 3.4, z], units = this.vessel.draw('volt', 99); this.pulse = 1; let n = 0;
    for (const e of g.enemies) { if (e.dead || Math.hypot(e.pos.x - x, e.pos.z - z) > spread + e.radius) continue; if (n++ < 7) g.ribbons.bolt(top, e.seen(_v).toArray(), { width: 0.3, color: 0xe8d0ff, life: 0.28, jag: 0.9, forks: 1 }); }
    g.fx.crawl(x, y, z, spread, 6, EL.volt.hi, 0.1); g.fx.spray(x, y + 3.2, z, 16, S.petal, 0xf08ae0, { speed: [2, 6], gravity: 4, drag: 1, size: [0.16, 0.3], life: [0.7, 1.3] }); g.fx.forks(x, y + 3.2, z, 6, EL.volt.hi, 1.4, 1.2); g.soundAt(this.pos, 'thunder', 1.3); g.soundAt(this.pos, 'shot_volt'); g.shake(0.35);
    g.area(x, y + 1, z, spread, 'volt', g.reactBase * F.bough.dmg, { src: this, dry: true, air: true, lent: { el: 'volt', units } });
  }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z, mesh } = this, wave = g.phase === 'wave'; this.pulse = Math.max(0, (this.pulse || 0) - dt * 2);
    if (wave && this.charge > 0.95 && this.tempted(this.crowd(this.spread * 0.85), dt)) this.fire();
    const k = this.charge, ready = k > 0.95, s = 1 + this.pulse * 0.12; mesh.scale.set(s, 1 + this.pulse * 0.06, s);
    let lx = 0, lz = 0; for (const e of g.enemies) { if (e.dead || e.height < 2.6) continue; const P = e.group.position, dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1, R = e.girth[1] * 0.8 + 1.4; if (d < R) { const w = Math.min(1, (e.height / 4.6) * 1.6 * (1 - d / R)) / d; lx += dx * w; lz += dz * w; } }   // whoever reaches into its crown bends it aside in passing
    mesh.rotation.x = N.damp(mesh.rotation.x, N.clamp(lz, -1, 1) * 0.6, 3, dt); mesh.rotation.z = N.damp(mesh.rotation.z, N.clamp(-lx, -1, 1) * 0.6, 3, dt);
    g.particles.sprite('add', x, y + 4.1 + Math.sin(t * 2 + x) * 0.12, z, ready ? 0.7 : 0.3 + k * 0.3, S.star, VOLT_HI, ready ? 1 : 0.5, t * 1.5);
    if (ready && (g.app.opt.tac || wave)) groundRing(g, x, z, this.spread, VOLT, 0.35, t * 0.2); if (!ready) dial(g, x, y + 4.1, z, 0.62, k, VOLT_HI);
    if (ready && g.fx.rng.chance(dt * 5)) g.fx.arcs(x, y + 3.2, z, 1.1, 1, EL.volt.hi, 0.1, 0.14);
  }
}
export function stormBoughs(game, list, { spread = F.bough.spread } = {}) {
  const stg = game.stage;
  for (const b of list) {
    const y = stg.yAt(b.x, b.z), mesh = M.boughMesh(game, b.x * 13 + b.z); mesh.position.set(b.x, y, b.z); stg.root.add(mesh);
    stg.blockers.push({ x: b.x, z: b.z, r: 0.6, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.25, 1.4, 0.25], mass: 0, pos: [b.x, y + 1.4, b.z], user: { kind: 'tree' } }));
    new Bough(game, { env: 'bough', mat: SCENERY.bough, x: b.x, z: b.z, y, h: 1.4, reach: 0.8, mark: 2.6, touch: 50, mesh, spread });
  }
  stg.nav.rebuildBase();
}

/**
 * 03 · wind currents: standing updrafts on the terraces. Whatever is loose and comes into one is thrown skyward; a gust carries it downwind. More wind makes one stronger for as
 * long as that lasts, and it takes up what reaches it, as moving air does: fire in it sets light to all it throws.
 */
class Draft extends Fixture {
  wells() { return this.vessel.inside('wind') < 2; }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z } = this, w = g.exchange.wind, blown = Math.hypot(w.x, w.z), k = N.sat((this.vessel.inside('wind') - 2.5) / 3), r = this.r * (1 + k * 0.6), el = this.vessel.wears, R = g.fx.rng;
    if (k > 0 && !this.fed) { g.fx.kick(x, y, z, this.r * 2, 0xe0ecdc, 10); g.soundAt(this.pos, 'whoosh', 1.2); } this.fed = k > 0; this.reach = r;
    g.particles.sprite('alpha', x, y + 0.55, z, r * 2.3, S.spiral, el ? rgb(EL[el].hi) : WIND_HI, 0.42 + k * 0.25, -t * (2.4 + k * 3), 1);
    if (R.chance(dt * (16 + k * 22))) { const a = R.next() * TAU, rr = R.range(0.1, r), own = el && R.chance(0.6); g.fx.p.emit({ pos: [x + Math.cos(a) * rr, y + 0.2, z + Math.sin(a) * rr], count: 1, frame: own ? g.fx.bit(el) : R.chance(0.75) ? S.streak : S.leaf, blend: 'alpha', life: [0.6, 1], vel: [w.x * 5, 7 + k * 5, w.z * 5], size: own ? [0.2, 0.36] : [0.1, 0.2], stretch: own ? 0 : 0.16, color: own ? EL[el].hi : 0xf0fff8, alpha: 0.8, fadeIn: 0.15, fadeOut: 0.4 }); }
    if (toss(this, r, F.draft.up + k * F.draft.upFed, blown > 0.4 ? F.draft.gustOut : F.draft.out + k * F.draft.outFed, blown > 0.4 ? [w.x / blown, w.z / blown] : null)) { g.fx.whirl(x, y, z, r, 8, 0xe8fff4, { speed: 9, h: 3, rise: 6 }); g.soundAt(this.pos, 'whoosh', 1.5); }
  }
}
export function updrafts(game, list) { for (const v of list) { const r = v.r ?? F.draft.r; new Draft(game, { env: 'updraft', mat: SCENERY.draft, x: v.x, z: v.z, r, reach: r, mark: 1.2 }); } }

/**
 * 05 · the killing cold. The ridge itself is a supply of frost: through a fight, everything that is not kept warm takes it, as it would take rain — what you built, what
 * lies on the ground, what walks. What that does is each thing's own affair (evolution.js): frost clings to a core and slows it, fills an empty seat until it is an
 * ice core, wears a water core away, feeds the ice ones, freezes meltwater over. And warm is wherever there is fire: in a thing, on it, or close beside it — a core, a burning
 * beam, a creature alight, a patch of flame. A brazier is a bowl of it that keeps itself alight; water and frost that reach it put it down, and it takes a while to flare up again.
 */
class Brazier extends Fixture {
  get lit() { return this.vessel.on('fire') / this.vessel.m.hold('fire'); }
  act() { if (this.lit < 0.9) { this.source.give(this, 'fire', 4); this.flare(); } }
  flare() { const g = this.game, { x, y, z } = this; g.fx.explosion(x, y + 1.5, z, 1.2, 0xff8038, 0xfff0b0); g.fx.puff(x, y + 0.3, z, 8, 1.6, 0xffffff, 0.3, 0.5); g.soundAt(this.pos, 'ignite'); }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z } = this, k = this.lit, on = k > 0.05, K = N.clamp(g.rig.dist / 34, 1, 2.6), R = g.fx.rng;
    this.light.setRGB(0.48, 0.16, 0.022).multiplyScalar(k * (0.94 + 0.06 * Math.sin(t * 9 + x)));
    if (on && this.out) this.flare(); this.out = !on;
    if (!on) { const yy = y + 2.5 + Math.sin(t * 3) * 0.1; g.particles.sprite('alpha', x, yy, z, 0.62 * K, S.flame, [0.75, 0.88, 1], 0.85); g.particles.sprite('alpha', x, yy, z, 0.95 * K, S.frost, ICE_HI, 0.6); return; }
    if (R.chance(dt * 26)) g.fx.flame({ pos: [x, y + 1.45, z], count: 1, life: [0.4, 0.8], speed: [0.8, 2.4 * (0.5 + k * 0.5)], dir: [0, 1, 0], spread: 0.25, radius: 0.3, size: [0.3 + k * 0.2, 0.6 + k * 0.4], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 });
    groundRing(g, x, z, this.reach + WARMTH + 0.8, [1, 0.62, 0.25], 0.2 + 0.3 * k, t * 0.1);
  }
}
/** how far from the edge of a thing with fire in it the cold does not reach */
const WARMTH = F.cold.warmth;
export function sheerCold(game, { braziers = [] } = {}) {
  const stg = game.stage, ex = game.exchange;
  for (const b of braziers) {
    const y = stg.yAt(b.x, b.z), mesh = M.brazierMesh(game); mesh.position.set(b.x, y, b.z); mesh.scale.setScalar(1.25); stg.root.add(mesh);
    stg.blockers.push({ x: b.x, z: b.z, r: 0.7, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.5, 0.7, 0.5], mass: 0, pos: [b.x, y + 0.7, b.z], user: { kind: 'prop' } }));
    const brazier = new Brazier(game, { env: 'brazier', mat: SCENERY.coals, x: b.x, z: b.z, y, h: 0.9, reach: 1.6, mark: 1.4, touch: 48, mesh });
    brazier.light = stg.groundLight(b.x, y + 1.35, b.z, 3.6, 0x000000);
  }
  stg.nav.rebuildBase();
  const hot = (n) => !!n.vessel && n.vessel.on('fire') + n.vessel.inside('fire') > 0.3, warm = (n) => hot(n) || ex.nodes.some((q) => q !== n && !q._out && hot(q) && ex.gap(q, n) < WARMTH);
  game.source('cold', ['ice']).supply({ el: 'ice', units: F.cold.units, every: F.cold.every, by: 'cold', reach: (n) => (game.phase === 'wave' && !n.everywhere && !warm(n) ? 1 : 0) });   // (while a fight is on)
}

/**
 * 06 · fuel vents: the caldera exhales when the lava rises. While the tide presses fire up through one it gives of that, as the river gives of its water, to whatever stands beside
 * it: a fire core there burns ever higher, an empty seat is one before long, whatever fire undoes is undone, and whoever walks past is alight. The best ground is the most dangerous.
 */
class Vent extends Fixture {
  wells() { const p = this.game.tide ? this.game.tide.phase : 'low'; return p === 'high' || p === 'rise'; }
  get heat() { return this.vessel.on('fire') / this.vessel.m.hold('fire'); }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z } = this, k = (this.k = N.damp(this.k || 0, this.heat, 4, dt)), R = g.fx.rng;
    if (k > 0.05) groundRing(g, x, z, this.reach + 0.6, FURNACE, 0.25 + k * 0.5, t * 0.2); g.particles.sprite('alpha', x, y + 0.48, z, 2.2 + k * 1.2, S.scorch, [0.1, 0.06, 0.05], 0.5, x, 1);
    if (R.chance(dt * (3 + k * 40))) g.fx.p.emit({ pos: [x, y + 0.4, z], count: 1, frame: k > 0.5 ? S.flame : S.spark, blend: k > 0.5 ? undefined : 'add', life: [0.4, 0.9], speed: [1 + k * 5, 2 + k * 8], dir: [0, 1, 0], spread: 0.16, radius: 0.2, size: [0.3 + k * 0.5, 0.5 + k * 0.8], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -2 });
    if (k > 0.5 && R.chance(dt * 4)) g.fx.smoke(x, y + 2.4, z, 1, 1.1, 0x2a2428);
  }
}
const FURNACE = rgb(0xff8030);
export function fuelVents(game, list) {
  const stg = game.stage;
  for (const o of list) {
    const y = stg.yAt(o.x, o.z), mesh = M.ventMesh(game, (o.x * 5 + o.z) | 0, stg.noise); mesh.position.set(o.x, y - 0.05, o.z); mesh.rotation.y = o.x; stg.root.add(mesh);
    new Vent(game, { env: 'vent', mat: SCENERY.vent, x: o.x, z: o.z, y, h: 0.4, reach: F.vent.reach, mark: 0.8, mesh }).pours(F.vent.every);
  }
}

/**
 * 11 · spring caps: the great tree's mushrooms throw whatever is loose and lands on them. They are green through and through, and that is all there is to what the elements do to
 * them: lightning quickens one (it is awake while that lasts: a far higher throw, off the bough if it is near the edge), fire eats it down to nothing and it lies flat until it
 * has grown again, water makes seeds of its green.
 */
class Cap extends Fixture {
  /** nothing grows while it burns */
  wells() { return !(this.vessel.on('fire') > 0.05); }
  get awake() { return this.vessel.inside('quicken') > 0.05; }
  get flat() { return this.vessel.inside('flora') + this.vessel.inside('quicken') < 0.4; }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z, mesh, r } = this, dead = this.flat, live = this.awake && !dead, R = g.fx.rng, fire = this.vessel.on('fire'); this.sq = N.damp(this.sq || 0, 0, 9, dt);
    const sy = (dead ? 0.45 : 1) * (1 - this.sq * 0.5) + (live ? Math.sin(t * 9) * 0.05 : 0), sxz = (dead ? 0.85 : 1) * (1 + this.sq * 0.3); mesh.scale.set(N.damp(mesh.scale.x, sxz, 12, dt), N.damp(mesh.scale.y, sy, 12, dt), N.damp(mesh.scale.z, sxz, 12, dt));
    if (live && !this.was) g.soundAt(this.pos, 'shot_volt', 1.3); this.was = live; if (fire > 0.05 && R.chance(dt * 20)) g.fx.flames(x + R.range(-0.7, 0.7), y + 0.9, z + R.range(-0.7, 0.7), 1, 0.9);
    if (dead) { if (R.chance(dt * 3)) g.fx.steam(x, y + 0.5, z, 1, 0.6, 0x504840); g.particles.sprite('alpha', x, y + 0.5, z, 3, S.scorch, [0.12, 0.1, 0.08], 0.6, x, 1); return; }
    if (live || g.app.opt.tac) groundRing(g, x, z, r * 1.1, live ? VOLT_HI : FLORA_HI, live ? 0.8 : 0.4, t * 0.3); if (live && R.chance(dt * 7)) g.fx.arcs(x, y + 0.9, z, 1.2, 1, EL.volt.hi, 0.1, 0.14);
    if (!toss(this, r, live ? F.cap.upAwake : F.cap.up, live ? F.cap.outAwake : F.cap.out, live ? this.dir : null)) return;
    this.sq = 1; g.soundAt(this.pos, 'thud', live ? 1.6 : 1.2); g.fx.kick(x, y, z, r * 1.6, 0xd8e4c8, 8); g.fx.p.emit({ pos: [x, y + 0.8, z], count: 6, frame: S.leaf, blend: 'alpha', life: [0.5, 0.9], speed: [2, 5], dir: [0, 1, 0], spread: 0.8, gravity: 8, size: [0.14, 0.26], color: live ? 0xe8d0ff : 0xa8ffd0, spin: 6 });
  }
}
export function springCaps(game, list) {
  const stg = game.stage;
  for (const m of list) {
    const y = stg.yAt(m.x, m.z); if (y < -1e8) continue; const mesh = M.capMesh(game, (m.x * 3 + m.z * 7) | 0); mesh.position.set(m.x, y, m.z); stg.root.add(mesh);
    new Cap(game, { env: 'cap', mat: SCENERY.cap, x: m.x, z: m.z, y, r: F.cap.r, reach: F.cap.r, mark: 0.8, dir: m.out || null, mesh });
  }
}

/**
 * 04 · ward stones: old storm-wards standing in the marsh. One of them calls the next bolt down on itself, by itself once a group is under it, or at a tap: it is tall, and lightning that
 * strikes it reaches wide. It is stone like any other: wet, it hands the charge on.
 */
class WardStone extends Fixture {
  get ready() { return !(this.cd > 0) && !(this.t > 0); }
  act() { const g = this.game; if (!this.ready || !g.storm || g.phase !== 'wave') g.audio.play('tap', 0.7); else this.call(); }
  call() { const g = this.game, st = g.storm; this.t = F.ward.call; st.lure = this; st.pending = null; st.t = Math.min(st.t, 1.5); g.soundAt(this.pos, 'shot_volt', 0.8); g.fx.arcs(this.x, this.top, this.z, 1.6, 4, EL.volt.hi, 0.08, 0.25); }
  /** the bolt it called has come down on it */
  answered() { const g = this.game; this.t = 0; this.cd = F.ward.wait; g.fx.kick(this.x, this.y, this.z, this.wide, 0xd8d0e8, 26); g.fx.crawl(this.x, this.y, this.z, this.wide, 10, EL.volt.hi, 0.12); }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z, top } = this, K = N.clamp(g.rig.dist / 34, 1, 2.6), st = g.storm, wave = g.phase === 'wave', R = g.fx.rng; if (this.cd > 0) this.cd -= dt; if (this.t > 0) this.t -= dt;
    if (this.ready && wave && st && !(st.lure && st.lure.t > 0) && this.tempted(this.crowd(F.ward.crowd), dt)) this.call();
    const ready = this.ready, calling = this.t > 0; if (calling && R.chance(dt * 28)) g.fx.arcs(x, R.chance(0.5) ? top : y + 2.6, z, 1.1, 1, EL.volt.hi, 0.08, 0.13);
    g.particles.sprite('add', x, y + 3.7, z, (ready || calling ? 0.6 : 0.3) * K, S.fork, VOLT_HI, ready || calling ? 1 : 0.45, 0);
    if (calling || (ready && wave && g.app.opt.tac)) groundRing(g, x, z, this.wide, VOLT, calling ? 0.8 : 0.35, t * 0.15); if (!ready && !calling) dial(g, x, y + 3.7, z, 0.55 * K, 1 - N.sat(this.cd / F.ward.wait), VOLT_HI, UNLIT, 0.13 * K);
  }
}
export function wardStones(game, list) {
  const stg = game.stage;
  for (const w of list) {
    const bed = stg.yAt(w.x, w.z), lq = stg.liquidAt(w.x, w.z, bed), y = lq ? lq.level : bed, mesh = M.wardStoneMesh(game, (w.x * 9 + w.z) | 0); mesh.position.set(w.x, y, w.z); stg.root.add(mesh);
    stg.blockers.push({ x: w.x, z: w.z, r: 0.8, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.5, 1.8, 0.5], mass: 0, pos: [w.x, y + 1.2, w.z], user: { kind: 'prop' } }));
    new WardStone(game, { env: 'ward', mat: SCENERY.rock, x: w.x, z: w.z, y, h: 1.2, top: y + 3.1, reach: 0.8, wide: F.ward.wide, mark: 2, touch: 48, mesh });
  }
  stg.nav.rebuildBase();
}

/**
 * 09 · light prisms: the ruin's old beam-works. One gathers light, and pours it down the sunken road — by itself once somebody is in its way, or at a tap. Light is no element: but
 * what has reached the prism lies in it (and meets what lies there already), and its beam carries that off, a little at a time, and lays it on whatever it passes over.
 */
class Prism extends Fixture {
  /** what its light carries (null: nothing but light) */
  get el() { return this.vessel.wears; }
  act() { if (this.cd > GATHER * 0.4 || this.on > 0) this.game.audio.play('tap', 0.7); else this.shine(); }
  shine() { const g = this.game; this.on = F.prism.shine; this.beat = 0.35; this.cd = GATHER; g.soundAt(this.pos, 'whoosh', 1.6); g.soundAt(this.pos, 'shot_' + seen(this.el || 'fire'), 0.8); }
  /** a point of the beam, u of the way along it, `up` above the line of the road */
  at(u, up = 0) { return [N.lerp(this.x, this.bx, u), N.lerp(this.y, this.by, u) + up, N.lerp(this.z, this.bz, u)]; }
  inWay() { let n = 0; for (const e of this.game.enemies) { if (e.dead || e.spawnT < 0.5) continue; const u = this.along(e.pos.x, e.pos.z), p = this.at(u); if (u > 0.05 && u < 1 && Math.hypot(p[0] - e.pos.x, p[2] - e.pos.z) < BEAM + e.radius && Math.abs(e.pos.y - p[1]) < 3) n++; } return n; }
  along(x, z) { const dx = this.bx - this.x, dz = this.bz - this.z; return ((x - this.x) * dx + (z - this.z) * dz) / (this.L * this.L); }
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z, el, L } = this, K = N.clamp(g.rig.dist / 34, 1, 2.6), E = el ? EL[seen(el)] : LIGHT, col = rgb(E.color), hi = rgb(E.hi), R = g.fx.rng; if (this.cd > 0 && !(this.on > 0)) this.cd -= dt;
    if (!(this.cd > 0) && !(this.on > 0) && g.phase === 'wave' && this.tempted(this.inWay(), dt)) this.shine();
    const ready = !(this.cd > 0) && !(this.on > 0); g.particles.sprite('alpha', x, y + 2.45, z, (ready ? 0.7 : 0.35) * K, S.star, hi, ready ? 1 : 0.5, t);
    for (let i = 1; i < 7; i++) { const u = (i / 7 + (ready ? t * 0.12 : 0)) % 1, p = this.at(u, 0.6); g.particles.sprite('add', p[0], p[1], p[2], 0.5, S.dot, col, ready ? 0.3 * Math.sin(u * Math.PI) : 0.06, 0, 1); }
    if (!(this.on > 0)) { if (!ready) dial(g, x, y + 3.6, z, 0.55 * K, 1 - N.sat(this.cd / GATHER), hi, [0.25, 0.2, 0.15], 0.13 * K); return; }
    this.on -= dt; const a = [x, y + 2.45, z], b = this.at(1, 0.7), w = 1 + Math.sin(t * 40) * 0.15;
    this.rb = (this.rb || 0) - dt; if (this.rb <= 0) { this.rb = 0.07; g.ribbons.bolt(a, b, { width: 0.75 * w, color: E.color, life: 0.12, jag: 0.05, forks: 0 }); g.ribbons.bolt(a, b, { width: 0.28, color: 0xffffff, life: 0.12, jag: 0.03, forks: 0 }); }
    if (R.chance(dt * 24)) g.fx.hit(el ? seen(el) : 'phys', b[0], b[1], b[2], 0.5); if (R.chance(dt * 30)) g.fx.p.emit({ pos: this.at(R.next(), 1.6), count: 1, frame: S.spark, blend: 'add', life: [0.3, 0.6], speed: [1, 3], dir: [0, 1, 0], spread: 1, size: [0.1, 0.2], color: E.hi });
    this.beat -= dt; if (this.beat > 0) return; this.beat = F.prism.beat;
    const n = Math.max(1, Math.round(L / (BEAM * 2))), units = el ? this.vessel.lift(el, F.prism.units) / n : 0;   // (each beat it falls on the whole length of the road, and carries so much of what lies in the prism there)
    for (let i = 0; i < n; i++) { const p = this.at((i + 0.5) / n, 0.7); g.area(p[0], p[1], p[2], BEAM, el ? seen(el) : 'phys', g.reactBase * F.prism.dmg, { src: this, dry: true, air: true, lent: units > 0 ? { el, units } : null }); }
  }
}
/** how long a prism gathers light (seconds), how wide its beam is to either side, and the colour of light with nothing in it */
const GATHER = F.prism.gather, BEAM = F.prism.beam, LIGHT = { color: 0xfff0c0, hi: 0xffffff };
export function prisms(game, list) {
  const stg = game.stage;
  for (const p of list) {
    const y = stg.yAt(p.a[0], p.a[1]), mesh = M.prismMesh(game); mesh.position.set(p.a[0], y, p.a[1]); stg.root.add(mesh);
    stg.blockers.push({ x: p.a[0], z: p.a[1], r: 0.6, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.4, 1.4, 0.4], mass: 0, pos: [p.a[0], y + 1.4, p.a[1]], user: { kind: 'prop' } }));
    new Prism(game, { env: 'prism', mat: SCENERY.lens, x: p.a[0], z: p.a[1], y, h: 1.4, reach: 0.8, bx: p.b[0], by: stg.yAt(p.b[0], p.b[1]), bz: p.b[1], L: Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), cd: 3, mark: 2.2, touch: 48, mesh });
  }
  stg.nav.rebuildBase();
}

/**
 * 10 · dark mire: pools of the deep's black water. A pool is a puddle that is a source: through a wave the deep presses more of it up, and one that was emptied comes back. So it soaks
 * whatever stands in it — an empty seat is a water core before long, a fire core is put out, lightning runs through it — and what is done to it is done to water: green
 * drinks it dry (and seeds come of that), frost stiffens it, fire boils it off as steam, lightning wears it down, wind strews it into puddles, stone binds it into a
 * crystal, the feet that wade it carry it off. A singing crystal beside one does to it what its element does, no more.
 */
class Mire extends Fixture {
  wells() { return this.game.phase === 'wave'; }
  gives(b) { return !b.terrain && !b.ground; }   // (it wets what stands in it, not the ground it lies on)
  tick(dt) {
    const g = this.game, t = g.time, { x, y, z, r } = this, full = N.sat(this.vessel.on('water') / this.vessel.m.hold('water')), k = (this.k = N.damp(this.k ?? 1, full, 3, dt)), R = g.fx.rng;
    if (this.was > 0.15 && full <= 0.15) { g.fx.kick(x, y, z, r * 1.4, INK.color, 10); g.soundAt(this.pos, 'shatter', 1.4); } this.was = full; if (!(k > 0.02)) return;   // (it has just been emptied)
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + x, rr = i ? r * 0.45 : 0; g.particles.sprite('alpha', x + Math.cos(a) * rr, y + 0.45, z + Math.sin(a) * rr, r * (i ? 1.25 : 2) * (0.55 + 0.45 * k) * (1 + Math.sin(t * 0.8 + i) * 0.05), S.scorch, OOZE, 0.8 * Math.min(1, k * 1.6), a + t * 0.05, 1); }
    g.particles.sprite('alpha', x, y + 0.5, z, r * 2.5 * (0.55 + 0.45 * k), S.splat, [0.05, 0.07, 0.14], 0.8 * Math.min(1, k * 1.6), x, 1);
    for (let i = 0; i < 3; i++) { const u = (t * 0.2 + i / 3 + z) % 1; g.particles.sprite('alpha', x + Math.cos(i * 2.1 + z) * r * 0.24, y + 0.52, z + Math.sin(i * 2.1 + z) * r * 0.24, r * (0.25 + 0.95 * u) * (0.55 + 0.45 * k), S.ripple, SHEEN, 0.36 * k * Math.sin(Math.PI * u), i * 2, 1); }   // (rings run out over it: more of it is being pressed up from below)
    if (R.chance(dt * 6 * k)) { const a = R.next() * TAU, rr = R.range(0, r * 0.8); g.fx.p.emit({ pos: [x + Math.cos(a) * rr, y + 0.4, z + Math.sin(a) * rr], count: 1, frame: R.chance(0.5) ? S.bubble : S.wisp, blend: 'alpha', life: [0.8, 1.5], speed: [0.3, 1], dir: [0, 1, 0], spread: 0.3, size: [0.2, 0.5], grow: 1.5, color: INK.color, alpha: 0.7, fadeIn: 0.2, fadeOut: 0.5 }); }
  }
}
const OOZE = [0.1, 0.13, 0.27], SHEEN = new THREE.Color(INK.hi).toArray();
export function darkMire(game, list) { for (const m of list) { const r = m.r ?? F.mire.r; new Mire(game, { env: 'mire', mat: SCENERY.mire, x: m.x, z: m.z, h: 0.2, r, reach: r * 0.8, mark: 0.4 }).pours(F.mire.every); } }
