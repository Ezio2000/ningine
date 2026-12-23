// Debug helpers, injected into the running game by tools/test (shots, regress) or pasted into the console:
// fast-forward without rendering (ff), place pieces (put), throw element orbs (orb), look into a piece (vessel), see what lies on the ground (ground), read the books (books), inspect state (info), move the camera (cam), a bot that plays a whole level (autoplay), a placement audit (probe).
window.ff = (sec, step = 1 / 60) => { const e = __g.eng; e.stop(); e.skipRender = true; const n = Math.round(sec / step); let err = null; try { for (let i = 0; i < n; i++) e.step(step); } catch (x) { err = x.stack.slice(0, 900); } e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); } return err; };
window.put = (kind, x, z, yaw = 0, dy = 0) => { const g = __g.game, y = g.stage.yAt(x, z); g.mana += 1000; const p = g.build(kind, { x, y: y + 0.9 + dy, z, yaw }); g.mana -= 1000; return p.id; };
// throw an element orb at the ground, as a drag would (the `orb` deed), at no cost: orb('fire', x, z)
window.orb = (el, x, z) => { const g = __g.game; g.mana += __g.evolution.ORB.cost; return g.issue({ do: 'orb', el, x, y: g.stage.yAt(x, z), z }); };
// what a piece is and what it holds: vessel(id) → {kind, level, on: {el: amount} (surface), in: {…} (inside)}
window.vessel = (id) => { const p = __g.game.pieceById(id); if (!p) return null; const r = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 1e-3).map(([k, v]) => [k, +v.toFixed(2)])); return { kind: p.kind, level: p.level, on: r(p.vessel.out), in: r(p.vessel.in) }; };
// what lies on the ground: ground() → [[type, x, z, {el: amount}], …]
window.ground = () => __g.game.ground.list.map((f) => [f.type, +f.x.toFixed(1), +f.z.toFixed(1), Object.fromEntries(Object.entries(f.v.out).filter(([, v]) => v > 1e-2).map(([k, v]) => [k, +v.toFixed(2)]))]);
// the books: how much of every element the world holds, and where all of it came from — books() → {held, made, born, by: {source: {el: units}}}
// (held never grows by more than made + born do: only a source makes an element. tools/test/evolve.cjs holds a whole battle to that)
window.books = () => { const b = __g.game.books(), r = (v) => +v.toFixed(2); return { held: r(b.held), made: r(b.made), born: r(b.born), by: Object.fromEntries(Object.entries(b.by).filter(([, m]) => Object.keys(m).length).map(([k, m]) => [k, Object.fromEntries(Object.entries(m).map(([e, v]) => [e, r(v)]))])) }; };
window.info = () => { const g = __g.game; return { phase: g.phase, wave: g.wave, mana: g.mana, lamp: g.lamp, en: g.enemies.length, alive: g.enemies.filter((e) => !e.dead).length, pieces: g.pieces.length, kills: g.log.kills, react: g.log.reactions, t: +g.time.toFixed(1) }; };
window.cam = (x, z, dist, pitch) => { const r = __g.rig; r.goal.x = x; r.goal.z = z; if (dist) r.goalDist = dist; if (pitch) r.goalPitch = pitch * Math.PI / 180; r.goal.y = r.heightFn ? r.heightFn(x, z) : 0; r.snap(); __g.eng.step(0); };
// naive bot: sets seats beside the predicted route and throws the level's elements at them, feeds its cores more of the same when it has nowhere left to build, calls waves immediately
window.autoplay = (maxSec = 400, opts = {}) => {
  const g = __g.game, e = __g.eng, st = g.stage, kinds = g.def.bot, ORB = __g.evolution.ORB.cost, SEAT = __g.evolution.pieceDef('seat').cost; let ki = 0, slot = 0, err = null;
  e.stop(); e.skipRender = true;
  const spots = () => { const out = []; for (const f of [0.5, 0.7, 0.34, 0.8, 0.6, 0.42, 0.26]) for (const sp of g.spawns) { if (!sp.path || sp.path.length < 12) continue; const P = sp.path; { const i = Math.floor(P.length * f), a = P[i], b = P[Math.min(P.length - 1, i + 2)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; for (const s of [1, -1]) out.push([a[0] - (dz / l) * 2.6 * s, a[2] + (dx / l) * 2.6 * s]); } } return out; };
  const buy = () => {
    g.pathVer = -1; g.drawWorldUi(0, 0); const S = spots(); let guard = 0;
    while (guard++ < 30) {
      const k = kinds[ki % kinds.length]; if (g.mana < SEAT + ORB) break;
      let placed = false;
      for (let t = 0; t < S.length && !placed; t++) { const [x, z] = S[(slot + t) % S.length], y = st.yAt(x, z); if (y < -1e8) continue; const surf = st._surf; if (!g.nav.walkable(surf, x, z)) continue; if (surf === st.groundSurf && st.liquidAt(x, z, y)) continue; if (g.pieces.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 2.2)) continue; if (Math.hypot(x - g.goal.x, z - g.goal.z) < 3.5 || g.spawns.some((s) => Math.hypot(x - s.x, z - s.z) < 4)) continue; g.build('seat', { x, y: y + 0.75, z, yaw: 0 }); g.issue({ do: 'orb', el: k, x, y, z }); placed = true; slot += t + 1; }
      if (!placed) { const up = g.pieces.filter((p) => p.alive && p.D.turret && p.level < 3).sort((a, b) => a.level - b.level || a.id - b.id)[0]; if (up && g.mana >= ORB) g.issue({ do: 'orb', el: up.el, x: up.pos.x, y: up.baseY, z: up.pos.z }); else break; }
      ki++;
    }
  };
  const log = [];
  try {
    let t = 0; if (g.phase === 'intro') g.issue({ do: 'ready' });
    while (!g.ended && t < maxSec) { if (g.phase === 'build') { buy(); const w0 = g.wave; g.startWave(); log.push({ wave: g.wave, t: +g.time.toFixed(0), mana: g.mana, lamp: g.lamp, pieces: g.pieces.length }); } /* hands off: the bot never taps anything, so a run shows the game as played without live input */ for (let i = 0; i < 30; i++) e.step(1 / 30); t += 1; if (opts.each) opts.each(g, t); }   // (each: a look at the world once a second, for a test that watches a whole battle)
  } catch (x) { err = x.stack.slice(0, 1400); }
  e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); }
  return { level: g.def.id, phase: g.phase, wave: g.wave, lamp: g.lamp, time: +g.time.toFixed(0), kills: g.log.kills, swept: g.log.ends.swept, fell: g.log.ends.fell, react: g.log.reactions, pieces: g.pieces.length, alive: g.enemies.filter((e2) => !e2.dead).length, err, log: opts.log ? log : undefined };
};
// the level's own answer: plays `def.plan` — for each wave, what to put down before calling it — and never touches anything while a wave is on. A step is
//   [kind, x, z, el?, n = 1]   a piece (it lands on whatever is there: the ground, a block), then n orbs of `el` at its foot
//   ['orb', el, x, z, n = 1]   orbs at the ground there          ['plank', ax, az, bx, bz]   a timber drawn from a to b          ['wait', sec]   let the world settle
// → what autoplay returns, and `skipped`: the steps there was no mana for. opts: {log: a line per wave, each(g, t), stop(g, t): leave off when it says so — call again to go on}
window.solve = (maxSec = 500, opts = {}) => {
  const g = __g.game, e = __g.eng, st = g.stage, E = __g.evolution, plan = g.def.plan || [], skipped = [], log = []; let err = null; e.stop(); e.skipRender = true;
  const settle = (sec) => { for (let i = 0, n = Math.round(sec * 30); i < n; i++) e.step(1 / 30); };
  const topAt = (x, z) => { let y = st.yAt(x, z); for (const p of g.pieces) { if (!p.alive || p.temp || p.D.radius) continue; const b = p.body; if (Math.abs(b.pos.x - x) < b.half[0] + 0.05 && Math.abs(b.pos.z - z) < b.half[2] + 0.05 && Math.abs(b.R[4]) > 0.9) y = Math.max(y, b.topY()); } return y; };
  const orbs = (el, x, y, z, n, s) => { for (let i = 0; i < n; i++) { if (g.mana < E.ORB.cost) { skipped.push(s.join(' ')); return; } g.issue({ do: 'orb', el, x, y, z }); } };
  const act = (s) => {
    const k = s[0];
    if (k === 'wait') return settle(s[1]);
    if (k === 'orb') { const y = st.yAt(s[2], s[3]), lq = st.liquidAt(s[2], s[3], y); return orbs(s[1], s[2], lq ? lq.level : y, s[3], s[4] || 1, s); }
    if (k === 'plank') { const a = { x: s[1], y: st.yAt(s[1], s[2]), z: s[2] }, b = { x: s[3], y: st.yAt(s[3], s[4]), z: s[4] }; if (g.mana < g.measureSpan(a, b).cost) return skipped.push(s.join(' ')); g.issue({ do: 'span', a, b }); return settle(0.3); }
    const D = E.pieceDef(k); if (g.mana < D.cost) return skipped.push(s.join(' ')); const p = g.build(k, { x: s[1], y: topAt(s[1], s[2]) + (D.radius || D.half[1]) + 0.04, z: s[2], yaw: 0 }); settle(0.5);
    if (s[3] && p && p.alive) orbs(s[3], p.pos.x, p.baseY, p.pos.z, s[4] || 1, s);
  };
  try {
    let t = 0; if (g.phase === 'intro') g.issue({ do: 'ready' });
    while (!g.ended && t < maxSec) {
      if (g.phase === 'build') { const L = g.log, was = log[log.length - 1]; if (was) { was.lampEnd = g.lamp; was.kills = L.kills - was.k0; was.swept = L.ends.swept - was.s0; was.fell = L.ends.fell - was.f0; was.secs = +(g.time - was.t).toFixed(0); } for (const s of plan[g.wave + 1] || []) act(s); settle(0.5); g.startWave(); log.push({ wave: g.wave + 1, t: +g.time.toFixed(0), mana: g.mana, lamp: g.lamp, pieces: g.pieces.length, k0: L.kills, s0: L.ends.swept, f0: L.ends.fell }); }
      for (let i = 0; i < 30; i++) e.step(1 / 30); t += 1; if (opts.each) opts.each(g, t); if (opts.stop && opts.stop(g, t)) break;
    }
    const was = log[log.length - 1], L = g.log; if (was) { was.lampEnd = g.lamp; was.kills = L.kills - was.k0; was.swept = L.ends.swept - was.s0; was.fell = L.ends.fell - was.f0; was.secs = +(g.time - was.t).toFixed(0); }
  } catch (x) { err = x.stack.slice(0, 1400); }
  e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); }
  return { level: g.def.id, phase: g.phase, wave: g.wave, lamp: g.lamp, time: +g.time.toFixed(0), kills: g.log.kills, swept: g.log.ends.swept, fell: g.log.ends.fell, react: g.log.reactions, pieces: g.pieces.length, mana: g.mana, alive: g.enemies.filter((e2) => !e2.dead).length, skipped, err, log: opts.log ? log.map(({ k0, s0, f0, ...r }) => r) : undefined };
};
// placement audit: sample the screen, draw a dot per sample (green = can build, colour = reason it can't)
window.probe = (kind = 'fire', step = 13) => {
  const g = __g.game, e = __g.eng; g.mana += 9999; let c = document.getElementById('probe'); if (!c) { c = document.createElement('canvas'); c.id = 'probe'; c.width = e.width; c.height = e.height; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none'; document.body.appendChild(c); }
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); const col = { '': '#3f6', void: '#000', slope: '#f80', liquid: '#08f', edge: '#f0f', bounds: '#888', goal: '#ff0', spawn: '#ff0', overlap: '#f00', tilt: '#f00', enemy: '#f00' }, cnt = {};
  for (let py = 100; py < e.height - 130; py += step) for (let px = 6; px < e.width; px += step) { const r = g.placementAt(px, py, kind); cnt[r.why || 'ok'] = (cnt[r.why || 'ok'] || 0) + 1; x.fillStyle = col[r.why] || '#fff'; x.fillRect(px - 2, py - 2, r.deck ? 6 : 4, r.deck ? 6 : 4); }
  g.mana -= 9999; return cnt;
};
window.unprobe = () => { const c = document.getElementById('probe'); if (c) c.remove(); };
