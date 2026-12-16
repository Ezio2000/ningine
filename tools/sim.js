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
// profiler: wraps the hot paths with timers, steps N frames, reports ms per frame by section plus GPU load counters
window.perf = (frames = 120, { render = true } = {}) => {
  const A = __g, g = A.game, e = A.eng, r = e.renderer, T = {}, un = [];
  const wrap = (obj, fn, name) => { const o = obj[fn]; if (!o) return; T[name] = 0; obj[fn] = function () { const t = performance.now(); const v = o.apply(this, arguments); T[name] += performance.now() - t; return v; }; un.push(() => { obj[fn] = o; }); };
  wrap(g.stage.physics, 'step', 'physics'); wrap(g.stage, 'update', 'stage'); wrap(g, 'updateWaves', 'waves'); wrap(g, 'updateTactics', 'tactics'); wrap(g, 'refreshNav', 'nav'); wrap(g, 'drawWorldUi', 'worldUi'); wrap(g, 'updateShrine', 'shrine'); wrap(g.fx, 'ambient', 'ambient');
  wrap(A.particles, 'update', 'particles'); wrap(A.iconSprites, 'update', 'icons'); wrap(A.ribbons, 'update', 'ribbons'); wrap(A.atm, 'update', 'atm'); wrap(A.rig, 'update', 'rig'); wrap(A.ui, 'update', 'ui'); wrap(g, 'update', 'gameUpdate'); wrap(e, 'render', 'render');
  let en = 0, pc = 0; const E0 = g.enemies.constructor; for (const x of g.enemies) { if (!x._pw) { x._pw = 1; const o = x.update; x.update = function (d) { const t = performance.now(); o.call(this, d); en += performance.now() - t; }; un.push(() => { x.update = o; x._pw = 0; }); } }
  for (const x of g.pieces) { if (!x._pw) { x._pw = 1; const o = x.update; x.update = function (d) { const t = performance.now(); o.call(this, d); pc += performance.now() - t; }; un.push(() => { x.update = o; x._pw = 0; }); } }
  e.stop(); e.skipRender = !render; const t0 = performance.now(); let calls = 0, tris = 0;
  for (let i = 0; i < frames; i++) { e.step(1 / 60); calls += e.stats.calls; tris += e.stats.tris; }
  const total = (performance.now() - t0) / frames; e.skipRender = false; for (const u of un) u();
  const out = { total: +total.toFixed(2) }; for (const k in T) out[k] = +(T[k] / frames).toFixed(3); out.enemies = +(en / frames).toFixed(3); out.pieces = +(pc / frames).toFixed(3);
  out.calls = Math.round(calls / frames); out.tris = Math.round(tris / frames); out.programs = r.info.programs.length; out.geoms = r.info.memory.geometries; out.tex = r.info.memory.textures;
  out.nE = g.enemies.length; out.nP = g.pieces.length; out.bodies = g.stage.physics.bodies.length; out.parts = A.particles.count ?? -1; out.pr = e.pixelRatio; return out;
};
// a busy, repeatable battle: the bot plays to a late wave, then the frame is frozen for measurement
window.busy = (sec = 150) => { const r = autoplay(sec); return [r.wave, r.alive, r.pieces, r.err]; };
// scene census: triangles per mesh, grouped by a readable key, with shadow-caster share
window.census = () => {
  const rows = {}; let all = 0, cast = 0;
  __g.eng.scene.traverseVisible((o) => { if (!(o.isMesh || o.isPoints) || !o.geometry) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : (g.isInstancedBufferGeometry ? (g.instanceCount === Infinity ? (o.userData.count || 1) : g.instanceCount) : 1));
    let k = o.name || o.userData.tag || ''; if (!k) { let p = o.parent; while (p && !p.name) p = p.parent; k = (p && p.name ? p.name + '/' : '') + (o.isSkinnedMesh ? 'skinned' : o.material && o.material.name ? o.material.name : 'mesh'); }
    const r = rows[k] || (rows[k] = { n: 0, tris: 0, cast: 0 }); r.n++; r.tris += n; if (o.castShadow) { r.cast += n; cast += n; } all += n; });
  const list = Object.entries(rows).sort((a, b) => b[1].tris - a[1].tris).slice(0, 22).map(([k, v]) => `${k}: ${v.n}x ${Math.round(v.tris / 1000)}k${v.cast ? ' cast ' + Math.round(v.cast / 1000) + 'k' : ''}`);
  return { all: Math.round(all), cast: Math.round(cast), list };
};
// synchronous GPU timing: draw N frames and wait for the rasteriser each time
window.gpu = (frames = 12) => { const e = __g.eng, gl = e.renderer.getContext(), px = new Uint8Array(4); e.stop(); e.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); let tr = 0, ca = 0; const t = performance.now(); for (let i = 0; i < frames; i++) { e.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); tr += e.stats.tris; ca += e.stats.calls; } window._gpu = { tris: Math.round(tr / frames), calls: Math.round(ca / frames) }; return +((performance.now() - t) / frames).toFixed(1); };
window.heavy = (k = 26) => { const rows = []; __g.eng.scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry, per = (g.index ? g.index.count : g.attributes.position.count) / 3, inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? (g.instanceCount === Infinity ? (o.userData.count || 1) : g.instanceCount) : 1, m = o.material; rows.push([Math.round(per * inst), o.name || '', inst > 1 ? 'x' + inst : '', o.isSkinnedMesh ? 'skin' : '', o.castShadow ? 'C' : '', o.receiveShadow ? 'R' : '', m.transparent ? 'T' : '', m.side === 2 ? 'DS' : '', Object.keys(m.defines || {}).join('|').slice(0, 60), Object.keys(g.attributes).join(',').slice(0, 50)].filter((x) => x !== '').join(' ')); }); rows.sort((a, b) => parseInt(b) - parseInt(a)); return rows.slice(0, k); };
// ablation: time the frame with one thing switched off at a time
window.ablate = (frames = 5) => {
  const A = __g, e = A.eng, r = e.renderer, sc = e.scene, out = {}; const hide = (pred) => { const L = []; sc.traverse((o) => { if (o.isMesh && o.visible && pred(o)) { o.visible = false; L.push(o); } }); return () => { for (const o of L) o.visible = true; }; };
  const run = (name, on, off) => { on && on(); gpu(2); out[name] = gpu(frames); off && off(); };
  run('base');
  run('noShadow', () => { A.atm.sunLight.castShadow = false; }, () => { A.atm.sunLight.castShadow = true; });
  run('noPost', () => { e.post.enabled = false; }, () => { e.post.enabled = true; });
  { let u; run('noOutline', () => { u = hide((o) => o.name === 'outline'); }, () => u()); }
  { let u; run('noSkinned', () => { u = hide((o) => o.isSkinnedMesh || (o.parent && o.parent.isSkinnedMesh)); }, () => u()); }
  { let u; run('noInstanced', () => { u = hide((o) => o.geometry.isInstancedBufferGeometry || o.isInstancedMesh); }, () => u()); }
  { let u; run('noTransparent', () => { u = hide((o) => o.material.transparent); }, () => u()); }
  { const pr = e.pixelRatio; run('halfRes', () => e.setPixelRatio(pr * 0.5), () => e.setPixelRatio(pr)); }
  { const m = e.post.msaa; run('msaa0', () => { e.post.msaa = 0; e.resize(); }, () => { e.post.msaa = m; e.resize(); }); }
  return out;
};
