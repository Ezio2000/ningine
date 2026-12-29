// A run: eight stops, a herd that goes from one to the next, and what it has been through. This is the whole of it — who is there, where they stand, what is offered, what it comes to — as one plain
// object (`S`) that can be put away and taken up again, and the few things that may be done to it. It draws nothing and knows no battle: it says how one is set up, and is told how it ended.
//
// There are no levels, no interest, no sets. Three of a kind become one large one; what a creature has lived through stays with it.
import { RNG, clamp } from 'ningine';
import { Living } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { BEASTS, KINDS, GIFTS } from './bestiary.js';
import { HIDE, NATURES, ELS } from './matter.js';
import { LANDS, ORDER } from './lands.js';
const R = B.run, F = B.field, W2 = F.w / 2, D2 = F.d / 2;
const size = (u) => (BEASTS[u.kind].size || B.size) * B.tiers[(u.tier || 1) - 1].size, wide = (u) => BEASTS[u.kind].r * (BEASTS[u.kind].giant ? 1 : size(u));
/** the strip beside one's own half where those lie who sit this one out */
export const REST = { x: -W2 - 1.7, z: (i) => -D2 + 0.9 + ((i % R.bench) + 0.5) * ((F.d - 1.8) / R.bench) };

export class Run {
  constructor(S = null) { this.S = S || Run.fresh(); }
  static fresh(seed = (Date.now() % 1e9) | 0) { const r = new Run({ v: 2, seed, rolls: 0, ids: 1, stop: 0, leaves: R.leaves, fruit: 0, phase: 'choose', herd: [], gifts: [], guests: [], lands: [], land: null, foes: [], offer: [], won: [], tale: null, fight: 0 }); r.offer(); return r.S; }
  /** dice for one purpose: the same run rolls the same */
  dice() { return new RNG(this.S.seed * 131 + ++this.S.rolls * 7919); }
  id() { return 'u' + this.S.ids++; }
  get stop() { return this.S.stop; }
  get last() { return this.S.stop >= R.stops - 1; }
  get giant() { const i = R.giants.indexOf(this.S.stop); return i < 0 ? null : i ? 'shenlong' : 'fushan'; }
  get room() { return R.room[this.S.stop]; }
  get field() { return this.S.herd.filter((u) => !u.rest); }
  get resting() { return this.S.herd.filter((u) => u.rest); }

  // ── choosing a land ──
  /** which lands lie ahead: two or three, and none twice running. The last one is up in the sky */
  offer() { const S = this.S, r = this.dice(); if (this.last) S.lands = [{ key: 'tianque', seed: r.int(1, 9e4) }]; else { const all = ORDER.filter((k) => !S.land || k !== S.land.key), seen = S.seen || [], pool = r.shuffle([...all]).sort((a, b) => seen.filter((k) => k === a).length - seen.filter((k) => k === b).length); S.lands = pool.slice(0, R.choices).map((key) => ({ key, seed: r.int(1, 9e4) })); } S.phase = 'choose'; }
  choose(i) { const S = this.S; S.land = S.lands[i]; S.seen = [...(S.seen || []), S.land.key]; S.fruit += R.fruit[S.stop]; S.phase = 'land'; return S.land; }
  /** one has arrived. fits(x, z, r): can somebody that wide stand there? — asked of the land once it is there */
  camp(fits) {
    const S = this.S, r = this.dice(), L = LANDS[S.land.key]; this.fits = fits; if (S.phase === 'camp') return; S.foes = []; const g = this.giant, n = R.foes[S.stop];
    for (let i = 0; i < n; i++) { const big = g && i === 0, kind = big ? g : r.next() < 0.72 ? r.pick(L.folk) : r.pick(KINDS), tier = big ? 1 : r.next() < R.bigger[S.stop] ? (S.stop > 4 && r.next() < 0.22 ? 3 : 2) : 1, u = { id: this.id(), kind, tier, might: R.might[S.stop] * (big ? 1 : 1) }; if (!big && !BEASTS[kind].el && ELS.includes(L.native[0]) && r.next() < 0.18 + S.stop * 0.07) u.nature = r.pick(L.native); this.put(u, S.foes, r, big ? [6, 0] : null); if (u.x !== undefined) S.foes.push(u); }
    for (const u of S.herd) if (!u.rest && !this.free(u, u.x, u.z)) { const p = this.near(u, u.x, u.z); if (p) [u.x, u.z] = p; else this.lay(u); } for (const q of S.gifts) if (!this.free(q, q.x, q.z)) { const p = this.near(q, q.x, q.z); if (p) [q.x, q.z] = p; } this.call(); S.phase = 'camp';
  }
  /** somewhere on the far half with nobody in the way */
  put(u, others, r, at) { for (let k = 0; k < 90; k++) { const x = at ? at[0] + r.range(-1, 1) * k * 0.05 : r.range(2.6, W2 - F.edge - 0.4), z = at ? at[1] + r.range(-1, 1) * k * 0.05 : r.range(-D2 + F.edge, D2 - F.edge), w = wide(u); if (!this.fits(x, z, Math.min(w, 1))) continue; if (others.some((o) => Math.hypot(o.x - x, o.z - z) < (wide(o) + w) * (k < 60 ? 1.25 : 0.9))) continue; u.x = x; u.z = z; return; } }
  /** may it stand there: on one's own half, on something, with nobody else there (it aside) */
  free(u, x, z) { if (x > -0.8 || x < -W2 + F.edge * 0.6 || Math.abs(z) > D2 - F.edge * 0.6) return false; const w = u.kind in GIFTS ? 0.8 : wide(u); if (!this.fits(x, z, Math.min(w, 0.9))) return false; for (const o of [...this.field, ...this.S.gifts]) if (o !== u && o.id !== u.id && Math.hypot(o.x - x, o.z - z) < ((o.kind in GIFTS ? 0.8 : wide(o)) + w) * 0.82) return false; return true; }
  /** the nearest place where it may */
  near(u, x, z) { x = clamp(x, -W2 + 1, -1); z = clamp(z, -D2 + 1, D2 - 1); for (let r = 0; r < 16; r += 0.55) for (let k = 0, n = r ? Math.ceil(r * 6) : 1; k < n; k++) { const a = (k / n) * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.free(u, X, Z)) return [X, Z]; } return null; }

  // ── at the camp ──
  /** whoever has come by to have a look */
  call() { const S = this.S, r = this.dice(), L = LANDS[S.land.key], mine = S.herd.map((u) => u.kind); S.guests = Array.from({ length: R.guests }, () => { const q = r.next(); return q < 0.42 ? r.pick(L.folk) : q < 0.62 && mine.length ? r.pick(mine) : r.pick(KINDS); }); }
  again() { const S = this.S; if (S.fruit < R.again) return false; S.fruit -= R.again; this.call(); return true; }
  /** somebody comes along: guest i, set down at (x, z), or left to lie down where there is room → {unit, grown: what became of three} or why not */
  take(i, x, z) {
    const S = this.S, kind = S.guests[i]; if (!kind) return null; if (S.fruit < R.price) return { no: 'fruit' }; const u = { id: this.id(), kind, tier: 1 }, twin = S.herd.filter((o) => o.kind === kind && o.tier === 1).length >= 2; if (this.field.length < this.room && x !== undefined && x > REST.x + 1.2) { const p = this.free(u, x, z) ? [x, z] : this.near(u, x, z); if (p) [u.x, u.z] = p; else this.lay(u); } else this.lay(u); if (u.x === undefined && !twin) return { no: 'room' };
    if (u.x === undefined) { u.rest = true; u.x = REST.x; u.z = 0; } S.fruit -= R.price; S.guests[i] = null; S.herd.push(u); return { unit: u, grown: this.grow(u) };
  }
  /** it lies down beside the field, if there is a place */
  lay(u) { for (let i = 0; i < R.bench; i++) { const z = REST.z(i); if (this.S.herd.some((o) => o !== u && o.rest && Math.abs(o.z - z) < 0.4)) continue; u.rest = true; u.x = REST.x; u.z = z; return true; } return false; }
  /** one of one's own goes to another place, or lies down, or gets up → did it? */
  move(id, x, z) {
    const S = this.S, u = S.herd.find((o) => o.id === id) || S.gifts.find((o) => o.id === id); if (!u) return false; if (u.kind in GIFTS) { const p = this.free(u, x, z) ? [x, z] : this.near(u, x, z); if (p) [u.x, u.z] = p; return true; }
    if (x < REST.x + 1.2) { if (u.rest) return false; return this.lay(u); } if (u.rest && this.field.length >= this.room) { const o = this.field.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (!o || Math.hypot(o.x - x, o.z - z) > 2.4) return false; const [ox, oz] = [o.x, o.z]; [o.x, o.z, o.rest] = [u.x, u.z, true]; [u.x, u.z] = [ox, oz]; delete u.rest; return true; }   // (nobody else fits in: it changes places with whoever stands there)
    const was = u.rest; delete u.rest; const p = this.free(u, x, z) ? [x, z] : this.near(u, x, z); if (!p) { if (was) u.rest = true; return false; } [u.x, u.z] = p; return true;
  }
  worth(u) { return R.back * 3 ** (u.tier - 1); }
  /** it goes its own way again, and leaves a little something */
  part(id) { const S = this.S, i = S.herd.findIndex((o) => o.id === id); if (i < 0) return 0; const u = S.herd[i], n = this.worth(u); S.herd.splice(i, 1); S.fruit += n; return n; }
  /** three of a kind, and of a size: they are one, and larger; what the three have kept is poured together → {into, of: [ids]} */
  grow(u) {
    const S = this.S, same = S.herd.filter((o) => o.kind === u.kind && o.tier === u.tier); if (same.length < 3 || u.tier >= B.tiers.length) return null; const of = same.slice(0, 3).sort((a, b) => (a.rest ? 1 : 0) - (b.rest ? 1 : 0)), [a, ...rest] = of, k = pour(a.kind, of); S.herd = S.herd.filter((o) => !rest.includes(o)); const was = a.id; Object.assign(a, { id: this.id(), tier: a.tier + 1, nature: k.nature, kept: k.kept });
    if (!a.rest && !this.free(a, a.x, a.z)) { const p = this.near(a, a.x, a.z); if (p) [a.x, a.z] = p; } const more = this.grow(a); return { into: more ? more.into : a, of: [was, ...rest.map((o) => o.id), ...(more ? more.of : [])] };
  }

  // ── the battle ──
  /** how it is set up: the same every time it is asked */
  setup() { const S = this.S; if (!S.fight) S.fight = this.dice().int(1, 1e6); const copy = (u) => ({ ...u, kept: u.kept ? { ...u.kept } : undefined }); return { land: S.land, seed: S.fight, herds: [this.field.map(copy), S.foes.map(copy)], gifts: S.gifts.map(copy) }; }
  /** it is over. ended: Battle.ended; keeps: {unit id: {nature, kept}} — what it has made of one's own; tale: its longest story, told */
  done(ended, keeps, tale) {
    const S = this.S; for (const u of S.herd) { const k = keeps[u.id]; if (k) { u.nature = k.nature; u.kept = k.kept; } } S.won.push(ended.won); if (tale && (!S.tale || tale.n > S.tale.n)) S.tale = { ...tale, stop: S.stop, land: S.land.key }; S.fight = 0; S.foes = []; S.guests = [];
    if (!ended.won && --S.leaves <= 0) { S.phase = 'over'; return; } if (ended.won) { if (this.last) { S.phase = 'over'; S.home = true; return; } const r = this.dice(); S.offer = r.shuffle(Object.keys(GIFTS)).slice(0, R.gifts); S.phase = 'gift'; } else if (this.last) { S.fruit += Math.round(R.fruit[S.stop] / 2); this.offer(); } else this.on();   // (the last one has to be won: one tries again as long as there are leaves)
  }
  /** one of the things that lay there comes along */
  pick(i) { const S = this.S, kind = S.offer[i]; if (kind) S.gifts.push({ id: this.id(), kind, x: -2.6 - (S.gifts.length % 3) * 2, z: ((S.gifts.length * 2.7) % 9) - 4.5 }); S.offer = []; this.on(); }
  on() { this.S.stop++; this.offer(); }
}

const STILL = { time: 0, exchange: { sourceOf: () => null }, aftermath: { react() {}, shed() {} } };
/** what several of a kind have kept, poured into one: it meets there as it would anywhere → {nature, kept} */
export function pour(kind, units) {
  const S = BEASTS[kind], own = (u) => (u.nature !== undefined ? u.nature : S.el), [a, ...rest] = units, one = new Living(STILL, { matter: HIDE[S.hide], nature: own(a), hp: 1, pain: B.pain, natures: NATURES, kept: a.kept }); one.hollow = () => {};
  for (const u of rest) { if (own(u)) one.vessel.soak(own(u), B.nature.at); for (const el in u.kept || {}) one.vessel.soak(el, u.kept[el]); } return one.keeps;
}
