// test helpers injected by tools/shots.cjs: fast-forward the simulation without rendering, place pieces, inspect state
window.ff = (sec, step = 1 / 60) => { const e = __g.eng; e.stop(); e.skipRender = true; const n = Math.round(sec / step); let err = null; try { for (let i = 0; i < n; i++) e.step(step); } catch (x) { err = x.stack.slice(0, 900); } e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); } return err; };
window.put = (kind, x, z, yaw = 0, dy = 0) => { const g = __g.game, y = g.stage.yAt(x, z); g.mana += 1000; const p = g.build(kind, { x, y: y + 0.9 + dy, z, yaw }); g.mana -= 1000; return p.id; };
window.info = () => { const g = __g.game; return { phase: g.phase, wave: g.wave, mana: g.mana, lamp: g.lamp, en: g.enemies.length, alive: g.enemies.filter((e) => !e.dead).length, pieces: g.pieces.length, kills: g.stats.kills, react: g.stats.reactions, t: +g.time.toFixed(1) }; };
window.cam = (x, z, dist, pitch) => { const r = __g.rig; r.goal.x = x; r.goal.z = z; if (dist) r.goalDist = dist; if (pitch) r.goalPitch = pitch * Math.PI / 180; r.goal.y = r.heightFn ? r.heightFn(x, z) : 0; r.snap(); __g.eng.step(0); };
// naive bot: spends mana on cores beside the predicted route, upgrades when rich, calls waves immediately
window.autoplay = (maxSec = 400, opts = {}) => {
  const g = __g.game, e = __g.eng, st = g.stage, T = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'], kinds = g.def.loadout.filter((k) => T.includes(k)); let ki = 0, slot = 0, err = null;
  e.stop(); e.skipRender = true;
  const spots = () => { const out = []; for (const f of [0.5, 0.7, 0.34, 0.8, 0.6, 0.42, 0.26]) for (const sp of g.spawns) { if (!sp.path || sp.path.length < 12) continue; const P = sp.path; { const i = Math.floor(P.length * f), a = P[i], b = P[Math.min(P.length - 1, i + 2)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; for (const s of [1, -1]) out.push([a[0] - (dz / l) * 2.6 * s, a[2] + (dx / l) * 2.6 * s]); } } return out; };
  const buy = () => {
    g.pathVer = -1; g.drawWorldUi(0, 0); const S = spots(); let guard = 0;
    while (guard++ < 30) {
      const k = kinds[ki % kinds.length], cost = { fire: 55, water: 45, volt: 65, ice: 60, wind: 70, stone: 75, flora: 50 }[k]; if (g.mana < cost) break;
      let placed = false;
      for (let t = 0; t < S.length && !placed; t++) { const [x, z] = S[(slot + t) % S.length], y = st.yAt(x, z); if (y < -1e8) continue; const surf = st._surf; if (!g.nav.walkable(surf, x, z)) continue; if (surf === st.groundSurf && st.liquidAt(x, z, y)) continue; if (g.pieces.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 2.2)) continue; if (Math.hypot(x - g.goal.x, z - g.goal.z) < 3.5 || g.spawns.some((s) => Math.hypot(x - s.x, z - s.z) < 4)) continue; g.build(k, { x, y: y + 0.75, z, yaw: 0 }); placed = true; slot += t + 1; }
      if (!placed) { const up = g.pieces.filter((p) => p.alive && p.D.turret && p.level < 3).sort((a, b) => a.level - b.level)[0]; if (up && g.mana >= up.upgradeCost()) g.upgrade(up); else break; }
      ki++;
    }
  };
  const log = [];
  try {
    let t = 0; if (g.phase === 'intro') { g.phase = 'build'; }
    while (!g.ended && t < maxSec) { if (g.phase === 'build') { buy(); const w0 = g.wave; g.startWave(); log.push({ wave: g.wave, t: +g.time.toFixed(0), mana: g.mana, lamp: g.lamp, pieces: g.pieces.length }); } if (g.cold) for (const b of g.cold.braziers) if (b.lit < 4) g.cold.light(b); /* the bot tends braziers */ for (const w of [...(g.wards || []), ...(g.prisms || [])]) if (w.cd <= 0 && !(w.t > 0) && !(w.on > 0) && g.phase === 'wave' && g.enemies.some((q) => !q.dead && Math.hypot(q.pos.x - (w.bx !== undefined ? (w.x + w.bx) / 2 : w.x), q.pos.z - (w.bz !== undefined ? (w.z + w.bz) / 2 : w.z)) < 5)) { const s = g.project({ x: w.x, y: w.y + 2.1, z: w.z }); for (const h of g.tapHooks) if (h({ x: s.x, y: s.y })) break; } if (g.boughs) for (const b of g.boughs) if (b.cd <= 0 && g.enemies.some((q) => !q.dead && Math.hypot(q.pos.x - b.x, q.pos.z - b.z) < 5)) { const s = g.project({ x: b.x, y: b.y + 2.6, z: b.z }); for (const h of g.tapHooks) if (h({ x: s.x, y: s.y })) break; } for (let i = 0; i < 30; i++) e.step(1 / 30); t += 1; }
  } catch (x) { err = x.stack.slice(0, 1400); }
  e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); }
  return { level: g.def.id, phase: g.phase, wave: g.wave, lamp: g.lamp, time: +g.time.toFixed(0), kills: g.stats.kills, swept: g.stats.swept, fell: g.stats.fell, react: g.stats.reactions, pieces: g.pieces.length, alive: g.enemies.filter((e2) => !e2.dead).length, err, log: opts.log ? log : undefined };
};
// placement audit: sample the screen, draw a dot per sample (green = can build, colour = reason it can't)
window.probe = (kind = 'fire', step = 13) => {
  const g = __g.game, e = __g.eng; g.mana += 9999; let c = document.getElementById('probe'); if (!c) { c = document.createElement('canvas'); c.id = 'probe'; c.width = e.width; c.height = e.height; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none'; document.body.appendChild(c); }
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); const col = { '': '#3f6', void: '#000', slope: '#f80', liquid: '#08f', edge: '#f0f', bounds: '#888', goal: '#ff0', spawn: '#ff0', overlap: '#f00', tilt: '#f00', enemy: '#f00' }, cnt = {};
  for (let py = 100; py < e.height - 130; py += step) for (let px = 6; px < e.width; px += step) { const r = g.placementAt(px, py, kind); cnt[r.why || 'ok'] = (cnt[r.why || 'ok'] || 0) + 1; x.fillStyle = col[r.why] || '#fff'; x.fillRect(px - 2, py - 2, r.deck ? 6 : 4, r.deck ? 6 : 4); }
  g.mana -= 9999; return cnt;
};
window.unprobe = () => { const c = document.getElementById('probe'); if (c) c.remove(); };
