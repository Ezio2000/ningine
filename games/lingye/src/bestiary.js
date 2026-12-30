// Who there is. A creature is said in four things: what it is made of (matter.js), how large and heavy it is, what element it is of by birth, and the one thing it does every so often (habits.js).
// There is nothing else to it: no class, no rarity, no trait, and no set of them that would be worth more than it is.
export const BEASTS = {
  liaowei: { name: '燎尾', made: '皮毛', does: '甩尾，扫出一道弧', hide: 'fur', el: 'fire', deed: 'sweep', hp: 128, mass: 1.6, pace: 3.0, r: 0.52 },
  rongxi: { name: '熔犀', made: '岩皮，很重', does: '低头冲过去', hide: 'rind', el: 'fire', deed: 'charge', hp: 190, mass: 5.5, pace: 2.1, r: 0.72 },
  paoni: { name: '泡鲵', made: '胶质', does: '吹一个泡，裹住碰到的第一样东西', hide: 'slime', el: 'water', deed: 'bubble', hp: 120, mass: 1.2, pace: 2.6, r: 0.5 },
  yupeng: { name: '雨蓬', made: '胶质，飘着', does: '边飘边下雨', hide: 'slime', el: 'water', deed: 'shower', hp: 112, mass: 0.8, pace: 2.2, r: 0.55, fly: 0.55 },
  leimian: { name: '雷绵', made: '羊毛，存得住', does: '攒够了，放一圈电', hide: 'fleece', el: 'volt', deed: 'pulse', hp: 150, mass: 2.4, pace: 2.3, r: 0.62 },
  tingyou: { name: '霆鼬', made: '皮毛', does: '折线穿过去', hide: 'fur', el: 'volt', deed: 'dart', hp: 108, mass: 1.1, pace: 3.8, r: 0.45 },
  shuanghu: { name: '霜狐', made: '皮毛', does: '呵一口长长的寒气', hide: 'fur', el: 'ice', deed: 'frost', hp: 116, mass: 1.3, pace: 3.0, r: 0.5 },
  liue: { name: '溜鹅', made: '滑溜的羽', does: '趴下，滑出去', hide: 'plume', el: 'ice', deed: 'slide', hp: 134, mass: 1.9, pace: 2.2, r: 0.5 },
  purong: { name: '蒲绒', made: '绒，极轻', does: '鼓一口大风', hide: 'down', el: 'wind', deed: 'gust', hp: 96, mass: 0.6, pace: 2.5, r: 0.48 },
  wuhe: { name: '舞鹤', made: '羽', does: '旋出一道会走的旋风', hide: 'plume', el: 'wind', deed: 'whirl', hp: 112, mass: 0.9, pace: 3.2, r: 0.5 },
  pugui: { name: '璞龟', made: '石，最重', does: '跺地', hide: 'stone', el: 'stone', deed: 'stomp', hp: 210, mass: 8, pace: 1.5, r: 0.78 },
  shishi: { name: '石狮', made: '石', does: '从地里顶起一根石柱', hide: 'stone', el: 'stone', deed: 'pillar', hp: 165, mass: 4.5, pace: 2.2, r: 0.62 },
  sunxiong: { name: '笋熊', made: '皮毛', does: '扔一棵笋，落地成竹', hide: 'fur', el: 'flora', deed: 'plant', hp: 170, mass: 3.6, pace: 2.0, r: 0.66 },
  xunling: { name: '蕈灵', made: '菌', does: '喷一团孢子', hide: 'fungus', el: 'flora', deed: 'spores', hp: 112, mass: 0.9, pace: 2.0, r: 0.5 },
  gutun: { name: '鼓豚', made: '皮囊，装得多', does: '吸光周围的，再喷出去', hide: 'bag', el: null, deed: 'gulp', hp: 140, mass: 1.1, pace: 2.4, r: 0.6, fly: 0.35 },
  huanxi: { name: '幻蜥', made: '一沾就变', does: '弹舌头，拉过来', hide: 'fickle', el: null, deed: 'lash', hp: 118, mass: 1.2, pace: 2.8, r: 0.5 },
  zhiyuan: { name: '掷猿', made: '皮毛', does: '抓起手边松动的，扔出去', hide: 'fur', el: null, deed: 'throw', hp: 138, mass: 2.0, pace: 3.0, r: 0.52 },
  tuanjia: { name: '团甲', made: '甲，沾什么带什么', does: '团成球滚过去', hide: 'plate', el: null, deed: 'roll', hp: 160, mass: 2.8, pace: 2.5, r: 0.55 },
  hewa: { name: '荷蛙', made: '湿皮', does: '跳进最挤的地方，甩一身', hide: 'wetskin', el: null, deed: 'leap', hp: 142, mass: 2.2, pace: 2.4, r: 0.58 },
  liwei: { name: '栗猬', made: '栗壳，怕火', does: '缩成一团，把刺弹出去', hide: 'husk', el: null, deed: 'curl', hp: 136, mass: 1.7, pace: 2.0, r: 0.52 },
  cixie: { name: '磁蟹', made: '铁，导电', does: '把周围松动的吸过来', hide: 'iron', el: null, deed: 'magnet', hp: 158, mass: 3.4, pace: 2.0, r: 0.6 },
  zhizhu: { name: '织蛛', made: '绒', does: '吐一根丝，把两样东西拴在一起', hide: 'wool', el: null, deed: 'thread', hp: 122, mass: 1.3, pace: 2.6, r: 0.55 },
  xueshe: { name: '学舌', made: '羽，飞着', does: '照做它看见的上一件事', hide: 'plume', el: null, deed: 'echo', hp: 104, mass: 0.7, pace: 3.2, r: 0.45, fly: 1.0 },
  xuetu: { name: '雪兔', made: '雪', does: '抠下一团自己，扔出去', hide: 'snow', el: null, deed: 'snowball', hp: 124, mass: 1.4, pace: 2.6, r: 0.5 },
  fushan: { name: '负山', made: '山石，背上是草皮', does: '抡拳砸地', hide: 'hill', el: null, deed: 'pound', hp: 900, mass: 40, pace: 1.35, r: 1.36, size: 1.21, giant: true },
  shenlong: { name: '蜃龙', made: '一沾就变，装得多', does: '长长地吐息', hide: 'scale', el: null, deed: 'roar', hp: 660, mass: 30, pace: 2.6, r: 1.21, size: 0.96, fly: 1.6, giant: true },
};
export const KINDS = Object.keys(BEASTS).filter((k) => !BEASTS[k].giant);
/** what an element is called, and what may be found and set down */
export const EL_NAME = { fire: '火', water: '水', volt: '雷', ice: '冰', wind: '风', stone: '岩', flora: '草' };
export const RX_NAME = { vaporize: '蒸发', melt: '融化', overload: '超载', charged: '感电', superconduct: '超导', frozen: '冻结', shatter: '碎冰', swirl: '扩散', crystal: '结晶', burning: '燃烧', bloom: '绽放', burgeon: '烈绽放', hyperbloom: '超绽放', quicken: '激化', aggravate: '超激化', spread: '蔓激化', condense: '凝结' };
/** in what ink those words are written */
export const EL_INK = { fire: '#ffb27c', water: '#a6dcff', volt: '#dcc6ff', ice: '#c8f2ff', wind: '#baf5de', stone: '#ffe09a', flora: '#d6f28e' };
export const RX_INK = { vaporize: '#ffd9c2', melt: '#d8f4ff', overload: '#ffa3b6', charged: '#dcc6ff', superconduct: '#d2ccff', frozen: '#c4f1ff', shatter: '#e2f8ff', swirl: '#baf5de', crystal: '#ffe09a', burning: '#ffb27c', bloom: '#d6f28e', burgeon: '#ffc67c', hyperbloom: '#e4ff9e', quicken: '#dcf27e', aggravate: '#dcbcff', spread: '#c8f07e', condense: '#cdeeff' };
export const GIFTS = {
  firebloom: { name: '焰花', says: '一直烧着' }, spring: { name: '泉眼', says: '一直冒水' }, frostbloom: { name: '霜晶', says: '一直冒寒气' }, voltbloom: { name: '雷晶', says: '隔一会儿放一次电' },
  windseed: { name: '风种', says: '隔一会儿起一阵风' }, boulder: { name: '滚石', says: '很重，会滚' }, bouncer: { name: '弹菇', says: '踩上去会被弹起来' }, berrybush: { name: '爆浆果', says: '碰狠了会炸' },
};
