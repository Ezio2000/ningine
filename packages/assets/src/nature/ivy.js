// Vines drape over the lip of a cliff. Use the actual edges of the rendered mesh, including the overhanging skirts of islands.
// They come last, and hang only where there is room (stage.room): a vine does not grow through a root, a rock or a gate that was there before it.
// All leaves on a stage share one batch. No block, footprint, shadow map pass or draw from the stage RNG.
import { THREE, RNG, toon } from 'ningine';

/** half the width of a patch of vines, leaves and all */
const WIDE = 0.9;

export function hangIvy(stage, { density = 0.1, flowers = 0xffe1b0, green = 0x78ac35 } = {}) {
  const rng = new RNG(stage.def.seed + 137), positions = [], normals = [], colors = [], indices = [], col = new THREE.Color();
  const patch = (x, y, z, dx, dz, fall, reach) => {
    // A folded leaf: its spine is lighter than the two tips. The local axes are across and out of the wall.
    const leaf = (s, h, out, span, len, color) => {
      const i = positions.length / 3;
      const vertex = (u, v, w, k) => {
        positions.push(x + dx * (out + w) - dz * (s + u), y - h - v, z + dz * (out + w) + dx * (s + u));
        normals.push(dx * 0.6, 0.8, dz * 0.6); colors.push(col.r * k, col.g * k, col.b * k);
      };
      col.set(color);
      vertex(0, 0, 0, 0.64); vertex(span * 0.48 - len * 0.29, len * 0.37, len * 0.42, 0.82);
      vertex(span * 0.42, len * 0.32, len * 0.55, 1.36); vertex(span * 0.48 + len * 0.29, len * 0.39, len * 0.42, 0.95);
      vertex(span, len, len * 0.56, 1.09);
      indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 4, i, i + 2, i + 3, i + 3, i + 2, i + 4);
    };
    const count = rng.int(2, 4);
    for (let arm = 0; arm < count; arm++) {
      const len = Math.min(fall + 0.6, rng.range(1.3, 3.5)) * (arm ? rng.range(0.4, 0.85) : 1);
      const offset = (arm % 2 ? -1 : 1) * Math.ceil(arm / 2) * 0.29, bloom = rng.chance(0.2);
      for (let h = 0, i = 0; h < len; h += 0.19, i++) {
        const s = offset + 0.09 * Math.sin(h * 3 + arm), out = reach * Math.min(1, h / fall) + 0.04;
        const size = (1 - h / len * 0.48) * rng.range(0.34, 0.54);
        leaf(s, h, out, (i % 2 ? -1 : 1) * size * 0.75, size, rng.pick([green, 0xb4ce41, 0x598f2e]));
        if (bloom && i % 3 === 1) leaf(s, h, out + 0.22, 0.05, 0.19, flowers);
      }
    }
  };
  const anchors = [];
  const grow = (mesh) => {
    const geo = mesh.geometry, p = geo.attributes.position, a = geo.index.array;
    for (let i = 0; i < a.length; i++) {
      const j = a[i], k = a[i % 3 === 2 ? i - 2 : i + 1], y = p.getY(j), fall = y - p.getY(k);
      if (fall < 1.45 || !rng.chance(density)) continue;
      const x = p.getX(j), z = p.getZ(j), dx = p.getX(k) - x, dz = p.getZ(k) - z, reach = Math.hypot(dx, dz);
      if (Math.abs(x) > stage.W / 2 + 1 || Math.abs(z) > stage.D / 2 + 1 || reach < 0.02 || reach > 1.2) continue;
      if (stage.yAt(x - dx, z - dz) > y + 0.9 || anchors.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 3.24)) continue;
      if (stage.room(x + dx / 2, z + dz / 2, WIDE) < 1) continue;
      anchors.push([x, z]); patch(x, y, z, dx / reach, dz / reach, fall, reach);
    }
  };
  if (stage.terrain) grow(stage.terrain);
  for (const island of stage.islands) grow(island.mesh);
  if (!indices.length) return;
  const geo = new THREE.BufferGeometry();
  for (const [key, data] of [['position', positions], ['normal', normals], ['color', colors]]) geo.setAttribute(key, new THREE.Float32BufferAttribute(data, 3));
  geo.setIndex(indices);
  const m = new THREE.Mesh(geo, toon(stage.atm, { vertexColors: true, side: THREE.DoubleSide, rim: 0.12 }));
  m.userData.soft = true; stage.root.add(m);
}
