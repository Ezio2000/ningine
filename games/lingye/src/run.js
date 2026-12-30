// A run: eight stops, a herd that goes from one to the next, and what it has been through. This is the whole of it — who is there, where they stand, what is offered, what it comes to — as one plain
// object (`S`) that can be put away and taken up again, and the few things that may be done to it. It draws nothing and knows no battle: it says how one is set up, and is told how it ended.
//
// There are no levels, no interest, no sets. Three of a kind become one large one; what a creature has lived through stays with it.
import { RNG } from 'ningine';
import { Living } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { BEASTS, KINDS, GIFTS } from './bestiary.js';
import { HIDE, NATURES, ELS } from './matter.js';
import { LANDS, ORDER } from './lands.js';
import { wide } from './country.js';
const R = B.run;
/** somebody, or something, has its place: somewhere on the ground {x, z}, or one of the nests before it {nest, x, z}, and then it sits this one out */
const put = (u, p) => { u.x = p.x; u.z = p.z; if (p.nest !== undefined && p.nest !== null) { u.nest = p.nest; u.rest = true; } else { delete u.nest; delete u.rest; } return u; };
const spot = (u) => ({ x: u.x, z: u.z, nest: u.nest });

export class Run {
  constructor(S = null) { this.S = S || Run.fresh(); }
  static fresh(seed = (Date.now() % 1e9) | 0) { const r = new Run({ v: 3, seed, rolls: 0, ids: 1, stop: 0, leaves: R.leaves, fruit: 0, phase: 'choose', herd: [], gifts: [], guests: [], lands: [], land: null, foes: [], offer: [], won: [], tale: null, fight: 0 }); r.offer(); return r.S; }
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
  /** one has arrived: whoever lives here is where it likes to be, and those who are passing by come to have a look. country: the land as somewhere to be (country.js) */
  camp(country) {
    const S = this.S, r = this.dice(), L = LANDS[S.land.key]; this.country = country; if (S.phase === 'camp') return; S.foes = []; const g = this.giant, n = R.foes[S.stop];
    for (let i = 0; i < n; i++) { const big = g && i === 0, kind = big ? g : r.next() < 0.72 ? r.pick(L.folk) : r.pick(KINDS), tier = big ? 1 : r.next() < R.bigger[S.stop] ? (S.stop > 4 && r.next() < 0.22 ? 3 : 2) : 1, u = { id: this.id(), kind, tier, might: R.might[S.stop] }; if (!big && !BEASTS[kind].el && ELS.includes(L.native[0]) && r.next() < 0.18 + S.stop * 0.07) u.nature = r.pick(L.native); const p = country.haunt(u, 1, this.stands(S.foes), r); if (p) S.foes.push(put(u, p)); }
    const was = [...S.herd, ...S.gifts]; for (const u of was) { u.out = true; } for (const u of was) { delete u.out; put(u, u.rest ? country.nests[u.nest] || this.nest(0) : this.beside(u.x, u.z, u) || this.nest(u.x) || spot(u)); } this.call(); S.phase = 'camp';   // (one's own stand as they stood, as near to it as this country lets them)
  }
  /** of a list: where they are, and how wide */
  stands(list, but = null) { return list.filter((o) => o !== but && !o.out && !o.rest).map((o) => ({ x: o.x, z: o.z, r: wide(o), u: o })); }
  /** all that stands on one's own half already (things of the land's own as well) */
  others(but = null) { return [...this.country.things, ...this.stands([...this.S.herd, ...this.S.gifts], but)]; }
  /** the place nearest to (x, z) on one's own half that has room for it. last: where it was meant to stand a moment ago */
  beside(x, z, u, last = null) { return this.country.near(x, z, wide(u), { others: this.others(u), zone: this.country.zones[0], far: 6, gap: 0.94, last }); }
  /** if nobody says where: wherever it likes to be */
  vacant(u) { return this.country.haunt(u, 0, this.stands([...this.S.herd, ...this.S.gifts], u), this.dice()); }
  /** who lies in that nest (null: nobody) */
  nested(i) { return this.S.herd.find((u) => u.nest === i) || null; }
  /** an empty nest: nearest to x (null: there is none) */
  nest(x = -99) { let best = null; for (const q of this.country.nests) if (!this.nested(q.nest) && (!best || Math.abs(q.x - x) < Math.abs(best.x - x))) best = q; return best; }

  // ── at the camp ──
  /** whoever has come by to have a look */
  call() { const S = this.S, r = this.dice(), L = LANDS[S.land.key], mine = S.herd.map((u) => u.kind); S.guests = Array.from({ length: R.guests }, () => { const q = r.next(); return q < 0.42 ? r.pick(L.folk) : q < 0.62 && mine.length ? r.pick(mine) : r.pick(KINDS); }); }
  again() { const S = this.S; if (S.fruit < R.again) return false; S.fruit -= R.again; this.call(); return true; }
  /**
   * Somebody comes along: guest i. to: where one let go of it — {x, z}, a nest {nest}, or somebody {with: id}, who then makes room; null: where it likes to be → {unit, moved: who made room, grown: what became of
   * three}, or why not. There may only be so many on the field: one more lies in a nest
   */
  take(i, to = null) {
    const S = this.S, kind = S.guests[i]; if (!kind) return null; if (S.fruit < R.price) return { no: 'fruit' }; const u = { id: this.id(), kind, tier: 1 }, full = this.field.length >= this.room, third = S.herd.filter((o) => o.kind === kind && o.tier === 1).length >= 2; let p = null, moved = null;
    const was = to && to.with ? this.find(to.with) : to && to.nest !== undefined ? this.nested(to.nest) : null; if (was) { const at = spot(was), q = was.kind in GIFTS ? this.beside(at.x + 1, at.z, was) : (!was.rest && !full && this.beside(at.x + 1, at.z, was)) || this.nest(at.x); if (q) { put(was, q); moved = was; p = at; } } else if (to && to.nest !== undefined) p = this.country.nests[to.nest]; else if (to && !full) p = this.beside(to.x, to.z, u);
    if (p && p.nest === undefined && this.field.length >= this.room) p = null; if (!p) p = (!full && this.vacant(u)) || this.nest(to ? to.x : 0); if (!p && !third) return { no: 'room' };
    put(u, p || spot(S.herd.find((o) => o.kind === kind && o.tier === 1))); S.fruit -= R.price; S.guests[i] = null; S.herd.push(u); return { unit: u, moved, grown: this.grow(u) };
  }
  find(id) { return this.S.herd.find((o) => o.id === id) || this.S.gifts.find((o) => o.id === id) || null; }
  /** one of one's own goes elsewhere (to: as for take); whoever is there comes to where it was → {moved: that one}, {no: why not}, or null: nothing has changed */
  move(id, to) {
    const u = this.find(id); if (!u || !to) return null; const gift = u.kind in GIFTS, o = to.with ? this.find(to.with) : to.nest !== undefined ? this.nested(to.nest) : null; if (o === u || (gift && to.nest !== undefined)) return null;
    if (o) { const a = spot(u), b = spot(o); if ((o.kind in GIFTS && a.nest !== undefined) || (gift && b.nest !== undefined)) return null; put(u, b); put(o, a); return { moved: o }; }
    if (to.nest !== undefined) { put(u, this.country.nests[to.nest]); return { moved: null }; } if (u.rest && this.field.length >= this.room) return { no: 'room' }; const p = this.beside(to.x, to.z, u); if (!p) return null; put(u, p); return { moved: null };
  }
  worth(u) { return R.back * 3 ** (u.tier - 1); }
  /** it goes its own way again, and leaves a little something */
  part(id) { const S = this.S, i = S.herd.findIndex((o) => o.id === id); if (i < 0) return 0; const u = S.herd[i], n = this.worth(u); S.herd.splice(i, 1); S.fruit += n; return n; }
  /** three of a kind, and of a size: they are one, and larger; what the three have kept is poured together → {into, of: [ids]} */
  grow(u) {
    const S = this.S, same = S.herd.filter((o) => o.kind === u.kind && o.tier === u.tier); if (same.length < 3 || u.tier >= B.tiers.length) return null; const of = same.slice(0, 3).sort((a, b) => (a.rest ? 1 : 0) - (b.rest ? 1 : 0)), [a, ...rest] = of, k = pour(a.kind, of); S.herd = S.herd.filter((o) => !rest.includes(o)); const was = a.id; Object.assign(a, { id: this.id(), tier: a.tier + 1, nature: k.nature, kept: k.kept });
    const more = this.grow(a); return { into: more ? more.into : a, of: [was, ...rest.map((o) => o.id), ...(more ? more.of : [])] };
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
  pick(i) { const S = this.S, kind = S.offer[i]; if (kind) { const u = { id: this.id(), kind }; S.gifts.push(put(u, (this.country && this.vacant(u)) || { x: 0, z: B.field.mine[0] + 1 })); } S.offer = []; this.on(); }
  on() { this.S.stop++; this.offer(); }
}

const STILL = { time: 0, exchange: { sourceOf: () => null }, aftermath: { react() {}, shed() {} } };
/** what several of a kind have kept, poured into one: it meets there as it would anywhere → {nature, kept} */
export function pour(kind, units) {
  const S = BEASTS[kind], own = (u) => (u.nature !== undefined ? u.nature : S.el), [a, ...rest] = units, one = new Living(STILL, { matter: HIDE[S.hide], nature: own(a), hp: 1, pain: B.pain, natures: NATURES, kept: a.kept }); one.hollow = () => {};
  for (const u of rest) { if (own(u)) one.vessel.soak(own(u), B.nature.at); for (const el in u.kept || {}) one.vessel.soak(el, u.kept[el]); } return one.keeps;
}
