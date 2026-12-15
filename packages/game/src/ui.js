// Interface — a nearly text-free HUD: glyph medallions, rings, pips. DOM over the canvas, all motion eased.
import * as N from 'ningine';
import { EL } from './elements.js';
import { PIECES } from './pieces.js';
import { glyph, badge, glyphCanvas, badgeCanvas } from './icons.js';

const CSS = `
#ui{font:700 15px ui-rounded,"SF Pro Rounded","Nunito","Avenir Next",system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
#ui *{box-sizing:border-box}
#ui canvas{display:block;pointer-events:none}
.hud{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .5s ease}
.hud.on{opacity:1}
.top{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) 12px 0;display:flex;justify-content:space-between;align-items:flex-start}
.stats{display:flex;gap:8px}
.stat{display:flex;align-items:center;gap:5px;height:36px;padding:0 13px 0 5px;border-radius:18px;background:linear-gradient(180deg,rgba(28,32,58,.66),rgba(16,18,36,.66));border:1px solid rgba(255,255,255,.2);box-shadow:0 4px 14px rgba(8,10,30,.28),inset 0 1px 0 rgba(255,255,255,.14);font-size:16px;letter-spacing:.3px;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}
.stat canvas{width:27px;height:27px}
.stat.bump{transform:scale(1.14)}
.stat.hurt{animation:hurt .5s ease}
@keyframes hurt{0%{transform:translateX(0)}20%{transform:translateX(-5px) scale(1.1);background:rgba(190,40,70,.8)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}100%{transform:none}}
.btns{display:flex;gap:8px}
.rb{pointer-events:auto;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,rgba(34,38,68,.7),rgba(16,18,36,.7));border:1px solid rgba(255,255,255,.22);box-shadow:0 4px 14px rgba(8,10,30,.28),inset 0 1px 0 rgba(255,255,255,.16);transition:transform .18s cubic-bezier(.3,1.6,.5,1),background .2s;touch-action:none;cursor:pointer}
.rb:active{transform:scale(.88)}
.rb canvas{width:22px;height:22px}
.rb.big{width:62px;height:62px}.rb.big canvas{width:32px;height:32px}
.rb.gold{background:linear-gradient(180deg,#ffd978,#e79a2e);border-color:#fff3c4;box-shadow:0 6px 20px rgba(240,160,40,.45),inset 0 1px 0 rgba(255,255,255,.6)}
.rb.lit{background:linear-gradient(180deg,rgba(90,150,255,.85),rgba(50,80,200,.85))}
.cards{position:absolute;left:0;right:0;bottom:calc(10px + env(safe-area-inset-bottom));display:flex;justify-content:center;gap:6px;padding:0 6px;pointer-events:none;transition:transform .5s cubic-bezier(.2,.9,.3,1)}
.hud:not(.on) .cards{transform:translateY(120px)}
.card{pointer-events:auto;position:relative;width:54px;padding:5px 0 5px;border-radius:16px;display:flex;flex-direction:column;align-items:center;gap:3px;background:linear-gradient(180deg,rgba(40,44,78,.78),rgba(16,18,36,.82));border:1px solid rgba(255,255,255,.22);box-shadow:0 6px 18px rgba(8,10,30,.35),inset 0 1px 0 rgba(255,255,255,.18);transition:transform .22s cubic-bezier(.3,1.5,.5,1),filter .25s,box-shadow .25s,opacity .25s;touch-action:none;cursor:pointer}
.card canvas{width:44px;height:44px}
.card .cost{display:flex;align-items:center;gap:2px;font-size:12.5px;line-height:1;color:#dfe8ff}
.card .cost i{width:8px;height:8px;background:linear-gradient(135deg,#bff4ff,#58b8ff);transform:rotate(45deg);border-radius:2px;display:block}
.card.off{filter:saturate(.25) brightness(.7)}
.card.off .cost{color:#ff9a9a}
.card.armed{transform:translateY(-12px) scale(1.07);box-shadow:0 0 0 2px var(--c,#fff),0 10px 26px var(--g,rgba(255,255,255,.4))}
.card.drag{transform:translateY(-6px) scale(.94);opacity:.55}
.card.pop{animation:cardpop .5s cubic-bezier(.3,1.5,.5,1) backwards}
@keyframes cardpop{from{transform:translateY(90px) scale(.6);opacity:0}}
.wave{position:absolute;right:12px;bottom:calc(112px + env(safe-area-inset-bottom));width:66px;height:66px;pointer-events:auto;touch-action:none;cursor:pointer;transition:transform .2s cubic-bezier(.3,1.6,.5,1),opacity .4s}
.wave:active{transform:scale(.9)}
.wave svg{position:absolute;inset:0;transform:rotate(-90deg)}
.wave .core{position:absolute;inset:8px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,rgba(40,44,78,.85),rgba(16,18,36,.9));border:1px solid rgba(255,255,255,.25);box-shadow:0 6px 18px rgba(8,10,30,.35);transition:background .3s}
.wave .core canvas{width:26px;height:26px;transition:transform .3s}
.wave.ready .core{background:linear-gradient(180deg,#ffd978,#e79a2e);border-color:#fff3c4}
.wave.ready{animation:pulse 1.4s ease-in-out infinite}
.wave.busy .core canvas{animation:spin 6s linear infinite}
@keyframes pulse{50%{transform:scale(1.09)}}
@keyframes spin{to{transform:rotate(360deg)}}
.pips{position:absolute;right:12px;width:66px;bottom:calc(182px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap-reverse;justify-content:center;gap:3px}
.pips i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.28);box-shadow:0 1px 3px rgba(0,0,0,.3);transition:background .4s,transform .4s}
.pips i.done{background:#ffd978}.pips i.now{background:#fff;transform:scale(1.35)}
.radial{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none}
.radial .rb{position:absolute;left:-23px;top:-23px;width:46px;height:46px;transform:translate(0,0) scale(0);opacity:0;transition:transform .28s cubic-bezier(.3,1.6,.5,1),opacity .2s}
.radial.on .rb{opacity:1}
.radial .rb span{position:absolute;left:50%;top:100%;transform:translate(-50%,2px);font-size:12px;padding:1px 6px;border-radius:8px;background:rgba(14,16,32,.78);white-space:nowrap}
.radial .rb.no{filter:saturate(.2) brightness(.7)}
.radial .lv{position:absolute;left:-20px;top:-58px;width:40px;display:flex;justify-content:center;gap:4px;opacity:0;transition:opacity .2s}
.radial.on .lv{opacity:1}
.radial .lv i{width:8px;height:8px;transform:rotate(45deg);border-radius:2px;background:rgba(255,255,255,.3)}.radial .lv i.on{background:#ffd978;box-shadow:0 0 6px #ffd978}
.veil{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;pointer-events:none;opacity:0;transition:opacity .45s ease;background:radial-gradient(ellipse at 50% 40%,rgba(14,18,40,.25),rgba(8,10,26,.78))}
.veil.on{opacity:1;pointer-events:auto}
.row{display:flex;gap:18px;align-items:center}
.veil .rb{transform:scale(0);transition:transform .4s cubic-bezier(.3,1.6,.5,1)}
.veil.on .rb{transform:scale(1)}.veil.on .rb:active{transform:scale(.88)}
.veil.on .rb:nth-child(2){transition-delay:.06s}.veil.on .rb:nth-child(3){transition-delay:.12s}.veil.on .rb:nth-child(4){transition-delay:.18s}
.stars{display:flex;gap:6px;align-items:flex-end;height:110px}
.stars canvas{width:84px;height:84px;transform:scale(0) rotate(-60deg);filter:drop-shadow(0 6px 16px rgba(255,190,60,.55))}
.stars canvas:nth-child(2){width:108px;height:108px}
.stars canvas.dim{filter:none;opacity:.55}
.veil.on .stars canvas{animation:starin .6s cubic-bezier(.3,1.7,.5,1) forwards}
.veil.on .stars canvas:nth-child(1){animation-delay:.25s}.veil.on .stars canvas:nth-child(2){animation-delay:.5s}.veil.on .stars canvas:nth-child(3){animation-delay:.75s}
@keyframes starin{to{transform:scale(1) rotate(0)}}
.emblem canvas{width:120px;height:120px;filter:drop-shadow(0 0 24px rgba(140,170,255,.5))}
.title{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;pointer-events:none;opacity:0;transition:opacity .6s ease;background:linear-gradient(180deg,rgba(10,14,36,.62) 0%,rgba(10,14,36,.1) 26%,rgba(10,14,36,.16) 60%,rgba(8,10,26,.72) 100%)}
.title.on{opacity:1;pointer-events:auto}
.logo{margin-top:calc(34px + env(safe-area-inset-top));font:900 58px "Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif;letter-spacing:14px;padding-left:14px;background:linear-gradient(180deg,#fff 20%,#bfe6ff 60%,#ffe9a8);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 14px rgba(60,120,255,.6));transform:translateY(-16px);transition:transform .9s cubic-bezier(.2,.9,.3,1)}
.title.on .logo{transform:none}
.sub{margin-top:2px;font-size:11px;letter-spacing:7px;padding-left:7px;color:rgba(230,240,255,.85);text-shadow:0 1px 8px rgba(20,40,120,.8)}
.map{position:relative;flex:1;width:100%;margin:6px 0 calc(8px + env(safe-area-inset-bottom));overflow-y:auto;overflow-x:hidden;touch-action:pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.map::-webkit-scrollbar{display:none}
.map svg{position:absolute;left:0;top:0;pointer-events:none}
.node{position:absolute;width:74px;margin-left:-37px;margin-top:-37px;display:flex;flex-direction:column;align-items:center;gap:1px;cursor:pointer;transform:scale(0);transition:transform .5s cubic-bezier(.3,1.6,.5,1);touch-action:pan-y}
.title.on .node{transform:scale(1)}
.node:active .medal{transform:scale(.9)}
.medal{position:relative;width:66px;height:66px;transition:transform .2s cubic-bezier(.3,1.6,.5,1);filter:drop-shadow(0 5px 12px rgba(6,10,40,.5))}
.medal canvas{width:66px;height:66px}
.node.next .medal{animation:pulse 1.6s ease-in-out infinite}
.node.next .medal::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:2px solid rgba(255,235,160,.9);box-shadow:0 0 16px rgba(255,220,120,.7)}
.num{position:absolute;left:-4px;top:-4px;min-width:22px;height:22px;border-radius:11px;padding:0 5px;display:grid;place-items:center;font-size:12.5px;background:linear-gradient(180deg,#2c3360,#161a36);border:1px solid rgba(255,255,255,.4)}
.ns{display:flex;gap:1px;height:16px}.ns canvas{width:16px;height:16px}
.hand{position:absolute;left:0;top:0;width:54px;height:54px;margin:-5px 0 0 -27px;pointer-events:none;opacity:0;filter:drop-shadow(0 4px 8px rgba(0,0,20,.5))}
.hand canvas{width:54px;height:54px}
.fader{position:absolute;inset:0;background:#0b0e16;opacity:1;pointer-events:none;transition:opacity .45s ease;display:grid;place-items:center}
.fader.clear{opacity:0}
.fader .spin{width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.18);border-top-color:#bfe6ff;animation:spin .8s linear infinite}
.fader.clear .spin{display:none}
.toast{position:absolute;left:50%;top:22%;transform:translate(-50%,0) scale(.6);opacity:0;display:flex;gap:10px;align-items:center;padding:8px 14px;border-radius:26px;background:rgba(14,16,34,.7);border:1px solid rgba(255,255,255,.22);transition:transform .4s cubic-bezier(.3,1.6,.5,1),opacity .3s;pointer-events:none}
.toast.on{opacity:1;transform:translate(-50%,0) scale(1)}
.toast canvas{width:38px;height:38px}
.toast b{font-size:20px;color:#fff;opacity:.9}
`;
const el = (cls, parent, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const PIECE_COL = { block: ['#b9bace', '#5c5d78'], plank: ['#e0b070', '#7a4a26'], boulder: ['#a8a6ba', '#4c4a60'] };
function medallion(kind, size = 96) { if (EL[kind]) return badgeCanvas(kind, size); const c = N.makeCanvas(size), ctx = c.getContext('2d'); badge(ctx, 'fire', size / 2, size / 2, size * 0.46, PIECE_COL[kind] || ['#8090c0', '#303860'], kind); return c; }
function starCanvas(on, size = 128) { const c = N.makeCanvas(size), ctx = c.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, size); if (on) { g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#f0a020'); } else { g.addColorStop(0, '#5a6088'); g.addColorStop(1, '#2c3050'); } glyph(ctx, 'star', size / 2, size / 2, size * 0.42, g); if (!on) c.className = 'dim'; return c; }

export class UI {
  constructor(app) {
    this.app = app; const root = (this.root = document.getElementById('ui')); el('', document.head, 'style').textContent = CSS; this.game = null;
    // HUD
    const hud = (this.hud = el('hud', root)), top = el('top', hud), stats = el('stats', top);
    this.lamp = this.stat(stats, 'lamp', '#8ae8ff'); this.mana = this.stat(stats, 'mana', '#bff4ff');
    const btns = el('btns', top); this.bSpeed = this.button(btns, 'fast', () => app.toggleSpeed()); this.bPause = this.button(btns, 'pause', () => app.pause(true));
    this.cards = el('cards', hud); this.pips = el('pips', hud);
    const wv = (this.wave = el('wave', hud)); wv.innerHTML = '<svg viewBox="0 0 66 66"><circle cx="33" cy="33" r="30" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="4"/><circle class="arc" cx="33" cy="33" r="30" fill="none" stroke="#ffd978" stroke-width="4" stroke-linecap="round" stroke-dasharray="188.5" stroke-dashoffset="0"/></svg>';
    this.waveArc = wv.querySelector('.arc'); this.waveCore = el('core', wv); this.waveIcons = { play: glyphCanvas('next', 64), busy: glyphCanvas('skull', 64) }; this.waveCore.appendChild(this.waveIcons.play);
    this.tapBind(wv, () => { if (this.game && this.game.startWave()) app.audio.play('tap'); });
    // radial (selected piece)
    const rad = (this.radial = el('radial', hud)); this.lv = el('lv', rad); for (let i = 0; i < 3; i++) el('', this.lv, 'i');
    this.bUp = this.button(rad, 'up', () => this.game && this.game.upgrade(this.game.selected)); this.bUp.classList.add('gold'); this.upCost = el('', this.bUp, 'span');
    this.bSell = this.button(rad, 'sell', () => this.game && this.game.sell(this.game.selected)); this.sellGain = el('', this.bSell, 'span');
    this.toast = el('toast', hud);
    // overlays
    const pv = (this.pauseV = el('veil', root)), pr = el('row', pv);
    this.button(pr, 'home', () => app.home()).classList.add('big'); this.button(pr, 'retry', () => app.retry()).classList.add('big'); this.bSound = this.button(pr, 'sound', () => app.toggleSound()); this.bSound.classList.add('big'); const res = this.button(pr, 'play', () => app.pause(false)); res.classList.add('big', 'gold');
    const rv = (this.resultV = el('veil', root)); this.stars = el('stars', rv); this.emblem = el('emblem', rv); this.resRow = el('row', rv);
    // title / level map
    const tv = (this.titleV = el('title', root)); el('logo', tv).textContent = '霁野'; el('sub', tv).textContent = 'NINGINE'; this.map = el('map', tv);
    const tb = el('btns', tv); tb.style.cssText = 'position:absolute;right:12px;top:calc(10px + env(safe-area-inset-top))'; this.bSound2 = this.button(tb, 'sound', () => app.toggleSound());
    this.hand = el('hand', root); { const c = N.makeCanvas(108), x = c.getContext('2d'), rr = (X, Y, W, H, R) => { x.beginPath(); x.roundRect(X, Y, W, H, R); };
      const shape = () => { rr(44, 8, 19, 60, 9.5); x.fill(); x.stroke(); x.save(); x.translate(30, 62); x.rotate(-0.5); rr(-8, -8, 17, 36, 8.5); x.fill(); x.stroke(); x.restore(); rr(30, 46, 52, 50, 15); x.fill(); x.stroke(); };
      x.shadowColor = 'rgba(0,10,40,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 3; x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(40,52,96,.9)'; x.fillStyle = '#fff'; shape(); x.shadowColor = 'transparent'; x.lineWidth = 0.01; x.strokeStyle = '#fff'; shape();
      x.strokeStyle = 'rgba(40,52,96,.28)'; x.lineWidth = 2.5; x.lineCap = 'round'; for (const X of [63, 73]) { x.beginPath(); x.moveTo(X, 50); x.lineTo(X, 62); x.stroke(); }
      this.hand.appendChild(c); }
    this.fader = el('fader', root); el('spin', this.fader);
    this.manaShown = 0; this.radT = 0; this.handAnim = null;
  }
  stat(parent, icon, color) { const s = el('stat', parent); s.appendChild(glyphCanvas(icon, 54, color)); const v = el('', s, 'span'); v.textContent = '0'; return { el: s, v, last: null }; }
  button(parent, icon, fn) { const b = el('rb', parent); b.appendChild(glyphCanvas(icon, 64)); b._icon = icon; this.tapBind(b, fn); return b; }
  setIcon(b, icon) { if (b._icon === icon) return; b._icon = icon; b.replaceChild(glyphCanvas(icon, 64), b.firstChild); }
  tapBind(node, fn) { node.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.app.audio.unlock(); node._down = true; }); node.addEventListener('pointerup', (e) => { e.stopPropagation(); if (node._down) { node._down = false; fn(e); } }); node.addEventListener('pointerleave', () => { node._down = false; }); }
  pos(e) { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  fade(dark, spin = false) { this.fader.classList.toggle('clear', !dark); this.fader.firstChild.style.display = spin ? '' : 'none'; }

  // ── level map ──
  showTitle(levels, progress) {
    const map = this.map; map.innerHTML = ''; const W = this.root.clientWidth, H = Math.max(360, this.root.clientHeight - 150), n = levels.length, step = Math.max(64, Math.min(78, (H - 70) / (n - 1))), total = step * (n - 1) + 110;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', total); map.appendChild(svg);
    const pts = levels.map((L, i) => [W / 2 + Math.sin(i * 1.25 + 0.6) * Math.min(105, W * 0.27), total - 56 - i * step]);
    let d = ''; pts.forEach((p, i) => { if (!i) d = `M${p[0]},${p[1]}`; else { const q = pts[i - 1]; d += ` C${q[0]},${q[1] - step * 0.55} ${p[0]},${p[1] + step * 0.55} ${p[0]},${p[1]}`; } });
    svg.innerHTML = `<path d="${d}" fill="none" stroke="rgba(10,14,40,.35)" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>`;
    let nextIdx = levels.findIndex((L) => !(progress[L.id] > 0)); if (nextIdx < 0) nextIdx = -1;
    levels.forEach((L, i) => {
      const nd = el('node', map); nd.style.left = pts[i][0] + 'px'; nd.style.top = pts[i][1] + 'px'; nd.style.transitionDelay = 0.15 + i * 0.05 + 's'; if (i === nextIdx) nd.classList.add('next');
      const md = el('medal', nd), c = N.makeCanvas(132), ctx = c.getContext('2d'); badge(ctx, 'fire', 66, 66, 62, L.medal || ['#7fb0ff', '#2a3c80'], L.glyph || 'lamp'); md.appendChild(c); el('num', md).textContent = L.id;
      const ns = el('ns', nd), st = progress[L.id] || 0; for (let k = 0; k < 3; k++) ns.appendChild(starCanvas(k < st, 32));
      let sy = 0; nd.addEventListener('pointerdown', (e) => { sy = e.clientY; this.app.audio.unlock(); }); nd.addEventListener('pointerup', (e) => { if (Math.abs(e.clientY - sy) < 10) { this.app.audio.play('tap'); this.app.startLevel(L.id); } });
    });
    this.titleV.classList.add('on'); map.scrollTop = Math.max(0, pts[Math.max(0, nextIdx)][1] - H * 0.6);
  }
  hideTitle() { this.titleV.classList.remove('on'); }

  // ── game binding ──
  bind(game) {
    this.game = game; this.cards.innerHTML = ''; this.cardEls = []; this.pips.innerHTML = ''; this.select(null); this.manaShown = game.mana; this.lamp.last = this.mana.last = null; this.hideHint();
    const nC = game.def.loadout.length, cw = Math.min(54, Math.floor((this.root.clientWidth - 14) / nC) - 5); this.cards.style.gap = (nC > 6 ? 4 : 6) + 'px';
    game.def.loadout.forEach((kind, i) => {
      const D = PIECES[kind], c = el('card pop', this.cards); c.style.animationDelay = 0.5 + i * 0.07 + 's'; c.style.width = cw + 'px'; if (cw < 50) c.firstChild && 0; if (D.el) { c.style.setProperty('--c', EL[D.el].css); c.style.setProperty('--g', EL[D.el].css + '88'); }
      const md = medallion(kind); if (cw < 50) { md.style.width = md.style.height = cw - 8 + 'px'; } c.appendChild(md); const cost = el('cost', c); el('', cost, 'i'); el('', cost, 'span').textContent = D.cost; this.cardEls.push({ el: c, kind, D });
      let st = null;
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.app.audio.unlock(); try { c.setPointerCapture(e.pointerId); } catch (_) {} st = { x: e.clientX, y: e.clientY, drag: false }; });
      c.addEventListener('pointermove', (e) => { if (!st) return; const p = this.pos(e); if (!st.drag && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 9) { st.drag = true; game.armed = null; c.classList.add('drag'); this.hideHint(); game.beginPlace(kind, p.x, p.y, true); this.refreshCards(); } if (st.drag) game.updatePlace(p.x, p.y); });
      const up = (e) => { if (!st) return; const s = st; st = null; c.classList.remove('drag'); const p = this.pos(e);
        if (s.drag) { const bar = this.cards.getBoundingClientRect(), r = this.root.getBoundingClientRect(); game.endPlace(p.x, p.y, e.type === 'pointercancel' || p.y > bar.top - r.top + 6); }
        else { game.armed = game.armed === kind ? null : game.mana >= D.cost ? kind : null; if (game.armed) { game.setSelected(null); this.hideHint(); } this.app.audio.play(game.armed || game.mana >= D.cost ? 'tap' : 'deny'); }
        this.refreshCards(); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
    for (let i = 0; i < game.waveCount; i++) el('', this.pips, 'i');
    this.hud.classList.add('on'); this.onHud(game);
  }
  unbind() { this.game = null; this.hud.classList.remove('on'); this.radial.classList.remove('on'); this.hideHint(); this.pauseV.classList.remove('on'); this.resultV.classList.remove('on'); }
  refreshCards() { const g = this.game; if (!g) return; for (const c of this.cardEls) { c.el.classList.toggle('off', g.mana < c.D.cost); c.el.classList.toggle('armed', g.armed === c.kind); } }
  onHud(g) {
    if (g !== this.game) return; const L = this.lamp, v = Math.ceil(g.lamp);
    if (L.last !== v) { if (L.last !== null && v < L.last) { L.el.classList.remove('hurt'); void L.el.offsetWidth; L.el.classList.add('hurt'); } L.last = v; L.v.textContent = v; }
    this.refreshCards();
    const w = this.wave, ready = g.phase === 'build', busy = g.phase === 'wave'; w.classList.toggle('ready', ready); w.classList.toggle('busy', busy); w.style.opacity = g.phase === 'intro' || g.ended ? 0 : 1;
    const want = busy ? this.waveIcons.busy : this.waveIcons.play; if (this.waveCore.firstChild !== want) this.waveCore.replaceChild(want, this.waveCore.firstChild);
    [...this.pips.children].forEach((p, i) => { p.classList.toggle('done', i < g.wave || (i === g.wave && !busy)); p.classList.toggle('now', i === g.wave && busy); });
    this.setIcon(this.bSpeed, g.speed > 1 ? 'fast' : 'play'); this.bSpeed.classList.toggle('lit', g.speed > 1);
    if (g.selected) this.select(g.selected);
  }
  select(p) {
    this.sel = p; const on = !!(p && p.alive); this.radial.classList.toggle('on', on); if (!on) { this.bUp.style.transform = this.bSell.style.transform = ''; return; }
    const g = this.game, c = p.D.turret ? p.upgradeCost() : 0; this.lv.style.display = p.D.turret ? '' : 'none'; [...this.lv.children].forEach((d, i) => d.classList.toggle('on', i < p.level));
    this.bUp.style.display = c ? '' : 'none'; this.upCost.textContent = c; this.bUp.classList.toggle('no', g.mana < c); this.sellGain.textContent = '+' + Math.round(p.spent * 0.6);
    this.bUp.style.transform = 'translate(-34px,-6px) scale(1)'; this.bSell.style.transform = `translate(${c ? 34 : 0}px,-6px) scale(1)`;
  }
  /** per-frame: counters, radial tracking, wave ring */
  update(dt) {
    const g = this.game; if (!g) return;
    if (this.manaShown !== g.mana) { const d = g.mana - this.manaShown; this.manaShown = Math.abs(d) < 1 ? g.mana : this.manaShown + d * Math.min(1, dt * 12); }
    const mv = Math.round(this.manaShown); if (this.mana.last !== mv) { if (this.mana.last !== null && mv > this.mana.last) { this.mana.el.classList.add('bump'); clearTimeout(this._bt); this._bt = setTimeout(() => this.mana.el.classList.remove('bump'), 140); } this.mana.last = mv; this.mana.v.textContent = mv; if (this.sel) this.bUp.classList.toggle('no', g.mana < (this.sel.D.turret ? this.sel.upgradeCost() : 0)); }
    if (this.sel && this.sel.alive) { const s = g.project(this.sel.pos, this._pr || (this._pr = {})); this.radial.style.transform = `translate(${s.x.toFixed(1)}px,${(s.y + 46).toFixed(1)}px)`; } else if (this.sel) this.select(null);
    const k = g.phase === 'build' && g.wave >= 0 ? N.sat(g.buildT / g.buildMax) : g.phase === 'wave' ? 0 : 1; this.waveArc.style.strokeDashoffset = (188.5 * (1 - k)).toFixed(1);
  }
  // ── overlays ──
  pause(on) { this.pauseV.classList.toggle('on', on); if (on) this.hideHint(); }
  setSound(on) { this.setIcon(this.bSound, on ? 'sound' : 'mute'); this.setIcon(this.bSound2, on ? 'sound' : 'mute'); }
  result(res, hasNext) {
    const v = this.resultV; this.hideHint(); this.stars.innerHTML = ''; this.emblem.innerHTML = ''; this.resRow.innerHTML = '';
    if (res.win) { this.stars.style.display = ''; for (let i = 0; i < 3; i++) this.stars.appendChild(starCanvas(i < res.stars, 216)); for (let i = 0; i < res.stars; i++) setTimeout(() => this.app.audio.play('star', 1 + i * 0.12), 250 + i * 250); }
    else { this.stars.style.display = 'none'; this.emblem.appendChild(glyphCanvas('lamp', 240, '#8fa0d8')); }
    this.button(this.resRow, 'home', () => this.app.home()).classList.add('big'); const r = this.button(this.resRow, 'retry', () => this.app.retry()); r.classList.add('big'); if (!res.win) r.classList.add('gold');
    if (res.win && hasNext) this.button(this.resRow, 'next', () => this.app.next()).classList.add('big', 'gold');
    void v.offsetWidth; v.classList.add('on');
  }
  hideOverlays() { this.pauseV.classList.remove('on'); this.resultV.classList.remove('on'); }
  /** wordless tutorial: a hand that drags from a to b, looping */
  hint(a, b, { dur = 1500, hold = 350 } = {}) {
    this.hideHint(); const h = this.hand; h.style.opacity = 1;
    this.handAnim = h.animate([{ transform: `translate(${a.x}px,${a.y}px) scale(1.15)`, opacity: 0 }, { transform: `translate(${a.x}px,${a.y}px) scale(.92)`, opacity: 1, offset: 0.16 }, { transform: `translate(${b.x}px,${b.y}px) scale(.92)`, opacity: 1, offset: 0.78, easing: 'ease-in' }, { transform: `translate(${b.x}px,${b.y}px) scale(1.2)`, opacity: 0 }], { duration: dur + hold, iterations: 6, easing: 'cubic-bezier(.4,0,.2,1)' });
    this.handAnim.onfinish = () => this.hideHint();
  }
  hideHint() { if (this.handAnim) { this.handAnim.cancel(); this.handAnim = null; } this.hand.style.opacity = 0; }
  cardPos(kind) { const c = this.cardEls && this.cardEls.find((c) => c.kind === kind); if (!c) return null; const r = c.el.getBoundingClientRect(), R = this.root.getBoundingClientRect(); return { x: r.left - R.left + r.width / 2, y: r.top - R.top + 20 }; }
  /** a reaction recipe flashed as icons: A + B */
  recipe(a, b) { const t = this.toast; t.innerHTML = ''; t.appendChild(badgeCanvas(a, 76)); el('', t, 'b').textContent = '+'; t.appendChild(badgeCanvas(b, 76)); t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2600); }
}
