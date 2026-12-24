// ningine/resources — one keyed store for everything that is expensive to make and safe to share: textures, materials, geometries, prototypes.
// Nothing is loaded from disk: a resource is whatever `make()` returns the first time its key is asked for.
import { noiseTexture, particleAtlas, rippleTexture } from '../render/textures.js';

export class ResourceCache {
  constructor() { this.map = new Map(); }
  /** the resource under `key`, made on first use */
  get(key, make) { let r = this.map.get(key); if (r === undefined) this.map.set(key, (r = make())); return r; }
  has(key) { return this.map.has(key); }
  /** forget `key` (and release it, if it knows how) */
  drop(key) { const r = this.map.get(key); if (r && r.dispose) r.dispose(); return this.map.delete(key); }
  /** forget every key that starts with `prefix` (all of them when omitted) */
  clear(prefix = '') { for (const k of [...this.map.keys()]) if (String(k).startsWith(prefix)) this.drop(k); }
  /** a store of its own under a prefix: `scope('tex:').get('noise', …)` */
  scope(prefix) { const self = this; return { get: (k, make) => self.get(prefix + k, make), has: (k) => self.has(prefix + k), drop: (k) => self.drop(prefix + k), clear: () => self.clear(prefix) }; }
  get size() { return this.map.size; }
}

/** the process-wide store: asset libraries and games share it so the same texture is never painted twice */
export const resources = new ResourceCache();

/** the textures the engine itself needs a single copy of */
export const sharedNoise = () => resources.get('tex:noise', () => noiseTexture(256, 3));
export const sharedRipple = () => resources.get('tex:ripple', () => rippleTexture());
export const sharedAtlas = () => resources.get('tex:atlas', () => particleAtlas(128));
