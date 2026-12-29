// Clouds along the horizon. Two banks of them, painted (packages/assets/src/textures/painted) in greys, so that every theme can give them its own light: `fair` — heaps of cumulus with clear sky between
// them — and `heavy`, one long front of them. A sheet holds how light the cloud is in its upper half and where there is any in its lower one (engine: render/sky, GLSL_SKY).
import * as N from 'ningine';
const { THREE } = N;
/** where the sheets lie, seen from the page */
export const SKIES = { base: 'textures/' };
const NAMES = ['fair', 'heavy'], store = N.resources.scope('sky:');
const fetchSheet = async (name) => {
  const r = await fetch(`${SKIES.base}clouds_${name}.webp`); if (!r.ok) throw new Error(`sky ${name}: HTTP ${r.status}`); const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
};
/** have them all: before the first sky is built */
export const loadSkies = () => Promise.all(NAMES.map((n) => store.get(n, () => { const p = fetchSheet(n).then((t) => (p.sheet = t)); p.catch(() => store.drop(n)); return p; })));
/** the sheet of that name, if it has been loaded (a Stage's `cloudBank`) */
export const cloudBank = (name) => (store.has(name) ? store.get(name, () => null).sheet || null : null);
