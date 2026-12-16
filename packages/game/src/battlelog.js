// Battle log — watches a battle and writes down who did what: damage, kills and control per piece, what reactions were worth, where mana went, who got through.
// It only listens: it never draws from the battle's random numbers and nothing in the battle reads it back, so a watched battle and a replayed one unfold alike.
//
// Credit follows `who`: the piece (or piece of scenery) at work right now. Whoever hands the turn to something — the frame loop, a shot, a patch of fire, a reaction —
// wraps it in as(), and every blow, shove and stun inside is put down to that name.
import { PIECES } from './pieces.js';

/** reactions that keep ticking are one reaction with the one that set them off */
const SAME = { chargedTick: 'charged', burnTick: 'burning' };
/** how long after a shove a fall still counts as its work */
const SHOVE = 6;
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;

/** what makes a moment worth seeing again: `min` events no further than `gap` seconds apart */
const MOMENTS = { chain: { min: 8, gap: 0.5, per: 1 }, streak: { min: 5, gap: 1.1, per: 2 }, fall: { min: 3, gap: 1.6, per: 2.5 } };

export class BattleLog {
  constructor(game) {
    this.g = game; this.who = null; this.rx = null;
    this.kills = 0; this.built = 0; this.reactions = 0; this.ends = { slain: 0, fell: 0, swept: 0, env: 0 };
    this.units = new Map(); this.env = {}; this.react = {}; this.waves = []; this.leaks = []; this.falls = [];
    this.mana = { start: 0, in: {}, build: 0, upgrade: 0, back: 0, lost: 0 }; this.moments = []; this._open = {}; this.final = null;
  }
  // ── credit ──
  /** who answers for `src`: a piece, the name of a piece of scenery, or undefined for things that only pass a blow on */
  creditOf(src) { if (typeof src === 'string') return src; if (!src) return undefined; if (src.env) return src.env; if (src.by !== undefined) return src.by; return src.D && src.D.kind ? src : undefined; }
  /** run fn with everything in it credited to `src` (and to reaction `rx`, when given) */
  as(src, rx, fn) { const w = this.who, r = this.rx, c = this.creditOf(src); if (c !== undefined) this.who = c; if (rx !== undefined) this.rx = rx; try { return fn(); } finally { this.who = w; this.rx = r; } }
  row(who) {
    if (typeof who === 'string' || !who) { const k = who || 'other'; return this.env[k] || (this.env[k] = { dmg: 0, rx: 0, kills: 0, ctrl: 0 }); }
    let u = this.units.get(who.id); if (!u) this.units.set(who.id, (u = { id: who.id, kind: who.kind, level: who.level, spent: 0, x: who.pos.x, z: who.pos.z, dmg: 0, rx: 0, kills: 0, ctrl: 0, end: '' })); return u;
  }
  rxRow(type) { return this.react[type] || (this.react[type] = { n: 0, dmg: 0 }); }
  get wave() { const L = this.waves; return L[L.length - 1] || null; }

  // ── what the battle reports ──
  /** `dealt` hit points were really taken off e. Each belongs to one reaction at most: the one at work, or what amplified the blow ([type, multiplier] pairs, outermost first) */
  hurt(e, dealt, boosts) {
    if (!(dealt > 0)) return; const row = this.row(this.who); row.dmg += dealt; if (this.wave) this.wave.dmg += dealt; e.hurtAt = [e.pos.x, e.pos.z]; e.hurtBy = this.who;
    if (this.rx) { this.rxRow(this.rx).dmg += dealt; row.rx += dealt; return; }
    let rest = dealt; for (const [type, m] of boosts) { if (!(m > 1) || !type) continue; const part = rest * (1 - 1 / m); rest -= part; this.rxRow(type).dmg += part; row.rx += part; }
  }
  reaction(type, x, z) { const k = SAME[type]; if (k) return k; this.reactions++; this.rxRow(type).n++; this.mark('chain', x, z); return type; }
  /** someone moved e against its will */
  shove(e) { if (this.who) { e.shoveBy = this.who; e.shoveT = this.g.time; } }
  /** e is gone: slain (or killed by the landing), fell out of the world, or went under */
  kill(e, how) {
    const g = this.g, off = how !== 'slain', who = off || !this.who ? (e.shoveBy && g.time - e.shoveT < SHOVE ? e.shoveBy : off ? 'terrain' : e.hurtBy) : this.who;
    this.kills++; this.row(who).kills++; if (this.wave) this.wave.kills++; if (off) { this.ends[how]++; this.falls.push([r1(e.pos.x), r1(e.pos.z)]); this.mark('fall', e.pos.x, e.pos.z); } else if (!who || typeof who === 'string') this.ends.env++; else this.ends.slain++;
    this.mark('streak', e.pos.x, e.pos.z); if (e.T.boss) this.moments.push({ type: 'boss', t: g.time, n: 1, score: 40, x: e.pos.x, z: e.pos.z });
  }
  /** seconds of movement taken from e this frame, credited to whoever holds it: a full second while it cannot act, the lost share of its pace while it is slowed */
  control(e, dt) {
    if (e.dead || e.spawnT < 0.6) return; const a = e.aura;
    if (a.frozen) this.row(a.by.frozen).ctrl += dt; else if (e.stunT > 0) this.row(e.stunBy).ctrl += dt; else if (e.airborne && e.shoveBy) this.row(e.shoveBy).ctrl += dt;
    else { if (e.dsT > 0) this.row(e.hinderBy).ctrl += dt * (1 - e.dsK); if (a.g.ice > 0 && a.innate !== 'ice') this.row(a.by.ice).ctrl += dt * 0.25; }
    if ((e.trailT = (e.trailT || 0) - dt) <= 0) { e.trailT = 0.7; (e.trail || (e.trail = [])).push(r1(e.pos.x), r1(e.pos.z)); }
  }
  leak(e) { const w = this.wave; if (w) w.leaks += e.T.dmg; this.leaks.push({ kind: e.kind, wave: this.waves.length, t: r1(this.g.time), dmg: e.T.dmg, hp: r2(e.hp / e.maxHp), trail: e.trail || [], last: e.hurtAt ? e.hurtAt.map(r1) : null }); }
  startWave() { this.waves.push({ t: r1(this.g.time), dur: 0, dmg: 0, kills: 0, leaks: 0 }); }
  endWave() { const w = this.wave; if (w && !w.dur) w.dur = r1(this.g.time - w.t); }
  earn(n, from) { this.mana.in[from] = (this.mana.in[from] || 0) + n; }
  build(p) { this.built++; this.mana.build += p.spent; const u = this.row(p); u.spent = p.spent; }
  upgrade(p, cost) { this.mana.upgrade += cost; const u = this.row(p); u.spent += cost; u.level = p.level; }
  sell(p, back) { this.mana.back += back; this.row(p).end = 'sold'; }
  /** a piece the player paid for is gone without being taken back: broken, or ('used') worn out doing its job */
  lose(p, how = 'lost') { const u = this.units.get(p.id); if (u && u.spent && !u.end) { u.end = how; if (how === 'lost') this.mana.lost += u.spent; } }

  // ── moments ──
  mark(type, x, z) {
    const M = MOMENTS[type], t = this.g.time; let o = this._open[type];
    if (!o || t - o.last > M.gap) { this._close(type); o = this._open[type] = { type, t, last: t, n: 0, x: 0, z: 0 }; }
    o.n++; o.last = t; o.x += x; o.z += z;
  }
  _close(type) { const o = this._open[type], M = MOMENTS[type]; this._open[type] = null; if (o && o.n >= M.min) this.moments.push({ type, t: o.t, n: o.n, score: o.n * M.per, x: o.x / o.n, z: o.z / o.n }); }
  /** the best moments in the order they happened. Close ones are one moment, and a kind that has already been shown counts for less each time */
  highlights(max = 8) {
    for (const k in MOMENTS) this._close(k); const out = [];
    const left = new Set(this.moments), shown = {};
    while (out.length < max && left.size) {
      let best = null, bs = -1; for (const m of left) { const s = m.score / (1 + 0.5 * (shown[m.type] || 0)); if (s > bs) { bs = s; best = m; } }
      left.delete(best); if (out.some((o) => Math.abs(o.t - best.t) < 6)) continue; out.push(best); shown[best.type] = (shown[best.type] || 0) + 1;
    }
    return out.sort((a, b) => a.t - b.t).map((m) => ({ type: m.type, t: r2(m.t), n: m.n, x: r1(m.x), z: r1(m.z) }));
  }
  /** the battle is decided: what it came to is fixed here. The world runs on for a while behind the result, and that no longer counts */
  close() { this.final = { report: this.report(), moments: this.highlights() }; }
  /** plain data: everything the report screen shows, as it stands now */
  report() {
    this.endWave(); const g = this.g, round = (o) => ({ ...o, dmg: Math.round(o.dmg), ...(o.rx !== undefined ? { rx: Math.round(o.rx), ctrl: r1(o.ctrl) } : {}) });
    const map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v)]).filter(([, v]) => v.dmg || v.n || v.kills || v.ctrl));
    return structuredClone({
      level: g.def.id, win: g.phase === 'won', lamp: g.lamp, lampMax: g.lampMax, time: r1(g.time), kills: this.kills, reactions: this.reactions, ends: this.ends, built: this.built,
      units: [...this.units.values()].filter((u) => u.dmg || u.kills || u.ctrl || (u.spent && PIECES[u.kind].turret)).map((u) => ({ ...round(u), x: r1(u.x), z: r1(u.z) })), env: map(this.env), react: map(this.react), waves: this.waves.map(round),
      mana: { ...this.mana, left: Math.round(g.mana) }, leaks: this.leaks, falls: this.falls, pieces: g.pieces.filter((p) => p.alive && !p.temp).map((p) => [p.kind, r1(p.pos.x), r1(p.pos.z)]),
    });
  }
}
