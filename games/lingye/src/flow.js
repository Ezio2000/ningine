// The course of things: a page to begin on, a land to choose, a camp to pitch, a battle to watch, something found, and on. It knows the run (run.js), what is on stage (show/view.js) and the interface
// (ui/ui.js), and is the only one that knows all three.
import * as N from 'ningine';
import { loadCreatures, fetchCreatures } from '@ningine/assets';
import { BALANCE } from './balance.js';
import { KINDS, GIFTS } from './bestiary.js';
import { LANDS } from './lands.js';
import { Run } from './run.js';
import { Hand } from './hand.js';
import { ICON } from './ui/icons.js';
import { tell } from './ui/tale.js';
const { THREE } = N, KEY = 'lingye.run', KEEP = { get() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 3 ? s : null; } catch { return null; } }, set(S) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* (no room: then this run is not kept) */ } }, drop() { try { localStorage.removeItem(KEY); } catch { /* (nothing to drop) */ } } };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

export class Flow {
  constructor(app) { this.app = app; this.ui = app.ui; this.hand = new Hand(this); this.reset(); }
  /** nothing is under way. live: a battle is being fought that counts; telling: one is being told again, and by whom */
  reset() { this.run = null; this.busy = this.live = this.rewatch = false; this.telling = null; this.shown = 0; this.shownAt = -99; }
  get view() { return this.app.view; }
  get S() { return this.run.S; }
  keep() { if (this.S.phase === 'over') KEEP.drop(); else KEEP.set(this.S); }

  // ── the first page ──
  async home() {
    const { app, ui } = this; this.reset(); app.pace(); ui.mode('none'); ui.veil(true); app.ledge.clear(); await app.open('fengqi', 7, ['liaowei', 'paoni', 'pugui', 'leimian', 'purong', 'hewa']); const tall = app.shots.tall, u = (kind, x, z) => ({ id: 'h' + kind, kind, tier: 1, x: tall ? x * 0.62 : x, z: tall ? z * 1.3 : z });
    this.view.setOut([[u('liaowei', 3.4, 1.7), u('paoni', -0.6, 0.1), u('pugui', 5.6, -2.2), u('leimian', -5.2, -0.8), u('purong', 6.6, 2.4), u('hewa', -2.2, -3.2)], []]); for (const f of this.view.figures.values()) { const d = f.unit; f.look = { liaowei: -0.5, paoni: 0.5, pugui: -0.6, leimian: 0.5, purong: -0.5, hewa: 0.2 }[d.kind]; f.mood = { leimian: 'sleep' }[d.kind] || 'idle'; f.yaw = f.look; }
    app.shots.show('home', () => this.stood(), true); app.score('home'); ui.veil(false); ui.mode('home'); const old = KEEP.get(); ui.home([...(old ? [{ text: '接着走', main: true, go: () => this.start(old) }] : []), { text: old ? '重新开始' : '出发', main: !old, go: () => this.start(Run.fresh()) }]);
  }
  start(S) { this.run = new Run(S); this.keep(); this.next(); }
  /** wherever the run stands, on from there */
  next() { const p = this.S.phase; if (p === 'choose') this.choose(); else if (p === 'gift') this.found(); else if (p === 'over') this.over(); else this.arrive(); }

  // ── where to ──
  choose() { const { ui, app } = this; app.ledge.clear(); ui.mode('choose'); ui.state(this.run); app.score('road'); ui.choose(this.S.lands, (i) => { this.run.choose(i); this.keep(); this.arrive(); }); }
  async arrive() {
    const { app, ui, run } = this, S = this.S, L = LANDS[S.land.key]; ui.veil(true); app.quiet(true); await wait(0.45); await app.open(S.land.key, S.land.seed, S.herd.map((u) => u.kind)); ui.mode('none'); run.camp(this.view.country); this.keep(); await loadCreatures([...S.herd, ...S.foes].map((u) => u.kind).concat(S.guests.filter(Boolean))); this.view.setOut([S.herd, S.foes], S.gifts); app.quiet(false); app.score('land'); ui.state(run);
    app.shots.show('camp', undefined, true); app.eng.warm?.(); await wait(0.08); ui.veil(false); this.busy = true; app.shots.arrive(() => { this.busy = false; this.camp(); }); await wait(0.25); ui.land(L.name, L.says); app.sfx('nature', 0.8, 0.6);
  }

  // ── at the camp ──
  camp() { const { app, ui } = this; app.shots.show('camp'); ui.mode('camp'); this.guests(); ui.state(this.run); this.idle(); }
  guests(hop = true) { this.app.ledge.fill(this.S.guests.map((k) => k && { kind: k, price: BALANCE.run.price }), hop); }
  async again() { if (this.busy || !this.run.again()) return; this.busy = true; this.app.sfx('refresh'); this.keep(); this.ui.state(this.run); await loadCreatures(this.S.guests); this.guests(); this.busy = false; }
  sync(hide = null) { this.view.setOut([this.S.herd, this.S.foes], this.S.gifts, hide); this.ui.state(this.run); this.keep(); }
  /** the rest of the creatures are fetched while nobody waits for them (their files; they are opened when they come) */
  idle() { if (!this.fetching) this.fetching = fetchCreatures(KINDS); }

  // ── hands (hand.js) ──
  down(p) { this.app.ui.facts(null); if (this.busy) return; if (this.app.ui.root.dataset.mode === 'gift') { const it = this.app.ledge.at(p.x, p.y); if (it) this.app.ledge.touch(it); return; } this.hand.down(p); }
  move(p, dx, dy) { if (this.app.ui.root.dataset.mode === 'fight') { if (p.moved > 8) this.app.shots.pull(dx, dy); return; } if (!this.hand.move(p) && this.app.ui.root.dataset.mode === 'camp' && p.moved > 8) this.app.shots.slide(dx, true); }
  up(p) { this.hand.up(p); }
  tap(p) { if (this.app.ui.root.dataset.mode === 'gift') { const it = this.app.ledge.at(p.x, p.y); if (it) this.pickUp(it); return; } this.hand.tap(p); }

  // ── the battle ──
  fight() {
    if (this.busy) return; this.hand.cancel(); const { app, ui, run } = this; if (!run.field.length) return; this.busy = true; app.sfx('start'); ui.facts(null); app.ledge.clear(); const setup = (this.setup = run.setup()); this.keep(); ui.mode('fight'); app.shots.show('fight', () => this.crowd()); app.score('fight'); this.shown = 0; this.shownAt = -99; this.live = true;
    this.view.begin(setup, this.S.herd.filter((u) => u.rest)); app.pace(); this.busy = false;
  }
  /** what the camera has to have in the picture: whoever still stands, and their heads */
  crowd() { const L = this.pts || (this.pts = []); L.length = 0; const B = this.view.battle; if (!B) return this.app.shots.field; for (const a of B.beasts) if (a.alive) { const p = a.pos, y = Math.max(-1, Math.min(4, p.y)); const w = a.radius + 0.5; L.push(new THREE.Vector3(p.x - w, y, p.z + w), new THREE.Vector3(p.x + w, y + a.height * 1.2, p.z)); } return L.length ? L : this.app.shots.field; }
  /** the same, when nobody fights */
  stood() { const L = []; for (const f of this.view.figures.values()) L.push(f.pos.clone(), f.pos.clone().setY(f.pos.y + f.c.tall)); return L.length ? L : this.app.shots.field; }
  heard(what, d) {
    if (!this.live || what !== 'event' || d.n < 3) return; const now = this.view.battle ? this.view.battle.time : 0; if (d.n >= this.shown || now - this.shownAt > 3.2) { this.shown = d.n; this.shownAt = now; this.ui.chain(this.view.battle.chain.path(d)); }
  }
  async ended(d) {
    if (!this.live) return; this.live = false; const { app, run } = this, B = this.view.battle; app.score('hush'); app.sfx(d.won ? 'field_won' : 'field_lost'); await wait(1.5); if (!this.view || this.view.battle !== B || this.run !== run) return; const keeps = {}; for (const a of B.beasts) if (!a.side) keeps[a.unit.id] = a.keeps; const tale = tell(B.chain.path()); this.tale = { n: B.chain.best ? B.chain.best.n : 0, words: tale }; run.done(d, keeps, { n: this.tale.n, words: tale.map(({ text, ink, n }) => ({ text, ink, n })) }); this.keep(); this.outcome(d.won);
  }
  outcome(won) { const { ui, app } = this; this.won = won; ui.mode('end'); app.shots.show('end', () => this.crowd()); ui.state(this.run); app.score('land'); ui.end({ word: won ? '赢了' : '输了', sub: won ? '' : `还剩 ${this.S.leaves} 片叶子`, tale: this.tale.n >= 3 ? this.tale.words : null, acts: [...(this.tale.n >= 3 ? [{ icon: ICON.eye, text: '再看一遍', go: () => this.watch() }] : []), { icon: ICON.go, text: '往前走', main: true, go: () => this.leave() }] }); }
  leave() { if (this.busy) return; this.view.clearBattle(); this.next(); }
  /** the longest story of it, told again where it happened: the same battle, run to where it begins, and the camera goes where the story goes */
  async watch() {
    const { app, ui } = this, W = this.tale.words; ui.mode('fight'); this.rewatch = true; app.score('fight'); this.view.clearBattle(); this.view.setOut([this.setup.herds[0], this.setup.herds[1]], []); const B = this.view.begin(this.setup, []); this.view.quiet(true); const from = Math.max(0, W[0].t - 1.4); while (B.time < from && !B.ended) B.step(); this.view.quiet(false); this.view.catchUp(); let i = 0; const spot = () => { const w = W[i], L = [new THREE.Vector3(w.x, 0, w.z)]; for (const a of B.beasts) if (a.alive && (a.unit.id === w.who || Math.hypot(a.pos.x - w.x, a.pos.z - w.z) < 3.4)) L.push(new THREE.Vector3(a.pos.x, a.pos.y + a.height, a.pos.z), a.pos.clone()); return L; };
    app.shots.show('close', spot); app.shots.aim(0, true); app.rig.snap(); ui.chain(W, 0); this.telling = (dt) => { while (i < W.length - 1 && B.time >= W[i + 1].t - 0.55) { i++; ui.chain(W, i); } const next = W[i + 1], gap = next ? next.t - B.time : 0; app.eng.timeScale = N.damp(app.eng.timeScale, gap > 2.2 ? 3.2 : 0.62, 5, dt); if (!next && B.time > W[i].t + 2.2) { this.telling = null; this.rewatch = false; app.pace(); this.outcome(this.won); } };
  }

  // ── something found ──
  found() { const { app, ui } = this; if (!this.view || this.view.def.key !== this.S.land.key) { this.arriveQuiet().then(() => this.found()); return; } this.view.clearBattle(); this.view.setOut([this.S.herd, []], this.S.gifts); app.shots.show('camp'); ui.mode('gift'); ui.state(this.run); app.ledge.fill(this.S.offer.map((k) => ({ kind: k, says: GIFTS[k].says }))); app.score('land'); }
  async arriveQuiet() { const S = this.S; this.ui.veil(true); await this.app.open(S.land.key, S.land.seed, S.herd.map((u) => u.kind)); this.app.shots.show('camp', undefined, true); this.ui.veil(false); }
  pickUp(it) { if (this.busy) return; this.busy = true; this.app.sfx('fruit'); this.app.ledge.give(it); setTimeout(() => { this.busy = false; if (!this.run) return; this.run.pick(it.i); this.keep(); this.next(); }, 420); }

  // ── the end of it ──
  over() { const { app, ui } = this, S = this.S, home = !!S.home; KEEP.drop(); app.ledge.clear(); if (this.view) { this.view.clearBattle(); this.view.setOut([S.herd.map((u, i) => ({ ...u, rest: false, ...this.row(i, S.herd.length) })), []]); for (const f of this.view.figures.values()) { f.mood = home ? 'cheer' : 'idle'; f.look = 0; } } app.shots.show('end', () => this.stood()); app.score(home ? 'won' : 'home'); ui.mode('end'); ui.end({ word: home ? '到天上了' : '叶子落完了', sub: `走过 ${S.won.length} 站，赢了 ${S.won.filter(Boolean).length} 场`, tale: S.tale ? S.tale.words : null, acts: [{ icon: ICON.again, text: '再走一趟', main: true, go: () => this.home() }] }); }
  /** where the i-th of n stands when they all stand in rows before whoever looks */
  row(i, n) { const w = this.app.shots.tall ? 4 : 6, k = Math.min(w, n - Math.floor(i / w) * w); return { x: ((i % w) - (k - 1) / 2) * 2.1, z: 2.6 - Math.floor(i / w) * 2.2 }; }
  update(dt) { if (this.view) this.hand.update(dt); if (this.telling) this.telling(this.app.eng.paused ? 0 : dt); if (this.live && this.shown && this.view.battle && this.view.battle.time - this.shownAt > 5) { this.ui.chain(null); this.shown = 0; } }   // (a story that goes no further is let go of)
}
