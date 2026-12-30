// The interface: words and line drawings straight on the picture. No panels, no cards, nothing with a ground of its own. It shows what it is given and says what was pressed; it decides nothing.
import { BEASTS, EL_NAME, EL_INK, GIFTS } from '../bestiary.js';
import { BALANCE } from '../balance.js';
import { LANDS } from '../lands.js';
import { ELS } from '../matter.js';
import { ICON } from './icons.js';
import { tell } from './tale.js';
const h = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

export class UI {
  constructor(root, app) {
    this.root = root; this.app = app; this.at = {}; const R = this.root, A = this.at;
    A.top = h('div', 'top'); A.leaves = h('div', 'leaves'); A.fruit = h('div', 'fruit', `${ICON.fruit}<b></b>`); A.top.append(A.leaves, h('i', 'bar'), A.fruit); A.way = h('div', 'way'); A.menu = this.button('menu small', ICON.menu, () => app.menu()); A.low = h('div', 'low'); A.again = this.button('again', `${ICON.again}<em>${ICON.fruit}${BALANCE.run.again}</em>`, () => app.flow.again()); A.flag = this.button('flag big', `${ICON.flag}<em></em>`, () => app.flow.fight()); A.fast = this.button('fast', ICON.fast, () => app.fast()); A.low.append(A.again, A.flag, A.fast);
    A.off = h('div', 'off', `<span>放走</span>${ICON.fruit}<b></b>`); R.append(A.off); A.names = h('div', 'names'); A.facts = h('div', 'facts'); A.chain = h('div', 'chain'); A.title = h('div', 'title'); A.note = h('div', 'note'); A.mid = h('div', 'mid'); A.pick = h('div', 'pick'); A.veil = h('div', 'veil', `<div class="seven">${ELS.map((e) => `<i style="--c:${EL_INK[e]}">${ICON[e]}</i>`).join('')}</div>`); A.sheet = h('div', 'sheet'); R.append(A.names, A.chain, A.facts, A.top, A.way, A.menu, A.low, A.note, A.title, A.mid, A.pick, A.sheet, A.veil); this.mode('none');
  }
  button(cls, html, fn) { const b = h('button', 'btn ' + cls, html); b.addEventListener('click', (e) => { e.stopPropagation(); if (b.disabled) return; this.app.sfx('tap'); fn(b); }); return b; }
  /** what there is to see just now: none, choose, camp, fight, end, gift, home */
  mode(m) { this.root.dataset.mode = m; if (m !== 'camp' && m !== 'gift') this.names(null); this.facts(null); if (m !== 'fight') { this.chain(null); this.at.note.classList.remove('on'); } if (m !== 'end' && m !== 'home') this.at.mid.classList.remove('on'); if (m !== 'choose') this.at.pick.classList.remove('on'); }

  /** leaves left, fruit, which stop */
  state(run) {
    const S = run.S, A = this.at, L = BALANCE.run.leaves; if (this.was && this.was.leaves > S.leaves) { const f = h('div', 'fall', ICON.leafOn); A.leaves.append(f); setTimeout(() => f.remove(), 1800); } A.leaves.querySelectorAll('i').forEach((e) => e.remove()); A.leaves.prepend(...Array.from({ length: L }, (_, i) => h('i', i < S.leaves ? 'on' : '', i < S.leaves ? ICON.leafOn : ICON.leaf)));
    const b = A.fruit.querySelector('b'); if (b.textContent !== String(S.fruit)) { b.textContent = S.fruit; A.fruit.classList.remove('hop'); void A.fruit.offsetWidth; A.fruit.classList.add('hop'); } A.way.innerHTML = Array.from({ length: BALANCE.run.stops }, (_, i) => `<i class="${i < S.stop ? (S.won[i] === false ? 'lost' : 'done') : i === S.stop ? 'now' : ''}${BALANCE.run.giants.includes(i) ? ' great' : ''}"></i>`).join('');
    A.flag.querySelector('em').textContent = `${run.field.length} / ${run.room}`; A.flag.classList.toggle('short', run.field.length < run.room && run.resting.length > 0); A.flag.disabled = !run.field.length; A.again.disabled = S.fruit < BALANCE.run.again; this.was = { leaves: S.leaves };
  }
  /** names under whoever stands on the ledge: [{x, y, name, price?, says?, gone?}] in pixels */
  names(list) {
    const N = this.at.names; if (!list) { N.innerHTML = ''; N._n = null; return; } if (!N._n || N._n.length !== list.length) { N.innerHTML = ''; N._n = list.map(() => { const e = h('div', 'nm'); N.append(e); return e; }); }
    list.forEach((o, i) => { const e = N._n[i], key = `${o.name}|${o.price}|${o.says}|${o.gone}|${o.poor}`; if (e._k !== key) { e._k = key; e.className = 'nm' + (o.gone ? ' gone' : '') + (o.poor ? ' poor' : ''); e.innerHTML = `<b>${o.name}</b>${o.price ? `<span>${ICON.fruit}${o.price}</span>` : ''}${o.says ? `<small>${o.says}</small>` : ''}`; } e.style.transform = `translate(-50%,0) translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; });
  }
  /** one of one's own is in the hand: what one gets if it is let go down here (null: nobody is). here: it is held over that place */
  letGo(n, here = false) { const O = this.at.off; O.classList.toggle('on', n !== null); O.classList.toggle('here', here); if (n !== null) O.querySelector('b').textContent = '+' + n; }
  /** it cannot be, and what there is too little of is shown: fruit, or room */
  short(why) { const e = why === 'fruit' ? this.at.fruit : this.at.flag; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); }
  /** three short lines beside somebody: what it is called and is of, what it is made of, what it does — and how far it has got with becoming something else. at(): where to (pixels) */
  facts(u, at = null) {
    const F = this.at.facts; this._at = at; if (!u) { F.classList.remove('on'); return; } const G = GIFTS[u.kind]; if (G) { F.innerHTML = `<b>${G.name}</b><p>${G.says}</p>`; F.classList.add('on'); return; }
    const B = BEASTS[u.kind], el = u.nature !== undefined ? u.nature : B.el, kept = Object.entries(u.kept || {}).filter(([e, n]) => EL_INK[e] && e !== el && n >= 0.5), big = ['', '', '大', '巨'][u.tier || 1] || ''; F.innerHTML = `<b>${big}${B.name}${el ? `<i style="color:${EL_INK[el]}">${ICON[el]}${EL_NAME[el]}</i>` : ''}</b><p>${B.made}</p><p>${B.does}</p>${kept.length ? `<p class="kept">${kept.map(([e, n]) => `<i style="color:${EL_INK[e]}" title="${EL_NAME[e]}">${Array.from({ length: BALANCE.nature.at }, (_, k) => `<u class="${k < Math.round(n) ? 'on' : ''}"></u>`).join('')}</i>`).join('')}</p>` : ''}`; F.classList.add('on');
  }
  place() { if (!this._at) return; const p = this._at(), F = this.at.facts; if (!p) return this.facts(null); const W = this.root.clientWidth, H = this.root.clientHeight, w = F.offsetWidth, hh = F.offsetHeight, left = p.x + p.r + 14 + w > W - 10; F.style.transform = `translate(${Math.max(8, left ? p.x - p.r - 14 - w : p.x + p.r + 14).toFixed(1)}px,${Math.max(56, Math.min(H - hh - 12, p.y - hh * 0.6)).toFixed(1)}px)`; F.classList.toggle('left', left); }

  /** the story that is unfolding, down the right side: the last few turns of it (path: Chain.path; now: which turn is being shown, when it is told again) */
  chain(path, now = null) {
    const C = this.at.chain; if (!path) { C.classList.remove('on'); return; } const all = Array.isArray(path) && path[0] && path[0].text ? path : tell(path), most = now === null ? 7 : 12, from = Math.max(0, all.length - most), list = all.slice(from); C.classList.add('on'); const have = [...C.children];
    list.forEach((w, i) => { let e = have[i]; const key = w.text; if (!e) { e = h('div', 'ln'); C.append(e); } if (e._k !== key) { e._k = key; e.innerHTML = `<b style="color:${w.ink}">${w.text}</b><s></s>`; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); } e.querySelector('s').textContent = w.n > 1 ? '×' + w.n : ''; e.classList.toggle('deed', !!w.deed); e.classList.toggle('now', now !== null && from + i === now); e.classList.toggle('yet', now !== null && from + i > now); }); have.slice(list.length).forEach((e) => e.remove());
  }
  /** a land's name, as one comes into it */
  land(name, says) { const T = this.at.title; T.innerHTML = `<h1>${[...name].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</h1><p>${says}</p>`; T.classList.remove('on'); void T.offsetWidth; T.classList.add('on'); }
  note(text, icon = '') { const N = this.at.note; N.innerHTML = icon + text; N.classList.remove('on'); void N.offsetWidth; N.classList.add('on'); }
  veil(on) { const V = this.at.veil; V.classList.toggle('on', on); if (on) this.load(0); }
  /** how much of what has to be there is there: the seven light up one after another */
  load(k) { this.at.veil.querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', k * 7.001 > i)); }

  /** where to: pictures of the lands ahead, side by side; what one sees is who lives there and what the sky does. go(i) */
  choose(lands, go) {
    const P = this.at.pick; P.innerHTML = ''; P.dataset.n = lands.length; lands.forEach((l, i) => { const L = LANDS[l.key], s = h('button', 'slice', `<div class="pic" style="background-image:url(pics/${l.key}.webp)"></div><div class="says"><h2>${L.name}</h2><p>${L.says}</p><div class="folk">${L.folk.slice(0, 5).map((k) => `<img src="faces/${k}.webp" alt="${BEASTS[k].name}">`).join('')}</div></div>`); s.style.setProperty('--i', i); s.addEventListener('click', () => { if (P.classList.contains('gone')) return; this.app.sfx('link'); P.classList.add('gone'); s.classList.add('it'); setTimeout(() => go(i), 420); }); P.append(s); }); P.classList.remove('gone'); P.classList.add('on');
  }
  /** how it ended: a word, the longest story of it, and on. acts: [{icon, text, go, main?}] */
  end({ word, sub = '', tale = null, acts = [] }) { const M = this.at.mid; M.innerHTML = `<h1>${word}</h1>${sub ? `<p>${sub}</p>` : ''}${tale && tale.length ? `<div class="tale">${tale.map((w) => `<b style="color:${w.ink}">${w.text}${w.n > 1 ? `<s>×${w.n}</s>` : ''}</b>`).join('<i>›</i>')}</div>` : ''}`; const row = h('div', 'row'); for (const a of acts) row.append(this.button((a.main ? 'main ' : '') + 'word', `${a.icon || ''}<span>${a.text}</span>`, a.go)); M.append(row); M.classList.add('on'); }
  home(acts) { const M = this.at.mid; M.innerHTML = '<div class="logo"></div>'; const row = h('div', 'row'); for (const a of acts) row.append(this.button((a.main ? 'main ' : '') + 'word', `<span>${a.text}</span>`, a.go)); M.append(row); M.classList.add('on'); }
  /** the few things that may be set, and the way out */
  sheet(on, o = {}) { const S = this.at.sheet; S.innerHTML = ''; S.classList.toggle('on', on); if (!on) return; const box = h('div', 'box'); for (const [k, icon, text] of [['music', ICON.music, '音乐'], ['sound', ICON.sound, '声音'], ['shake', ICON.shake, '震动']]) { const b = this.button('word tog' + (o.opt[k] ? ' on' : ''), `${icon}<span>${text}</span>`, () => { o.opt[k] = !o.opt[k]; b.classList.toggle('on', o.opt[k]); o.set(k); }); box.append(b); } if (o.leave) box.append(this.button('word', `${ICON.home}<span>${o.leaveText}</span>`, o.leave)); box.append(this.button('word main', `${ICON.play}<span>继续</span>`, o.close)); S.append(box); }
}
