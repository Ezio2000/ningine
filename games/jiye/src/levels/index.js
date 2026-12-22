// The levels, in play order — and the proving ground the tests use (not on the map).
import scree from './l1_scree.js';
import gorge from './l2_gorge.js';
import gap from './l3_gap.js';
import tide from './l4_tide.js';
import tarn from './l5_tarn.js';
import caldera from './l6_caldera.js';
import isles from './l7_isles.js';
import crown from './l8_crown.js';
import lab from './lab.js';
export const LEVELS = [scree, gorge, gap, tide, tarn, caldera, isles, crown];
/** worlds that can be opened by id but are not shown: 0 is the proving ground */
export const HIDDEN = [lab];
