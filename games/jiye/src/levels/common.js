// what level files share: the engine's world-shaping vocabulary under short names, the wave shorthand, the themes
import * as N from 'ningine';
export const ss = N.smoothstep, lerp = N.lerp, clamp = N.clamp;
export const { bump, mesa, pdist, channel, vista, blobMask, rectOf, isle, boxMask } = N;
export const inPlay = N.playRect;

// wave shorthand: w('nib', count, gap, spawnIndex, delay, extra)
export const w = (t, n, gap = 1, sp = 0, delay = 0, extra = {}) => ({ t, n, gap, sp, delay, ...extra });

// themes live in the asset library; levels pick one (and may adjust a copy)
export { THEMES } from '@ningine/assets';
