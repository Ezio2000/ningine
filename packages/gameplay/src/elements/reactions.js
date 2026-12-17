// Reactions between two elements standing side by side — what a pair will do to whatever passes between them. A lookup for hints and planning; the reactions themselves happen in Aura.apply.
/** what two elements side by side will do to whatever walks between them (for the hint drawn on a link between two cores) */
const PAIRS = { 'fire+water': 'vaporize', 'fire+ice': 'melt', 'fire+volt': 'overload', 'fire+flora': 'burning', 'volt+water': 'charged', 'ice+water': 'frozen', 'flora+water': 'bloom', 'ice+volt': 'superconduct', 'flora+volt': 'quicken', 'ice+stone': 'shatter' };
export function pairReaction(a, b) { if (!a || !b || a === b) return null; if (a === 'wind' || b === 'wind') { const o = a === 'wind' ? b : a; return o === 'stone' || o === 'flora' ? null : 'swirl'; } if (a === 'stone' || b === 'stone') { const o = a === 'stone' ? b : a; return o === 'ice' ? 'shatter' : o === 'flora' ? null : 'crystal'; } return PAIRS[[a, b].sort().join('+')] || null; }

/** reactions that keep ticking are one reaction with the one that set them off */
export const TICK_OF = { chargedTick: 'charged', burnTick: 'burning' };
