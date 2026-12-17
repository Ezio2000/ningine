// Performance probes, injected next to tools/debug/sim.js: perf() ms per frame by subsystem, gpu() frame time with the rasteriser waited for,
// census() / heavy() triangles per mesh, ablate() frame time with one feature switched off at a time, busy() a repeatable heavy battle to measure in.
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
