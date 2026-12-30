// A story in words: what led to what, each turn of it in a word or two — who did it, what met, what became of whom. It tells; it does not explain.
import { BEASTS, RX_NAME, EL_NAME, RX_INK, EL_INK, GIFTS } from '../bestiary.js';
const HOW = { fell: '掉下去了', sank: '沉下去了', burnt: '烧没了', melted: '化了' }, name = (w) => (w && BEASTS[w.kind] ? BEASTS[w.kind].name : '');
/** one event → {text, ink} */
export function word(e) {
  const d = e.data || {}; switch (e.what) {
    case 'deed': return { text: name(e.who), ink: EL_INK[d.el] || '#ffffff', deed: true }; case 'turn': return { text: d.el ? `${name(e.who)} 成了${EL_NAME[d.el]}` : `${name(e.who)} 变回来了`, ink: EL_INK[d.el] || '#ffffff' };
    case 'down': return { text: `${name(e.who)} ${HOW[d.how] || '倒下'}`, ink: '#ffffff' }; case 'pop': return { text: e.who && e.who.kind ? `${name(e.who)} 炸壳` : `${GIFTS.berrybush.name} 炸了`, ink: '#ffb27c' }; case 'strike': return { text: '落雷', ink: EL_INK.volt }; case 'tide': return d.el === 'fire' ? { text: '熔岩漫上来', ink: EL_INK.fire } : { text: '水漫上来', ink: EL_INK.water }; case 'sprout': return { text: '地里冒菇', ink: EL_INK.flora }; case 'crack': return { text: '冰裂了', ink: EL_INK.ice }; case 'shut': return { text: `裹住 ${name(e.who)}`, ink: EL_INK.water };
    default: return RX_NAME[e.what] ? { text: RX_NAME[e.what], ink: RX_INK[e.what] || '#ffffff' } : null;
  }
}
/** a whole story → [{text, ink, n: how many times over, who: whose doing it is (a unit's id, if it is anybody's), t, x, y, z}], the same thing twice running told once */
export function tell(path) { const out = []; for (const e of path) { const w = word(e); if (!w) continue; const l = out[out.length - 1]; if (l && l.text === w.text) { l.n++; continue; } out.push({ ...w, n: 1, who: e.who?.unit?.id, t: e.t, x: e.x, y: e.y, z: e.z }); } return out; }
