// Game session — one level being played: waves, economy, the exchange every element in the world passes through, reactions ↔ physics,
// free-form building, element orbs, slingshot, camera.
import * as N from 'ningine';
import { Stage } from './stage.js';
import { Enemy } from './enemies.js';
import * as M from '@ningine/assets';
import { Deeds, Exchange, Vessel, share, areaDamage, pickTarget, expose, pairReaction, heightReach } from '@ningine/gameplay';
import { Piece, PIECES, Seed, pieceDef, pieceLook } from './pieces.js';
import { ORB, SOURCES, LEY, matOf, orbOf } from './evolution.js';
import { Ground } from './ground.js';
import { BattleLog } from './battlelog.js';
import { MECH_INFO } from './codex.js';
const { EL, ICON, FX, creatureLod } = M;
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;
const _gp = new THREE.Vector3(), _loc = { t: 0, off: 0 }, _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _right = new THREE.Vector3(), _hit = new THREE.Vector3(), _flow = { x: 0, z: 0, dist: 0, link: null, occ: null }, _nrm = [0, 0, 0];
const HP_G = [0.45, 0.95, 0.5], HP_Y = [1, 0.85, 0.3], HP_R = [1, 0.35, 0.3], HP_OFF = [0.28, 0.26, 0.4], RING_INK = [0.08, 0.06, 0.2], ROUTE = [1, 0.97, 0.86], ROUTE_INK = [0.12, 0.07, 0.26], WHITE = [1, 1, 1], GOLD = [1, 0.85, 0.45];
const rgbOf = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const ELRGB = {}; for (const k in EL) ELRGB[k] = { c: rgbOf(EL[k].color), hi: rgbOf(EL[k].hi) };
/** what a wooden bridge is made of: the same timber as a beam */
const TIMBER = matOf(PIECES.plank);

/** a pre-built (level) bridge: visual deck + nav link. A wooden one is timber like any beam: alight, its wood goes to flame until none is left, and what it touches takes the flame from it */
class Bridge {
  constructor(game, o) {
    this.game = game; this.o = o; const st = game.stage, sa = o.sa !== undefined ? st.walkSurfaces[o.sa] : game.surfAt(o.a[0], o.a[1]), sb = o.sb !== undefined ? st.walkSurfaces[o.sb] : game.surfAt(o.b[0], o.b[1]);
    this.a = { surf: sa, x: o.a[0], z: o.a[1] }; this.b = { surf: sb, x: o.b[0], z: o.b[1] }; const ya = sa.heightAt(o.a[0], o.a[1]), yb = sb.heightAt(o.b[0], o.b[1]);
    const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], len = Math.hypot(dx, dz), full = Math.hypot(len, yb - ya); this.len = len; this.kind = o.kind || 'wood'; this.width = o.width ?? 2.2;
    this.mesh = M.bridgeMesh(game, full + 0.6, this.width, this.kind); this.mesh.position.set((o.a[0] + o.b[0]) / 2, (ya + yb) / 2 + 0.08, (o.a[1] + o.b[1]) / 2); this.mesh.rotation.order = 'YZX'; this.mesh.rotation.y = Math.atan2(-dz, dx); this.mesh.rotation.z = Math.atan2(yb - ya, len); st.root.add(this.mesh);
    const sag = this.kind === 'wood' ? -full * 0.035 : full * 0.05; this.mid = new THREE.Vector3((o.a[0] + o.b[0]) / 2, (ya + yb) / 2, (o.a[1] + o.b[1]) / 2);
    this.link = game.nav.addLink(this.a, this.b, { cost: len * (o.costMul ?? 1.1), oneWay: !!o.oneWay, user: { width: this.width * 0.5, yAt: (t, y0, y1) => N.lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag + 0.1 } });
    this.burning = false; this.alive = true; this.env = 'bridge'; this.id = 'bridge' + game.bridges.length; this.pos = this.mid; this.reach = 0;
    if (this.kind === 'wood') { this.vessel = new Vessel(this, TIMBER); game.exchange.add(this); }   // a stone one is no part of the exchange: nothing the elements do touches it
    // the deck is solid: things can be built on it, boulders roll across it. a few boxes follow the sag / arch
    this.ya = ya; this.yb = yb; this.sag = sag; this.ux = dx / len; this.uz = dz / len; this.pitch = Math.abs(yb - ya) / len; this.decks = []; this.link.user.bridge = this;
    const n = Math.max(2, Math.ceil(full / 3.2)), e = new THREE.Euler(0, 0, 0, 'YZX');
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = this.topAt(t0), y1 = this.topAt(t1), sl = len / n; e.set(0, Math.atan2(-dz, dx), Math.atan2(y1 - y0, sl));
      this.decks.push(st.physics.add(new N.Body({ shape: 'box', half: [Math.hypot(sl, y1 - y0) / 2 + 0.05, 0.11, this.width / 2], mass: 0, friction: 0.9, pos: [N.lerp(o.a[0], o.b[0], (t0 + t1) / 2), (y0 + y1) / 2 - 0.11, N.lerp(o.a[1], o.b[1], (t0 + t1) / 2)], quat: new THREE.Quaternion().setFromEuler(e), user: { deck: true, bridge: this } }))); }
  }
  /** height of the walking surface at t∈[0,1] along a→b */
  topAt(t) { return N.lerp(this.ya, this.yb, t) + Math.sin(t * Math.PI) * this.sag + 0.17; }
  /** project a world point onto the deck → {t, off (signed lateral)} */
  locate(x, z, out = {}) { const a = this.a, rx = x - a.x, rz = z - a.z; out.t = (rx * this.ux + rz * this.uz) / this.len; out.off = rx * this.uz - rz * this.ux; return out; }
  near(x, y, z, r) { if (!this.alive) return false; const a = this.a, b = this.b, dx = b.x - a.x, dz = b.z - a.z, t = N.sat(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r + this.width * 0.5 && Math.abs(y - this.mid.y) < r + 2.5; }
  // ── in the exchange ──
  distTo(x, y, z) { const a = this.a, b = this.b, dx = b.x - a.x, dz = b.z - a.z, t = N.sat(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(a.x + dx * t - x, Math.max(0, Math.abs(y - N.lerp(this.ya, this.yb, t)) - 1.2), a.z + dz * t - z) - this.width * 0.5; }
  take(el, units, src, how) { if (!this.alive) return 0; const g = this.game, quiet = how === 'supply'; if (quiet) g.hush++; const got = this.vessel.take(el, units); if (quiet) g.hush--; return got; }
  offers(O, had) { if (this.alive) this.vessel.offers(O, had); }
  lift(el, units) { return this.vessel.lift(el, units); }
  back(el, units) { this.vessel.back(el, units); }
  /** what meets on its timbers goes back into the world like anything else (steam off a doused deck, a fire the wind tears loose) */
  onReact(rx, d) { this.game.product(this, rx, d); }
  get baseY() { return this.mid.y; }
  /** how much of its wood has gone to flame, 0..1 */
  get charred() { return this.vessel ? 1 - N.sat(this.vessel.inside('flora') / TIMBER.made.flora) : 0; }
  /** no wood left: it is ash */
  onSpent() { this.collapse(); }
  update(dt) {
    if (!this.alive || !this.vessel) return; const g = this.game, a = this.a, b = this.b; this.vessel.update(dt); if (!this.alive) return;
    const lit = this.vessel.on('fire') > 0.05; if (lit !== this.burning) { this.burning = lit; if (lit) g.audio.play('ignite'); else g.fx.smoke(this.mid.x, this.mid.y + 0.4, this.mid.z, 6, 1.2, 0x4a4448); }
    if (lit && g.rng.chance(dt * 40)) { const t = g.rng.next(), w = g.rng.range(-0.5, 0.5) * this.width; g.fx.flame({ pos: [N.lerp(a.x, b.x, t), this.mid.y + 0.3, N.lerp(a.z, b.z, t) + w], count: 1, life: [0.4, 0.8], speed: [0.6, 2.2], dir: [0, 1, 0], spread: 0.3, size: [0.6, 1.2], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 }); }
  }
  collapse() {
    if (!this.alive) return; this.alive = false; const g = this.game, m = this.mesh, ph = g.stage.physics; if (this.vessel) g.exchange.remove(this); g.nav.setLinkEnabled(this.link, false); for (const d of this.decks) ph.remove(d); this.decks.length = 0; this.alive = true; for (const b of ph.bodies) if (b.invMass > 0 && this.near(b.pos.x, b.pos.y, b.pos.z, 2)) b.wake(); this.alive = false; g.navDirty = true; g.audio.play('break'); g.shake(0.3);
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; g.fx.dust(N.lerp(this.a.x, this.b.x, t), this.mid.y, N.lerp(this.a.z, this.b.z, t), 3, 0x5a4638, 0.9); }
    g.fx.p.emit({ pos: [this.mid.x, this.mid.y, this.mid.z], count: 26, frame: S.shard, blend: 'alpha', life: [0.8, 1.4], speed: [1, 5], dir: [0, 0.6, 0], spread: 1, radius: this.len * 0.4, gravity: 18, size: [0.25, 0.6], color: 0x6a4630, spin: 9 });
    g.eng.tweens.to(m.position, { y: m.position.y - 14 }, 1.1, { ease: N.Ease.quadIn, onDone: () => m.removeFromParent() }); g.eng.tweens.to(m.rotation, { x: 0.9 }, 1.1, { ease: N.Ease.quadIn });
  }
}

/** Everything a player can do to a battle, as it is noted and as it is carried out. A deed finds what it is about by id, so it also runs against a replayed world (and does nothing there if that thing is gone). */
const DEEDS = new Deeds({
  ready(g) { if (g.phase === 'intro') { g.phase = 'build'; g.hud(); } },
  wave(g) { g.beginWave(); },
  build(g, c) { return g.putDown(c); },
  span(g, c) { return g.putSpan(c); },
  orb(g, c) { return g.castOrb(c); },
  sell(g, c) { const p = g.pieceById(c.id); if (!p) return; const back = g.refund(p); g.log.sell(p, back); g.addMana(back, p.pos.x, p.pos.y + 1.5, p.pos.z); p.destroy(false); g.audio.play('sell'); },
  fling(g, c) { const p = g.pieceById(c.id); if (p) g.throwPiece(p, c.v, c.pow); },
  touch(g, c) { const T = g.touchables[c.h], it = T && T.list[c.i]; if (it) T.act(it); },
});

/** what an element looks like where it has no look of its own (something quickened is green with a charge in it) */
const seen = (el) => (el === 'quicken' ? 'flora' : el === 'frozen' ? 'ice' : el);
const RISKY = { slope: 1, tilt: 1, liquid: 1, edge: 1 }, NOT_GROUND = { skip: (n) => n.terrain || n.ground };
const FROST = [0.82, 0.96, 1], DIMC = [0.62, 0.62, 0.74], AMBER = [1, 0.7, 0.22], LOWC = [0.62, 0.74, 1], MINT = [0.6, 1, 0.82];
/** what the wind bears along from one thing to the next, and how readily */
const CARRIED = { fire: 1, steam: 1 };
/** how many crystals may lie about at once (more than that, and stone just grinds the element away) */
const GEMS = 10;
/** the least stone has to bind for a crystal to hold together, and how near another crystal of the same element has to lie for the new one to grow onto it instead */
const GEM_MIN = 0.4, GEM_JOIN = 2.6;
/** a shot deals with those it hits itself: what it lets go of besides is for everything it did not strike */
const NOT_LIVING = { skip: (n) => n.creature };
/** how far out of its way (in path cost) an enemy will go to trample a ley blossom before the lamp */
const LURE = 12;
/** overall toughness of enemies, and how much each wave adds */
const HARD = 1.2, WAVE_GROW = 0.15;
export class Game {
  constructor(app, def, hooks = {}) {
    Object.assign(this, { app, def, hooks, eng: app.eng, atm: app.atm, particles: app.particles, iconSprites: app.iconSprites, markers: app.markers, ribbons: app.ribbons, audio: app.audio, rig: app.rig });
    this.rng = new N.RNG((def.seed || 1) * 31 + 7); this.nextId = 1; this.time = 0; this.disposed = false; this.hush = 0;
    this.hpScale = def.hpScale ?? 1 + ((def.tier ?? def.id) - 1) * 0.22; this.hpScale *= HARD; this.baseHp = this.hpScale; this.dmgScale = 1; this.reactBase = 20 * (1 + ((def.tier ?? def.id) - 1) * 0.16);
    this.enemies = []; this.pieces = []; this.projectiles = []; this.seeds = []; this.bridges = []; this.floaters = []; this.tickers = []; this.navStampers = []; this.touchables = []; this.nodes = []; this.tacT = 0;
    this.log = new BattleLog(this); this.recorder = null; this.spectate = false;   // spectate: a replay is running; the view is free, the battle is not
    const st = (this.stage = new Stage(this, def)); this.eng.scene.add(st.root); this.nav = st.nav; this.fx = new FX(this); this.fx.wetAt = (x, z, y) => { const lq = st.liquidAt(x, z); return !!lq && y < lq.level + 0.5 && !st.crustAt(x, z); };
    // the exchange: every element in this world passes through it, and there is no other way for one to reach anything — orbs, shots, weather, what
    // things leave on each other. Pieces, bridges, creatures, seeds, whirlwinds and a level's scenery are its nodes; so is the ground.
    // Its sources are the only things that make an element (evolution.js: SOURCES, and the materials that say `source`); the rest is carried, or turned
    const ex = (this.exchange = new Exchange({ period: 0.5, carried: CARRIED, drift: 2.5 })); this.ground = ex.add(new Ground(this)); this.sources = {}; for (const k in SOURCES) this.sources[k] = ex.source(k, SOURCES[k]);
    // what the land itself keeps giving: whatever stands in its water is kept wet, whatever stands in its lava is kept burning
    this.sources.river.supply({ el: 'water', units: 1, every: 0.9, by: 'terrain', reach: (n) => (n.soaksIn && n.soaksIn('water') ? 1 : 0) }); this.sources.lava.supply({ el: 'fire', units: 1, every: 0.5, by: 'lava', reach: (n) => (n.soaksIn && n.soaksIn('lava') ? 1 : 0) });
    // goal + shrine
    const gs = def.goal.s !== undefined ? st.walkSurfaces[def.goal.s] : this.surfAt(def.goal.x, def.goal.z);
    this.goal = { x: def.goal.x, z: def.goal.z, surf: gs, y: gs.heightAt(def.goal.x, def.goal.z) };
    this.shrine = M.shrineMesh(this); this.shrine.group.position.set(this.goal.x, this.goal.y - 0.05, this.goal.z); this.shrine.group.scale.setScalar(1.15); st.root.add(this.shrine.group);
    st.physics.add(new N.Body({ shape: 'box', half: [0.8, 1.6, 0.8], mass: 0, pos: [this.goal.x, this.goal.y + 1.6, this.goal.z], user: { kind: 'shrine' } }));
    // spawn rifts
    this.spawns = def.spawns.map((sp) => { const surf = sp.s !== undefined ? st.walkSurfaces[sp.s] : this.surfAt(sp.x, sp.z), y = surf.heightAt(sp.x, sp.z), m = M.riftMesh(this); m.position.set(sp.x, y - 0.1, sp.z); m.rotation.y = Math.atan2(this.goal.x - sp.x, this.goal.z - sp.z); m.scale.setScalar(1.25); st.root.add(m); return { x: sp.x, z: sp.z, surf, y, mesh: m, fly: !!sp.fly, path: null }; });
    this.setGoals();
    this.lampMax = this.lamp = def.lamp ?? 20; this.mana = def.mana ?? 200; this.manaShown = this.mana;
    this.phase = 'intro'; this.wave = -1; this.waveT = 0; this.queue = []; this.buildT = 0; this.buildMax = 1; this.navDirty = true; this.navT = 0; this.pathVer = -1; this.ended = false; this.speed = 1;
    // input state
    this.place = null; this.armed = null; this.fling = null; this.selected = null; this.panning = false;
    this.ghosts = {}; this.ghostPos = new THREE.Vector3(); this.ghostYaw = 0;
    st.physics.onImpact = (a, b, jn, p) => { const m = Math.min(a.mass || 9, b && b.mass ? b.mass : 9); const k = jn / m; if (k > 3.2) { this.audio.play(a.user?.kind === 'plank' || b?.user?.kind === 'plank' ? 'knock' : 'thud', 0.8 + 2 / (m + 1), Math.min(1, k / 9)); if (k > 5) this.fx.dust(p[0], p[1], p[2], 3, 0xd0c8b8, 0.5); } };
    if (def.init) def.init(this);
    this.refreshNav(true); this.makeNodes(); for (const n of this.nodes) { n.fl = M.leyBlossom(this, n.el); n.fl.group.position.set(n.x, n.y - 0.02, n.z); n.fl.group.rotation.y = n.x * 1.7 + n.z; n.fl.group.scale.setScalar(1.1); n.open = 0; st.root.add(n.fl.group); this.initNode(n); }
    if (this.nodes.length) this.sources.ley = ex.source('ley', [...new Set(this.nodes.map((n) => n.el))]);   // the blossoms are sources, each of its one element — declared, like every other
    if (this.nodes.length) { this.setGoals(); this.refreshNav(true); }
    this.log.mana.start = this.mana;
    // camera
    const c = def.cam || {}, W = st.W, D = st.D, rig = this.rig;
    rig.bounds = c.bounds || { x0: -Math.max(0, W / 2 - 10), x1: Math.max(0, W / 2 - 10), z0: -D / 2 + 13, z1: D / 2 - 15 }; rig.minDist = c.minDist ?? 40; rig.maxDist = c.maxDist ?? 104; rig.heightFn = (x, z) => { const y = st.yAt(x, z); return y > -1e8 ? Math.max(y, c.minY ?? -2) : (c.voidY ?? 0); };
    this.camHome = { x: c.x ?? 0, z: c.z ?? 4, dist: c.dist ?? 78, pitch: c.pitch ?? 52, yaw: ((c.yaw ?? 0) * Math.PI) / 180 }; this.frameCamera();
  }
  /** fit the home view to this screen: rifts just under the top HUD, the lamp just above the card bar */
  frameCamera() {
    const rig = this.rig, h = this.camHome, H = this.eng.height, top = Math.max(92, H * 0.11), bot = H - 128, o = {};
    const meas = () => { rig.goal.set(h.x, 0, h.z); rig.goal.y = rig.heightFn(h.x, h.z); rig.goalDist = h.dist; rig.goalPitch = (h.pitch * Math.PI) / 180; rig.goalYaw = rig.yaw = h.yaw; rig.snap(); let s0 = 1e9, s1 = -1e9; for (const p of this.spawns) { const y = this.project({ x: p.x, y: p.y, z: p.z }, o).y; s0 = Math.min(s0, y); s1 = Math.max(s1, y); } const yg = this.project({ x: this.goal.x, y: this.goal.y, z: this.goal.z }, o).y; return yg > s0 ? [s0 - 14, yg + 22] : [yg - 58, s1 + 26]; };
    for (let i = 0; i < 5; i++) {
      let [lo, hi] = meas(); const span = hi - lo, want = bot - top; if (span > want * 1.01 || span < want * 0.92) { h.dist = N.clamp((h.dist * span) / want, 60, 98); [lo, hi] = meas(); }
      const z0 = h.z; h.z = z0 + 1; const k = meas()[1] - hi; h.z = z0 + N.clamp((bot - hi) / (k || -13), -6, 6);
    }
    meas(); rig.maxDist = Math.max(rig.maxDist, h.dist + 12);
  }
  /**
   * ley nodes: fixed spots beside the routes where the land itself gives an element (see leyTick) — worth fighting for, often exposed. Which element
   * each one gives is the level's to say (`nodes: [[x, z, el]]`, or `ley: [el, …]` in order); unsaid, they take the elements the level is built round
   */
  makeNodes() { this.placeNodes(); const els = this.def.ley || this.def.bot || ['water']; this.nodes.forEach((n, i) => { n.el = n.el || els[i % els.length]; }); }
  placeNodes() {
    const st = this.stage, out = this.nodes; if (this.def.nodes) { for (const [x, z, el] of this.def.nodes) { const y = st.yAt(x, z); out.push({ x, z, y, el, surf: st._surf }); } return; }
    const paths = this.spawns.filter((s) => !s.fly).map((s) => this.tracePath(s)).filter((p) => p.length > 20); if (!paths.length) return;
    [0.3, 0.54, 0.76].forEach((f, i) => { const P = paths[i % paths.length], k = Math.floor(P.length * f), a = P[k], b = P[Math.min(P.length - 1, k + 3)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
      for (const side of i % 2 ? [-1, 1] : [1, -1]) for (const off of [3.4, 2.6, 4.4]) { const x = a[0] - (dz / l) * off * side, z = a[2] + (dx / l) * off * side, y = st.yAt(x, z); if (y < -1e8) continue; const surf = st._surf; if (!this.nav.walkable(surf, x, z) || st.slopeAt(x, z) > 0.5 || (surf === st.groundSurf && st.liquidAt(x, z, y)) || Math.hypot(x - this.goal.x, z - this.goal.z) < 5 || this.spawns.some((s) => Math.hypot(x - s.x, z - s.z) < 5) || out.some((n) => Math.hypot(x - n.x, z - n.z) < 6)) continue; out.push({ x, z, y, surf }); return; } });
  }
  // ── ley blossoms: a prize for you, a lure for them. Anything that can strike will leave the road to trample one, and a few blows are enough ──
  initNode(n) {
    const g = this; n.alive = true; n.ley = true; n.kind = 'ley'; n.env = 'ley'; n.giveT = LEY.every; n.rgb = ELRGB[n.el].hi; n.id = 'ley' + this.nodes.indexOf(n); n.maxHp = n.hp = 26 * this.baseHp; n.footR = 0.9; n.D = {}; n.wilt = 0; n.hpT = -99;
    n.body = { pos: new THREE.Vector3(n.x, n.y + 0.4, n.z), mass: 1, applyImpulse() {} };
    n.damage = (d) => { if (!n.alive) return; n.hp -= d; n.hpT = g.time; g.fx.p.emit({ pos: [n.x, n.y + 0.7, n.z], count: 7, frame: S.petal, blend: 'add', life: [0.5, 0.9], speed: [1.5, 4], dir: [0, 1, 0], spread: 1, gravity: 6, size: [0.2, 0.36], color: EL[n.el].hi, spin: 6 }); if (n.hp <= 0) g.wiltNode(n); };
  }
  setGoals(skip) { const g = this.goal, live = this.nodes.filter((n) => n.alive && n.surf && !(skip && skip.indexOf(n) >= 0)); this.nav.setGoals([{ surf: g.surf, x: g.x, z: g.z, d0: live.length ? LURE : 0 }, ...live.map((n) => ({ surf: n.surf, x: n.x, z: n.z }))]); }
  wiltNode(n) {
    n.alive = false; n.hp = 0; this.fx.kick(n.x, n.y, n.z, 2.6, 0xcfe8f4, 8); this.fx.p.emit({ pos: [n.x, n.y + 0.8, n.z], count: 22, frame: S.petal, blend: 'alpha', life: [0.7, 1.4], speed: [2, 6], dir: [0, 1, 0], spread: 1, gravity: 5, size: [0.24, 0.44], color: EL[n.el].hi, spin: 7 }); this.audio.play('break', 1.5, 0.6);
    this.setGoals(); this.navDirty = true; this.navT = 0; this.updateTactics();
  }
  /** between waves the ley lines push every trampled blossom up again */
  bloomNodes() { let any = false; for (const n of this.nodes) if (!n.alive) { n.alive = true; n.hp = n.maxHp; any = true; this.fx.spikes(n.x, n.y, n.z, 0.8, 5, EL[n.el].color, { frame: S.sprout, h: 1.1, life: 0.9, stagger: 0.25 }); this.fx.spray(n.x, n.y + 0.8, n.z, 8, S.petal, EL[n.el].hi, { speed: [1, 3], gravity: 3, size: [0.16, 0.3] }); } if (any) { this.setGoals(); this.navDirty = true; this.navT = 0; this.updateTactics(); this.audio.play('link', 1.2, 0.6); } }
  nodeAt(x, z, y) { for (const n of this.nodes) if (Math.hypot(n.x - x, n.z - z) < 1.7 && (y === undefined || Math.abs(y - n.y) < 3)) return n; return null; }
  /**
   * A ley blossom is a source: through a wave, each one that still stands gives a little of its element, every few seconds, to whatever touches it —
   * the seat or core set on it, and whoever has come to trample it. A seat on a blossom becomes that element's core by itself and goes on growing;
   * a core of another element keeps that one as its temper (or, if the two fight, is worn down by it). Trampled, it gives nothing until it is up again
   */
  leyTick(dt) {
    if (this.phase !== 'wave' || !this.nodes.length) return; const ex = this.exchange, src = this.sources.ley, L = ex.nodes;
    for (const n of this.nodes) {
      if (!n.alive) continue; n.giveT -= dt; if (n.giveT > 0) continue; n.giveT += LEY.every; let any = false;
      for (let i = 0, len = L.length; i < len; i++) { const b = L[i]; if (b._out || !b.take || b.terrain || b.ground || !(b.attacking === n || ex.dist(b, n.x, n.y + 0.5, n.z) <= LEY.reach)) continue; if (src.give(b, n.el, LEY.units, n) > 0) any = true; }
      if (any) { n.pulse = 1; this.fx.gather(n.x, n.y + 0.3, n.z, 1.5, 8, this.fx.bit(n.el), EL[n.el].color, { lit: n.el === 'fire' || n.el === 'volt', lift: 1.6 }); }
    }
  }
  /**
   * Which core stands on which blossom, and which cores of different elements stand side by side. Standing side by side earns nothing by itself:
   * what two elements do for each other is what they do where they meet — on whoever both cores are shooting at, or in a core that keeps the
   * other's element as its temper. The links are only there to say what that meeting would be
   */
  updateTactics() {
    const T = this.pieces.filter((p) => p.alive && p.D.turret); this.links = [];
    for (const p of T) { const nd = this.nodeAt(p.pos.x, p.pos.z, p.pos.y - p.D.half[1]); p.node = nd && nd.alive ? nd : null; p.onNode = nd;
      for (const q of T) if (p.id < q.id && q.el !== p.el && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 4.4) this.links.push([p, q]); }
  }
  surfAt(x, z) { const st = this.stage; let best = null, by = -1e9; for (const s of st.walkSurfaces) { const h = s.heightAt(x, z); if (h > by) { by = h; best = s; } } return best || st.walkSurfaces[0]; }
  shake(a) { if (this.app.opt && this.app.opt.shake === false) return; this.rig.shake(a); }

  // ── deeds: every decision that changes the battle passes through `issue`, in a form that can be noted and carried out again ──
  issue(c) { return DEEDS.issue(this, c); }
  perform(c) { return DEEDS.perform(this, c); }
  pieceById(id) { return this.pieces.find((p) => p.id === id && p.alive) || null; }
  /** the view is not the player's yet: the opening flight is on */
  get flying() { return this.phase === 'intro' && !this.spectate; }

  // ── flow ──
  intro(fast = false) {
    const rig = this.rig, h = this.camHome, sp = this.spawns[0]; rig.goalPitch = (h.pitch * Math.PI) / 180;
    if (fast) { rig.goal.set(h.x, 0, h.z); rig.goalDist = h.dist; rig.goal.y = rig.heightFn(h.x, h.z); rig.goalYaw = rig.yaw = h.yaw; rig.snap(); this.issue({ do: 'ready' }); return; }
    rig.goal.set(sp.x * 0.6, sp.y, sp.z + 8 * Math.sign(this.goal.z - sp.z)); rig.goalDist = h.dist * 0.62; rig.goalPitch = (40 * Math.PI) / 180; rig.goalYaw = rig.yaw = h.yaw; rig.snap();
    rig.fly(this.eng.uiTweens, { x: h.x, z: h.z, dist: h.dist, pitch: h.pitch }, 2.6, N.Ease.cubicInOut, () => this.issue({ do: 'ready' }));
  }
  hud() { if (this.hooks.hud) this.hooks.hud(this); }
  get waveCount() { return this.def.waves.length; }
  startWave() {
    if (this.phase !== 'build' || this.ended || this.spectate) return false; this.issue({ do: 'wave' }); this.setSelected(null); return true;
  }
  beginWave() {
    this.wave++; this.phase = 'wave'; this.log.startWave(); this.waveT = 0; this.queue.length = 0;
    for (const g of this.def.waves[this.wave]) for (let i = 0; i < g.n; i++) this.queue.push({ t: (g.delay || 0) + i * g.gap + 0.6, g });
    this.queue.sort((a, b) => a.t - b.t); this.hpScale = this.baseHp * (1 + this.wave * WAVE_GROW); this.audio.play('wave');
    for (const sp of this.spawns) if (this.spawnActive(sp, this.wave)) { this.fx.rift(sp.x, sp.y, sp.z, 2.4); this.fx.kick(sp.x, sp.y, sp.z, 3, 0x6a5a8a, 10); }
    for (const p of this.pieces) p.fresh = false;
    this.hud();
  }
  spawnActive(sp, wave) { const w = this.def.waves[wave]; if (!w) return false; const i = this.spawns.indexOf(sp); return w.some((g) => (g.sp || 0) % this.spawns.length === i); }
  spawnEnemy(g) {
    const sp = this.spawns[(g.sp || 0) % this.spawns.length];
    const e = new Enemy(this, g.t, sp, { el: g.el, shield: g.shield, hpMul: g.hp, speedMul: g.speed, scale: g.scale, shieldMul: g.shieldMul, rewardMul: g.reward }); this.enemies.push(e); this.audio.play('spawn', 0.8 + this.rng.next() * 0.4); if (this.hooks.spawned) this.hooks.spawned(g.t); return e;
  }
  updateWaves(dt) {
    if (this.phase === 'wave') {
      this.waveT += dt; while (this.queue.length && this.queue[0].t <= this.waveT) this.spawnEnemy(this.queue.shift().g);
      if (!this.queue.length && !this.enemies.some((e) => !e.dead)) {
        if (this.wave >= this.waveCount - 1) return this.finish(true);
        this.phase = 'build'; this.buildMax = this.buildT = this.def.buildTime ?? 16; this.log.endWave(); this.addMana(18 + this.wave * 5, this.goal.x, this.goal.y + 3, this.goal.z, 'wave'); this.audio.play('clear'); this.hud();
      }
    } // the next wave waits for the player to call it
  }
  finish(win) {
    if (this.ended) return; this.ended = true; this.phase = win ? 'won' : 'lost'; this.log.close(); const g = this.goal, rig = this.rig; this.cancelInput();
    const k = this.lamp / this.lampMax, stars = win ? (k >= 0.85 ? 3 : k >= 0.45 ? 2 : 1) : 0;
    if (!this.spectate) rig.fly(this.eng.uiTweens, { x: g.x, z: g.z - 3, dist: this.camHome.dist * 0.6 }, 1.8);
    if (win) { this.audio.play('win'); for (let i = 0; i < 7; i++) this.eng.uiTweens.delay(i * 0.22, () => { const R = this.fx.rng, a = R.next() * TAU, r = R.range(1, 5), c = R.pick([0xffe080, 0x8ae8ff, 0xff9ac8, 0xb0ff90]); this.fx.sparks(g.x + Math.cos(a) * r, g.y + R.range(4, 7), g.z + Math.sin(a) * r, 22, c, 9, 6); this.fx.spray(g.x + Math.cos(a) * r, g.y + 5, g.z + Math.sin(a) * r, 10, [S.petal, S.star], c, { speed: [2, 6], gravity: 4, size: [0.16, 0.3] }); }); for (const e of this.enemies) if (!e.dead) e.die(); }
    else { this.audio.play('lose'); this.fx.explosion(g.x, g.y + 1, g.z, 3, 0x6040c0, 0xc0b0ff); this.shake(1); this.eng.tweens.to(this.shrine.flame.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.6, { ease: N.Ease.backIn }); }
    this.eng.uiTweens.delay(win ? 2.2 : 1.8, () => { if (!this.disposed && this.hooks.end) this.hooks.end({ win, stars, lamp: this.lamp }); });
    this.hud();
  }
  /** `from`: what earned it (nothing for a refund) */
  addMana(n, x, y, z, from) { this.mana += n; if (from) this.log.earn(n, from); if (x !== undefined && n > 0) this.floaters.push({ x, y, z, t: 0, n }); this.hud(); }
  onKill(e, how) { this.log.kill(e, how); this.addMana(e.reward, e.pos.x, e.pos.y + e.height, e.pos.z, 'kill'); }
  lampHit(e) {
    if (this.ended) return; this.lamp = Math.max(0, this.lamp - e.T.dmg); this.shake(0.5); this.audio.play('lamp'); const g = this.goal;
    this.fx.kick(g.x, g.y, g.z, 3.4, 0xd8a0a8, 10); this.fx.spray(g.x, g.y + 3, g.z, 8, S.shard, 0xff8090, { speed: [2, 5], size: [0.14, 0.3] }); this.app.post.tint.setRGB(1.25, 0.8, 0.85); this.eng.uiTweens.to(this.app.post.tint, { r: 1, g: 1, b: 1 }, 0.5);
    this.hud(); if (this.lamp <= 0) this.finish(false);
  }

  // ── elemental reactions → world ──
  react(e, type, d) {
    if (type === 'thaw') { e.thawT = this.time + 3; return; }
    // a reaction belongs to whoever struck last; one that keeps ticking, to whoever laid its trigger
    const by = e.laid, who = type === 'chargedTick' ? by.volt || by.water : type === 'burnTick' ? by.fire || by.flora : undefined; e.amp = type;
    this.log.as(who, this.log.reaction(type, e.pos.x, e.pos.z), () => this.runReaction(e, type, d));
  }
  runReaction(e, type, d) {
    const P = e.pos, B = this.reactBase, fx = this.fx;
    fx.reaction(type, P.x, P.y, P.z, d && seen(d.el));
    // What a meeting on a creature does to the world round it. Whatever element goes out from here is what the meeting took off the creature (d.amount of
    // d.el), spilt: nothing is made. The damage is the creature's reading of it — a blow, not an element (so `dry`)
    const ex = this.exchange, amt = (d && d.amount) || 0;
    switch (type) {
      case 'vaporize': this.audio.play('hiss'); if (amt > 0) ex.spill(P.x, P.y + 0.6, P.z, 2.4, 'steam', amt, e); break;   // the steam that came off it scalds whoever is beside it
      case 'melt': this.audio.play('hiss', 1.4); break;   // (the meltwater stays on it: it is wet now)
      case 'frozen': break;
      case 'overload': {
        this.audio.play('boom'); this.stage.physics.explode(P.x, P.y - 0.3, P.z, 4.2, 5.5, 0.7);
        for (const o of this.enemies) { if (o.dead) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, dd = Math.hypot(dx, dz); if (dd < 3.2) { o.knock((dx / (dd || 1)) * 6 || this.rng.range(-3, 3), 5.5, (dz / (dd || 1)) * 6 || this.rng.range(-3, 3)); o.stun(0.5); o.crackWard(2.5); } }   // the blast also knocks pieces off wards, whatever they are made of
        this.area(P.x, P.y, P.z, 3.2, 'fire', B * 1.9, { air: true, dry: true }); break; }
      case 'superconduct': this.audio.play('shatter', 1.3); for (const o of this.enemies) if (!o.dead && Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < 3.6) { o.superT = 12; o.crackWard(1); } this.area(P.x, P.y, P.z, 3.4, 'ice', B * 0.7, { air: true, dry: true }); break;
      case 'charged': this.audio.play('zap'); e.damage(B * 0.7, 'volt', { gauge: 0, silent: true }); break;
      case 'chargedTick': {
        this.audio.play('zap', 1.2); e.damage(B * 0.5, 'volt', { gauge: 0 }); e.stun(0.3); let n = 0; e.center(_v); const from = [_v.x, _v.y, _v.z];
        const wet = this.ground.at(P.x, P.z, P.y), pool = (wet && wet.v.on('water') > 0) || (e.surf === this.stage.groundSurf && this.stage.liquidAt(P.x, P.z, P.y)), cap = pool ? 5 : 2, reach = pool ? 6.5 : 4.2;   // standing water carries it further, to more of them
        for (const o of this.enemies) { if (o === e || o.dead || n >= cap) continue; if (o.wet && Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < reach) { n++; o.center(_v); this.ribbons.bolt(from, [_v.x, _v.y, _v.z], { width: 0.16, color: 0xc8b0ff, life: 0.18, jag: 0.4, forks: 0 }); o.damage(B * 0.3, 'volt', { gauge: 0 }); } }
        break; }
      case 'shatter': { // the freeze bursts: the one inside takes the blow, the splinters cut everyone around it
        this.audio.play('shatter'); e.damage(B * 2.4, 'phys', { gauge: 0 }); e.stun(0.5); fx.spikes(P.x, P.y, P.z, 1.6, 7, 0xeaffff, { h: 1.1, colorEnd: 0x8fe6ff, life: 0.6 });
        fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 14, frame: S.crystal, blend: 'alpha', life: [0.4, 0.7], speed: [5, 9], ringOut: 0.4, drag: 1.5, gravity: 6, size: [0.2, 0.4], color: 0xd8f6ff, spin: 9 });
        for (const o of this.enemies) { if (o === e || o.dead) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z; if (dx * dx + dz * dz < 3 * 3) o.damage(B * 0.8, 'ice', { gauge: 0, src: e, dx, dz }); }
        break; }
      case 'swirl': { // the gust tears what clung to it loose and throws it at everyone round: they take it, and for a while they take more of that element
        this.audio.play('gust'); const el = d.el;
        for (const o of this.enemies) { if (o === e || o.dead) continue; const dx = P.x - o.pos.x, dz = P.z - o.pos.z, dd = Math.hypot(dx, dz); if (dd < 3.8) { expose(o, el, this.time + 6); o.damage(B * 0.7, el, { gauge: 0, src: e, dx: -dx, dz: -dz }); o.knock((dx / (dd || 1)) * 2.5, 0, (dz / (dd || 1)) * 2.5); } }
        expose(e, el, this.time + 6);
        if (amt > 0) ex.spill(P.x, P.y + 0.5, P.z, 3.8, el, amt, e); break; }
      case 'crystal': if (amt > 0) this.crystal(P.x, P.y + e.height * 0.6, P.z, d.el, amt); break;   // what stone bound of the element on it is a crystal now: a thing in the world, to roll, to sling, to be walked into. Nothing else comes of it — no blow, no coin, no ward
      case 'burning': this.audio.play('ignite'); break;
      case 'burnTick': e.damage(B * 0.42, 'fire', { gauge: 0, silent: true }); if (amt > 0) ex.spill(P.x, P.y + 0.4, P.z, 2.4, 'fire', amt, e); break;   // wildfire: the sparks that fly off it are its own fire, and whatever green they land on catches
      case 'bloom': this.audio.play('puff', 1.3); if (amt > 0.2 && this.seeds.length < 14) this.seeds.push(new Seed(this, P.x + this.rng.range(-0.4, 0.4), P.y + 0.3, P.z + this.rng.range(-0.4, 0.4), amt)); break;   // (the seed is the green the water took off it)
      case 'quicken': this.audio.play('zap', 1.6); break;
      case 'aggravate': { // the charge in it answers: a second bolt forks off to the next one, and takes some of that charge with it
        e.damage(B * 1.5, 'volt', { gauge: 0 }); let best = null, bd = 6; for (const o of this.enemies) { if (o === e || o.dead) continue; const dd = Math.hypot(o.pos.x - P.x, o.pos.z - P.z); if (dd < bd) { bd = dd; best = o; } }
        if (best) { e.center(_v); const a = [_v.x, _v.y, _v.z]; best.center(_v); this.ribbons.bolt(a, [_v.x, _v.y, _v.z], { width: 0.24, color: 0xd8ff9a, life: 0.2, jag: 0.5, forks: 1 }); best.damage(B * 0.9, 'volt', { gauge: 0, src: e, lent: { el: 'volt', units: e.vessel.lift('volt', 0.5) } }); fx.hit('volt', _v.x, _v.y, _v.z, 0.8); } break; }
      case 'spread': { // thorns burst out of it — the green that was on it, on those beside it now
        e.damage(B * 1.5, 'flora', { gauge: 0 }); fx.spikes(P.x, P.y, P.z, 1.5, 6, 0xa8e850, { frame: S.vine, h: 1.2, life: 0.7 });
        for (const o of this.enemies) { if (o === e || o.dead) continue; if (Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < 2.6) { o.damage(B * 0.7, 'flora', { gauge: 0, src: e }); o.hinder(0.6, 1); } }
        ex.spill(P.x, P.y + 0.5, P.z, 2.6, 'flora', e.vessel.lift('flora', 0.5), e, NOT_GROUND); break; }
    }
    // 岩嶂 is a source of stone, and answers a meeting within its reach with a little of it, thrown where the two met: stone binds what the meeting
    // left lying there — the puddle, the embers, the meltwater — into a crystal. (Not what is on the living: that is for whoever strikes them)
    if (type !== 'chargedTick' && type !== 'burnTick' && type !== 'crystal' && type !== 'shatter') {
      let w = null, wd = 5.5; for (const p of this.pieces) { if (!p.alive || !p.D.wall || this.time < (p.cryT || 0)) continue; const dd = Math.hypot(p.pos.x - P.x, p.pos.z - P.z); if (dd < wd) { wd = dd; w = p; } }
      if (w) { w.cryT = this.time + 1.2; w.recoil = 1; const wy = w.pos.y + w.D.half[1]; this.fly(w.pos.x, wy, w.pos.z, P.x, P.y + 0.3, P.z, 4, S.facet, 0xffc24a); this.emit(w, P.x, P.y + 0.3, P.z, 1.8, 'stone', 1, w); }
    }
    if (this.hooks.reaction) this.hooks.reaction(type);
  }
  /** a few bits of something cross from one point to another (a shard to the wall that drew it, a flame to the next thing that burns) */
  fly(x0, y0, z0, x1, y1, z1, n, frame, color, lit = false) { const T = 0.3; for (let i = 0; i < n; i++) { const d = i * 0.03; this.fx.p.emit({ pos: [x0, y0, z0], count: 1, frame, blend: lit ? 'add' : 'alpha', radius: 0.25, life: [T, T], vel: [(x1 - x0) / T, (y1 - y0) / T + 2.4, (z1 - z0) / T], gravity: 2 * 2.4 / T, size: [0.16, 0.3], color, spin: 6, fadeIn: 0.1, fadeOut: 0.15, delay: [d, d] }); } }
  /**
   * The source that `src` is, of `el` — or null: it is none, and whatever it does with that element it does with what it carries. src: a Source,
   * or anything that says which source it is (`.source`: a piece whose matter is one, a creature that is an element by nature, something a level set down)
   */
  sourceFor(src, el) { const S = src && (src.release ? src : src.source); return S && S.makes(el) ? S : null; }
  /**
   * The books: every element there is in this world now (`held`: on and in everything that carries any, and what is in flight between two things), and
   * every element there has ever been — what the sources made (`made`, and `by`: source → {element: units}) and what things were made of (`born`,
   * counted from the start of the page: only its growth means anything). Held never grows by more than made and born do: nothing else makes any.
   */
  books() {
    let held = 0; const by = {}; for (const p of this.pieces) if (p.alive) held += p.vessel.sum; for (const b of this.bridges) if (b.alive && b.vessel) held += b.vessel.sum; for (const f of this.ground.list) held += f.v.sum;
    for (const e of this.enemies) if (!e.dead) held += e.vessel.sum + (e.ward ? e.ward.sum : 0); if (this.mire) for (const m of this.mire) held += m.vessel.sum; for (const s of this.seeds) if (!s.dead) held += s.vessel.sum; for (const q of this.projectiles) { if (q.dead) continue; if (q.vessel) held += q.vessel.sum; if (q.o && q.o.lent) held += q.o.lent.units; }
    let made = 0; for (const [k, s] of this.exchange.sources) { by[k] = { ...s.made }; made += s.total; }
    return { held, made, born: Vessel.born, by };
  }
  /** the source a material is (one for all things made of it, under the material's name): of its own element only */
  sourceOf(m) { return this.exchange.source(m.name, [m.own]); }
  /** a source a level sets down (a powder keg, a storm): declared by name, with the elements it may make */
  source(name, els) { return this.exchange.source(name, els); }
  /**
   * A blow of an element over an area; o: {gauge, src, source, lent, flat, air, units, dry}. The damage is a blow. The element comes with it only if a
   * source of that element struck (o.source, or o.src being one): then those hit take `gauge` of it, and it lets go of `units` more for everything else
   * in reach. Anything else that strikes brings no element by striking (dry) — what it carries, it spills: `lent` {el, units} is such an amount (a
   * temper sent along with a shot), shared by everything in reach
   */
  area(x, y, z, r, el, dmg, o = {}) {
    const S = o.dry ? null : this.sourceFor(o.source ?? o.src, el);
    areaDamage(this.enemies, x, y, z, r, el, dmg, S ? { ...o, source: S } : { ...o, gauge: 0 }); if (S) S.release(x, y, z, r, el, o.units ?? 0.5, o.src, NOT_LIVING);
    if (o.lent && o.lent.units > 0) { this.exchange.spill(x, y, z, r, o.lent.el, o.lent.units, o.src); o.lent.units = 0; }
  }
  // ── elemental evolution: one exchange for everything ──
  /**
   * A source lets go of `units` of an element at a point, reaching r: every node of the exchange within takes its share — the ground, pieces, bridges,
   * seeds, whirlwinds, a level's scenery (see evolve/exchange: Source.release). src: the source, or what is one (see sourceFor); if it is no source of
   * that element, nothing happens. The living are left out unless `all`: a blow deals with those it hits itself. by: who is named for it
   */
  emit(src, x, y, z, r, el, units = 0.5, by = null, all = false) { const S = this.sourceFor(src, el); return S ? S.release(x, y, z, r, el, units, by ?? (src.release ? this.log.who : src), all ? null : NOT_LIVING) : 0; }
  /**
   * Two elements met on a piece or a bridge (on it, or in its heart). What they left that the thing cannot keep goes back into the world here — that
   * amount, shared by what stands round — and from here on it is the exchange's again: steam off a doused core scalds whoever stands by it, fire
   * torn off a beam lands on its neighbours.
   */
  product(p, rx, d) {
    const P = p.pos, fx = this.fx, loud = d.amount >= 0.5, big = d.amount > 0.6 && !this.hush, pr = d.product, by = p.baseY ?? P.y; if (big) this.log.reaction(rx, P.x, P.z);   // (what the weather does it does quietly: no entry in the log, no flourish)
    if (pr === 'seed') { if (loud && this.seeds.length < 14) { this.seeds.push(new Seed(this, P.x + this.rng.range(-0.5, 0.5), P.y + 0.3, P.z + this.rng.range(-0.5, 0.5), d.amount)); fx.reaction('bloom', P.x, P.y, P.z); this.audio.play('puff', 1.3); } }
    else if (pr === 'blast') { if (loud) { this.audio.play('boom'); fx.reaction('overload', P.x, P.y, P.z); this.stage.physics.explode(P.x, P.y - 0.3, P.z, 3.8, 5, 0.7); this.log.as(this.log.who, 'overload', () => this.area(P.x, P.y, P.z, 3.2, 'fire', this.reactBase * 1.5, { air: true, dry: true })); } }
    else if (pr === 'scatter') { fx.reaction('swirl', P.x, by, P.z, seen(d.with)); this.audio.play('gust', 1.2, 0.6); this.exchange.spill(P.x, P.y, P.z, (p.reach || 1) + 2.6, d.with, d.amount, p); }
    else if (pr === 'crystal') this.crystal(P.x + this.rng.range(-0.6, 0.6), P.y + (p.halfH || 0.5), P.z + this.rng.range(-0.6, 0.6), d.with, d.amount);
    else if (pr) { // an element this thing cannot carry: it leaves it, for whatever stands round
      if (pr === 'steam') { fx.steam(P.x, P.y + 0.6, P.z, big ? 7 : 2, big ? 1.1 : 0.8); if (big) this.audio.play('hiss', 1.1, 0.5); }
      this.exchange.spill(P.x, by, P.z, (p.reach || 1) + 1.2, pr, d.amount, p);
    }
    else if (big) { fx.reaction(rx, P.x, P.y, P.z); this.audio.play(rx === 'frozen' ? 'freeze' : rx === 'burning' ? 'ignite' : 'hiss', 1.3, 0.5); }
  }
  /**
   * Stone has bound `amount` of an element that lay somewhere into a crystal: a small boulder full of it, to roll or to sling, that leaves it on
   * whatever it touches and crumbles when it is empty. This is all that crystallising is. (Too little to hold together, or too many lying about
   * already: the element is simply gone)
   */
  crystal(x, y, z, el, amount) {
    const D = pieceDef('shard'), m = matOf(D); this.fx.reaction('crystal', x, y - 0.3, z, seen(el)); this.audio.play('coin', 0.8, 0.6);
    if (!m.takes(el)) return null; let n = 0, near = null, nd = GEM_JOIN; for (const q of this.pieces) { if (!q.alive || !q.D.gem) continue; n++; const w = q.vessel.wears; if ((w && w !== el) || q.vessel.on(el) > m.hold(el) - 0.1) continue; const dd = Math.hypot(q.pos.x - x, q.pos.y - y, q.pos.z - z); if (dd < nd) { nd = dd; near = q; } }
    if (near) { near.vessel.take(el, amount); near.t = Math.min(near.t, 0.5); return near; }   // one of the same lies close by and has room: it grows
    if (amount < GEM_MIN || n >= GEMS) return null;
    const a = this.rng.next() * TAU, p = new Piece(this, 'shard', { x: x + Math.cos(a) * 0.4, y: y + D.radius + 0.15 + n * 0.05, z: z + Math.sin(a) * 0.4 }, a);   // (never two in the very same place)
    p.spent = 0; p.vessel.take(el, amount); p.body.vel.set(this.rng.range(-1.5, 1.5), 4, this.rng.range(-1.5, 1.5)); p.body.wake();
    this.pieces.push(p); return p;
  }
  /** a piece has taken in enough to be something else ('turn'), or has lost the element it was ('spent'): it becomes `kind` where it stands */
  turn(p, kind, how) {
    const from = p.kind, was = p.el; p.become(kind); if (p.kind !== kind) return;   // (it turned again at once, and that has been told)
    this.log.renamed(p); this.navDirty = true; this.tacT = 0;
    const P = p.pos, D = p.D, by = p.baseY;
    if (how === 'turn') { this.fx.turn(D.grown || D.el, P.x, P.y + 0.6, P.z, 1.6, by); this.audio.play('upgrade', 1.15); this.audio.play('place_core', 1.2); }
    else { this.fx.spent(was, P.x, P.y + 0.4, P.z, by); this.audio.play('break', 1.5, 0.5); }
    if (this.selected === p) this.setSelected(p);
    if (this.hooks.turned) this.hooks.turned(p, from, how);
  }
  /** the player throws an element orb at the ground (x,y,z come from aimOrb) */
  orb(el, res) { if (this.mana < ORB.cost) { this.audio.play('deny'); return null; } return this.issue({ do: 'orb', el, x: res.x, y: res.y, z: res.z }); }
  /** an orb lands: it lets go of everything it holds, once, and is gone. From here on the element is the world's */
  castOrb({ el, x, y, z }) {
    const R = ORB.r; this.mana -= ORB.cost; this.log.orb(ORB.cost);
    this.fx.orb(el, x, y, z, R); this.audio.play('shot_' + el, 0.8); this.audio.play('place_core', 1.3);
    this.log.as('orb', undefined, () => {
      this.sources.orb.release(x, y, z, R, el, ORB.units, 'orb');
      if (el === 'wind') { this.stage.physics.explode(x, y - 0.3, z, R + 1.2, 4.5, 0.7); for (const o of this.enemies) { if (o.dead || o.T.boss) continue; const dx = o.pos.x - x, dz = o.pos.z - z, d = Math.hypot(dx, dz); if (d < R + o.radius && Math.abs(o.pos.y - y) < 4) o.knock((dx / (d || 1)) * 7, 4.5, (dz / (d || 1)) * 7); } this.audio.play('gust'); }
    });
    this.hud(); if (this.hooks.orbed) this.hooks.orbed(el, x, y, z); return true;
  }
  /** nearest-to-the-lamp enemy in reach. With `y` (the shooter's base height) reach follows the high-ground rule */
  pickTarget(x, z, R, el, y) { return pickTarget(this.enemies, x, z, R, this.goal, el, y); }
  /** nearest piece within `r` of an attacker standing at `pos`, level with some part of its body (not a deck above or below) */
  nearestPiece(pos, r, height) { let best = null, bd = r; for (const p of this.pieces) { if (!p.alive || p.temp || p.D.fling || p.link || p.flat) continue; const b = p.body, top = b.topY(); if (top < pos.y || 2 * b.pos.y - top > pos.y + height) continue; const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) - p.footR; if (d < bd) { bd = d; best = p; } } return best; }

  // ── navigation upkeep ──
  refreshNav(force) {
    const nav = this.nav, st = this.stage; nav.clearDynamic();
    for (const p of this.pieces) {
      if (!p.alive || p.temp || p.link) continue; const b = p.body; if (!(b.sleeping || b.speed < 0.5)) continue;
      const s = st.ground.below(b.pos.x, b.pos.y, b.pos.z, 1); if (!s || st.walkSurfaces.indexOf(s) < 0) continue; const gy = st.ground.y, ext = b.shape === 'sphere' ? b.radius : b.topY() - b.pos.y; if (b.pos.y - ext > gy + 1.3) continue;
      if (p.kind === 'plank') { p.flat = Math.abs(b.R[4]) > 0.9 && b.pos.y - b.half[1] < gy + 0.45; // a timber lying flat on the ground is stepped over, not a barricade
        if (p.flat) continue; const hx = b.half[0] * 0.72; for (const t of [-hx, 0, hx]) nav.stamp(s, b.pos.x + b.R[0] * t, b.pos.z + b.R[6] * t, 0.7, 7, p); }
      else if (!p.ghost) nav.stamp(s, b.pos.x, b.pos.z, p.footR, p.kind === 'block' || p.D.wall ? 16 : p.D.turret ? 12 : 5, p);
    }
    for (const f of this.navStampers) f(this, nav);
    // pieces standing on a bridge (level-built or a player's timber) block that crossing the same way they block ground
    for (const p of this.pieces) p.onLink = null;
    for (const L of nav.links) { const u = L.user; if (!u || !u.yAt) continue; if (L.cost0 === undefined) L.cost0 = L.cost; const bl = (L.blockers = L.blockers || []); bl.length = 0; let add = 0; if (!L.enabled) continue;
      const a = L.a, b = L.b, dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, ya = a.surf.heightAt(a.x, a.z), yb = b.surf.heightAt(b.x, b.z), hw = u.bridge ? u.bridge.width / 2 : u.width;
      for (const p of this.pieces) { if (!p.alive || p.temp || p.link === L || p.D.fling) continue; const pb = p.body; if (!(pb.sleeping || pb.speed < 0.5)) continue; const rx = pb.pos.x - a.x, rz = pb.pos.z - a.z, t = (rx * dx + rz * dz) / (len * len); if (t < 0.02 || t > 0.98 || Math.abs(rx * dz - rz * dx) / len > hw + 0.25) continue;
        const ext = pb.shape === 'sphere' ? pb.radius : pb.topY() - pb.pos.y, h = pb.pos.y - ext - u.yAt(t, ya, yb); if (h < -0.7 || h > 0.9) continue; p.onLink = L; bl.push({ p, t }); add += p.kind === 'block' || p.D.wall ? 26 : p.D.turret ? 20 : 9; }
      L.cost = L.cost0 + add; }
    nav.compute(); this.navDirty = false; this.navT = 0.25;
    if (this.spawns.some((sp) => { if (sp.fly) return false; const n = nav.node(sp.surf, sp.x, sp.z); return !(n >= 0 && nav.dist[n] < 1e8); })) this.noRouteT = (this.noRouteT || 0) + 0.25; else this.noRouteT = 0;
    if (this.noRouteT > 7) { this.noRouteT = 0; const b = this.bridges.filter((q) => !q.alive && !q.restored).pop(); if (b) { b.restored = true; const nb = this.addBridge({ ...b.o, kind: 'stone' }); nb.mesh.material = M.riftBridgeMat(this); if (nb.mesh.children[0]) nb.mesh.children[0].visible = false; this.fx.rift(b.mid.x, b.mid.y, b.mid.z, 4); this.fx.rift(b.a.x, b.ya, b.a.z, 2); this.fx.rift(b.b.x, b.yb, b.b.z, 2); this.audio.play('wave', 1.3); nav.compute(); } }
  }
  navPointNear(x, z, y, rad = 1.3, tol = 1.5) {
    const nav = this.nav; for (const r of [0, 0.7, 1.4, 2.1]) { if (r > rad + 1e-3) break; for (const s of this.stage.walkSurfaces) for (let k = 0; k < (r ? 8 : 1); k++) { const px = x + Math.cos(k * 0.785) * r, pz = z + Math.sin(k * 0.785) * r; if (nav.walkable(s, px, pz) && (y === null || Math.abs(s.heightAt(px, pz) - y) < tol)) return { surf: s, x: px, z: pz }; } }
    return null;
  }
  /** a timber that comes to rest across a gap becomes a walkable bridge (for better or worse) */
  tryBridge(p) {
    const b = p.body, R = b.R, hx = b.half[0]; if (Math.abs(R[3]) > 0.62 || Math.abs(R[5]) > 0.5) return false;
    const ex = hx - 0.3, A = this.navPointNear(b.pos.x - R[0] * ex, b.pos.z - R[6] * ex, b.pos.y - R[3] * ex, 2.1, 1.7), Bp = this.navPointNear(b.pos.x + R[0] * ex, b.pos.z + R[6] * ex, b.pos.y + R[3] * ex, 2.1, 1.7); if (!A || !Bp || (A.surf === Bp.surf && Math.hypot(A.x - Bp.x, A.z - Bp.z) < 2.5)) return false;
    if (this.navPointNear(b.pos.x, b.pos.z, b.pos.y - 0.2, 0, 0.9)) return false;
    const top = b.pos.y + p.D.half[1];
    p.link = this.nav.addLink(A, Bp, { cost: Math.hypot(A.x - Bp.x, A.z - Bp.z) * 1.05, user: { width: 0.7, piece: p, yAt: (t, y0, y1) => N.lerp(y0, y1, t) + Math.sin(t * Math.PI) * Math.max(0, top - (y0 + y1) / 2) } });
    b.setMass(0); b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); p.anchored = true; // a timber that has become a crossing is pinned to both banks: it carries weight (you can build on it) until it burns or is broken
    this.navDirty = true; this.fx.dust(b.pos.x - R[0] * b.half[0], top, b.pos.z - R[6] * b.half[0], 5, 0xe0d0b0, 0.6); this.fx.dust(b.pos.x + R[0] * b.half[0], top, b.pos.z + R[6] * b.half[0], 5, 0xe0d0b0, 0.6); this.audio.play('link'); return true;
  }
  /** would a timber near here span a gap? reads the ground profile along each candidate heading → {yaw, x, z, y} of the tightest fit */
  bridgeSpan(x, z) {
    const st = this.stage, nav = this.nav, L = PIECES.plank.half[0], step = 0.3, reach = L + 2.1; let best = null;
    for (const a of [Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4, Math.PI / 3, -Math.PI / 3, Math.PI / 6, -Math.PI / 6]) {
      const dx = Math.cos(a), dz = -Math.sin(a); let A = null, B = null;
      for (let t = 0.6; t <= reach; t += step) for (const sg of [-1, 1]) { const px = x + dx * t * sg, pz = z + dz * t * sg, y = st.yAt(px, pz); if (y < -1e8 || !nav.walkable(st._surf, px, pz)) continue; if (sg < 0) { if (!A || y > A.y + 0.4) A = { y, t: -t }; } else if (!B || y > B.y + 0.4) B = { y, t }; }
      if (!A || !B || Math.abs(A.y - B.y) > 2.2) continue;
      let ta = A.t, tb = B.t; for (let t = A.t; t < 0; t += step) { if (st.yAt(x + dx * t, z + dz * t) > A.y - 0.7) ta = t; else break; } for (let t = B.t; t > 0; t -= step) { if (st.yAt(x + dx * t, z + dz * t) > B.y - 0.7) tb = t; else break; }
      const gap = tb - ta; if (gap < 1.2 || gap > 2 * L - 0.6) continue;
      const tm = (ta + tb) / 2, mx = x + dx * tm, mz = z + dz * tm, ym = st.yAt(mx, mz); if (ym > Math.min(A.y, B.y) - 0.8 && nav.walkable(st._surf, mx, mz)) continue;
      if (!best || gap < best.gap) best = { yaw: a, x: mx, z: mz, y: Math.max(A.y, B.y) + 0.2, gap };
    }
    return best;
  }
  addBridge(o) { const b = new Bridge(this, o); this.bridges.push(b); return b; }
  /** predicted route from a spawn (for the dotted preview) */
  tracePath(sp) {
    // blossoms come first: the route runs to the nearest lure, then on from there as if it had been trampled
    let raw = this.routePts(sp.surf, sp.x, sp.z); const gone = []; raw.stops = [];
    for (let k = 0; k < this.nodes.length && raw.length; k++) { const last = raw[raw.length - 1], nd = this.nodes.find((n) => n.alive && gone.indexOf(n) < 0 && Math.hypot(n.x - last[0], n.z - last[2]) < 1.8); if (!nd) break;
      gone.push(nd); const stops = raw.stops; stops.push(nd); this.setGoals(gone); this.nav.compute(); raw = raw.concat(this.routePts(nd.surf, nd.x, nd.z)); raw.stops = stops; }
    if (gone.length) { this.setGoals(); this.nav.compute(); }
    return raw;
  }
  routePts(surf, x, z) {
    const R = this.nav.route(surf, x, z), raw = [];
    for (const p of R) { if (p.link) { const L = p.link, y0 = p.surf.heightAt(p.x, p.z), y1 = p.to.surf.heightAt(p.to.x, p.to.z); for (let k = 0; k <= 6; k++) { const t = k / 6; raw.push([N.lerp(p.x, p.to.x, t), (L.user && L.user.yAt ? L.user.yAt(t, y0, y1) : N.lerp(y0, y1, t)) + 0.5, N.lerp(p.z, p.to.z, t), 1]); } } else raw.push([p.x, 0, p.z, 0, p.surf]); }
    // relax the grid staircase, then drop onto the ground
    for (let it = 0; it < 3; it++) for (let i = 1; i < raw.length - 1; i++) { const a = raw[i - 1], b = raw[i], c = raw[i + 1]; if (b[3] || a[3] || c[3]) continue; b[0] = (a[0] + b[0] * 2 + c[0]) / 4; b[2] = (a[2] + b[2] * 2 + c[2]) / 4; }
    for (const p of raw) if (!p[3]) { const h = p[4].heightAt(p[0], p[2]); p[1] = (h > -1e8 ? h : this.stage.yAt(p[0], p[2])) + 0.62; }
    return raw;
  }

  // ── building ──
  screenRay(px, py) { const e = this.eng, cam = e.camera; _d.set((px / e.width) * 2 - 1, -(py / e.height) * 2 + 1, 0.5).unproject(cam); _o.copy(cam.position); _d.sub(_o).normalize(); }
  project(v, out = {}) { const e = this.eng; _p.copy(v).project(e.camera); out.x = (_p.x * 0.5 + 0.5) * e.width; out.y = (-_p.y * 0.5 + 0.5) * e.height; out.ok = _p.z < 1; return out; }
  pickPiece(px, py, filter, grow = 0.25) { this.screenRay(px, py); const st = this.stage, hb = st.physics.raycast(_o, _d, 600, (b) => b.user instanceof Piece && b.user.alive && (!filter || filter(b.user)), grow); if (!hb) return null; const hg = st.ground.raycast(_o, _d, 600, _hit); if (hg && hg.t < hb.t - 0.6) return null; return hb.body.user; }
  /** where would `kind` land for a pointer at (px,py)? */
  placementAt(px, py, kind, dirYaw) {
    if (orbOf(kind)) return this.aimOrb(px, py, orbOf(kind));
    const D = pieceDef(kind), mount = D.turret || D.seat, st = this.stage, ph = st.physics, res = { ok: false, x: 0, y: 0, z: 0, yaw: 0, on: null, surf: null, why: '' }; this.screenRay(px, py);
    const hy = D.radius || D.half[1];
    const hb = ph.raycast(_o, _d, 600, (b) => b.user instanceof Piece && b.user.alive && b.user.D.struct && (b.sleeping || b.speed < 1)), hg = st.ground.raycast(_o, _d, 600, _hit);
    const hd = ph.raycast(_o, _d, 600, (b) => b.user && b.user.deck);
    const hs = kind === 'plank' || kind === 'boulder' ? null : ph.raycast(_o, _d, 600, (b) => b.user && b.user.stand);
    // anything else that is solid (scenery, a keg, somebody else's core): the piece goes to the foot of it, on the side you pointed at
    const hx = ph.raycast(_o, _d, 600, (b) => { const u = b.user; if (b.sensor || (u && (u.deck || u.stand || u.ghost || u.seed))) return false; return u instanceof Piece ? u.alive && !u.D.struct && !u.D.fling && (b.sleeping || b.speed < 1) : b.invMass === 0; });
    if (hs && (!hg || hs.t < hg.t + 0.6) && (!hb || hs.t < hb.t) && (!hd || hs.t < hd.t)) { // on top of a standing pillar: a ready-made perch
      const b = hs.body; res.x = b.pos.x; res.z = b.pos.z; res.y = b.user.stand + hy + 0.03; res.perch = b; res.surf = st.ground.below(res.x, res.y, res.z, 1); res.yaw = 0;
    } else if (hd && (!hg || hd.t < hg.t) && (!hb || hd.t < hb.t)) { // on a bridge deck
      const B = hd.body.user.bridge, fr = D.footR || 0.7, q = B.locate(hd.point.x, hd.point.z, _loc), m = Math.min(0.45, (fr + 0.15) / B.len), t = N.clamp(q.t, m, 1 - m), lim = Math.max(0, B.width / 2 - fr * 0.85 - 0.12), off = kind === 'plank' ? 0 : N.clamp(q.off, -lim, lim);
      res.x = B.a.x + B.ux * B.len * t + B.uz * off; res.z = B.a.z + B.uz * B.len * t - B.ux * off; res.y = B.topAt(t) + hy + 0.04; res.deck = B; res.surf = B.a.surf; const by = Math.atan2(-B.uz, B.ux); res.yaw = kind === 'plank' ? by : D.turret ? 0 : by;
      if (B.pitch > 0.6) res.why = 'slope'; else if (B.pitch > 0.12 && kind !== 'boulder') res.quat = hd.body.quat;
    } else if (hb && (!hg || hb.t < hg.t)) { // stack on a structure
      const pc = hb.body.user, b = hb.body; res.on = pc; res.yaw = Math.atan2(-b.R[6], b.R[0]);
      if ((pc.kind === 'block' || pc.kind === 'bastion') && kind !== 'plank') { res.x = b.pos.x; res.z = b.pos.z; res.y = b.topY() + hy + 0.03; if (b.R[4] < 0.92) res.why = 'tilt'; }
      else if (pc.kind === 'plank' && kind !== 'plank' && Math.abs(b.R[4]) > 0.85) { // on a timber: centre it across the beam so it doesn't topple off the edge
        const hx2 = b.half[0], t = N.clamp((hb.point.x - b.pos.x) * b.R[0] + (hb.point.y - b.pos.y) * b.R[3] + (hb.point.z - b.pos.z) * b.R[6], -hx2 + 0.5, hx2 - 0.5); res.x = b.pos.x + b.R[0] * t; res.z = b.pos.z + b.R[6] * t; res.y = b.pos.y + b.R[3] * t + pc.D.half[1] + hy + 0.03; }
      else { res.x = hb.point.x; res.z = hb.point.z; res.y = Math.max(hb.point.y, b.topY() - 0.05) + hy + 0.03; if (kind === 'plank') res.yaw = dirYaw ?? res.yaw + Math.PI / 2; }
      res.surf = st.ground.below(res.x, res.y, res.z, 1);
    } else if (hg || hx) {
      const prop = hx && (!hg || hx.t < hg.t - 0.3) ? hx : null; let gp = hg ? hg.point : null, surf = hg ? hg.surface : null;
      if (prop) { const s = st.ground.below(prop.point.x, prop.point.y + 0.5, prop.point.z, 1); if (s) { surf = s; _gp.set(prop.point.x, st.ground.y, prop.point.z); gp = _gp; } }
      if (!gp) { res.why = 'void'; return res; }
      res.x = gp.x; res.z = gp.z; res.surf = surf; res.y = gp.y + hy + 0.04; res.yaw = dirYaw ?? 0; res.ground = true;
      if (mount) { const nd = this.nodeAt(res.x, res.z, gp.y); if (nd && nd.alive) { res.x = nd.x; res.z = nd.z; res.y = nd.y + hy + 0.04; res.node = nd; } }
    } else { res.why = 'void'; return res; }
    this.settle(res, kind);
    if (res.ground) { // what the ground there will do to it: a warning, never a wall
      const gy = res.y - hy - 0.04, lq = res.surf === st.groundSurf ? st.liquidAt(res.x, res.z, gy) : null;
      if (lq) { if (mount || D.plant || lq.kind === 'lava') res.why = 'liquid'; else if (D.struct) res.y = Math.max(res.y, lq.level + hy * 0.3); }
      if (!res.why && !res.lifted && st.slopeAt(res.x, res.z) > (mount ? 0.5 : D.wall ? 0.6 : 1.3)) res.why = 'slope';
      if (!res.why && res.surf && res.surf.maskFn && res.surf.maskFn(res.x, res.z) > -0.4) res.why = 'edge';
      if (!res.why && res.lifted) res.why = 'tilt';
    }
    if (RISKY[res.why]) { res.risk = res.why; res.why = ''; }
    // the only places that refuse a piece: off the map, or more than you can pay for
    if (!st.inPlay(res.x, res.z, 0.8) && !(this.def.walkOutside && this.def.walkOutside(res.x, res.z))) res.why = 'bounds';
    if (!res.why && this.mana < D.cost) res.why = 'mana';
    res.ok = !res.why; return res;
  }
  /**
   * Where an orb held over the world would land, and what it would do there. An orb only ever goes to the ground: pointed at a piece or a
   * bridge it lands where the finger points on it, and what it lets go reaches whatever is within ORB.r.
   * → {ok, x, y, z, why, orb, cost, hits: [{p, share, turn, level, temper}]} — for each piece in reach, the kind it would become (turn), the level it
   * would stand at, and the temper it would take on (if that is not the one it has)
   */
  aimOrb(px, py, el) {
    const res = { ok: false, x: 0, y: 0, z: 0, yaw: 0, why: '', orb: el, cost: ORB.cost, hits: [] }, st = this.stage; this.screenRay(px, py);
    const hg = st.ground.raycast(_o, _d, 600, _hit), hb = st.physics.raycast(_o, _d, 600, (b) => (b.user instanceof Piece && b.user.alive && !b.user.temp) || (b.user && b.user.deck), 0.2);
    if (hb && (!hg || hb.t < hg.t)) { const u = hb.body.user; if (u instanceof Piece) { res.x = u.pos.x; res.z = u.pos.z; res.y = u.baseY; } else { res.x = hb.point.x; res.y = hb.point.y; res.z = hb.point.z; } }
    else if (hg) { res.x = hg.point.x; res.y = hg.point.y; res.z = hg.point.z; const lq = hg.surface === st.groundSurf ? st.liquidAt(res.x, res.z, res.y) : null; if (lq) res.y = lq.level; }
    else { res.why = 'void'; return res; }
    for (const p of this.pieces) { if (!p.alive || p.temp) continue; const d = this.exchange.dist(p, res.x, res.y, res.z); if (d > ORB.r) continue; const k = share(Math.max(0, d) / ORB.r), f = p.vessel.foresee(el, ORB.units * k); if (!f.took) continue;
      res.hits.push({ p, share: k, turn: f.turn ? f.turn.to : f.spent ? p.D.from : null, level: f.level, temper: p.D.turret && f.temper !== p.temper ? f.temper || '' : null }); }
    if (this.mana < ORB.cost) res.why = 'mana'; res.ok = !res.why; return res;
  }
  /** nothing is put down inside something else: slide the spot out of whatever solid is in the way (scenery, kegs, the shrine, other pieces), the way the piece itself would be shouldered aside */
  settle(res, kind) {
    const D = pieceDef(kind), st = this.stage, ph = st.physics, hy = D.radius || D.half[1], rf = (D.radius || Math.max(D.half[0], D.half[2])) + 0.04, tall = hy > rf + 0.05, B = ph.bodies, skip = res.on && res.on.body;
    for (let it = 0; it < 8; it++) { let moved = false;
      for (let i = 0; i < B.length; i++) { const b = B[i], u = b.user; if (b === skip || b === res.perch || b.sensor || (u && (u.ghost || u.seed || (u.deck && res.deck))) || (b.invMass > 0 && !b.sleeping && b.speed > 1)) continue;
        const R = b.radius + rf + hy, dx = res.x - b.pos.x, dy = res.y - b.pos.y, dz = res.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > R * R) continue;
        for (let k = 0; k < (tall ? 2 : 1); k++) { const ty = tall ? res.y + (k ? hy - rf : rf - hy) : res.y, d = ph.pointDist(b, res.x, ty, res.z, _nrm); if (d >= rf - 0.01) continue; const push = rf - d + 0.02;
          if (_nrm[1] > 0.7) { res.y += push; res.lifted = b; } // it is lying under us: we end up on top of it
          else { let nx = _nrm[0], nz = _nrm[2], nl = Math.hypot(nx, nz); if (nl < 0.05) { nx = dx; nz = dz; nl = Math.hypot(nx, nz); if (nl < 0.05) { nx = 1; nz = 0; nl = 1; } } res.x += (nx / nl) * push; res.z += (nz / nl) * push; res.node = null; }
          moved = true; } }
      if (!moved) break;
      if (res.ground && !res.lifted && res.surf) { const h = res.surf.heightAt(res.x, res.z); if (h > -1e8) res.y = h + hy + 0.04; }
    }
  }
  ghostFor(kind) {
    let g = this.ghosts[kind]; if (g) return g; const L = pieceLook(this, pieceDef(kind)), inner = L.mesh; inner.scale.setScalar(1.15); inner.position.y = L.yOff;
    g = new THREE.Group(); g.add(inner); g.visible = false; g.traverse((o) => { o.castShadow = false; }); this.stage.root.add(g); this.ghosts[kind] = g; return g;
  }
  beginPlace(kind, px, py, drag = true) {
    if (this.ended || this.phase === 'intro') return; this.setSelected(null); this.fling = null;
    this.place = { kind, px, py, drag, res: null, dirYaw: null, lx: null, lz: null, t: 0, shown: false, off: drag ? 64 : 0 }; this.audio.play('tap'); this.updatePlace(px, py);
  }
  updatePlace(px, py) {
    const pl = this.place; if (!pl) return; pl.px = px; pl.py = py; const res = this.placementAt(px, py - pl.off, pl.kind, pl.dirYaw);
    if (pl.kind === 'plank' && res.why !== 'void') { if (pl.lx !== null) { const dx = res.x - pl.lx, dz = res.z - pl.lz; if (dx * dx + dz * dz > 1.2) { const a = Math.atan2(-dz, dx); pl.dirYaw = pl.dirYaw === null ? a : N.dampAngle(pl.dirYaw, Math.abs(N.wrapAngle(a - pl.dirYaw)) > Math.PI / 2 ? a + Math.PI : a, 0.6, 1); pl.lx = res.x; pl.lz = res.z; } } else { pl.lx = res.x; pl.lz = res.z; } }
    pl.res = res;
  }
  endPlace(px, py, cancel = false) {
    const pl = this.place; if (!pl) return null; this.place = null; const g = this.ghosts[pl.kind]; if (g) g.visible = false; if (px !== undefined) { pl.px = px; pl.py = py; }
    if (cancel || pl.cancel) { this.audio.play('tap', 0.7); return null; } const res = this.placementAt(pl.px, pl.py - pl.off, pl.kind, pl.dirYaw);
    if (!res.ok) { if (res.why === 'mana') this.audio.play('deny'); if (this.hooks.deny) this.hooks.deny(res.why, pl.kind); return null; }
    if (res.orb) return this.orb(res.orb, res);
    return this.build(pl.kind, res);
  }
  build(kind, res) { return this.issue({ do: 'build', kind, x: res.x, y: res.y, z: res.z, yaw: res.yaw, quat: res.quat ? res.quat.clone() : null }); }
  putDown(res) {
    const kind = res.kind, D = pieceDef(kind); this.mana -= D.cost;
    const p = new Piece(this, kind, { x: res.x, y: res.y + (res.quat ? 0.08 : 0.25), z: res.z }, res.yaw, res.quat ? { quat: res.quat } : undefined); this.pieces.push(p); this.navDirty = true; this.log.build(p);
    const gy = res.y - (D.radius || D.half[1]); this.fx.dust(res.x, gy, res.z, 8, 0xe0d8c0, 0.7);
    p.fresh = this.phase === 'build'; this.audio.play(D.el ? 'place_core' : 'place'); this.hud(); if (this.hooks.built) this.hooks.built(p); return p;
  }
  /** free pre-placed piece (level set-pieces) */
  spawnPiece(kind, x, z, yaw = 0, dy = 0) { const D = pieceDef(kind), y = this.stage.yAt(x, z) + (D.radius || D.half[1]) + 0.05 + dy, p = new Piece(this, kind, { x, y, z }, yaw); p.spent = 0; this.pieces.push(p); this.navDirty = true; return p; }
  /** what taking a piece back returns: all of it for anything put down since the last wave ended, 60% once it has stood through a fight. (What the elements made of it was never bought) */
  refund(p) { return p.fresh ? p.spent : Math.round(p.spent * 0.6); }
  sell(p) { if (!p || !p.alive) return; this.issue({ do: 'sell', id: p.id }); this.setSelected(null); }
  setSelected(p) { if (this.selected === p && !p) return; this.selected = p; if (this.hooks.select) this.hooks.select(p); }
  cancelInput() { if (this.place) this.endPlace(undefined, undefined, true); this.fling = null; this.armed = null; this.span = null; this.hideSpanGhost(); this.setSelected(null); }
  // ── timbers are drawn onto the world: press at one end, drag to the other; they cost by the metre ──
  spanPoint(px, py, out) { this.screenRay(px, py); const hg = this.stage.ground.raycast(_o, _d, 600, _hit); if (!hg) return false; out.x = hg.point.x; out.y = hg.point.y; out.z = hg.point.z; return true; }
  updateSpan() {
    const sp = this.span, a = sp.a, b = sp.b, st = this.stage; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); const MAX = 9.5;
    if (d > MAX) { const k = MAX / d; b.x = a.x + dx * k; b.z = a.z + dz * k; const y = st.yAt(b.x, b.z); if (y > -1e8) b.y = y; dx *= k; dz *= k; d = MAX; }
    Object.assign(sp, this.measureSpan(a, b));
    sp.risk = Math.abs(b.y - a.y) / d > 0.6 ? 'slope' : ''; sp.why = d < 1.4 ? 'short' : this.mana < sp.cost ? 'mana' : !st.inPlay(a.x, a.z, 0.5) || !st.inPlay(b.x, b.z, 0.5) ? 'bounds' : ''; sp.ok = !sp.why;
  }
  /** what a timber from a to b comes to: length, price, and whether it has nothing under its middle (then it will be a bridge) */
  measureSpan(a, b) {
    const st = this.stage, d = Math.hypot(b.x - a.x, b.z - a.z), len = d + 0.7, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, gm = st.yAt(mx, mz);
    return { d, len, cost: Math.max(PIECES.plank.cost, Math.round(len * 2.2)), gap: d > 1.6 && (gm < (a.y + b.y) / 2 - 0.9 || !this.nav.walkable(st._surf, mx, mz)) };
  }
  buildSpan() { return this.issue({ do: 'span', a: { ...this.span.a }, b: { ...this.span.b } }); }
  putSpan({ a, b }) {
    const sp = this.measureSpan(a, b), D = PIECES.plank, dx = b.x - a.x, dz = b.z - a.z, e = new THREE.Euler(0, Math.atan2(-dz, dx), Math.atan2(b.y - a.y, sp.d), 'YZX');
    this.mana -= sp.cost; const p = new Piece(this, 'plank', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + D.half[1] + 0.05, z: (a.z + b.z) / 2 }, 0, { quat: new THREE.Quaternion().setFromEuler(e), len: sp.len }); p.spent = sp.cost; this.log.build(p); p.fresh = this.phase === 'build'; this.pieces.push(p); this.navDirty = true;
    if (sp.gap) { p._triedLink = true; this.tryBridge(p); } // laid across a gap it is a crossing at once, resting on both banks
    for (const q of [a, b]) this.fx.dust(q.x, q.y, q.z, 6, 0xe0d8c0, 0.6); this.audio.play('place'); this.hud(); if (this.hooks.built) this.hooks.built(p); return p;
  }
  hideSpanGhost() { const g = this.ghosts.plank; if (g) g.visible = false; }

  // ── pointer handling (canvas) ──
  pointerDown(ptr) {
    if (this.spectate) { this.panning = !ptr.alt; return; }
    if (this.ended || this.phase === 'intro') return; this.panning = false;
    if (ptr.alt) return;
    if (this.armed === 'plank') { const a = { x: 0, y: 0, z: 0 }; if (this.spanPoint(ptr.x, ptr.y, a)) { this.span = { id: ptr.id, a, b: { ...a }, ok: false, cost: 0, len: 0, d: 0, gap: false, why: 'short' }; this.audio.play('tap'); } return; }
    if (this.armed) return;
    const p = this.pickPiece(ptr.x, ptr.y, (u) => u.D.fling && !u.temp, 0.55);
    if (p && (p.flingCd || 0) <= 0) { this.fling = { p, id: ptr.id, sx: ptr.x, sy: ptr.y, x: ptr.x, y: ptr.y, pow: 0 }; this.setSelected(null); this.audio.play('tap'); return; }
    this.panning = true;
  }
  pointerMove(ptr, dx, dy, h) {
    if (this.fling && this.fling.id === ptr.id) { this.fling.x = ptr.x; this.fling.y = ptr.y; return; }
    if (this.span && this.span.id === ptr.id) { this.spanPoint(ptr.x, ptr.y, this.span.b); this.updateSpan(); return; }
    if (ptr.alt) { if (!this.flying) this.rig.rotate(dx * 0.008); return; }
    if (this.armed || !this.panning || this.flying) return;
    if (ptr.moved > 8) this.rig.panScreen(dx, dy, h);
  }
  pointerUp(ptr) {
    if (ptr.cancelled) { if (this.span && this.span.id === ptr.id) { this.span = null; this.hideSpanGhost(); } if (this.fling && this.fling.id === ptr.id) this.fling = null; this.panning = false; return; }
    const sp = this.span; if (sp && sp.id === ptr.id) { this.updateSpan(); if (sp.ok) this.buildSpan(); else if (sp.d > 1) this.audio.play('deny'); this.span = null; this.hideSpanGhost(); if (this.mana < PIECES.plank.cost) this.armed = null; this.hud(); return; }
    const f = this.fling; if (f && f.id === ptr.id) { this.fling = null; if (f.pow > 0.12 && f.p.alive) this.launch(f); }
  }
  tap(ptr) {
    if (this.spectate) { const p = this.pickPiece(ptr.x, ptr.y, (u) => !u.temp && !u.D.fling, 0.3); this.setSelected(p && p !== this.selected ? p : null); return; }
    if (this.ended || this.phase === 'intro') return;
    // a piece squarely under the finger wins over scenery that can be tapped (kegs, boughs, braziers…)
    const direct = this.armed ? null : this.pickPiece(ptr.x, ptr.y, (u) => !u.temp && !u.D.fling, 0.02);
    if (!direct && this.app.opt.tac && !this.armed) { const sp = this.infoSpot(ptr); if (sp && this.infoShown !== sp.o) { this.infoShown = sp.o; this.app.ui.showInfo(MECH_INFO[sp.k][0], MECH_INFO[sp.k][1], sp.c); this.audio.play('tap'); return; } }
    this.infoShown = null; this.app.ui.hideInfo();
    if (!direct) for (const [h, T] of this.touchables.entries()) { const it = this.pickTouchable(ptr, T); if (it) { this.issue({ do: 'touch', h, i: T.list.indexOf(it) }); return; } }
    if (this.armed === 'plank') return;
    if (this.armed) { this.beginPlace(this.armed, ptr.x, ptr.y, false); this.endPlace(ptr.x, ptr.y); if (this.mana < (orbOf(this.armed) ? ORB.cost : pieceDef(this.armed).cost)) { this.armed = null; this.hud(); } return; }
    const p = this.pickPiece(ptr.x, ptr.y, (u) => !u.temp && !u.D.fling, 0.3); this.setSelected(p && p !== this.selected ? p : null); if (p) this.audio.play('tap');
  }
  /** scenery that answers a tap registers as {list, lift, reach, act(item)}: the item whose middle (`lift` above its foot) is nearest the finger, within `reach` pixels */
  pickTouchable(ptr, { list, lift, reach }) { let best = null, bd = reach; const o2 = {}; for (const it of list) { if (it.gone) continue; const s = this.project({ x: it.x, y: it.y + lift, z: it.z }, o2), d = Math.hypot(s.x - ptr.x, s.y - ptr.y); if (d < bd) { bd = d; best = it; } } return best; }
  /** scenery that explains itself when tapped in tactical view: [key, list, lift, colour] */
  infoLists() { const c = this.cold; return [['ley', this.nodes, 0.8, '#8fd8ff'], ['keg', this.kegs && this.kegs.filter((k) => !k.gone), 0.8, '#ff9a5a'], ['bough', this.boughs, 2.6, '#c9a0ff'], ['updraft', this.updrafts, 1.2, '#9ff0d8'], ['brazier', c && c.braziers, 1.4, '#ffb060'], ['vent', this.vents, 0.8, '#ff8a4a'], ['cap', this.caps, 0.8, '#9ae66a'], ['ward', this.wards, 2, '#c9a0ff'], ['prism', this.prisms, 2.2, '#ffe6a0'], ['mire', this.mire, 0.4, '#b48cff'], ['crystal', this.resonators, 1.4, '#a0e8ff'], ['gate', this.gates && this.gates.filter((g) => g.alive), 1.6, '#ffd890']]; }
  infoSpot(ptr) { let best = null, bd = 46; const v = { x: 0, y: 0, z: 0 }, o2 = {}; for (const [k, list, lift, c] of this.infoLists()) { if (!list) continue; for (const o of list) { const x = o.x ?? (o.pos && o.pos.x), z = o.z ?? (o.pos && o.pos.z); if (x === undefined) continue; v.x = x; v.z = z; v.y = (o.y ?? this.stage.yAt(x, z)) + lift; const s = this.project(v, o2), d = Math.hypot(s.x - ptr.x, s.y - ptr.y); if (d < bd) { bd = d; best = { k, o, c }; } } } return best; }
  pinch(f, dx, dy, h, da = 0) {
    if (this.flying || this.fling) return; this.rig.zoom(f); if (dx || dy) this.rig.panScreen(dx, dy, h);
    if (da) { this.twist = (this.twist || 0) + da; if (Math.abs(this.twist) > 0.13) this.rig.rotate(da); } // a small dead zone keeps plain pinches from turning the view
  }
  /** compass button: quarter turns; if the view was twisted freely, the first tap squares it back to the level's home heading */
  rotateStep() { if (this.flying) return; const rig = this.rig, h = this.camHome.yaw, off = N.wrapAngle(rig.goalYaw - h), q = Math.round(off / (Math.PI / 2)); rig.goalYaw = Math.abs(off - q * Math.PI / 2) > 0.1 ? h : h + (q + 1) * Math.PI / 2; this.audio.play('tap'); }
  flingVel(f, out) { // screen pull → world launch velocity (slingshot: opposite the pull)
    const dx = f.x - f.sx, dy = f.y - f.sy, len = Math.hypot(dx, dy), pow = N.sat((len - 14) / 120); f.pow = pow; if (pow <= 0) return out.set(0, 0, 0);
    const yaw = this.rig.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), sx = -dx / len, sz = -dy / len, sp = 6 + pow * 15;
    return out.set((sx * cy + sz * sy) * sp, 3 + pow * 5.5, (-sx * sy + sz * cy) * sp);
  }
  launch(f) { this.flingVel(f, _v); this.issue({ do: 'fling', id: f.p.id, v: [_v.x, _v.y, _v.z], pow: f.pow }); }
  throwPiece(p, v, pow) {
    const b = p.body; b.wake(); b.vel.set(v[0], v[1], v[2]); b.ang.set(v[2] * 0.8, 0, -v[0] * 0.8); p.flingCd = 1.4; this.audio.play('whoosh', 0.8 + pow * 0.5); this.fx.dust(b.pos.x, b.pos.y - b.radius, b.pos.z, 8); if (this.hooks.flung) this.hooks.flung();
  }

  // ── frame ──
  fixedUpdate(h) { if (!this.disposed) this.stage.physics.step(h); }
  update(dt, eng, realDt) {
    if (this.disposed) return; const st = this.stage, rig = this.rig, log = this.log; this.time += dt; this.particles.begin(); this.iconSprites.begin(); this.markers.begin();
    // slingshot aiming slows the world a little
    const wantScale = this.fling ? 0.3 : this.ended ? (this.phase === 'lost' ? 0.45 : 1) : this.speed; eng.timeScale = N.damp(eng.timeScale, wantScale, 10, realDt);
    if (dt > 0) {
      st.update(dt); if (this.def.tick) this.def.tick(this, dt); for (const t of this.tickers) t(dt);
      // the wind the exchange carries things on: a level's gusts when they blow, else a third of the breeze that bends its grass
      { const w = this.atm.uniforms.uWind.value, gk = this.gust ? this.gust.k : 0, ew = this.exchange.wind; if (gk > 0.1) { ew.x = this.gust.dir[0] * gk; ew.z = this.gust.dir[1] * gk; } else { const k = 0.3 * Math.min(1, w.z); ew.x = w.x * k; ew.z = w.y * k; } }
      if (!this.ended) this.updateWaves(dt);
      if (this.phase !== this._ph) { const was = this._ph; this._ph = this.phase; if (this.phase === 'build' && was === 'wave') this.bloomNodes(); }
      const E = this.enemies; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; e.update(dt); log.control(e, dt); if (e.removed) E.splice(i, 1); }
      const P = this.pieces; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (p.alive) { log.as(p, undefined, () => p.update(dt)); if (p.flingCd > 0) p.flingCd -= dt; } if (!p.alive) { if (this.selected === p) this.setSelected(null); P.splice(i, 1); } }
      const Q = this.projectiles; for (let i = Q.length - 1; i >= 0; i--) { const q = Q[i]; log.as(q.o.src, q.o.rx, () => q.update(dt)); if (q.dead) Q.splice(i, 1); }
      const Sd = this.seeds; for (let i = Sd.length - 1; i >= 0; i--) { const s = Sd[i]; log.as(s, undefined, () => s.update(dt)); if (s.dead) Sd.splice(i, 1); }
      for (const b of this.bridges) b.update(dt);
      this.exchange.step(dt);   // what touches passes on what it carries; the land gives what it gives
      this.leyTick(dt);
      this.tacT -= dt; if (this.tacT <= 0) { this.tacT = 0.4; this.updateTactics(); }
      this.navT -= dt; if ((this.navDirty || this.noRouteT > 0) && this.navT <= 0) this.refreshNav();
      this.fx.ambient(this.def.theme.ambient, dt, rig.target);
      this.updateShrine(dt);
    }
    this.ground.update(dt, realDt);
    this.drawWorldUi(dt, realDt);
    if (dt > 0 && this.recorder) this.recorder.frame(dt);
    // grass benders
    const A = this.atm.uniforms.uActors.value; let n = 0; const tx = rig.target.x, tz = rig.target.z;
    for (const e of this.enemies) { if (n >= 6) break; if (e.dead || e.fly || Math.abs(e.pos.x - tx) > 16 || Math.abs(e.pos.z - tz) > 30) continue; A[n++].set(e.pos.x, e.pos.y, e.pos.z, e.radius * 2.2 + 0.4); }
    for (const p of this.pieces) { if (n >= 8) break; if (p.D.radius && p.body.speed > 0.5) A[n++].set(p.pos.x, p.pos.y - p.D.radius, p.pos.z, 1.6); }
    this.atm.uniforms.uActorN.value = n; for (; n < 8; n++) A[n].set(0, -999, 0, 0);
    // creatures: coarser meshes from afar (with slack so that a pinch does not flicker), nothing at all when out of view
    const far = creatureLod.level ? rig.dist > 54 : rig.dist > 60; creatureLod.level = far ? 1 : 0;
  }
  /** after the camera has moved: skip what it cannot see (grass cells, scattered copies, creatures) */
  cull() {
    if (this.disposed) return; const cam = this.eng.camera, fr = (this._fr = this._fr || new N.THREE.Frustum()), sph = (this._sph = this._sph || new N.THREE.Sphere()), pm = (this._pm = this._pm || new N.THREE.Matrix4());
    cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const m of this.stage.grassMeshes || []) m.visible = fr.intersectsBox(m.userData.box);
    if (!this._inst) { const L = (this._inst = []); this.stage.root.traverse((o) => { if (o.userData.inst) L.push(o); }); }
    N.cullInstances(this._inst, fr);
    // the margin keeps the shadows that fall into view
    for (const e of this.enemies) { sph.center.set(e.pos.x, e.pos.y + 0.6, e.pos.z); sph.radius = 1.6 * e.scale + 3; e.group.visible = fr.intersectsSphere(sph); }
  }
  updateShrine(dt) {
    const s = this.shrine, k = this.lamp / this.lampMax, t = this.time; if (this.phase !== 'lost') { s.flame.position.y = 2.85 + Math.sin(t * 1.8) * 0.12; s.flame.rotation.y += dt * 0.9; const sc = 0.55 + 0.55 * k + Math.sin(t * 5) * 0.03; s.flame.scale.set(sc, sc, sc); }
    s.ring.rotation.y -= dt * 0.6; s.ring.rotation.x = Math.sin(t * 0.7) * 0.35; s.ring.position.y = s.flame.position.y;
    const g = this.goal;
    if (this.rng.chance(dt * (2 + 4 * k))) this.fx.p.emit({ pos: [g.x, g.y + 3.2, g.z], count: 1, frame: S.star, blend: 'alpha', life: [0.8, 1.6], speed: [0.3, 1], dir: [0, 1, 0], spread: 0.7, radius: 0.5, size: [0.1, 0.22], color: 0xbff4ff, spin: 2 });
    for (const sp of this.spawns) { if (sp.mesh.userData.spin) sp.mesh.userData.spin.rotation.z += dt * 0.9;
      const act = this.phase === 'wave' ? this.spawnActive(sp, this.wave) : this.spawnActive(sp, this.wave + 1);
      if (act && this.rng.chance(dt * 7)) this.fx.p.emit({ pos: [sp.x, sp.y + 0.3, sp.z], count: 1, frame: this.rng.chance(0.5) ? S.wisp : S.shard, blend: 'alpha', life: [0.8, 1.5], speed: [0.5, 1.8], dir: [0, 1, 0], spread: 0.4, radius: 1.3, size: [0.14, 0.4], color: 0x7a5ad8, alpha: 0.7, spin: 2 }); }   // a rift that is about to open breathes murk
  }
  /** in-world interface: markers, route preview, ghost, range rings, slingshot arc — all one-frame sprites */
  drawWorldUi(dt, realDt) {
    const cam = this.eng.camera, ps = this.particles, ic = this.iconSprites, t = this.eng.realTime; _right.setFromMatrixColumn(cam.matrixWorld, 0);
    for (const e of this.enemies) e.markers(_right);
    const tac = !!this.app.opt.tac, held = this.place && !orbOf(this.place.kind) ? pieceDef(this.place.kind) : null, holding = !!(held && (held.turret || held.seat));
    // tactical view: scenery that can explain itself wears a small marker; the one being read is lit
    if (tac && !this.place) { const Kc = N.clamp(this.rig.dist / 40, 1, 2.4), bob = Math.sin(this.eng.realTime * 3) * 0.08; for (const [k, list, lift] of this.infoLists()) { if (!list || k === 'ley') continue; for (const o of list) { const x = o.x ?? (o.pos && o.pos.x), z = o.z ?? (o.pos && o.pos.z); if (x === undefined) continue; const y = (o.y ?? this.stage.yAt(x, z)) + lift + 1.5 + bob, on = this.infoShown === o; this.particles.sprite('alpha', x, y, z, (on ? 0.5 : 0.36) * Kc, S.dot, RING_INK, 0.7); this.particles.sprite('alpha', x, y, z, (on ? 0.34 : 0.22) * Kc, S.dot, on ? [1, 0.95, 0.7] : [1, 1, 1], on ? 1 : 0.85); } } }
    for (const n of this.nodes) { const used = this.pieces.some((p) => p.node === n), near = holding && Math.hypot(this.ghostPos.x - n.x, this.ghostPos.z - n.z) < 6, fl = n.fl;
      // trampled: it lies flat and dark until the wave is over
      n.wilt = N.damp(n.wilt, n.alive ? 0 : 1, n.alive ? 3 : 7, realDt); { const w = n.wilt, sy = 1.1 * (1 - w * 0.72) * (1 + (n.alive && w > 0.02 ? Math.sin(w * Math.PI) * 0.25 : 0)); fl.group.scale.set(1.1 * (1 - w * 0.12), sy, 1.1 * (1 - w * 0.12)); }
      if (!n.alive) { n.open = N.damp(n.open, 1, 6, realDt); const o = n.open; for (let k = 0; k < fl.outer.length; k++) fl.outer[k].rotation.x = 0.42 + o * 1.12; for (let k = 0; k < fl.inner.length; k++) fl.inner[k].rotation.x = 0.2 + o * 1.3; fl.orb.scale.setScalar(0.001); fl.halo.scale.setScalar(0.001); continue; }
      if (this.time - n.hpT < 4 || n.hp < n.maxHp) { const K2 = N.clamp(this.rig.dist / 40, 1, 2.4), k = N.sat(n.hp / n.maxHp), m = 4, w = 0.24 * K2, col = k > 0.6 ? HP_G : k > 0.35 ? HP_Y : HP_R; for (let i = 0; i < m; i++) { const off = (i - (m - 1) / 2) * w, on = i < Math.ceil(k * m - 1e-6); this.markers.sprite('alpha', n.x + _right.x * off, n.y + 2.5, n.z + _right.z * off, 0.27 * K2, S.dot, RING_INK, 0.7); this.markers.sprite('alpha', n.x + _right.x * off, n.y + 2.5, n.z + _right.z * off, 0.19 * K2, S.dot, on ? col : HP_OFF, 1); } }
      if (n.lured && (tac || this.place)) this.hoop(n.x, n.y + 0.6, n.z, 1.4 + 0.12 * Math.sin(t * 5), AMBER, 0.9, -t * 0.6);   // the route runs through this one: they will come for it
      if (!used && (holding || tac)) { for (let k = 0; k < 2; k++) ps.sprite('alpha', n.x, n.y + 2.9 + k * 0.5 + Math.sin(t * 5 - k * 0.8) * 0.12, n.z, 1.15, S.chev, n.rgb, 0.95, Math.PI); this.hoop(n.x, n.y + 0.66, n.z, 1.7, n.rgb, 0.9, t * 0.5); }
      // the blossom: half-closed and breathing; it leans open as a core comes near and lies flat around one that is set on it
      n.open = N.damp(n.open, used ? 1 : near ? 0.38 : 0, 5, realDt); const o = n.open, br = Math.sin(t * 1.7 + n.x) * 0.05;
      for (let k = 0; k < fl.outer.length; k++) fl.outer[k].rotation.x = 0.42 + br + o * 1.02 + Math.sin(t * 2.3 + k * 1.1) * 0.03; for (let k = 0; k < fl.inner.length; k++) fl.inner[k].rotation.x = 0.2 + br * 0.6 + o * 1.18 + Math.sin(t * 2.6 + k * 1.7) * 0.03;
      const os = Math.max(0.001, 1 - o * 1.4); fl.orb.scale.setScalar(os * (1 + Math.sin(t * 3) * 0.06)); fl.orb.position.y = 1.5 + Math.sin(t * 1.9 + n.z) * 0.1; fl.orb.rotation.y = t * 1.2; fl.halo.scale.setScalar(os); fl.halo.position.y = fl.orb.position.y; fl.halo.rotation.set(0.5 + Math.sin(t) * 0.3, t * 0.8, 0);
            for (let k = 0; k < 3; k++) { const u = (t * 0.45 + k / 3 + n.x) % 1, rr = used ? 1.2 : 0.55; ps.sprite('alpha', n.x + Math.sin(k * 2.1 + t) * rr, n.y + 0.3 + u * 2.4, n.z + Math.cos(k * 2.1 + t) * rr, 0.24, S.star, n.rgb, (1 - u) * 0.9, t); }
      { const K2 = N.clamp(this.rig.dist / 44, 1, 2.2), iy = n.y + 2.2 + (used ? 1.6 : 0); ps.sprite('alpha', n.x, iy, n.z, 0.95 * K2, S.dot, RING_INK, 0.6); ic.sprite('alpha', n.x, iy, n.z, 0.78 * K2, ICON[n.el], WHITE, 0.95); } }   // which element this one gives
    if (this.links) for (const [p, q] of this.links) { if (!(tac || this.place || this.selected === p || this.selected === q)) continue; const ca = ELRGB[p.el].hi, cb = ELRGB[q.el].hi; for (let i = 0; i < 6; i++) { const u = ((i + t * 1.5) % 6) / 6; ps.sprite('alpha', N.lerp(p.pos.x, q.pos.x, u), N.lerp(p.pos.y, q.pos.y, u) + 1.9 + Math.sin(u * Math.PI) * 0.5, N.lerp(p.pos.z, q.pos.z, u), 0.2, S.dot, u < 0.5 ? ca : cb, 0.75 * Math.sin(u * Math.PI)); }
      // what the two elements do where they meet — on whoever both are shooting at — shown on the link (tactical view, a core selected, or while you are choosing where the next one goes)
      const rx = pairReaction(p.el, q.el); if (rx) { const K2 = N.clamp(this.rig.dist / 44, 1, 2.2), mx = (p.pos.x + q.pos.x) / 2, my = (p.pos.y + q.pos.y) / 2 + 2.9, mz = (p.pos.z + q.pos.z) / 2; ps.sprite('alpha', mx, my, mz, 1.6 * K2, S.dot, RING_INK, 0.7); ic.sprite('alpha', mx, my, mz, 1.3 * K2, ICON[rx], WHITE, 1); } }
    // floating mana gains
    for (let i = this.floaters.length - 1; i >= 0; i--) { const f = this.floaters[i]; f.t += realDt; const u = f.t / 0.9; if (u >= 1) { this.floaters.splice(i, 1); continue; } const y = f.y + N.Ease.cubicOut(u) * 1.6, a = Math.min(1, (1 - u) * 3), n = Math.min(4, 1 + Math.floor(f.n / 12)); for (let k = 0; k < n; k++) ps.sprite('alpha', f.x + _right.x * (k - (n - 1) / 2) * 0.36, y, f.z + _right.z * (k - (n - 1) / 2) * 0.36, 0.42, S.star, GOLD, a, u * 3); }
    // route preview while building
    if (this.phase === 'build' || this.place || this.phase === 'wave') {
      if (this.pathVer !== this.nav.version) { for (const n of this.nodes) n.lured = false; for (const sp of this.spawns) { sp.path = sp.fly ? null : this.tracePath(sp); if (sp.path && sp.path.stops) for (const n of sp.path.stops) n.lured = true; } this.pathVer = this.nav.version; }
      const nextW = this.phase === 'wave' ? this.wave : this.wave + 1;
      // the route shows in tactical view, and while a piece is in hand
      if (tac || this.place) for (const sp of this.spawns) { if (!this.spawnActive(sp, nextW)) continue; if (!sp.path) { const g = this.goal, n = 30; for (let i = 0; i < n; i++) { const u = (i + (t * 1.2) % 1) / n, x = N.lerp(sp.x, g.x, u), z = N.lerp(sp.z, g.z, u); ps.sprite('alpha', x, Math.max(this.stage.yAt(x, z), g.y - 2) + 3.2, z, 0.3, S.dot, [0.75, 0.6, 1], 0.6 * Math.sin(u * Math.PI)); } continue; }
        // a steady stream of ground arrows at even spacing (the path is resampled by arc length, so nothing pops or jumps), over a faint static thread
        const P = sp.path, n = P.length; if (n < 2) continue; let L = sp.pathLen; if (!L || L.src !== P) { L = sp.pathLen = new Float32Array(n); L.src = P; for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); }
        const tot = L[n - 1], gap = 2.1, dim = 1; let seg = 1;
        for (let d = 0.25; d < tot; d += 0.56) { while (seg < n - 1 && L[seg] < d) seg++; const a = P[seg - 1], b = P[seg], k = (d - L[seg - 1]) / Math.max(1e-4, L[seg] - L[seg - 1]); ps.sprite('alpha', N.lerp(a[0], b[0], k), N.lerp(a[1], b[1], k) - 0.06, N.lerp(a[2], b[2], k), 0.3, S.dot, ROUTE, 0.6 * dim * Math.min(1, d / 2, (tot - d) / 2), 0, 1); }
        seg = 1; for (let d = (t * 2.0) % gap; d < tot; d += gap) { while (seg < n - 1 && L[seg] < d) seg++; const a = P[seg - 1], b = P[seg], k = (d - L[seg - 1]) / Math.max(1e-4, L[seg] - L[seg - 1]), x = N.lerp(a[0], b[0], k), y = N.lerp(a[1], b[1], k) - 0.04, z = N.lerp(a[2], b[2], k), fade = Math.min(1, d / 2.5, (tot - d) / 2.5), rot = Math.atan2(b[0] - a[0], -(b[2] - a[2]));
          ps.sprite('alpha', x, y, z, 1.5, S.chev, ROUTE_INK, 0.55 * dim * fade, rot, 1); ps.sprite('alpha', x, y + 0.04, z, 1.22, S.chev, ROUTE, 1 * dim * fade, rot, 1); } }
      // incoming elements above the rifts
      const w = this.def.waves[nextW]; if (w && this.phase === 'build') for (const sp of this.spawns) { const i = this.spawns.indexOf(sp), els = []; for (const g of w) if ((g.sp || 0) % this.spawns.length === i) for (const el of [g.el, g.shield]) if (el && els.indexOf(el) < 0) els.push(el); els.forEach((el, k) => ic.sprite('alpha', sp.x + _right.x * (k - (els.length - 1) / 2) * 1.2, sp.y + 4.4 + Math.sin(t * 2 + k) * 0.15, sp.z, 1.1, ICON[el], WHITE, 0.95)); }
    }
    // placement ghost
    const pl = this.place;
    if (pl && (pl.cancel || !pl.res || pl.res.why === 'void' || pl.res.why === 'bounds')) { const g0 = this.ghosts[pl.kind]; if (g0) g0.visible = false; pl.shown = false; }
    else if (pl && pl.res.orb) { // an orb in hand: where it would land, how far it would reach, and what it would make of each piece within
      const r = pl.res, e = r.orb, K2 = N.clamp(this.rig.dist / 44, 1, 2.2), k = N.Ease.backOut(Math.min(1, (pl.t += realDt) / 0.22)), col = ELRGB[e], da = r.ok ? 1 : 0.45, x = r.x, y = r.y, z = r.z; pl.shown = false; this.ghostPos.set(x, y, z);
      this.rangeRing(x, y, z, ORB.r * k, col.hi, t);
      const oy = y + 3.2 + Math.sin(t * 5) * 0.12; ps.sprite('alpha', x, oy, z, 1.4 * K2 * k, S.dot, RING_INK, 0.7); ic.sprite('alpha', x, oy, z, 1.2 * K2 * k, ICON[e], WHITE, da);
      for (let i = 1; i < 6; i++) ps.sprite('alpha', x, y + 0.5 + (oy - y - 0.9) * (i / 6), z, 0.16 * K2, S.dot, col.hi, 0.8 * da);
      for (const h of r.hits) { const p = h.p, P = p.pos, by = p.baseY + 0.16, rr = Math.max(0.9, p.footR) * 3.2, u = (t * 1.1 + p.id * 0.31) % 1, top = P.y + (p.D.turret ? 2.9 : p.halfH + 0.7), change = h.turn || h.level !== p.level || !!h.temper, c2 = h.turn && pieceDef(h.turn).el ? ELRGB[pieceDef(h.turn).el].hi : col.hi;
        this.hoop(P.x, by, P.z, rr * (change ? 0.56 + 0.05 * Math.sin(u * TAU) : 0.5), change ? c2 : col.c, change ? 1 : 0.6, t);
        if (change) { for (let q = 0; q < 2; q++) ps.sprite('alpha', P.x, top + 0.5 + q * 0.42 + Math.sin(t * 6 - q) * 0.08, P.z, 0.95 * K2, S.chev, c2, 0.9, h.level < p.level || (h.turn && h.turn === p.D.from) ? 0 : Math.PI); } } }
    else if (pl) {
      const r = pl.res, D = pieceDef(pl.kind), g = this.ghostFor(pl.kind), hy = D.radius || D.half[1]; pl.t += realDt;
      if (!pl.shown) { pl.shown = true; this.ghostPos.set(r.x, r.y, r.z); this.ghostYaw = r.yaw; } else { const k = 1 - Math.exp(-22 * realDt); this.ghostPos.x += (r.x - this.ghostPos.x) * k; this.ghostPos.y += (r.y - this.ghostPos.y) * k; this.ghostPos.z += (r.z - this.ghostPos.z) * k; this.ghostYaw = N.dampAngle(this.ghostYaw, r.yaw, 14, realDt); }
      g.visible = true; g.position.copy(this.ghostPos); g.position.y += 0.45 + Math.sin(t * 5) * 0.08; g.rotation.y = this.ghostYaw; const s = N.Ease.backOut(Math.min(1, pl.t / 0.22)) * (r.ok ? 1 : 0.86); g.scale.setScalar(s);
      // nowhere on the map is forbidden. A spot that will cost you (too steep, in the water, on the brink) is marked in amber; one you cannot pay for yet is only dimmed
      const warn = r.ok && !!r.risk, col = warn ? AMBER : D.el ? ELRGB[D.el].hi : WHITE, gy = this.ghostPos.y - hy + 0.12, da = r.ok ? 1 : 0.4;
      if (warn) for (let k = 0; k < 2; k++) ps.sprite('alpha', this.ghostPos.x, this.ghostPos.y + 2.6 + k * 0.42 + Math.sin(t * 9) * 0.06, this.ghostPos.z, 0.9, S.chev, AMBER, 0.95 * Math.abs(Math.sin(t * 6)), 0); this.hoop(this.ghostPos.x, gy + 0.32, this.ghostPos.z, (D.footR || 1) * 1.6, col, da, t * 1.5);
      if ((D.turret || D.seat) && !r.node) for (const n of this.nodes) { const dd = Math.hypot(n.x - this.ghostPos.x, n.z - this.ghostPos.z); if (dd > 7 || dd < 1.7 || this.pieces.some((p) => p.node === n)) continue; const m = Math.ceil(dd / 0.7); for (let k = 1; k < m; k++) { const u = (k + (t * 2) % 1) / m; ps.sprite('alpha', N.lerp(this.ghostPos.x, n.x, u), N.lerp(gy, n.y, u) + 0.7, N.lerp(this.ghostPos.z, n.z, u), 0.26, S.star, n.rgb, 0.9 * (1 - dd / 7) * Math.sin(u * Math.PI), t * 3); } } // a trail of sparks toward a free ley node within reach
      if (r.node && r.ok) { ps.sprite('alpha', this.ghostPos.x, gy + 0.3, this.ghostPos.z, 3.2, S.star, r.node.rgb, 1, t * 2); }
      if (r.bridge && r.ok) ps.sprite('alpha', this.ghostPos.x, gy + 0.2, this.ghostPos.z, 2.2, S.star, GOLD, 0.9, t * 2);
      if (D.turret && r.ok && !r.risk) { // high-ground read-out: gold chevrons when this spot looks down on the route, red when it looks up at it
        let bd = 1e9, py = null; for (const sp of this.spawns) if (sp.path) for (let i = 0; i < sp.path.length; i += 2) { const q = sp.path[i], d = Math.hypot(q[0] - this.ghostPos.x, q[2] - this.ghostPos.z); if (d < bd) { bd = d; py = q[1] - 0.62; } }
        if (py !== null && bd < D.range + 4) { const dh = gy - py, n = Math.min(3, Math.floor(Math.abs(dh) / 1.1)); for (let k = 0; k < n; k++) ps.sprite('alpha', this.ghostPos.x, this.ghostPos.y + 2.5 + k * 0.42 + Math.sin(t * 6 - k) * 0.05, this.ghostPos.z, 1.0, S.chev, dh > 0 ? GOLD : LOWC, 0.95, dh > 0 ? Math.PI : 0); } }
      if (D.turret && r.ok) for (const p of this.pieces) { if (!p.alive || !p.D.turret || p.el === D.el) continue; const dd = Math.hypot(p.pos.x - this.ghostPos.x, p.pos.z - this.ghostPos.z); if (dd > 4.4) continue;   // the pair this spot would make with each neighbour
        const rx = pairReaction(D.el, p.el), K2 = N.clamp(this.rig.dist / 44, 1, 2.2), m = 6; for (let k = 1; k < m; k++) { const u = k / m; ps.sprite('alpha', N.lerp(this.ghostPos.x, p.pos.x, u), N.lerp(this.ghostPos.y, p.pos.y, u) + 1.9 + Math.sin(u * Math.PI) * 0.5, N.lerp(this.ghostPos.z, p.pos.z, u), 0.22, S.dot, u < 0.5 ? ELRGB[D.el].hi : ELRGB[p.el].hi, 0.9); }
        if (rx) { const mx = (p.pos.x + this.ghostPos.x) / 2, my = (p.pos.y + this.ghostPos.y) / 2 + 3 + Math.sin(t * 4) * 0.08, mz = (p.pos.z + this.ghostPos.z) / 2; ps.sprite('alpha', mx, my, mz, 1.9 * K2, S.dot, RING_INK, 0.7); ic.sprite('alpha', mx, my, mz, 1.55 * K2, ICON[rx], WHITE, 1); } }
      if (D.dev === 'pylon' && r.ok) for (const p of this.pieces) { if (!p.alive || p.D.dev !== 'pylon') continue; const dd = Math.hypot(p.pos.x - this.ghostPos.x, p.pos.z - this.ghostPos.z); if (dd < Math.max(D.range, p.range) && dd > 0.6) this.ribbons.beam([this.ghostPos.x, this.ghostPos.y + 1.4, this.ghostPos.z], [p.pos.x, p.pos.y + 1.4, p.pos.z], { width: 0.12, color: 0xb884ff, life: 0.05 }); }
      if (D.turret && r.ok) this.rangeRing(this.ghostPos.x, gy, this.ghostPos.z, D.range, ELRGB[D.el].hi, t);
    }
    // timber being drawn
    const spn = this.span; if (spn && spn.d > 0.3) { const a = spn.a, b = spn.b, g = this.ghostFor('plank'), col = spn.ok ? (spn.risk ? AMBER : spn.gap ? GOLD : WHITE) : DIMC; g.visible = true; g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.45, (a.z + b.z) / 2); g.rotation.order = 'YZX'; g.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), Math.atan2(b.y - a.y, spn.d)); g.scale.set(spn.len / (PIECES.plank.half[0] * 2), 1, 1);
      for (const q of [a, b]) this.hoop(q.x, q.y + 0.5, q.z, 0.7, col, 1, t * 1.5, 8); const m = Math.ceil(spn.d / 0.6); for (let k = 0; k <= m; k++) { const u = k / m; ps.sprite('alpha', N.lerp(a.x, b.x, u), N.lerp(a.y, b.y, u) + 1.0, N.lerp(a.z, b.z, u), 0.3, S.dot, col, 0.95); }
      if (spn.gap && spn.ok) ps.sprite('alpha', (a.x + b.x) / 2, (a.y + b.y) / 2 + 1.3, (a.z + b.z) / 2, 2.2, S.star, GOLD, 0.95, t * 2); }
    // structure health: shown for a few seconds after it changes, while selected, and always once it is nearly gone
    { const K2 = N.clamp(this.rig.dist / 40, 1, 2.4), now = this.time; for (const p of this.pieces) { if (!p.alive || p.temp || p.D.fling || p.hp >= p.maxHp && p !== this.selected) continue; const k = N.sat(p.hp / p.maxHp), low = k < 0.35; if (!(now - (p.hpT ?? -99) < 4 || p === this.selected || low)) continue;
        const n = 6, w = 0.24 * K2, col = k > 0.6 ? HP_G : k > 0.35 ? HP_Y : HP_R, P = p.pos, y = P.y + (p.D.turret ? 2.9 : p.D.half[1] + 0.9), bl = low ? 0.55 + 0.45 * Math.abs(Math.sin(t * 7)) : 1;
        for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * w, on = i < Math.ceil(k * n - 1e-6); this.markers.sprite('alpha', P.x + _right.x * off, y, P.z + _right.z * off, 0.27 * K2, S.dot, RING_INK, 0.7 * bl); this.markers.sprite('alpha', P.x + _right.x * off, y, P.z + _right.z * off, 0.19 * K2, S.dot, on ? col : HP_OFF, bl); } } }
    // what the elements are doing to each piece: a boulder glows with what it carries; anything else wears a badge of what clings to it; and what is
    // on its way to turning something (a seat filling, a block soaking, a bridge burning through) shows as pips filling up
    { const K2 = N.clamp(this.rig.dist / 40, 1, 2.4); for (const p of this.pieces) { if (!p.alive) continue; const P = p.pos, D = p.D, v = p.vessel, w = v.wears;
        if (D.radius) continue;   // (a boulder shows what it carries in its veins and in what comes off it)
        if (D.turret && p.frost > 0.05) { const c = p.frost; ps.sprite('alpha', P.x, P.y + 0.3, P.z, 1.5 + c * 1.3, S.crystal, FROST, c * 0.8, P.x); ps.sprite('alpha', P.x, p.baseY + 0.5, P.z, 2.2 + c, S.frost, FROST, c * 0.8, P.z, 1); }   // frost on a core: it is slowed
        if (w && w !== p.el && !(p.fuel && w === 'fire')) { const y = P.y + (D.turret ? 3.1 : p.halfH + 0.8) + Math.sin(t * 2.4 + p.id) * 0.06, a = Math.min(1, v.on(w) * 2.5); ps.sprite('alpha', P.x, y, P.z, 0.66 * K2, S.dot, RING_INK, 0.65 * a); ic.sprite('alpha', P.x, y, P.z, 0.54 * K2, ICON[w], WHITE, a); }
        const br = v.brewing; if (br && br.k > 0.02) this.pips(P.x, P.y + p.halfH + 0.5, P.z, br.turn.at > 2.5 ? 5 : 3, br.k, ELRGB[br.turn.el].hi, K2); }
      for (const b of this.bridges) if (b.alive && b.charred > 0.02) this.pips(b.mid.x, b.mid.y + 1.6, b.mid.z, 5, 1 - b.charred, HP_R, K2); }
    // selection
    const sel = this.selected; if (sel && sel.alive) { const P = sel.pos, gy = sel.baseY + 0.12; this.hoop(P.x, gy, P.z, sel.footR * 1.7, WHITE, 0.9, t * 1.5); if (sel.D.turret) this.rangeRing(P.x, gy, P.z, sel.range, ELRGB[sel.el].hi, t); }
    // tactical view: everyone's reach at once, and who holds high ground over the route
    if (tac) for (const p of this.pieces) { if (!p.alive || !p.D.turret || p === sel) continue; const P = p.pos, by = p.baseY; this.rangeRing(P.x, by, P.z, p.range, ELRGB[p.el].c, t, false);
      let bd = 1e9, py = null; for (const sp of this.spawns) if (sp.path) for (let i = 0; i < sp.path.length; i += 3) { const q = sp.path[i], d = Math.hypot(q[0] - P.x, q[2] - P.z); if (d < bd) { bd = d; py = q[1] - 0.62; } } if (py !== null && bd < p.range + 4) { const dh = by - py, m = Math.min(3, Math.floor(Math.abs(dh) / 1.1)); if (m) ps.sprite('alpha', P.x, P.y + 2.7, P.z, 0.8, S.chev, dh > 0 ? GOLD : LOWC, 0.9, dh > 0 ? Math.PI : 0); } }
    // put down since the last wave: still yours to take back at full price — a turning mint ring and a spark, in tactical view and while one is selected
    if (this.phase === 'build' && (tac || (sel && sel.alive && sel.fresh))) for (const p of this.pieces) { if (!p.alive || !p.fresh || p.temp) continue; const P = p.pos, K2 = N.clamp(this.rig.dist / 44, 1, 2.2), by = P.y - (p.D.radius || p.D.half[1]) + 0.14, rr = (p.kind === 'plank' ? 1.2 : Math.max(0.6, p.footR)) * 3.6 * (0.7 + 0.3 * K2), u = (t * 0.8 + p.id * 0.37) % 1;
      this.hoop(P.x, by, P.z, rr * 0.5 * (1 + 0.04 * Math.sin(u * TAU)), MINT, 0.95, -t * 0.9); const my = P.y + (p.D.turret ? 2.4 : (p.D.radius || p.D.half[1]) + 0.9) + Math.sin(t * 3 + p.id) * 0.1; ps.sprite('alpha', P.x, my, P.z, 0.78 * K2, S.dot, RING_INK, 0.75); ps.sprite('alpha', P.x, my, P.z, 0.6 * K2, S.dot, MINT, 1); ps.sprite('alpha', P.x, my, P.z, 0.5 * K2, S.chev, RING_INK, 0.95, Math.PI); }
    // flingable boulders glint; slingshot arc
    for (const p of this.pieces) if (p.D.fling && !p.temp && p.alive && (p.flingCd || 0) <= 0 && (!this.fling || this.fling.p !== p)) this.hoop(p.pos.x, p.pos.y - p.D.radius + 0.1, p.pos.z, p.D.radius + 0.45 + Math.sin(t * 4 + p.id) * 0.06, GOLD, 0.55, t * 0.8, 6);
    const f = this.fling;
    if (f) { if (!f.p.alive) this.fling = null; else { const b = f.p.body; this.flingVel(f, _v); const gy = b.pos.y - b.radius + 0.1; this.hoop(b.pos.x, gy, b.pos.z, 1.2 + f.pow * 0.8, GOLD, 1, t * 3);
      if (f.pow > 0) { for (let i = 1; i <= 14; i++) { const tt = i * 0.07, x = b.pos.x + _v.x * tt, y = b.pos.y + _v.y * tt - 12 * tt * tt, z = b.pos.z + _v.z * tt; if (y < this.stage.yAt(x, z) - 0.3) break; ps.sprite('alpha', x, y, z, 0.5 - i * 0.02, S.dot, GOLD, 0.95 - i * 0.05); }
        const l = Math.hypot(_v.x, _v.z) || 1; for (let i = 1; i <= 4; i++) ps.sprite('alpha', b.pos.x - (_v.x / l) * i * 0.45 * (0.5 + f.pow), gy + 0.1, b.pos.z - (_v.z / l) * i * 0.45 * (0.5 + f.pow), 0.5 - i * 0.07, S.dot, WHITE, 0.7); } } }
  }
  /** a row of n pips over a point, the first k·n of them lit */
  pips(x, y, z, n, k, col, K2) { const w = 0.24 * K2, full = Math.floor(k * n + 1e-6); for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * w; this.markers.sprite('alpha', x + _right.x * off, y, z + _right.z * off, 0.27 * K2, S.dot, RING_INK, 0.7); this.markers.sprite('alpha', x + _right.x * off, y, z + _right.z * off, 0.19 * K2, S.dot, i < full ? col : HP_OFF, 1); } }
  /** reach of a core drawn on the terrain (it bulges downhill, pinches uphill). strong = the one being placed / selected; light = everyone else in tactical view */
  rangeRing(x, y, z, r0, col, t, strong = true) {
    const ps = this.particles, st = this.stage, n = Math.round(r0 * (strong ? 5 : 3)), K = N.clamp(this.rig.dist / 34, 1, 2.8); // marks keep their size on screen as the camera pulls back
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * (strong ? 0.22 : 0.1), ca = Math.cos(a), sa = Math.sin(a); let r = r0; for (let k = 0; k < 2; k++) { const h = st.yAt(x + ca * r, z + sa * r); r = r0 + (h > -1e8 ? heightReach(y - h) : 0); } const px = x + ca * r, pz = z + sa * r, h = st.yAt(px, pz), py = (h > -1e8 ? h : y) + 0.6;
      if (strong) { ps.sprite('alpha', px, py, pz, 0.5 * K, S.dot, RING_INK, 0.55); ps.sprite('alpha', px, py, pz, 0.32 * K, S.dot, col, 1); } else { ps.sprite('alpha', px, py, pz, 0.34 * K, S.dot, RING_INK, 0.4); ps.sprite('alpha', px, py, pz, 0.22 * K, S.dot, col, 0.95); } }
  }
  /** a dotted round mark on the ground: an interface line, drawn in ink — where something stands, what is chosen, what an orb will reach */
  hoop(x, y, z, r, col, a = 1, spin = 0, n = 0) { const ps = this.particles, K2 = N.clamp(this.rig.dist / 40, 1, 2.2); n = n || Math.max(8, Math.round(r * 7)); for (let i = 0; i < n; i++) { const an = (i / n) * TAU + spin, px = x + Math.cos(an) * r, pz = z + Math.sin(an) * r; ps.sprite('alpha', px, y, pz, 0.2 * K2, S.dot, RING_INK, 0.5 * a, 0, 1); ps.sprite('alpha', px, y + 0.01, pz, 0.12 * K2, S.dot, col, a, 0, 1); } }
  dispose() {
    this.disposed = true; this.cancelInput(); this.eng.timeScale = 1; for (const e of this.enemies) e.remove(); this.ground.clear(); this.stage.physics.clear(); this.stage.dispose(); this.particles.clear(); this.iconSprites.clear(); this.markers.clear(); this.ribbons.clear(); this.rig.heightFn = null; this.rig.bounds = null;
    const A = this.atm.uniforms.uActors.value; for (const a of A) a.set(0, -999, 0, 0); this.atm.uniforms.uActorN.value = 0;
  }
}
