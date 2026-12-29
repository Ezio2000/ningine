// Habits — the one thing each creature does. A habit says how it is done and never what with: the sweep is a sweep whoever sweeps, and what comes off it is of whatever element the sweeper is just
// then (Battle.gush: of none, and it is only a blow). So two dozen habits and seven elements are not a hundred and seventy things to write; and nothing here asks whose anybody is — but for whom
// it is meant (aim), which is where it is pointed, not whom it hits.
//
//   aim(W, a) → whom or what it means (left out: the nearest of the others) · before / during(W, a, act, was, u): while it gathers itself / while it lasts (u: 0…1 of the whole, 0.5 as it strikes)
//   do(W, a, aim, d, m): it strikes. d: its numbers (balance.js: DEEDS), m: how much more of everything a big one does
import { THREE, clamp } from 'ningine';
import { shove } from '@ningine/gameplay';
import { DEEDS } from './balance.js';
import { Shot, Bubble, Whirl, Thread, Bamboo, Pillar, Rock } from './things.js';


const head = (a, aim) => { if (!aim) return [Math.sin(a.yaw), Math.cos(a.yaw), 6]; const p = aim.pos, dx = p.x - a.pos.x, dz = p.z - a.pos.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l]; };
/** has the k-th of n moments between u0 and u1 gone by in this step? → how many have */
const beats = (was, u, n, u0 = 0.46, u1 = 0.92) => { const c = (v) => clamp(Math.floor(((v - u0) / (u1 - u0)) * n + 1), 0, n); return c(u) - c(was); };
/** it goes its way and runs into people: once each. hit(b, dx, dz) */
const ram = (W, a, wide, hit) => { const met = a.met || (a.met = new Set()); W.round(a.pos.x, a.mid, a.pos.z, a.radius + wide, (b, d, dx, dz) => { if (b === a || met.has(b)) return; met.add(b); const l = Math.hypot(dx, dz) || 1; hit(b, dx / l, dz / l); }); for (const t of W.fixtures) if (!t.gone && !met.has(t) && Math.hypot(t.pos.x - a.pos.x, t.pos.z - a.pos.z) < t.reach + a.radius + wide * 0.5) { met.add(t); hit(t, 0, 0); } };
const lineUp = (W, a, from, d, legs) => { const out = [], P = new THREE.Vector3().copy(a.pos); let left = W.beasts.filter((b) => b.alive && b !== a); if (from) { out.push(from); left = left.filter((b) => b !== from); P.copy(from.pos); } while (out.length < legs) { const b = W.nearest(left, P.x, P.z, { most: d.reach }); if (!b) break; out.push(b); left = left.filter((q) => q !== b); P.copy(b.pos); } return out; };

export const HABITS = {
  sweep: {
    do(W, a, aim, d, m) { const [ux, uz] = head(a, aim), dir = Math.atan2(ux, uz), r = d.r * Math.sqrt(m) + a.radius * 0.5, o = { but: a, by: a, dir, half: d.half }; W.strike(a.pos.x, a.mid, a.pos.z, r, d.force * m, o); W.push(a.pos.x, a.pos.y, a.pos.z, r, d.out, d.up, { but: a, dir2: dir, half: d.half }); for (const k of [-1, -0.5, 0, 0.5, 1]) { const q = dir + k * d.half * 0.85; W.gush(a, a.pos.x + Math.sin(q) * r * 0.72, a.pos.y + 0.3, a.pos.z + Math.cos(q) * r * 0.72, 1.15, d.units * m); } },
  },
  charge: {
    do(W, a, aim, d, m) { const [ux, uz, l] = head(a, aim); let left = Math.min(d.far, l + 3), mark = 0; a.met = new Set(); W.tell('rush', { a });
      a.go(ux, uz, d.pace, (dt) => { left -= a.speed * dt; mark -= a.speed * dt; if (mark <= 0) { mark = 0.9; W.gush(a, a.pos.x, a.pos.y + 0.2, a.pos.z, 1.0, d.units * m); } ram(W, a, 0.35, (b, x, z) => W.chain.in(a.cause, () => { (b.struck ? b.struck(d.force * m, a) : b.strike(d.force * m, { by: a })); if (b.vel) shove(b, (ux + x * 0.6) * d.out, d.up, (uz + z * 0.6) * d.out); W.gush(a, b.pos.x, b.pos.y + 0.4, b.pos.z, 1.0, d.units * m); W.tell('knock', { x: b.pos.x, y: a.mid, z: b.pos.z, k: 1.2 }); })); return left > 0 && a.alive && !a.held && !a.airborne && a.speed > 1; }); },
  },
  bubble: { do(W, a, aim, d, m) { const [ux, uz] = head(a, aim); new Bubble(W, a, ux, uz, d, m); } },
  shower: {
    during(W, a, A, was, u) { const d = A.d; for (let n = beats(was, u, Math.round(d.drops * Math.sqrt(a.more))); n > 0; n--) { const q = W.rng.next() * 6.283, r = Math.sqrt(W.rng.next()) * d.r; W.gush(a, a.pos.x + Math.cos(q) * r, a.foot + 0.2, a.pos.z + Math.sin(q) * r, 1.3, d.units); } },
  },
  pulse: {
    do(W, a, aim, d, m) { const r = d.r * Math.sqrt(m), full = 1 + d.store * a.vessel.inside(a.nature || 'volt'); W.gush(a, a.pos.x, a.pos.y + 0.3, a.pos.z, r, d.units * m * full, { even: true, skip: (n) => n === a }); W.strike(a.pos.x, a.mid, a.pos.z, r * 0.7, d.force * m, { but: a, by: a }); W.push(a.pos.x, a.pos.y, a.pos.z, r, d.out, 0.5, { but: a }); W.tell('pulse', { a, r }); },
  },
  dart: {
    do(W, a, aim, d, m) {
      const line = lineUp(W, a, aim, d, d.legs + (m > 1.3 ? 1 : 0)); let i = 0, t = 0; const next = () => { const b = line[i]; if (!b) return false; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1; a.from = [a.pos.x, a.mid, a.pos.z]; a.run.x = dx / l; a.run.z = dz / l; t = (l + b.radius + a.radius + 0.5) / d.pace; a.yaw = Math.atan2(dx, dz); return true; };
      a.go(0, 1, d.pace, (dt) => { t -= dt; const b = line[i]; if (b && b.alive && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < a.radius + b.radius + 0.5) { i++; W.chain.in(a.cause, () => { b.strike(d.force * m, { by: a }); if (a.nature) { a.source.give(b, a.nature, d.units * m, a); W.gush(a, b.pos.x, b.pos.y + 0.2, b.pos.z, 1.1, d.units * 0.6 * m); } W.tell('streak', { a, from: a.from, to: [b.pos.x, b.mid, b.pos.z], el: a.nature }); }); return next(); } if (t <= 0) { W.tell('streak', { a, from: a.from, to: [a.pos.x, a.mid, a.pos.z], el: a.nature }); i++; return next(); } return a.alive && !a.held && !a.airborne; }); if (!next()) a.drive = null;
    },
  },
  frost: {
    during(W, a, A, was, u) { const d = A.d, [ux, uz] = head(a, A.aim && A.aim.alive ? A.aim : null), n = d.puffs; for (let k = beats(was, u, n, 0.48, 0.86); k > 0; k--) { const i = A.n++, far = 1.2 + ((i + 1) / n) * (d.far - 1.2), x = a.pos.x + ux * far, z = a.pos.z + uz * far; W.gush(a, x, a.pos.y + 0.5, z, 0.9 + far * 0.13, d.units * a.more); W.strike(x, a.mid, z, 0.9, d.force * a.more, { but: a, by: a }); } },
  },
  slide: {
    do(W, a, aim, d, m) {
      const [ux, uz] = head(a, aim); let mark = 0, t = 0; a.met = new Set(); a.vel.x = ux * d.pace; a.vel.z = uz * d.pace; W.tell('rush', { a });
      a.go(ux, uz, 0, (dt) => { t += dt; const v = Math.hypot(a.vel.x, a.vel.z), grip = W.stage.ground.gripOf(a.surf, a.pos.x, a.pos.y, a.pos.z), k = Math.max(0, 1 - (d.rub * grip * dt) / Math.max(v, 0.1)); a.vel.x *= k; a.vel.z *= k; if (v > 0.5) a.yaw = Math.atan2(a.vel.x, a.vel.z); mark -= v * dt; if (mark <= 0) { mark = 0.9; W.gush(a, a.pos.x, a.pos.y + 0.15, a.pos.z, 0.95, d.units * m); } ram(W, a, 0.3, (b) => W.chain.in(a.cause, () => { const f = d.force * m * Math.min(1.4, v / d.pace); b.struck ? b.struck(f, a) : b.strike(f, { by: a }); if (b.vel) shove(b, (a.vel.x / (v || 1)) * d.out, 2.5, (a.vel.z / (v || 1)) * d.out); W.gush(a, b.pos.x, b.pos.y + 0.4, b.pos.z, 0.9, d.units * m); })); return v > 1.2 && t < 6 && a.alive && !a.airborne; }, { loose: true });
    },
  },
  gust: {
    do(W, a, aim, d, m) { const [ux, uz] = head(a, aim), dir = Math.atan2(ux, uz), r = d.far * Math.sqrt(m); W.push(a.pos.x, a.pos.y, a.pos.z, r, d.out * m, d.up, { but: a, dir: [ux, uz], dir2: dir, half: d.half }); W.strike(a.pos.x, a.mid, a.pos.z, r, d.force * m, { but: a, by: a, dir, half: d.half }); for (let i = 1; i <= 4; i++) { const f = (i / 4.4) * r; W.gush(a, a.pos.x + ux * f, a.pos.y + 0.4, a.pos.z + uz * f, 0.8 + f * 0.3, d.units * m, { skip: (n) => n === a }); } shove(a, -ux * d.kick, 1.5, -uz * d.kick); W.tell('gust', { a, x: a.pos.x, y: a.mid, z: a.pos.z, dir: [ux, uz], r, el: a.nature }); },
  },
  whirl: { do(W, a, aim, d, m) { const [ux, uz] = head(a, aim); new Whirl(W, a, ux, uz, d, m); } },
  stomp: {
    do(W, a, aim, d, m) { const r = d.r * Math.sqrt(m) + a.radius * 0.4; W.strike(a.pos.x, a.pos.y + 0.2, a.pos.z, r, d.force * m, { but: a, by: a }); W.push(a.pos.x, a.pos.y, a.pos.z, r, d.out, d.up, { but: a }); W.gush(a, a.pos.x, a.pos.y + 0.2, a.pos.z, r, d.units * m, { even: true, skip: (n) => n === a }); W.tell('stomp', { a, r }); },
  },
  pillar: {
    do(W, a, aim, d, m) { if (!aim) return; const x = aim.pos.x, z = aim.pos.z; new Pillar(W, x, z, d, m, a); W.strike(x, aim.pos.y + 0.3, z, 1.0, d.force * m, { by: a }); W.push(x, W.groundAt(x, z), z, 1.0, 1.2, d.up, {}); W.gush(a, x, W.groundAt(x, z) + 0.3, z, 1.6, d.units * m); },
  },
  plant: {
    do(W, a, aim, d, m) { if (!aim) return; new Shot(W, { by: a, to: aim.pos, high: 1.3, look: 'shoot', r: 0.35, hit: (who, x, y, z) => { W.strike(x, y, z, 1.1, d.force * m, { by: a }); W.gush(a, x, y + 0.2, z, d.r, d.units * m); if (W.fixtures.filter((f) => f instanceof Bamboo && !f.gone).length < d.most) new Bamboo(W, x, z, m); } }); },
  },
  spores: {
    before(W, a, A, was, u) { if (A.aim) { const p = A.aim.pos; A.at = [a.pos.x + (p.x - a.pos.x) * 0.6, a.pos.z + (p.z - a.pos.z) * 0.6]; } },
    during(W, a, A, was, u) { const d = A.d, at = A.at || [a.pos.x, a.pos.z], w = W.exchange.wind; for (let k = beats(was, u, d.puffs); k > 0; k--) { const i = A.n++, q = i * 2.4, r = Math.sqrt((i + 0.5) / d.puffs) * d.r, x = at[0] + Math.cos(q) * r + w.x * i * 0.25, z = at[1] + Math.sin(q) * r + w.z * i * 0.25; W.gush(a, x, W.groundAt(x, z) + 0.4, z, 1.3, d.units * a.more); } },
  },
  gulp: {
    before(W, a, A, was, u) {
      const d = A.d; if (u < 0.12 || Math.floor(u * 40) === Math.floor(was * 40)) return; const M = A.mouth || (A.mouth = {}), most = d.most * a.more; let sum = 0; for (const e in M) sum += M[e];
      const sip = (o, from) => { const V = o.vessel; for (const e in V.out) { if (sum >= most) return; const got = V.lift(e, 0.35); if (got > 0) { M[e] = (M[e] || 0) + got; sum += got; if (from.laid && from.laid[e]) a.laid[e] = from.laid[e]; } } };
      W.land.near(a.pos.x, a.pos.z, d.r, (q) => { if (q.on || q.over === 'water' || q.over === 'lava') sip(q, q); }); W.round(a.pos.x, a.mid, a.pos.z, d.r * 0.7, (b) => { if (b !== a) sip(b, b); }); if (sum > 0) W.tell('sip', { a, M, r: d.r });
    },
    do(W, a, aim, d, m) {
      const M = a.act.mouth || {}, [ux, uz, l] = head(a, aim), f = Math.min(d.far, Math.max(2, l)), dir = Math.atan2(ux, uz); W.push(a.pos.x, a.pos.y, a.pos.z, d.far, d.out, 2, { but: a, dir: [ux, uz], dir2: dir, half: 0.5 }); W.strike(a.pos.x, a.mid, a.pos.z, d.far, d.force * m, { but: a, by: a, dir, half: 0.5 });
      if (a.nature) M[a.nature] = (M[a.nature] || 0) + a.source.make(a.nature, 1.2 * m); for (const e in M) { const n = 3; for (let i = 0; i < n; i++) { const k = f * (0.55 + i * 0.25); W.exchange.spill(a.pos.x + ux * k, a.pos.y + 0.4, a.pos.z + uz * k, 1.6, e, M[e] / n, a); } W.tell('gush', { el: e, x: a.pos.x + ux * f, y: a.pos.y + 0.4, z: a.pos.z + uz * f, r: 1.8, units: M[e], by: a, from: [a.pos.x, a.mid, a.pos.z] }); }
    },
  },
  lash: {
    aim(W, a) { return W.nearest(W.foes(a), a.pos.x, a.pos.z); },
    do(W, a, aim, d, m) { const all = [...W.beasts.filter((b) => b.alive && b !== a), ...W.fixtures.filter((f) => f.body && !f.gone)]; let b = aim && aim.alive && Math.hypot(aim.pos.x - a.pos.x, aim.pos.z - a.pos.z) - aim.radius < d.far ? aim : W.nearest(all, a.pos.x, a.pos.z, { most: d.far }); if (!b) return; const [ux, uz, l] = head(a, b); b.struck ? b.struck(d.force * m * 0.5, a) : b.strike(d.force * m, { by: a }); shove(b.body || b, -ux * d.pull * Math.min(1.2, l / 5) * m, 4.2, -uz * d.pull * Math.min(1.2, l / 5) * m); if (b.offers) { W.exchange.touch(b, a); W.exchange.touch(a, b); } if (a.nature) a.source.give(b, a.nature, 1.2 * m, a); W.tell('tongue', { a, b }); },
  },
  throw: {
    aim(W, a) { return W.nearest(W.foes(a), a.pos.x, a.pos.z, { far: true }); },
    before(W, a, A, was, u) { if (A.got || u < 0.2) return; const d = A.d, r = d.grab + a.radius, can = [...W.beasts.filter((b) => b.alive && b !== a && b.mass < a.mass * 1.6 && !b.airborne), ...W.fixtures.filter((f) => f.body && !f.gone && f.body.mass < a.mass * 5)]; let b = W.nearest(can, a.pos.x, a.pos.z, { most: r }); if (!b) b = new Rock(W, a.pos.x + Math.sin(a.yaw) * 0.8, a.pos.z + Math.cos(a.yaw) * 0.8, 'pebble'); A.got = b; b.held = a; W.tell('grab', { a, b }); },
    do(W, a, aim, d, m) {
      const b = a.act.got; if (!b || b.gone || b.dead) return; b.held = null; const p = aim ? aim.pos : { x: a.pos.x + Math.sin(a.yaw) * 8, z: a.pos.z + Math.cos(a.yaw) * 8 }, dx = p.x - a.pos.x, dz = p.z - a.pos.z, l = Math.hypot(dx, dz) || 1, t = Math.max(0.5, l / d.pace), vy = 12 * t, v = b.body ? b.body.vel : b.vel; if (b.body) { b.body.wake(); b.body.pos.set(a.pos.x + (dx / l) * (a.radius + b.reach + 0.2), a.pos.y + a.height + 0.2, a.pos.z + (dz / l) * (a.radius + b.reach + 0.2)); b.thrown = a; b.cause = a.cause; } else { b.pos.y = a.pos.y + a.height; b.airborne = true; b.flung = { by: a, force: d.force * m }; b.onLand = () => { W.strike(b.pos.x, b.pos.y + 0.3, b.pos.z, b.radius + 1.0, d.force * m, { by: a }); W.push(b.pos.x, b.pos.y, b.pos.z, b.radius + 1.2, 4, 2, { but: b }); W.tell('stomp', { a: b, r: b.radius + 1 }); }; }
      v.set(dx / t, vy, dz / t); if (a.nature && b.take) a.source.give(b, a.nature, 1.6 * m, a); W.tell('throw', { a, b });
    },
  },
  roll: {
    do(W, a, aim, d, m) { const [ux, uz] = head(a, aim); let t = d.lasts, rub = 0; a.met = new Set(); W.tell('rush', { a }); a.go(ux, uz, d.pace, (dt) => { t -= dt; rub -= dt; if (rub <= 0) { rub = 0.12; W.land.near(a.pos.x, a.pos.z, a.radius + 0.3, (q) => { if (q.on || q.over === 'water' || q.over === 'lava') W.exchange.touch(q, a); }); if (t < d.lasts * 0.7) a.met.clear(); } ram(W, a, 0.3, (b, x, z) => W.chain.in(a.cause, () => { b.struck ? b.struck(d.force * m, a) : b.strike(d.force * m, { by: a }); if (b.vel) shove(b, (ux + x) * d.out, d.up, (uz + z) * d.out); W.exchange.touch(a, b); if (a.nature) W.gush(a, b.pos.x, b.pos.y + 0.4, b.pos.z, 1.0, 1.0 * m); W.tell('knock', { x: b.pos.x, y: a.mid, z: b.pos.z, k: 1 }); })); return t > 0 && a.alive && !a.held && !a.airborne; }); },
  },
  leap: {
    aim(W, a) { let best = null, bs = 0; for (const b of W.foes(a)) { const d = Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z); let n = 0; for (const o of W.beasts) if (o.alive && o !== a && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 3.2) n++; const s = n + 1 - Math.max(0, d - 8) * 0.4; if (s > bs || !best) { bs = s; best = b; } } return best; },
    do(W, a, aim, d, m) { if (!aim) return; const p = aim.pos, dx = p.x - a.pos.x, dz = p.z - a.pos.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, 9 / l), e = a.cause; a.jump(a.pos.x + dx * k, a.pos.z + dz * k, () => W.chain.in(e, () => { const r = d.r * Math.sqrt(m) + a.radius * 0.4; W.strike(a.pos.x, a.pos.y + 0.3, a.pos.z, r, d.force * m, { but: a, by: a }); W.push(a.pos.x, a.pos.y, a.pos.z, r, d.out, 3, { but: a }); const all = []; for (const el in a.vessel.out) { const u = a.vessel.lift(el, 99); if (u > 0.05) all.push(el, u); } for (let i = 0; i < all.length; i += 2) { W.exchange.spill(a.pos.x, a.pos.y + 0.5, a.pos.z, d.fling, all[i], all[i + 1], a); W.tell('gush', { el: all[i], x: a.pos.x, y: a.pos.y + 0.4, z: a.pos.z, r: d.fling, units: all[i + 1], by: a }); } W.gush(a, a.pos.x, a.pos.y + 0.3, a.pos.z, d.fling, 1.4 * m); W.tell('stomp', { a, r }); })); W.tell('hop', { a }); },
  },
  curl: {
    burst(W, a, d, m) { const n = Math.round(d.quills * Math.sqrt(m)), q0 = W.rng.next() * 6.283; for (let i = 0; i < n; i++) { const q = q0 + (i / n) * 6.283; new Shot(W, { by: a, vel: [Math.cos(q) * d.pace, 1.6, Math.sin(q) * d.pace], g: 6, look: 'quill', r: 0.22, far: d.far, hit: (who, x, y, z) => { if (who) { who.struck ? who.struck(d.force * m, a) : who.strike(d.force * m, { by: a }); if (a.nature) a.source.give(who, a.nature, 0.5, a); } } }); } },
    do(W, a, aim, d, m) { HABITS.curl.burst(W, a, d, a.bald ? m * 0.5 : m); W.gush(a, a.pos.x, a.pos.y + 0.3, a.pos.z, 2.2, 1.0 * m); W.tell('quills', { a }); },
  },
  magnet: {
    during(W, a, A, was, u) { const d = A.d, m = a.more; for (let k = beats(was, u, 3, 0.46, 0.7); k > 0; k--) W.push(a.pos.x, a.pos.y, a.pos.z, d.r * Math.sqrt(m), -d.pull * 0.55 * m, d.up * 0.6, { but: a }); },
    do(W, a, aim, d, m) { W.strike(a.pos.x, a.mid, a.pos.z, d.r * 0.5, d.force * m, { but: a, by: a }); W.gush(a, a.pos.x, a.pos.y + 0.4, a.pos.z, 2.4, 1.3 * m); W.tell('magnet', { a, r: d.r * Math.sqrt(m) }); },
  },
  thread: { do(W, a, aim, d, m) { if (!aim) return; const all = [...W.beasts.filter((b) => b.alive && b !== a), ...W.fixtures.filter((f) => !f.gone && f.reach > 0.3)], b = W.nearest(all, aim.pos.x, aim.pos.z, { most: d.reach, but: aim }) || a; aim.strike && aim.strike(d.force * m, { by: a }); new Thread(W, aim, b, d, m, a); if (a.nature) { a.source.give(aim, a.nature, 1.2 * m, a); if (b !== a) a.source.give(b, a.nature, 1.2 * m, a); } } },
  echo: {
    // it does what was done last, whoever did it — and does it its own way: that is, with whatever it is itself of
    before(W, a, A) { if (A.as || !W.last || W.last.by === a || W.last.name === 'echo') return; const n = W.last.name; A.as = HABITS[n]; A.ad = DEEDS[n]; A.of = n; W.tell('mimic', { a, name: n }); },
    do(W, a, aim, d, m) { const A = a.act, h = A.as; if (!h) { W.strike(a.pos.x, a.mid, a.pos.z, d.r, d.force * m, { but: a, by: a }); W.round(a.pos.x, a.mid, a.pos.z, d.r, (b) => { if (b !== a) b.stunT = Math.max(b.stunT, 0.5); }); return; } if (h.before && !A.got) h.before(W, a, { ...A, d: A.ad }, 0, 0.3); if (h.do) h.do(W, a, aim, A.ad, m * 0.8); },
    during(W, a, A, was, u) { const h = A.as; if (h && h.during) { const B = A.sub || (A.sub = { ...A, d: A.ad, n: 0 }); B.aim = A.aim; h.during(W, a, B, was, u); } },
  },
  snowball: {
    do(W, a, aim, d, m) { if (!aim) return; const el = a.nature || 'ice', u = a.nature ? a.source.make(el, d.units * m) : a.vessel.draw('ice', d.units); new Shot(W, { by: a, to: aim.pos, high: 0.7, look: 'snowball', r: 0.32, el, hit: (who, x, y, z) => { W.strike(x, y, z, d.r, d.force * m, { by: a }); if (u > 0) W.exchange.spill(x, y + 0.2, z, d.r + 0.3, el, u, null); W.tell('gush', { el, x, y, z, r: d.r, units: u, by: a }); } }); },
  },
  // ── the large ones ──
  pound: {
    do(W, a, aim, d, m) { const [ux, uz] = head(a, aim), x = a.pos.x + ux * (a.radius + 1.2), z = a.pos.z + uz * (a.radius + 1.2); W.strike(x, a.pos.y + 0.3, z, d.r, d.force, { but: a, by: a }); W.push(x, a.pos.y, z, d.r, d.out, d.up, { but: a }); W.gush(a, x, a.pos.y + 0.3, z, d.r, d.units); W.tell('stomp', { a, r: d.r, big: true, x, z }); for (let i = 0; i < d.rocks; i++) { const q = a.yaw + W.rng.range(-1.6, 1.6), r = new Rock(W, a.pos.x - ux * 0.5 + W.rng.range(-1, 1), a.pos.z - uz * 0.5 + W.rng.range(-1, 1), i ? 'pebble' : 'boulder', a.pos.y + a.height + 0.8 + i * 0.7); r.body.vel.set(Math.sin(q) * 6, 4.5, Math.cos(q) * 6); r.cause = a.cause; } },
  },
  roar: {
    during(W, a, A, was, u) { const d = A.d, [ux, uz] = head(a, A.aim && A.aim.alive ? A.aim : null), dir = Math.atan2(ux, uz); for (let k = beats(was, u, d.puffs, 0.48, 0.92); k > 0; k--) { const i = A.n++, far = 2 + ((i + 1) / d.puffs) * (d.far - 2), x = a.pos.x + ux * far, z = a.pos.z + uz * far, y = W.groundAt(x, z); W.gush(a, x, Math.max(-9, y) + 0.5, z, 1.0 + far * 0.12, d.units); W.strike(x, Math.max(-9, y) + 0.6, z, 1.5, d.force, { but: a, by: a }); W.push(x, Math.max(-9, y), z, 1.5, d.out, 1.2, { but: a, dir: [ux, uz] }); } a.yaw = dir; },
  },
};

