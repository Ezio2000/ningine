// Clipping audit, injected into the running game by tools/test/clip.cjs (or pasted into the console): who stands inside whom.
// The stage is cut into upright columns. Every solid thing is asked, column by column, where it is inside: the triangles a column goes through, and which way each faces, say so (the winding number). Two
// things that are inside at one height in one column stand in each other there. Leaves on cards, glass, water and sky are nothing one could stand in.
//   clips()          the stage as it is now, in play and a little round it → {things, pairs: [{a, b, m3, deep}], turf: [{thing, blades}], sunk: [{bridge, metres, deep}]}: pairs that share room above the
//                    ground; tufts and flowers that come up through the top of something they are rooted under; bridges that run through the edge of a bank
//   jostle()         the creatures as they are drawn now → {foot, deep, pairs, wings, stack, through: [[who, what]]}: how many are on foot; how many pairs of them reach into each other, and how many deeply; how many
//                    fly, how many pairs of those lie deep over one another as seen from above (whatever their heights), and what any of them is flying through (needs a clips() before it: that has read the scenery)
(() => {
  const H = 0.12, OX = 0.0137, OZ = 0.0091, key = (i, j) => (i + 4096) * 8192 + (j + 4096), cell = (x, z) => key(Math.round((x - OX) / H), Math.round((z - OZ) / H)); let cols = new Map(), things = [];
  /** the triangles of a mesh, in the world */
  const read = (o, e, out) => { const q = o.geometry, P = q.attributes.position, ix = q.index, L = q.userData.lods, s = L ? L[0].start : 0, n = L ? L[0].count : ix ? ix.count : P.count; for (let i = s; i < s + n; i++) { const v = ix ? ix.getX(i) : i, x = P.getX(v), y = P.getY(v), z = P.getZ(v); out.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } };
  /** a thing as columns of [from, to, from, to, …] */
  const carve = (t, id) => {
    const T = t.tri, hits = new Map(); let low = 1e9;
    for (let q = 0; q < T.length; q += 9) {
      const ax = T[q], ay = T[q + 1], az = T[q + 2], bx = T[q + 3], by = T[q + 4], bz = T[q + 5], cx = T[q + 6], cy = T[q + 7], cz = T[q + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); low = Math.min(low, ay, by, cy); if (Math.abs(d) < 1e-9) continue;
      for (let i = Math.ceil((Math.min(ax, bx, cx) - OX) / H); i <= (Math.max(ax, bx, cx) - OX) / H; i++) for (let j = Math.ceil((Math.min(az, bz, cz) - OZ) / H); j <= (Math.max(az, bz, cz) - OZ) / H; j++) {
        const x = i * H + OX, z = j * H + OZ, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const k = key(i, j); let a = hits.get(k); if (!a) hits.set(k, (a = [])); a.push([u * ay + v * by + (1 - u - v) * cy, d > 0 ? 1 : -1]); }
    }
    for (const [k, a] of hits) { a.sort((p, r) => r[0] - p[0]); let w = 0, top = 0; const iv = []; for (const [y, s] of a) { const was = w; w += s; if (was === 0 && w !== 0) top = y; else if (was !== 0 && w === 0 && top - y > 0.004) iv.push(y, top); } if (w !== 0 && top - low > 0.004) iv.push(low, top); if (!iv.length) continue; let c = cols.get(k); if (!c) cols.set(k, (c = [])); c.push([id, iv]); }
  };
  window.clips = ({ least = 0.01 } = {}) => {
    const g = __g.game, st = g.stage, root = st.root; g.cull(); root.updateMatrixWorld(true); cols = new Map(); things = [];
    const name = new Map(), nm = (o, s) => o && name.set(o, s); g.spawns.forEach((s) => nm(s.mesh, 'dead court')); nm(g.shrine.group, 'shrine'); g.nodes.forEach((n) => nm(n.fl.group, 'blossom')); g.fixtures.forEach((f) => nm(f.mesh, f.env)); g.pieces.forEach((p) => nm(p.mesh, p.kind)); g.bridges.forEach((b) => nm(b.mesh, 'bridge')); g.enemies.forEach((e) => nm(e.group, null));
    const no = new Set([st.terrain, st.sky, ...st.islands.map((s) => s.mesh), ...st.waters.map((w) => w.mesh)]), D = (o) => o.material.defines || {}, solid = (o) => o.isMesh && !o.isInstancedMesh && o.name !== 'outline' && !o.material.transparent && o.material.side !== 1 && !D(o).ALPHA_CUT && !(o.material.uniforms && (o.material.uniforms.uSea || o.material.uniforms.uTipColor));
    const near = (x, z) => Math.abs(x) < st.W / 2 + 4 && Math.abs(z) < st.D / 2 + 4, flowers = [], stood = new Map();
    for (const c of root.children) {
      if (no.has(c) || name.get(c) === null || (!c.visible && !c.userData.inst)) continue; const I = c.userData.inst;
      if (I) { if (c.material.side === 1 || D(c).ALPHA_CUT) continue; for (let i = 0; i < I.n; i++) { const M = I.mats.subarray(i * 16, i * 16 + 16); if (I.ctr[i * 4 + 3] < -1e5 || !near(M[12], M[14])) continue; if (c.userData.soft) { flowers.push([M[12], M[13], M[14], Math.hypot(M[4], M[5], M[6]) * 0.5]); continue; }
        const k = M[12].toFixed(2) + ',' + M[14].toFixed(2); let t = stood.get(k); if (!t) { stood.set(k, (t = { name: D(c).TRIPLANAR ? 'rock' : 'tree', x: M[12], z: M[14], tri: [] })); things.push(t); } read(c, M, t.tri); } continue; }   // (a trunk and its crown are one tree)
      const e = c.matrixWorld.elements; if (!near(e[12], e[14])) continue; const t = { name: name.get(c) || 'prop', x: e[12], z: e[14], tri: [] }; c.traverseVisible((o) => { if (solid(o)) read(o, o.matrixWorld.elements, t.tri); }); if (t.tri.length) things.push(t);
    }
    things.forEach(carve); const say = (t) => `${t.name} (${t.x.toFixed(1)}, ${t.z.toFixed(1)})`, pairs = new Map(), turf = new Map();
    for (const [k, c] of cols) { if (c.length < 2) continue; const y0 = st.markAt((Math.floor(k / 8192) - 4096) * H + OX, ((k % 8192) - 4096) * H + OZ) + 0.02;
      for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { let s = 0; for (let p = 0; p < c[a][1].length; p += 2) for (let q = 0; q < c[b][1].length; q += 2) s += Math.max(0, Math.min(c[a][1][p + 1], c[b][1][q + 1]) - Math.max(c[a][1][p], c[b][1][q], y0)); if (!s) continue; const id = c[a][0] + '|' + c[b][0], r = pairs.get(id) || { a: say(things[c[a][0]]), b: say(things[c[b][0]]), m3: 0, deep: 0 }; r.m3 += s * H * H; r.deep = Math.max(r.deep, s); pairs.set(id, r); } }
    const grow = (x, y, z, h) => { for (const [id, iv] of cols.get(cell(x, z)) || []) { const t = things[id]; if (t.name === 'tree') continue; for (let q = 0; q < iv.length; q += 2) if (iv[q] < y + h * 0.7 && iv[q + 1] > y + 0.02 && iv[q + 1] < y + h * 0.92) { turf.set(id, (turf.get(id) || 0) + 1); return; } } };   // (grass in a bush is grass in a bush)
    for (const m of st.grassMeshes || []) { const a = m.geometry.attributes.aOffset.array; for (let i = 0; i < m.userData.count; i++) if (a[i * 4 + 3] > 0) grow(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]); } for (const f of flowers) grow(...f);
    const sunk = []; for (const b of g.bridges) if (b.alive) { let m = 0, deep = 0; const n = Math.ceil(b.len / 0.1); for (let i = 0; i <= n; i++) { const t = i / n, x = b.a.x + (b.b.x - b.a.x) * t, z = b.a.z + (b.b.z - b.a.z) * t, d = [-0.45, -0.2, 0, 0.2, 0.45].map((u) => st.yAt(x + b.uz * b.width * u, z - b.ux * b.width * u)).sort((p, q) => q - p)[1] - b.topAt(t); if (d > 0.01) { m += 0.1; deep = Math.max(deep, d); } } if (m) sunk.push({ bridge: `(${b.a.x.toFixed(1)}, ${b.a.z.toFixed(1)})`, metres: m, deep }); }
    for (const t of things) t.tri = null; return { sunk, things: things.length, pairs: [...pairs.values()].filter((r) => r.m3 > least).sort((a, b) => b.m3 - a.m3), turf: [...turf].map(([id, blades]) => ({ thing: say(things[id]), blades })) };
  };
  /** a body's outline from above: a line with rounded ends → [x0, z0, x1, z1, r] */
  const spine = (e) => { const [l, w] = e.girth, p = e.group.position, h = Math.abs(l - w), s = Math.sin(e.yaw), c = Math.cos(e.yaw), ux = l >= w ? s : c, uz = l >= w ? c : -s; return [p.x - ux * h, p.z - uz * h, p.x + ux * h, p.z + uz * h, Math.min(l, w)]; };
  const off = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz, t = l > 1e-9 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l)) : 0; return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); }, turn = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const gap = (a, b) => (turn(a[0], a[1], a[2], a[3], b[0], b[1]) * turn(a[0], a[1], a[2], a[3], b[2], b[3]) < 0 && turn(b[0], b[1], b[2], b[3], a[0], a[1]) * turn(b[0], b[1], b[2], b[3], a[2], a[3]) < 0 ? 0 : Math.min(off(a[0], a[1], b), off(a[2], a[3], b), off(b[0], b[1], a), off(b[2], b[3], a)));
  window.jostle = () => {
    const E = __g.game.enemies.filter((e) => !e.dead && !e.airborne && e.spawnT > 0.8), F = E.filter((e) => !e.fly), S = F.map(spine), out = { foot: F.length, pairs: 0, deep: 0, wings: E.length - F.length, stack: 0, through: [] }, W = E.filter((e) => e.fly), T = W.map(spine);
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { if (Math.abs(F[i].group.position.y - F[j].group.position.y) > 1.6) continue; const d = S[i][4] + S[j][4] - gap(S[i], S[j]); if (d > 0.1) out.pairs++; if (d > 0.8 * Math.min(S[i][4], S[j][4])) out.deep++; }
    for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) if (T[i][4] + T[j][4] - gap(T[i], T[j]) > 0.8 * Math.min(T[i][4], T[j][4])) out.stack++;
    for (const e of W) { const p = e.group.position, s = spine(e), sn = Math.sin(e.yaw), cs = Math.cos(e.yaw); let hit = null; for (const [a, b] of [[0, 0], [e.girth[0], 0], [-e.girth[0], 0], [0, e.girth[1]], [0, -e.girth[1]]]) if (__g.game.stage.yAt(p.x + (sn * a + cs * b) * 0.85, p.z + (cs * a - sn * b) * 0.85) > p.y + 0.05) hit = 'the ground'; for (const t of [0, 0.5, 1]) for (const [id, iv] of cols.get(cell(s[0] + (s[2] - s[0]) * t, s[1] + (s[3] - s[1]) * t)) || []) for (let q = 0; q < iv.length; q += 2) if (Math.min(iv[q + 1], p.y + 0.4) - Math.max(iv[q], p.y - 0.2) > 0.1) hit = things[id].name; if (hit) out.through.push([e.kind, hit]); }
    return out;
  };
})();
