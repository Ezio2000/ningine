// Words over the field: what a reaction is called, where it happens, in the colour of what met. They rise out of the ground and are gone; there is not a number among them.
import { THREE } from 'ningine';
import { RX_NAME, EL_NAME } from '../bestiary.js';
const TINT = { vaporize: '#ffd9c2', melt: '#d8f4ff', overload: '#ff9bb0', charged: '#d9c2ff', superconduct: '#cdc8ff', frozen: '#c4f1ff', shatter: '#e2f8ff', swirl: '#b6f5dc', crystal: '#ffdf8e', burning: '#ffb072', bloom: '#d3f28a', burgeon: '#ffc070', hyperbloom: '#e0ff9a', quicken: '#d8f27a', aggravate: '#d9b8ff', spread: '#c4f07a', condense: '#c9ecff' }, ELC = { fire: '#ffb072', water: '#9bd8ff', volt: '#d9c2ff', ice: '#c4f1ff', wind: '#b6f5dc', stone: '#ffdf8e', flora: '#d3f28a' };
const QUIET = { burning: 1.6, charged: 1.0, swirl: 0.7, condense: 1.2, vaporize: 0.35 }, LOUD = new Set(['overload', 'burgeon', 'hyperbloom', 'aggravate', 'frozen', 'superconduct']);
export class Words {
  constructor(host, rig, eng) { this.rig = rig; this.eng = eng; this.el = document.createElement('div'); this.el.className = 'words'; host.appendChild(this.el); this.pool = []; this.live = []; this.last = {}; this.t = 0; this.off = false; }
  _new() { const e = this.pool.pop() || document.createElement('span'); this.el.appendChild(e); return e; }
  put(text, x, y, z, tint, big, who = null) { if (this.off) return; if (this.live.length > 13) this.end(this.live[0]); const e = this._new(); e.textContent = text; e.style.color = tint; e.className = big ? 'w big' : 'w'; this.live.push({ e, p: new THREE.Vector3(x, y, z), t: 0, life: big ? 1.15 : 0.95, who, dx: (this.live.length % 3 - 1) * 16 }); }
  /** a reaction, at the place it happened (the common ones not every time: a field on fire does not say so every half second) */
  say(rx, at) { const n = RX_NAME[rx], w = QUIET[rx] ?? 0.15; if (!n || this.t - (this.last[rx] ?? -9) < w) return; this.last[rx] = this.t; this.put(n, at.x, (at.top ?? at.y + 1) + 0.5, at.z, TINT[rx] || '#fff', LOUD.has(rx)); }
  /** somebody has become something else */
  name(el, a) { this.put(EL_NAME[el] + '性', a.pos.x, a.pos.y + a.height + 0.7, a.pos.z, ELC[el], true, a); }
  update(dt) { this.t += dt; const o = {}; for (let i = this.live.length - 1; i >= 0; i--) { const w = this.live[i]; w.t += dt; const u = w.t / w.life; if (u >= 1) { this.end(w); continue; } this.rig.project(w.p, this.eng.width, this.eng.height, o); const s = u < 0.18 ? 0.6 + (u / 0.18) * 0.55 : 1.15 - Math.min(1, (u - 0.18) / 0.15) * 0.15; w.e.style.transform = `translate(-50%,-50%) translate(${(o.x + w.dx).toFixed(1)}px,${(o.y - 26 * Math.sqrt(u)).toFixed(1)}px) scale(${s.toFixed(3)})`; w.e.style.opacity = u < 0.08 ? u / 0.08 : u > 0.68 ? (1 - u) / 0.32 : 1; } }
  end(w) { const i = this.live.indexOf(w); if (i >= 0) this.live.splice(i, 1); w.e.remove(); this.pool.push(w.e); }
  clearOf(a) { for (const w of [...this.live]) if (w.who === a) this.end(w); }
  clear() { for (const w of [...this.live]) this.end(w); this.last = {}; }
}
