// Elemental cores — carved pedestal, element head (or device head), a floating crystal and the shards that circle it.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, part, shadeY, bandGeo, orbitGeo } from '../craft.js';
import { EL } from '../themes/elements.js';
import { mat, plainMat, withOutline } from '../materials/materials.js';
// ── elemental core turret: carved pedestal + element head + floating crystal + two orbits of shards ──
const STONE = shadeY(0xa39b98, 0xf1ddc5, 0, 1.15), BRONZE = shadeY(0x9c571d, 0xffcd70, 0.9, 1.05);
/** two shallow steps, a fluted drum, a bronze collar and a capital with a socket in it */
function pedestalGeo() {
  return G('pedestal', () => {
    const drum = N.lathe(N.smoothPts([[0.48, 0.2], [0.4, 0.3], [0.345, 0.48], [0.33, 0.66], [0.36, 0.84], [0.44, 0.96]], 2), 24), p = drum.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = 1 - 0.075 * Math.pow(Math.abs(Math.sin(a * 6)), 0.6) * N.smoothstep(0.24, 0.36, y) * N.smoothstep(0.94, 0.82, y); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } drum.computeVertexNormals();
    return N.merge([
      part(N.lathe([[0, 0], [0.63, 0], [0.66, 0.025], [0.66, 0.095], [0.63, 0.12], [0, 0.12]], 20), STONE), part(N.lathe([[0, 0.11], [0.525, 0.11], [0.55, 0.135], [0.55, 0.19], [0.52, 0.215], [0, 0.215]], 20), STONE), part(drum, shadeY(0x52435a, 0x847c89, 0.24, 0.95)),
      part(N.lathe([[0.4, 0.22], [0.49, 0.24], [0.45, 0.31], [0.38, 0.32]], 12), shadeY(0x8a501e, 0xffce75, 0.22, 0.31)),
      part(N.lathe([[0.3, 0.92], [0.47, 0.925], [0.5, 0.965], [0.47, 1.005], [0.3, 1.01]], 20), BRONZE), part(N.lathe([[0, 0.99], [0.54, 0.99], [0.585, 1.03], [0.585, 1.115], [0.545, 1.16], [0.44, 1.165], [0.4, 1.13], [0, 1.12]], 20), STONE),
    ]);
  }, 0.42);
}
function crystalGeo(el) {
  return G('crystal' + el, () => {
    const e = EL[el], c = new THREE.Color(), hi = new THREE.Color(e.hi);
    const g = N.facet(N.lathe([[0, -0.39], [0.24, -0.1], [0.21, 0.09], [0, 0.42]], 5));
    N.paint(g, (x, y, z, nx, ny, nz) => c.set(e.dark).lerp(hi, N.sat(0.56 + y * 0.96 + nx * 0.21 + nz * 0.12)));
    N.glow(g, (x, y) => 0.24 + 0.28 * N.sat(y * 1.5 + 0.5)); return g;
  }, 0);
}
function headGeo(el) {
  return G('head' + el, () => {
    const parts = [], col = (g, c, gl = 0) => { parts.push(part(g, c, gl * 0.62)); return g; };   // Keep the bright edge readable in the shade without washing out the socket.
    if (el === 'fire') { // gilt brazier with three twisting tongues of flame
      col(N.lathe([[0, 1.16], [0.31, 1.18], [0.48, 1.25], [0.61, 1.42], [0.58, 1.47], [0.49, 1.4], [0, 1.35]], 16), shadeY(0x783424, 0xffb749, 1.15, 1.45));
      col(N.lathe([[0.57, 1.39], [0.65, 1.42], [0.62, 1.5], [0.54, 1.49]], 16), shadeY(0xcc761e, 0xffe28e, 1.39, 1.5), 0.08);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU, h = 2.16 - 0.11 * i;
        const prong = N.tube(N.smoothPts([[0.27, 1.38, 0], [0.48, 1.61, 0.05], [0.4, 1.83, 0.15], [0.34, h, 0.32]], 2), (t) => 0.013 + 0.22 * (1 - t) * (0.7 + Math.sin(t * Math.PI)), 7);
        col(prong.rotateY(a), shadeY(0xd43713, 0xffd457, 1.42, h), 0.53);
      }
    } else if (el === 'water') { // two offset whorls of faceted lotus petals
      col(N.lathe([[0, 1.16], [0.25, 1.2], [0.55, 1.31], [0.6, 1.38], [0.5, 1.4], [0, 1.34]], 14), shadeY(0x164994, 0xaeefff, 1.15, 1.41));
      for (let i = 0; i < 12; i++) {
        const inner = i % 2, a = i * TAU / 12, h = inner ? 1.92 : 1.66;
        const petal = N.facet(N.lathe([[0, 0], [0.18, 0.21], [0.15, 0.44], [0, 0.7]], 5)).scale(1, 1, 0.39);
        petal.rotateX(inner ? 0.39 : 0.96).translate(0, 1.29, 0.21).rotateY(a);
        col(petal, shadeY(inner ? 0x287fd3 : 0x135ba9, 0xbff9ff, 1.3, h), 0.36);
      }
    } else if (el === 'volt') { // twin tuning prongs
      for (const s of [-1, 1]) col(N.tube(N.smoothPts([[s * 0.2, 1.15, 0], [s * 0.55, 1.4, 0], [s * 0.52, 1.9, 0], [s * 0.22, 2.25, 0]], 4), (t) => 0.125 * (1 - t * 0.58), 6), shadeY(0x40208a, 0xead0ff, 1.19, 2.25), 0.36);
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.3, 1.3], [0, 1.34]], 10), 0x8a6ad8);
    } else if (el === 'ice') { // frost spires
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, r = 0.42; let g = new THREE.ConeGeometry(0.16, 0.9, 5); g.deleteAttribute('uv'); g = N.facet(g); N.xform(g, { t: [0, 0.45, 0] }); N.xform(g, { r: [0.5, 0, 0] }); N.xform(g, { r: [0, a, 0] }); N.xform(g, { t: [Math.sin(a) * r, 1.2, Math.cos(a) * r] }); col(g, shadeY(0x5ab8e8, 0xf0ffff, 1.2, 1.9), 0.5); }
      col(N.lathe([[0, 1.16], [0.4, 1.18], [0.34, 1.3], [0, 1.32]], 10), 0xa8dcf0);
    } else if (el === 'wind') { // three swept blades
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, aa = a + t * 1.7, rr = 0.25 + t * 0.5; pts.push([Math.cos(aa) * rr, 1.25 + t * 0.75, Math.sin(aa) * rr]); } col(N.tube(pts, (t) => 0.18 * (1 - t * 0.8), 6, { ellipse: 0.56 }), shadeY(0x2a9a80, 0xd0fff0, 1.2, 2.0), 0.4); }
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.28, 1.32], [0, 1.36]], 10), 0x58c8a8);
    } else if (el === 'stone') { // heavy monolith jaws
      for (const s of [-1, 1]) { const g = N.softBox(0.3, 0.95, 0.62, { bevel: 0.07, seg: 3, noise, amp: 0.03 }); N.xform(g, { r: [0, 0, -s * 0.28] }); N.xform(g, { t: [s * 0.42, 1.6, 0] }); col(g, shadeY(0x995420, 0xffdf89, 1.2, 2.1), 0.24); }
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
    const parts = [], col = (g, c, gl = 0) => { parts.push(part(g, c, gl * 0.45)); return g; };
    if (dev === 'fountain') { // two-tier basin with arcing jets
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.18], [0.66, 1.3], [0.77, 1.46], [0.68, 1.44], [0.38, 1.34], [0, 1.32]], 3), 16), shadeY(0x2a68c0, 0xa8dcff, 1.15, 1.5));
      col(N.lathe(N.smoothPts([[0, 1.3], [0.14, 1.32], [0.12, 1.62], [0.42, 1.72], [0.5, 1.84], [0.4, 1.82], [0, 1.74]], 3), 12), shadeY(0x3a88e0, 0xd8f4ff, 1.3, 1.85));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.3, 1.8, cz * 0.3], [cx * 0.5, 2.02, cz * 0.5], [cx * 0.64, 1.86, cz * 0.64], [cx * 0.69, 1.5, cz * 0.69]], 4), (t) => 0.05 * (1 - t * 0.5), 5), shadeY(0x58b4ff, 0xeafaff, 1.5, 2.05), 0.7); }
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
  const group = new THREE.Group(), ped = withOutline(new THREE.Mesh(pedestalGeo(), plainMat(ctx, 'ped', { rim: 0.22, spec: 0.18 }))); ped.castShadow = true; group.add(ped);
  const pale = () => N.toon(ctx.atm, { color: 0x9d97cc, emissive: 0xcfc8ff, glowAll: 0.1, rim: 0.2 });
  const band = new THREE.Mesh(bandGeo(0.4, 0.04), mat(ctx, 'ringseat', pale)); band.position.y = 0.66; group.add(band);
  const halo = new THREE.Mesh(orbitGeo(0.42, 4, 0.07), mat(ctx, 'ringseat', pale)); halo.position.y = 1.62; halo.rotation.x = 0.18; group.add(halo);   // an empty cradle: a few pale shards hang where a crystal will be
  return group;
}
/** returns {group, crystal, rings[], head, ped} */
export function coreMesh(ctx, el, dev = null) {
  const e = EL[el], group = new THREE.Group();
  const ped = withOutline(new THREE.Mesh(pedestalGeo(), plainMat(ctx, 'ped', { rim: 0.22, spec: 0.18 }))); ped.castShadow = true; group.add(ped);
  const head = withOutline(new THREE.Mesh(dev ? devHeadGeo(dev) : headGeo(el), mat(ctx, 'head' + el, () => N.toon(ctx.atm, { vertexColors: true, emissive: e.color, rim: 0.36, rimColor: e.hi, outline: 0.015, spec: 0.35 })))); head.castShadow = true; group.add(head);
  const crystal = new THREE.Mesh(crystalGeo(el), mat(ctx, 'cry' + el, () => N.toon(ctx.atm, { vertexColors: true, emissive: e.color, rim: 0.5, rimColor: e.hi, spec: 0.8 }))); crystal.position.y = 2.2; if (dev) crystal.scale.setScalar(0.62); group.add(crystal);
  const band = new THREE.Mesh(bandGeo(0.4, 0.04), mat(ctx, 'ring' + el, () => N.toon(ctx.atm, { color: e.color, emissive: e.color, glowAll: 0.3, rim: 0 }))); band.position.y = 0.66; group.add(band);
  const rings = []; for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(orbitGeo(0.5 + i * 0.16, 3 + i, 0.075), mat(ctx, 'ring' + el, () => N.toon(ctx.atm, { color: e.color, emissive: e.color, glowAll: 0.3, rim: 0 }))); r.position.y = 2.2; r.rotation.set(0.5 + i * 0.8, 0, 0.3 * i); group.add(r); rings.push(r); }
  return { group, crystal, rings, head, ped };
}
