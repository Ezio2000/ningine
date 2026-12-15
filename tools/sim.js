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
    while (!g.ended && t < maxSec) { if (g.phase === 'build') { buy(); const w0 = g.wave; g.startWave(); log.push({ wave: g.wave, t: +g.time.toFixed(0), mana: g.mana, lamp: g.lamp, pieces: g.pieces.length }); } for (let i = 0; i < 30; i++) e.step(1 / 30); t += 1; }
  } catch (x) { err = x.stack.slice(0, 1400); }
  e.skipRender = false; try { e.step(1 / 60); } catch (x) { err = err || x.stack.slice(0, 900); }
  return { level: g.def.id, phase: g.phase, wave: g.wave, lamp: g.lamp, time: +g.time.toFixed(0), kills: g.stats.kills, swept: g.stats.swept, fell: g.stats.fell, react: g.stats.reactions, pieces: g.pieces.length, alive: g.enemies.filter((e2) => !e2.dead).length, err, log: opts.log ? log : undefined };
};
