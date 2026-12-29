// Element looks — the colours every element is drawn in, and where its glyph sits in the icon atlas. Rules live in the gameplay framework; this is only how they look.
export const EL = {
  fire: { color: 0xff7038, hi: 0xffd070, dark: 0xa02810, css: '#ff7038' },
  water: { color: 0x3aa8ff, hi: 0xa8e4ff, dark: 0x1850b0, css: '#3aa8ff' },
  volt: { color: 0xb884ff, hi: 0xecd8ff, dark: 0x5a2ab8, css: '#b884ff' },
  ice: { color: 0x8fe6ff, hi: 0xeaffff, dark: 0x3a88c0, css: '#8fe6ff' },
  wind: { color: 0x58e8b8, hi: 0xd0fff0, dark: 0x1a8a78, css: '#58e8b8' },
  stone: { color: 0xffc24a, hi: 0xfff0b0, dark: 0xa86a10, css: '#ffc24a' },
  flora: { color: 0x96d838, hi: 0xe0ff90, dark: 0x3a7a18, css: '#96d838' },
  steam: { color: 0xe6eef4, hi: 0xffffff, dark: 0x8a98a8, css: '#e6eef4' },   // what fire leaves of water: it has a look, but no orb and no core
  frozen: { color: 0x9adcf8, hi: 0xf0fcff, dark: 0x3a88c0, css: '#9adcf8' }, quicken: { color: 0xb4e83a, hi: 0xf0ffa4, dark: 0x4a7a18, css: '#b4e83a' },   // and so have these two
  phys: { color: 0xe8e8f0, hi: 0xffffff, dark: 0x808090, css: '#e8e8f0' },
};
/** the deep's black water, wherever it comes up: its depth, the light on it, the brightest stroke of that */
export const INK = { dark: 0x141a34, color: 0x3a4a80, hi: 0x93abe2 };
// atlas cell of each glyph in the icon atlas (see icons/icons.js)
export const ICON = { fire: 0, water: 1, volt: 2, ice: 3, wind: 4, stone: 5, flora: 6, steam: 7, vaporize: 7, condense: 1, melt: 7, overload: 8, charged: 9, superconduct: 9, frozen: 10, shatter: 10, swirl: 11, crystal: 12, burning: 13, bloom: 14, burgeon: 14, hyperbloom: 14, quicken: 15, aggravate: 15, spread: 15 };
