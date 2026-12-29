// Bestiary — who there is. A creature is four facts and no more: what it is made of (`flesh`, matter.js), how big and heavy its body is (balance.js), what element it is by birth (`born`,
// if any), and the one thing it does every so often (its habit: balance.js, habits.js). There is no fifth: no class, no faction, no tag — nothing here says who goes well with whom.
// `made`, `does`: the same facts in words, for whoever asks about one. They say what it is, never what to do with it.
import { BALANCE as B } from './balance.js';
import { FLESH } from './matter.js';

const K = (name, flesh, born, made, does, more = {}) => ({ name, flesh, born, made, does, ...more });
const WHO = {
  stove: K('炉蜥', 'hide', 'fire', '肚子是一口铁炉', '吐出一团炭火'),
  parasol: K('伞母', 'hide', 'water', '油纸伞，伞底下下雨', '往身下洒一阵雨'),
  beads: K('珠鳗', 'hide', 'volt', '一串琉璃珠', '放一圈电'),
  porcelain: K('瓷鹿', 'glaze', 'ice', '青花瓷，冰枝角', '朝前呵一口寒气'),
  bellows: K('风箱犬', 'hide', 'wind', '身子是一只手风琴', '朝前鼓一口大风'),
  bonsai: K('盆景龟', 'stone', 'stone', '背着假山和松', '顿地'),
  bamboo: K('笋熊', 'hide', 'flora', '背一篓竹笋', '掷一棵笋，落地炸成一丛'),
  straw: K('草狮', 'straw', null, '草扎的', '扑过去'),
  cracker: K('炮仗猪', 'powder', null, '缠满红炮仗', '闷头撞过去'),
  snow: K('雪墩', 'snow', null, '两个雪球', '从身上抠一团雪扔出去'),
  clay: K('泥俑', 'clay', null, '还没烧过的泥', '抡拳砸地'),
  cloth: K('布老虎', 'cloth', null, '棉布缝的，吸得住东西', '扑过去'),
  gourd: K('葫芦象', 'gourd', null, '空心葫芦', '有什么吸什么，满了就喷'),
  teapot: K('壶蜗', 'pot', null, '紫砂壶，一肚子水', '倾一点水出来'),
  ox: K('木牛', 'wood', null, '榫卯的木头', '低头冲过去'),
  kite: K('纸鸢', 'paper', null, '纸糊的沙燕', '俯冲'),
  lotus: K('荷蛙', 'hide', null, '顶着一张荷叶', '跳到人堆里'),
  tile: K('瓦甲', 'tile', null, '一身瓦片', '团起来滚过去'),
  magnet: K('磁蟹', 'iron', null, '铁打的，蹄铁钳子', '把松动的都吸过来'),
  drum: K('鼓狸', 'hide', null, '肚子是红漆大鼓', '擂一通，震开周围'),
  rattan: K('藤猴', 'rattan', null, '藤编的', '抓起手边的东西扔出去'),
  kun: K('鲲', 'hide', 'water', '北冥的大鱼', '吐水，水越涨越高', { big: true }),
  candle: K('烛龙', 'hide', null, '钟山的龙', '睁眼是夏，闭眼是冬', { big: true }),
};
/** kind → everything about it: the figures of balance.js, the words above, and what it is made of */
export const KINDS = Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, Object.freeze({ kind: k, ...B.kinds[k], ...w, matter: FLESH[w.flesh] })]));
/** those a player can meet at the jetty */
export const COMMON = Object.keys(KINDS).filter((k) => !KINDS[k].big);
export const priceOf = (rec) => KINDS[rec.kind].cost * B.run.hug ** ((rec.size || 1) - 1);
