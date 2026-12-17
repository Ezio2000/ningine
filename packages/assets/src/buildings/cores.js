// Elemental cores — carved pedestal, element head (or device head), floating crystal and rings.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, shadeY, ringGeo } from '../craft.js';
import { EL } from '../themes/elements.js';
import { mat, plainMat, withOutline } from '../materials/materials.js';
// ── elemental core turret: carved pedestal + element head + floating crystal + rings ──
function pedestalGeo() {
  return G('pedestal', () => {
    const prof = N.smoothPts([[0.0, 0], [0.62, 0], [0.66, 0.1], [0.52, 0.2], [0.4, 0.34], [0.34, 0.6], [0.36, 0.85], [0.5, 1.0], [0.56, 1.1], [0.46, 1.18], [0.0, 1.2]], 3);
    const g = N.lathe(prof, 14); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + Math.cos(a * 7) * 0.035 * (p.getY(i) > 0.25 && p.getY(i) < 0.95 ? 1 : 0); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals();
    N.paint(g, (x, y) => { const c = new THREE.Color(0xe6e2f2); if (y > 0.96 && y < 1.16) c.set(0xf0c868); else if (y > 0.17 && y < 0.27) c.set(0xe8bc58); else if (y < 0.12) c.set(0x9c98b4); else c.multiplyScalar(0.78 + 0.22 * y); return c; });
    return g;
  });
}
function crystalGeo(el) {
  return G('crystal' + el, () => {
    const e = EL[el]; let g = new THREE.OctahedronGeometry(0.3, 0); g.scale(0.72, 1.3, 0.72); g.deleteAttribute('uv'); g = N.facet(g);
    const cm = new THREE.Color(e.color).lerp(new THREE.Color(e.hi), 0.35); N.paint(g, shadeY(e.dark, cm.getHex(), -0.5, 0.35)); N.glow(g, (x, y) => 0.3 + 0.35 * N.sat(y * 1.5 + 0.5)); return g;
  });
}
function headGeo(el) {
  return G('head' + el, () => {
    const e = EL[el], parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    if (el === 'fire') { // brazier bowl with three flame-tongue prongs
      col(N.lathe(N.smoothPts([[0.0, 1.16], [0.3, 1.18], [0.52, 1.34], [0.6, 1.52], [0.54, 1.56], [0.42, 1.44], [0.0, 1.38]], 3), 12), shadeY(0x7a3020, 0xffa040, 1.15, 1.6));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; col(N.tube(N.smoothPts([[Math.cos(a) * 0.5, 1.45, Math.sin(a) * 0.5], [Math.cos(a) * 0.72, 1.75, Math.sin(a) * 0.72], [Math.cos(a + 0.5) * 0.5, 2.1, Math.sin(a + 0.5) * 0.5]], 4), (t) => 0.09 * (1 - t * 0.85), 5), shadeY(0xc84a20, 0xffd060, 1.4, 2.1), 0.5); }
    } else if (el === 'water') { // lotus basin
      col(N.lathe(N.smoothPts([[0.0, 1.16], [0.25, 1.2], [0.6, 1.3], [0.7, 1.42], [0.6, 1.4], [0.3, 1.32], [0.0, 1.3]], 3), 14), shadeY(0x2a68c0, 0x9ad8ff, 1.15, 1.45));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = N.blob(0.26, 1, null, 0, 1, [0.55, 1, 0.16]); N.xform(b, { r: [0.6, 0, 0] }); N.xform(b, { t: [0, 1.46, 0.62], }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x3a88e0, 0xd0f0ff, 1.25, 1.7), 0.25); }
    } else if (el === 'volt') { // twin tuning prongs
      for (const s of [-1, 1]) col(N.tube(N.smoothPts([[s * 0.2, 1.15, 0], [s * 0.55, 1.4, 0], [s * 0.52, 1.9, 0], [s * 0.22, 2.25, 0]], 4), (t) => 0.1 * (1 - t * 0.6), 6), shadeY(0x5a38a8, 0xe0c8ff, 1.2, 2.25), 0.4);
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.3, 1.3], [0, 1.34]], 10), 0x8a6ad8);
    } else if (el === 'ice') { // frost spires
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, r = 0.42; let g = new THREE.ConeGeometry(0.16, 0.9, 5); g.deleteAttribute('uv'); g = N.facet(g); N.xform(g, { t: [0, 0.45, 0] }); N.xform(g, { r: [0.5, 0, 0] }); N.xform(g, { r: [0, a, 0] }); N.xform(g, { t: [Math.sin(a) * r, 1.2, Math.cos(a) * r] }); col(g, shadeY(0x5ab8e8, 0xf0ffff, 1.2, 1.9), 0.5); }
      col(N.lathe([[0, 1.16], [0.4, 1.18], [0.34, 1.3], [0, 1.32]], 10), 0xa8dcf0);
    } else if (el === 'wind') { // three swept blades
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, aa = a + t * 1.7, rr = 0.25 + t * 0.5; pts.push([Math.cos(aa) * rr, 1.25 + t * 0.75, Math.sin(aa) * rr]); } col(N.tube(pts, (t) => 0.13 * (1 - t * 0.8), 5, { ellipse: 0.35 }), shadeY(0x2a9a80, 0xd0fff0, 1.2, 2.0), 0.4); }
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.28, 1.32], [0, 1.36]], 10), 0x58c8a8);
    } else if (el === 'stone') { // heavy monolith jaws
      for (const s of [-1, 1]) { const g = N.softBox(0.3, 0.95, 0.62, { bevel: 0.07, seg: 3, noise, amp: 0.03 }); N.xform(g, { r: [0, 0, -s * 0.28] }); N.xform(g, { t: [s * 0.42, 1.6, 0] }); col(g, shadeY(0x9a7a3a, 0xffe090, 1.2, 2.1), 0.15); }
      col(N.lathe([[0, 1.16], [0.5, 1.18], [0.46, 1.34], [0, 1.38]], 6), 0xc8a050);
    } else { // flora: bud with petals
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.22], [0.36, 1.45], [0.2, 1.7], [0, 1.78]], 3), 10), shadeY(0x4a9a28, 0xd8ff80, 1.15, 1.8), 0.2);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, b = N.blob(0.3, 1, null, 0, 1, [0.5, 1, 0.14]); N.xform(b, { r: [0.75, 0, 0] }); N.xform(b, { t: [0, 1.42, 0.5] }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x5aaa30, 0xe8ffa0, 1.2, 1.7), 0.15); }
    }
    return N.merge(parts);
  });
}
/** heads of the element devices — utility pieces that shape the field instead of shooting at it */
function devHeadGeo(dev) {
  return G('dev' + dev, () => {
    const parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    if (dev === 'fountain') { // two-tier basin with arcing jets
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.18], [0.78, 1.3], [0.9, 1.46], [0.8, 1.44], [0.4, 1.34], [0, 1.32]], 3), 16), shadeY(0x2a68c0, 0xa8dcff, 1.15, 1.5));
      col(N.lathe(N.smoothPts([[0, 1.3], [0.14, 1.32], [0.12, 1.62], [0.42, 1.72], [0.5, 1.84], [0.4, 1.82], [0, 1.74]], 3), 12), shadeY(0x3a88e0, 0xd8f4ff, 1.3, 1.85));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.3, 1.8, cz * 0.3], [cx * 0.52, 2.02, cz * 0.52], [cx * 0.72, 1.86, cz * 0.72], [cx * 0.8, 1.5, cz * 0.8]], 4), (t) => 0.05 * (1 - t * 0.5), 5), shadeY(0x58b4ff, 0xeafaff, 1.5, 2.05), 0.7); }
    } else if (dev === 'jet') { // furnace with a horn nozzle pointing +z
      col(N.lathe(N.smoothPts([[0, 1.16], [0.34, 1.18], [0.56, 1.4], [0.5, 1.7], [0.3, 1.86], [0, 1.9]], 3), 12), shadeY(0x6a2818, 0xff9a40, 1.15, 1.9));
      const horn = N.lathe(N.smoothPts([[0.14, 0], [0.18, 0.3], [0.3, 0.62], [0.36, 0.7], [0.26, 0.7], [0.2, 0.5], [0.1, 0.1]], 3), 10); N.xform(horn, { r: [Math.PI / 2, 0, 0] }); N.xform(horn, { t: [0, 1.52, 0.3] }); col(horn, (x, y, z) => new THREE.Color(0x8a3a20).lerp(new THREE.Color(0xffd070), N.sat((z - 0.3) / 0.7)), 0.4);
      for (const sd of [-1, 1]) { const fin = N.blob(0.3, 1, null, 0, 1, [0.14, 0.9, 0.6]); N.xform(fin, { r: [0, 0, -sd * 0.5] }); N.xform(fin, { t: [sd * 0.52, 1.72, -0.1] }); col(fin, shadeY(0xa03818, 0xffc060, 1.4, 2.0), 0.3); }
    } else if (dev === 'pylon') { // slender conductor spire with insulator discs
      col(N.tube([[0, 1.16, 0], [0, 1.7, 0], [0, 2.05, 0]], (t) => 0.2 * (1 - t * 0.7), 7), shadeY(0x4a2a98, 0xd8c0ff, 1.15, 2.05), 0.3);
      for (const [y, r] of [[1.36, 0.44], [1.62, 0.34], [1.86, 0.24]]) col(N.lathe([[0, y - 0.04], [r, y - 0.03], [r * 1.05, y + 0.01], [r * 0.7, y + 0.06], [0, y + 0.07]], 12), shadeY(0x7a5ad0, 0xf0e4ff, y - 0.05, y + 0.08), 0.5);
      for (const sd of [-1, 1]) col(N.tube(N.smoothPts([[sd * 0.2, 1.3, 0], [sd * 0.56, 1.5, 0], [sd * 0.46, 1.95, 0]], 4), (t) => 0.05 * (1 - t * 0.6), 5), 0xb090ff, 0.5);
    } else if (dev === 'lantern') { // hexagonal frost lantern: posts, floor, hanging-eave roof
      col(N.lathe([[0, 1.16], [0.56, 1.18], [0.6, 1.28], [0.5, 1.34], [0, 1.36]], 6), shadeY(0x4a98c8, 0xc8ecff, 1.15, 1.36));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; col(N.tube([[Math.cos(a) * 0.5, 1.32, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 2.62, Math.sin(a) * 0.5]], 0.04, 5), 0xd8f4ff, 0.3); }
      col(N.lathe(N.smoothPts([[0.74, 2.56], [0.6, 2.64], [0.3, 2.84], [0.08, 3.06], [0, 3.16]], 3), 6), shadeY(0x3a88c0, 0xf0ffff, 2.55, 3.16), 0.2);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; let ic = new THREE.ConeGeometry(0.06, 0.3, 4); ic.deleteAttribute('uv'); ic = N.facet(ic); N.xform(ic, { r: [Math.PI, 0, 0] }); N.xform(ic, { t: [Math.cos(a) * 0.68, 2.42, Math.sin(a) * 0.68] }); col(ic, 0xeaffff, 0.6); }
    } else if (dev === 'bellows') { // a great horn facing +z between two vanes
      const horn = N.lathe(N.smoothPts([[0.1, 0], [0.16, 0.25], [0.34, 0.6], [0.6, 0.86], [0.66, 0.9], [0.54, 0.86], [0.28, 0.56], [0.08, 0.1]], 3), 14); N.xform(horn, { r: [Math.PI / 2, 0, 0] }); N.xform(horn, { t: [0, 1.66, -0.3] }); col(horn, (x, y, z) => new THREE.Color(0x1a8a70).lerp(new THREE.Color(0xd8fff0), N.sat((z + 0.3) / 0.9)), 0.3);
      col(N.lathe(N.smoothPts([[0, 1.16], [0.34, 1.18], [0.3, 1.4], [0.16, 1.5], [0, 1.52]], 3), 10), shadeY(0x2a9a80, 0x9af0d0, 1.15, 1.52));
      for (const sd of [-1, 1]) { const v = N.blob(0.36, 1, null, 0, 1, [0.1, 1, 0.75]); N.xform(v, { r: [0.5, 0, -sd * 0.25] }); N.xform(v, { t: [sd * 0.5, 1.9, -0.36] }); col(v, shadeY(0x2aa888, 0xe8fff8, 1.6, 2.3), 0.3); }
    } else { // pod: a fat bulb with a split crown and curling tendrils
      col(N.blob(0.52, 2, noise, 0.06, 1.4, [1, 0.92, 1]), shadeY(0x3a8a20, 0xc8f060, -0.5, 0.5)); N.xform(parts[0], { t: [0, 1.62, 0] });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, b = N.blob(0.36, 1, null, 0, 1, [0.6, 1, 0.16]); N.xform(b, { r: [0.5, 0, 0] }); N.xform(b, { t: [0, 2.06, 0.3] }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x5aaa30, 0xf0ffa0, 1.9, 2.4), 0.2); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.4, 1.3, cz * 0.4], [cx * 0.78, 1.36, cz * 0.78], [cx * 0.86, 1.66, cz * 0.86], [cx * 0.66, 1.76, cz * 0.66]], 4), (t) => 0.06 * (1 - t * 0.7), 5), 0x6ab830); }
      col(N.lathe([[0, 1.16], [0.4, 1.18], [0.34, 1.3], [0, 1.32]], 10), 0x4a9a28);
    }
    return N.merge(parts);
  });
}
/** 灵座: a core's pedestal with nothing set in it yet — a pale ring waits over the empty socket */
export function seatMesh(ctx) {
  const group = new THREE.Group(), ped = withOutline(new THREE.Mesh(pedestalGeo(), plainMat(ctx, 'ped', { rim: 0.4, spec: 0.3 }))); ped.castShadow = true; group.add(ped);
  const pale = () => N.toon(ctx.atm, { color: 0xe8e4ff, emissive: 0xcfc8ff, glowAll: 0.4, rim: 0 });
  const band = new THREE.Mesh(ringGeo(0.4, 0.04), mat(ctx, 'ringseat', pale)); band.position.y = 0.66; group.add(band);
  const halo = new THREE.Mesh(ringGeo(0.5, 0.02), mat(ctx, 'ringseat', pale)); halo.position.y = 1.62; halo.rotation.x = 0.28; group.add(halo);
  return group;
}
/**
 * returns {group, crystal, rings[], head, ped, second, gem}
 * o.second: the element of a second core sharing the pedestal — a crystal of its own (`second`), to circle the first, and a band in its colour
 * o.rider: an element set into the core — a small gem (`gem`) to orbit it, and a thin band
 */
export function coreMesh(ctx, el, dev = null, o = {}) {
  const e = EL[el], group = new THREE.Group();
  const ped = withOutline(new THREE.Mesh(pedestalGeo(), plainMat(ctx, 'ped', { rim: 0.4, spec: 0.3 }))); ped.castShadow = true; group.add(ped);
  const head = withOutline(new THREE.Mesh(dev ? devHeadGeo(dev) : headGeo(el), mat(ctx, 'head' + el, () => N.toon(ctx.atm, { vertexColors: true, emissive: e.color, rim: 0.6, rimColor: e.hi, outline: 0.015, spec: 0.5 })))); head.castShadow = true; group.add(head);
  const crystal = new THREE.Mesh(crystalGeo(el), mat(ctx, 'cry' + el, () => N.toon(ctx.atm, { vertexColors: true, emissive: e.color, rim: 0.7, rimColor: e.hi, spec: 0.9 }))); crystal.position.y = 2.2; if (dev) crystal.scale.setScalar(0.62); group.add(crystal);
  const band = new THREE.Mesh(ringGeo(0.4, 0.04), mat(ctx, 'ring' + el, () => N.toon(ctx.atm, { color: e.color, emissive: e.color, glowAll: 0.55, rim: 0 }))); band.position.y = 0.66; group.add(band);
  const rings = []; for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(ringGeo(0.5 + i * 0.16, 0.02), mat(ctx, 'ring' + el, () => N.toon(ctx.atm, { color: e.color, emissive: e.color, glowAll: 0.55, rim: 0 }))); r.position.y = 2.2; r.rotation.set(0.5 + i * 0.8, 0, 0.3 * i); group.add(r); rings.push(r); }
  const cry = (e2, k) => { const m = new THREE.Mesh(crystalGeo(e2), mat(ctx, 'cry' + e2, () => N.toon(ctx.atm, { vertexColors: true, emissive: EL[e2].color, rim: 0.7, rimColor: EL[e2].hi, spec: 0.9 }))); m.position.y = 2.2; m.scale.setScalar(k); group.add(m); return m; };
  const belt = (e2, y, r, tr) => { const m = new THREE.Mesh(ringGeo(r, tr), mat(ctx, 'ring' + e2, () => N.toon(ctx.atm, { color: EL[e2].color, emissive: EL[e2].color, glowAll: 0.55, rim: 0 }))); m.position.y = y; group.add(m); };
  let second = null, gem = null;
  if (o.second) { second = cry(o.second, dev ? 0.62 : 1); second.position.x = 0.34; crystal.position.x = -0.34; belt(o.second, 0.86, 0.4, 0.04); }
  if (o.rider) { gem = cry(o.rider, 0.45); gem.position.set(0.6, 1.78, 0.25); belt(o.rider, o.second ? 1.02 : 0.86, 0.37, 0.025); }
  return { group, crystal, rings, head, ped, second, gem };
}
