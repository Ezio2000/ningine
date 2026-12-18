// Interface — a nearly text-free HUD: glyph medallions, rings, pips. DOM over the canvas, all motion eased.
import * as N from 'ningine';
import { EL, glyph, badge, glyphCanvas, badgeCanvas } from '@ningine/assets';
import { Bench, Blueprint, isElem, elemOf, elem } from '@ningine/gameplay';
import { ROSTER, pieceDef } from './pieces.js';
import { ETYPES } from './enemies.js';
import { REACTIONS, PIECE_INFO, ENEMY_INFO, LEVEL_INFO, TIPS } from './codex.js';
import { BOOK, ELS, EL_NAME, pieceInfo, secondEl, termName, recipeOf, recipeText, isCustom, BP_SLOTS, STOCK, RECIPE_INFO, GRID } from './recipes.js';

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
.btns{display:flex;gap:6px}.rb.lit{background:linear-gradient(180deg,#8ff0ff,#3a9ae8);border-color:#e8fbff;box-shadow:0 4px 16px rgba(60,170,255,.5),inset 0 1px 0 rgba(255,255,255,.6)}
.tip{position:absolute;left:0;top:0;padding:5px 11px;border-radius:13px;font-size:12.5px;line-height:1.2;white-space:nowrap;color:#3a2a08;background:linear-gradient(180deg,#fff0b8,#ffc84a);border:1px solid #fff6d0;box-shadow:0 4px 14px rgba(120,80,0,.4);opacity:0;pointer-events:none;transition:opacity .16s}.tip.on{opacity:1}.info{position:absolute;left:12px;right:90px;bottom:calc(104px + env(safe-area-inset-bottom));padding:9px 13px 10px;border-radius:14px;color:#f4f0ff;background:rgba(24,22,44,.84);border:1px solid var(--ic,#fff6d0);box-shadow:0 6px 20px rgba(0,0,20,.45);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transform:translateY(10px) scale(.97);pointer-events:none;transition:opacity .18s,transform .28s cubic-bezier(.2,1.3,.4,1)}.info.on{opacity:1;transform:none}.info b{display:block;font-size:14px;color:var(--ic,#ffe9a8);margin-bottom:3px;letter-spacing:.5px}.info span{display:block;font-size:12px;line-height:1.5;opacity:.92}.tip.bad{background:linear-gradient(180deg,#ffe6b0,#ffab3c);border-color:#fff2d8;color:#4a2804}.tip.no{background:linear-gradient(180deg,#e4e6f2,#a8acc4);border-color:#f4f6ff;color:#22263c;box-shadow:0 4px 14px rgba(20,24,60,.35)}.tip.ley{background:linear-gradient(180deg,#e0f8ff,#6cc8ff);border-color:#f0fcff;color:#08304a;box-shadow:0 4px 14px rgba(0,80,140,.4)}.tip b{margin-right:5px}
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
.card.back{transform:translateY(-8px) scale(1.06);box-shadow:0 0 0 2px #fff,0 0 20px rgba(255,255,255,.75),0 10px 22px rgba(8,10,30,.5)}
.card.back::after{content:'\\21A9\\FE0E';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 26px system-ui,sans-serif;color:#fff;background:rgba(14,18,46,.5);border-radius:inherit;text-shadow:0 2px 6px rgba(0,0,30,.6)}
.cards.cancel .card:not(.back){filter:brightness(.7)}
.rb.full{box-shadow:0 0 0 2px #9affd2,0 0 16px rgba(120,255,200,.7),0 6px 14px rgba(8,10,30,.5)}.rb.full span{color:#b8ffe0}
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
.node.nope{animation:nope .35s ease}
@keyframes nope{0%,100%{margin-left:-37px}25%{margin-left:-43px}75%{margin-left:-31px}}
.gift{position:absolute;left:66px;top:6px;display:flex;gap:3px;pointer-events:none}
.gc{width:26px;height:34px;border-radius:6px;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(20,24,56,.72));border:1.5px solid var(--c,#cfd6ff);box-shadow:0 2px 8px rgba(0,0,0,.4);overflow:hidden;display:flex;align-items:center;justify-content:center}.gc canvas{width:30px;height:30px}
.card .nw{position:absolute;right:-5px;top:-7px;width:22px;height:22px;pointer-events:none;animation:nwspin 2.4s ease-in-out infinite;filter:drop-shadow(0 0 6px rgba(255,220,120,.9))}.card .nw canvas{width:22px;height:22px}
@keyframes nwspin{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.25) rotate(40deg)}}
.unl{display:flex;flex-direction:column;align-items:center;gap:8px;opacity:0;transform:translateY(14px)}.veil.on .unl{animation:unlin .6s 1.15s cubic-bezier(.3,1.4,.5,1) forwards}
@keyframes unlin{to{opacity:1;transform:none}}
.unl .cap{font:600 13px/1 system-ui,sans-serif;letter-spacing:.3em;color:#ffe9a8;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.unl .uc{display:flex;gap:12px}.unl .u1{width:74px;display:flex;flex-direction:column;align-items:center;gap:4px;font:500 12px/1 system-ui,sans-serif;color:#eef2ff}
.unl .u1 .pc{width:74px;height:92px;border-radius:12px;background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(20,24,56,.8));border:2px solid var(--c,#cfd6ff);box-shadow:0 0 22px var(--c,#cfd6ff),0 6px 16px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;overflow:hidden}.unl .u1 .pc canvas{width:80px;height:80px}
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

.card{width:56px;padding:0 0 4px;border-radius:11px;gap:0;overflow:visible;background:linear-gradient(180deg,var(--t,#565c86) 0%,#1c2038 62%,#12142a 100%);border:1.5px solid var(--c,#c8cce6);box-shadow:0 6px 16px rgba(8,10,30,.45),inset 0 0 0 1.5px rgba(255,255,255,.16),inset 0 12px 14px rgba(255,255,255,.14)}
.card .art{position:relative;width:100%;aspect-ratio:1/1.02;border-radius:9px 9px 0 0;overflow:hidden;background:radial-gradient(ellipse at 50% 78%,rgba(255,255,255,.34),transparent 62%)}
.card .art canvas{position:absolute;left:-9%;top:-7%;width:118%;height:118%}
.cards.scroll{justify-content:flex-start;overflow-x:auto;overflow-y:hidden;padding:9px 16px 2px 10px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 12px,#000 calc(100% - 26px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 12px,#000 calc(100% - 26px),transparent 100%)}
.cards.scroll::-webkit-scrollbar{display:none}.cards.scroll .card{flex:0 0 auto}
.card .tag{position:absolute;left:-5px;top:-5px;width:21px;height:21px;filter:drop-shadow(0 2px 3px rgba(0,0,20,.5))}
.card .tag canvas{width:21px;height:21px}
.card .cost{margin-top:-7px;padding:2px 7px 2px 5px;border-radius:9px;background:linear-gradient(180deg,#2a3158,#141830);border:1px solid rgba(255,255,255,.35);font-size:12px;position:relative;z-index:1}
.card.off{filter:saturate(.2) brightness(.62)}
.card{transition:transform .34s cubic-bezier(.34,1.9,.5,1),filter .25s,box-shadow .25s,opacity .25s}
.card:active{transform:scale(.92,.86) translateY(4px);transition-duration:.08s}
.card.ok{animation:jelly .55s ease-out}
@keyframes jelly{0%{transform:none}28%{transform:scale(1.13,.86) translateY(3px)}52%{transform:scale(.93,1.1) translateY(-5px)}76%{transform:scale(1.04,.97)}100%{transform:none}}
.card.armed{transform:translateY(-14px) scale(1.08);box-shadow:0 0 0 2px #fff,0 0 18px var(--c,#fff),0 12px 24px rgba(8,10,30,.5)}
.panel{width:min(300px,84%);padding:18px 16px 16px;border-radius:22px;background:linear-gradient(180deg,rgba(38,44,82,.96),rgba(18,20,42,.97));border:1px solid rgba(255,255,255,.22);box-shadow:0 20px 50px rgba(0,0,20,.55),inset 0 1px 0 rgba(255,255,255,.2);display:flex;flex-direction:column;gap:9px;transform:translateY(24px) scale(.94);transition:transform .4s cubic-bezier(.2,1.3,.4,1);pointer-events:auto}
.veil.on .panel{transform:none}
.panel h2{margin:0 0 6px;text-align:center;font:800 19px "Songti SC","STSong","Noto Serif CJK SC",serif;letter-spacing:8px;padding-left:8px;color:#eaf2ff}
.mb{display:flex;align-items:center;gap:12px;height:46px;padding:0 16px;border-radius:14px;background:linear-gradient(180deg,rgba(70,78,128,.6),rgba(40,44,84,.6));border:1px solid rgba(255,255,255,.16);font-size:15px;letter-spacing:2px;cursor:pointer;touch-action:none;transition:transform .15s cubic-bezier(.3,1.6,.5,1),background .2s}
.mb:active{transform:scale(.96)}
.mb canvas{width:22px;height:22px}
.mb.gold{background:linear-gradient(180deg,#ffd978,#e79a2e);color:#3a2408;border-color:#fff3c4}
.mb .sw{margin-left:auto;min-width:54px;height:26px;border-radius:13px;background:rgba(10,12,30,.55);display:grid;place-items:center;font-size:12px;letter-spacing:0;color:#9aa4d0;transition:background .2s,color .2s}
.mb .sw.on{background:linear-gradient(180deg,#7fd8ff,#3a8ae8);color:#fff}
.mb.warn{color:#ffb0b0}
.tbar{position:absolute;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;justify-content:center;gap:12px;pointer-events:none}
.tbar .mb{pointer-events:auto;height:42px;background:linear-gradient(180deg,rgba(40,46,86,.88),rgba(18,20,42,.9));box-shadow:0 6px 18px rgba(0,0,20,.4)}
.title .map{margin-bottom:calc(66px + env(safe-area-inset-bottom))}
.dex{position:absolute;inset:0;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(24,28,58,.97),rgba(12,14,32,.98));opacity:0;pointer-events:none;transform:translateY(16px);transition:opacity .3s,transform .35s cubic-bezier(.2,.9,.3,1)}
.dex.on{opacity:1;pointer-events:auto;transform:none}
.dex .hd{display:flex;align-items:center;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top)) 14px 8px}
.dex .hd b{font:800 20px "Songti SC","STSong","Noto Serif CJK SC",serif;letter-spacing:8px}
.tabs{display:flex;gap:6px;padding:0 12px 8px}
.tabs div{flex:1;height:34px;border-radius:17px;display:grid;place-items:center;font-size:13px;letter-spacing:2px;background:rgba(255,255,255,.08);color:#aab4e0;cursor:pointer;transition:background .2s,color .2s}
.tabs div.on{background:linear-gradient(180deg,#7fd8ff,#3a8ae8);color:#fff}
.dlist{flex:1;overflow-y:auto;padding:4px 12px calc(20px + env(safe-area-inset-bottom));touch-action:pan-y;display:flex;flex-direction:column;gap:8px;scrollbar-width:none}
.dlist::-webkit-scrollbar{display:none}
.de{display:flex;gap:11px;align-items:center;padding:9px 11px;border-radius:16px;background:linear-gradient(180deg,rgba(60,68,116,.5),rgba(34,38,74,.5));border:1px solid rgba(255,255,255,.12);animation:dein .35s cubic-bezier(.2,.9,.3,1) backwards}
@keyframes dein{from{opacity:0;transform:translateY(10px)}}
.de .pic{flex:none;width:66px;height:66px;border-radius:14px;background:radial-gradient(circle at 50% 70%,var(--c,#6a78c0),#1a1e3c 75%);display:grid;place-items:center;overflow:hidden;border:1px solid rgba(255,255,255,.18)}
.de .pic canvas{width:66px;height:66px}
.de .pic.rx{width:92px;display:flex;justify-content:center;align-items:center;gap:1px;background:rgba(10,12,30,.4)}
.de .pic.rx canvas{width:34px;height:34px}.de .pic.rx i{font-style:normal;font-size:15px;opacity:.8}
.de .tx{flex:1;min-width:0;font-weight:500;font-size:12.5px;line-height:1.5;color:#c9d2f2}
.de .tx b{display:block;font-size:15px;font-weight:800;letter-spacing:2px;color:#fff;margin-bottom:1px}
.de .tx em{font-style:normal;display:inline-block;margin-right:8px;color:#ffd978;font-weight:700;font-size:12px}
.de.unk .pic canvas{filter:brightness(0) opacity(.55)}
.de.unk .tx{color:#7a84b0}
.pick{z-index:7;justify-content:flex-start;gap:10px;padding:calc(54px + env(safe-area-inset-top)) 14px calc(18px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(10,14,36,.9),rgba(8,10,26,.94));box-sizing:border-box}
.pick .hd{display:flex;gap:12px;align-items:center;width:100%;max-width:380px}.pick .hd canvas{width:58px;height:58px;flex:0 0 auto}
.pick .hd b{display:block;font:600 19px/1.2 system-ui,sans-serif;color:#fff;letter-spacing:.12em}.pick .hd span{display:block;margin-top:4px;font:400 12px/1.45 system-ui,sans-serif;color:#b8c2ea;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pick .slots{display:flex;gap:6px;justify-content:center;padding:10px 8px 12px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);width:100%;max-width:380px;box-sizing:border-box}
.pick .slot{width:46px;height:60px;border-radius:10px;border:1.5px dashed rgba(255,255,255,.28);display:flex;align-items:center;justify-content:center;position:relative}
.pick .pc{position:relative;width:46px;height:60px;border-radius:10px;background:linear-gradient(180deg,var(--t,#565c86),#1c2038 62%,#12142a);border:1.5px solid var(--c,#c8cce6);box-shadow:0 4px 10px rgba(8,10,30,.45),inset 0 10px 12px rgba(255,255,255,.14);display:flex;flex-direction:column;align-items:center;overflow:hidden;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.9,.5,1),filter .2s,opacity .2s;animation:pcin .34s cubic-bezier(.34,1.8,.5,1) backwards}
.pick .pc:active{transform:scale(.9,.84)}.pick .pc canvas{width:50px;height:50px;margin-top:-3px}.pick .pc i{position:absolute;bottom:2px;left:0;right:0;text-align:center;font:600 10.5px/1 system-ui,sans-serif;font-style:normal;color:#dfe8ff;text-shadow:0 1px 3px #000}
.pick .pc.in{filter:saturate(.3) brightness(.5)}.pick .pc.cur{box-shadow:0 0 0 2px #fff,0 0 14px var(--c,#fff)}
@keyframes pcin{from{transform:scale(.4);opacity:0}}
.pick .info{width:100%;max-width:380px;min-height:52px;font:400 12.5px/1.5 system-ui,sans-serif;color:#cfd6f4}.pick .info b{color:#ffe9a8;margin-right:8px;font-weight:600}
.pick .pool{display:grid;grid-template-columns:repeat(6,46px);gap:9px 10px;justify-content:center;width:100%;max-width:380px;flex:1 1 auto;overflow-y:auto;align-content:start;padding:6px 0;scrollbar-width:none}
.pick .cnt{font:600 12px/1 system-ui,sans-serif;color:#9aa6d8;letter-spacing:.2em}
.pick .row{flex:0 0 auto}
.hud.spectate .cards,.hud.spectate .wave{display:none}
.veil{z-index:5}.dex{z-index:6}.fader{z-index:9}.hand{z-index:4}
.veil:not(.on) *,.dex:not(.on) *,.title:not(.on) *,.hud:not(.on) *{pointer-events:none!important}
.next-w{position:absolute;right:10px;bottom:calc(196px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:4px;align-items:flex-end;pointer-events:none;transition:opacity .4s,transform .4s cubic-bezier(.2,.9,.3,1)}
.next-w.off{opacity:0;transform:translateX(30px)}
.nw{display:flex;align-items:center;gap:3px;height:30px;padding:0 8px 0 2px;border-radius:15px;background:rgba(18,20,42,.72);border:1px solid rgba(255,255,255,.18);font-size:12px}
.nw canvas{width:28px;height:28px}.nw .tg{width:15px;height:15px;margin-left:-9px;margin-top:12px}
.pips{bottom:calc(178px + env(safe-area-inset-bottom))}
.orbs{position:absolute;left:calc(8px + env(safe-area-inset-left));bottom:calc(112px + env(safe-area-inset-bottom));display:flex;flex-direction:column-reverse;gap:6px;pointer-events:none;transition:transform .5s cubic-bezier(.2,.9,.3,1)}
.hud:not(.on) .orbs{transform:translateX(-90px)}.hud.spectate .orbs{display:none}
.orb{pointer-events:auto;position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.28),rgba(16,18,36,.82) 70%);border:1.5px solid var(--c,#fff);box-shadow:0 5px 14px rgba(8,10,30,.4),0 0 10px var(--g,transparent);touch-action:none;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.9,.5,1),opacity .2s,box-shadow .2s;animation:orbin .45s cubic-bezier(.3,1.5,.5,1) backwards}
.orb canvas{width:36px;height:36px}.orb:active{transform:scale(.88)}.orb.drag{opacity:.45;transform:scale(.86)}.orb.armed{transform:translateX(12px) scale(1.12);box-shadow:0 0 0 2px #fff,0 0 18px var(--c,#fff)}.orb.back{box-shadow:0 0 0 2px #fff,0 0 16px rgba(255,255,255,.8)}
@keyframes orbin{from{transform:translateX(-70px) scale(.5);opacity:0}}
.hud.haso .info{left:64px}
.radial .adds{position:absolute;left:0;top:-152px;display:flex;gap:5px;transform:translateX(-50%);opacity:0;transition:opacity .2s}.radial.on .adds{opacity:1}.radial:not(.on) .adds{display:none}
.radial .adds .rb{position:relative;left:0;top:0;flex:0 0 auto;width:42px;height:42px;transform:none;opacity:1;border:1.5px solid var(--c,#ffb4e0);background:linear-gradient(180deg,rgba(60,50,96,.92),rgba(20,20,46,.94));box-shadow:0 5px 14px rgba(8,10,30,.45),0 0 10px rgba(255,150,215,.45);animation:pcin .3s cubic-bezier(.34,1.8,.5,1) backwards;overflow:visible}
.radial .adds .rb:active{transform:scale(.88)}.radial .adds .rb canvas{width:39px;height:39px}.radial .adds .rb .bd{position:absolute;left:-5px;top:-6px;width:18px;height:18px}.radial .adds .rb .bd canvas{width:18px;height:18px}
.radial .adds .rb span{top:100%;font-size:11px;padding:1px 4px}.radial .adds .rb.no{filter:saturate(.25) brightness(.65)}
.tip.fuse{background:linear-gradient(180deg,#fff0fa,#ff9ad4);border-color:#fff4fb;color:#4a0832;box-shadow:0 4px 16px rgba(160,0,90,.45)}
.card .tag.b{top:12px;width:18px;height:18px}.card .tag.b canvas{width:18px;height:18px}
.card.bp{border-style:double;border-width:3px}
.radial .rb.rose{background:linear-gradient(180deg,#ffc2e6,#e0589e);border-color:#ffe6f4;box-shadow:0 6px 18px rgba(220,60,140,.45),inset 0 1px 0 rgba(255,255,255,.6)}
.toast i{font-style:normal;font-size:20px;opacity:.9}.toast em{font-style:normal;font-size:14px;letter-spacing:1px;color:#ffd6ee;margin-left:2px;white-space:nowrap}.toast{white-space:nowrap}.toast .th{width:44px;height:44px;margin:-3px}
.shop{z-index:8;justify-content:flex-start;gap:8px;padding:calc(14px + env(safe-area-inset-top)) 14px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(18,14,40,.95),rgba(10,10,28,.97));box-sizing:border-box}
.shop>*{width:100%;max-width:380px;flex:0 0 auto}
.shop .hd{display:flex;gap:10px;align-items:center}.shop .hd>canvas{width:40px;height:40px;flex:0 0 auto}.shop .hd b{display:block;font:800 20px "Songti SC","STSong","Noto Serif CJK SC",serif;letter-spacing:8px;color:#fff}.shop .hd span{display:block;margin-top:2px;font:400 11.5px/1.4 system-ui,sans-serif;color:#b8c2ea}.shop .hd>div:not(.rb){flex:1;min-width:0}.shop .hd .rb{flex:0 0 auto}
.shop .lab{font:600 11.5px/1 system-ui,sans-serif;color:#9aa6d8;letter-spacing:.18em;margin-top:2px;display:flex;justify-content:space-between}
.shop .bps{display:flex;gap:8px;justify-content:center}
.shop .pc,.shop .slot{flex:0 0 auto}
.shop .pc{position:relative;width:46px;height:60px;border-radius:10px;background:linear-gradient(180deg,var(--t,#565c86),#1c2038 62%,#12142a);border:1.5px solid var(--c,#c8cce6);box-shadow:0 4px 10px rgba(8,10,30,.45),inset 0 10px 12px rgba(255,255,255,.14);display:flex;flex-direction:column;align-items:center;overflow:hidden;cursor:pointer;touch-action:pan-y;transition:transform .3s cubic-bezier(.34,1.9,.5,1),filter .2s,opacity .2s,box-shadow .2s}
.shop .pc:active{transform:scale(.9,.84)}.shop .pc canvas{width:50px;height:50px;margin-top:-3px;flex:0 0 auto}.shop .pc.el canvas{width:34px;height:34px;margin-top:6px}
.shop .pc i{position:absolute;bottom:2px;left:0;right:0;text-align:center;font:600 10.5px/1 system-ui,sans-serif;font-style:normal;color:#dfe8ff;text-shadow:0 1px 3px #000}
.shop .pc.no{filter:saturate(.25) brightness(.45)}.shop .pc.go{box-shadow:0 0 0 1.5px #ffb4e0,0 0 12px rgba(255,140,210,.7)}.shop .pc.cur{box-shadow:0 0 0 2px #fff,0 0 14px var(--c,#fff)}
.shop .pc.in{animation:pcin .34s cubic-bezier(.34,1.8,.5,1) backwards}
.shop .slot{width:46px;height:60px;border-radius:10px;border:1.5px dashed rgba(255,255,255,.26);display:grid;place-items:center;font:700 18px system-ui;color:rgba(255,255,255,.3)}
.shop .bench{padding:12px 10px 10px;border-radius:18px;background:linear-gradient(180deg,rgba(70,50,110,.5),rgba(30,26,64,.55));border:1px solid rgba(255,190,235,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.12);display:flex;flex-direction:column;gap:8px;box-sizing:border-box}
.shop .eq{display:flex;align-items:center;justify-content:center;gap:4px}.shop .eq>b{font:700 18px system-ui;color:#ffc2e6;opacity:.9}
.shop .res{width:72px;height:92px;border-radius:13px;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(20,24,56,.8));border:2px solid var(--c,rgba(255,255,255,.3));display:grid;place-items:center;overflow:hidden;flex:0 0 auto}
.shop .res canvas{width:84px;height:84px}.shop .res.made{box-shadow:0 0 22px var(--c,#ffb4e0),0 6px 16px rgba(0,0,0,.45);animation:jelly .55s ease-out}.shop .res.none{border-style:dashed;font:700 26px system-ui;color:rgba(255,255,255,.28)}
.shop .tx{min-height:66px;font:400 12px/1.5 system-ui,sans-serif;color:#cfd6f4}.shop .tx b{display:block;font:700 15px/1.3 system-ui,sans-serif;letter-spacing:2px;color:#fff}.shop .tx em{font-style:normal;color:#ffd978;font-weight:700;margin-left:8px;font-size:13px;letter-spacing:0}
.shop .acts{display:flex;gap:8px}.shop .acts .mb{flex:1;height:40px;justify-content:center;padding:0 8px;letter-spacing:1px;font-size:14px}.shop .mb.rose{background:linear-gradient(180deg,#ffc2e6,#e0589e);color:#3a0826;border-color:#ffe6f4}.shop .mb.dim{filter:saturate(.2) brightness(.6)}
.shop .stock{display:grid;grid-template-columns:repeat(6,46px);gap:8px 10px;justify-content:center;flex:1 1 auto;overflow-y:auto;align-content:start;padding:4px 0 6px;scrollbar-width:none;touch-action:pan-y}.shop .stock::-webkit-scrollbar{display:none}
.shop .x{position:absolute;right:calc(12px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));width:40px;max-width:40px}
.pick .row{gap:10px}.pick .row .mb{padding:0 12px;letter-spacing:1px;gap:8px}
.pick .pc .bpm{position:absolute;left:1px;top:1px;width:14px;height:14px}.pick .pc .bpm canvas{width:14px;height:14px;margin:0}
`;
export const el = (cls, parent, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const PIECE_COL = { block: ['#b9bace', '#5c5d78'], plank: ['#e0b070', '#7a4a26'], boulder: ['#a8a6ba', '#4c4a60'] };
function medallion(kind, size = 96) { if (EL[kind]) return badgeCanvas(kind, size); const c = N.makeCanvas(size), ctx = c.getContext('2d'); badge(ctx, 'fire', size / 2, size / 2, size * 0.46, PIECE_COL[kind] || ['#8090c0', '#303860'], kind); return c; }
function starCanvas(on, size = 128) { const c = N.makeCanvas(size), ctx = c.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, size); if (on) { g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#f0a020'); } else { g.addColorStop(0, '#5a6088'); g.addColorStop(1, '#2c3050'); } glyph(ctx, 'star', size / 2, size / 2, size * 0.42, g); if (!on) c.className = 'dim'; return c; }

export class UI {
  constructor(app) {
    this.app = app; const root = (this.root = document.getElementById('ui')); el('', document.head, 'style').textContent = CSS; this.game = null;
    // HUD
    const hud = (this.hud = el('hud', root)), top = el('top', hud), stats = el('stats', top);
    this.lamp = this.stat(stats, 'lamp', '#8ae8ff'); this.mana = this.stat(stats, 'mana', '#bff4ff');
    const btns = el('btns', top); this.bComp = this.button(btns, 'compass', () => this.game && this.game.rotateStep()); this.bTac = this.button(btns, 'eye', () => app.toggleTactical()); this.tip = el('tip', hud); this.tipKey = ''; this.info = el('info', hud); this.infoB = el('', this.info, 'b'); this.infoS = el('', this.info, 'span'); this.bSpeed = this.button(btns, 'fast', () => app.toggleSpeed()); this.bPause = this.button(btns, 'pause', () => app.pause(true));
    this.cards = el('cards', hud); this.orbs = el('orbs', hud); this.pips = el('pips', hud); this.nextW = el('next-w off', hud);
    const wv = (this.wave = el('wave', hud)); wv.innerHTML = '<svg viewBox="0 0 66 66"><circle cx="33" cy="33" r="30" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="4"/><circle class="arc" cx="33" cy="33" r="30" fill="none" stroke="#ffd978" stroke-width="4" stroke-linecap="round" stroke-dasharray="188.5" stroke-dashoffset="0"/></svg>';
    this.waveArc = wv.querySelector('.arc'); this.waveCore = el('core', wv); this.waveIcons = { play: glyphCanvas('next', 64), busy: glyphCanvas('skull', 64) }; this.waveCore.appendChild(this.waveIcons.play);
    this.tapBind(wv, () => { if (this.game && this.game.startWave()) app.audio.play('tap'); });
    // radial (selected piece)
    const rad = (this.radial = el('radial', hud)); this.lv = el('lv', rad); for (let i = 0; i < 3; i++) el('', this.lv, 'i');
    this.bUp = this.button(rad, 'up', () => this.game && this.game.upgrade(this.game.selected)); this.bUp.classList.add('gold'); this.upCost = el('', this.bUp, 'span');
    this.bSell = this.button(rad, 'sell', () => this.game && this.game.sell(this.game.selected)); this.sellGain = el('', this.bSell, 'span');
    this.bKeep = this.button(rad, 'fuse', () => this.keep(this.sel)); this.bKeep.classList.add('rose'); el('', this.bKeep, 'span').textContent = '存蓝图'; this.adds = el('adds', rad);
    this.toast = el('toast', hud);
    // overlays
    const pv = (this.pauseV = el('veil', root)), pp = el('panel', pv); el('', pp, 'h2').textContent = '暂停';
    this.menuBtn(pp, 'play', '继续游戏', () => app.pause(false)).classList.add('gold'); this.menuBtn(pp, 'retry', '重新开始', () => app.retry()); this.menuBtn(pp, 'book', '图鉴', () => this.codex(true)); this.menuBtn(pp, 'gear', '设置', () => this.settings(true)); this.menuBtn(pp, 'home', '返回地图', () => app.home());
    const sv = (this.setV = el('veil', root)), sp = el('panel', sv); el('', sp, 'h2').textContent = '设置'; this.sw = {};
    const tog = (key, icon, label) => { const b = this.menuBtn(sp, icon, label, () => app.setOption(key)); this.sw[key] = el('sw', b); };
    tog('sfx', 'sound', '音效'); tog('music', 'music', '音乐'); tog('shake', 'burst', '震屏'); tog('quality', 'star', '画质'); tog('speed', 'fast', '默认二倍速');
    this.bReset = this.menuBtn(sp, 'sell', '清除存档', () => { if (this.bReset._arm) { app.resetProgress(); this.bReset._arm = 0; this.bReset.lastChild.textContent = '已清除'; } else { this.bReset._arm = 1; this.bReset.lastChild.textContent = '再点一次确认'; } }); this.bReset.classList.add('warn');
    this.menuBtn(sp, 'close', '关闭', () => this.settings(false));
    const rv = (this.resultV = el('veil', root)); this.stars = el('stars', rv); this.emblem = el('emblem', rv); this.resRow = el('row', rv); this.resMore = el('row', rv);
    // title / level map
    this.pickV = el('veil pick', root);
    const tv = (this.titleV = el('title', root)); el('logo', tv).textContent = '霁野'; el('sub', tv).textContent = 'NINGINE'; this.map = el('map', tv);
    const tb = el('tbar', tv); this.menuBtn(tb, 'book', '图鉴', () => this.codex(true)); this.menuBtn(tb, 'fuse', '工坊', () => this.workshop()); this.menuBtn(tb, 'gear', '设置', () => this.settings(true)); this.shopV = el('veil shop', root);
    const dx = (this.dexV = el('dex', root)), hd = el('hd', dx); el('', hd, 'b').textContent = '图鉴'; this.button(hd, 'close', () => this.codex(false)); this.tabs = el('tabs', dx); this.dlist = el('dlist', dx); this.dexTab = 0;
    ['反应', '构件', '合成', '敌人', '战术'].forEach((t, i) => { const d = el('', this.tabs); d.textContent = t; this.tapBind(d, () => { this.dexTab = i; this.fillCodex(); app.audio.play('tap'); }); });
    this.hand = el('hand', root); { const c = N.makeCanvas(108), x = c.getContext('2d'), rr = (X, Y, W, H, R) => { x.beginPath(); x.roundRect(X, Y, W, H, R); };
      const shape = () => { rr(44, 8, 19, 60, 9.5); x.fill(); x.stroke(); x.save(); x.translate(30, 62); x.rotate(-0.5); rr(-8, -8, 17, 36, 8.5); x.fill(); x.stroke(); x.restore(); rr(30, 46, 52, 50, 15); x.fill(); x.stroke(); };
      x.shadowColor = 'rgba(0,10,40,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 3; x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(40,52,96,.9)'; x.fillStyle = '#fff'; shape(); x.shadowColor = 'transparent'; x.lineWidth = 0.01; x.strokeStyle = '#fff'; shape();
      x.strokeStyle = 'rgba(40,52,96,.28)'; x.lineWidth = 2.5; x.lineCap = 'round'; for (const X of [63, 73]) { x.beginPath(); x.moveTo(X, 50); x.lineTo(X, 62); x.stroke(); }
      this.hand.appendChild(c); }
    this.fader = el('fader', root); el('spin', this.fader);
    this.manaShown = 0; this.radT = 0; this.handAnim = null;
  }
  stat(parent, icon, color) { const s = el('stat', parent); s.appendChild(glyphCanvas(icon, 54, color)); const v = el('', s, 'span'); v.textContent = '0'; return { el: s, v, last: null }; }
  menuBtn(parent, icon, label, fn) { const b = el('mb', parent); b.appendChild(glyphCanvas(icon, 48, '#fff')); el('', b, 'span').textContent = label; this.tapBind(b, () => { this.app.audio.play('tap'); fn(); }); return b; }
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
    const H = game.spectate ? null : game.def.hand, hand = H ? H.cards : [], els = H ? H.els : []; this.orbs.innerHTML = ''; this.orbEls = []; this.hud.classList.toggle('haso', els.length > 0); this.hud.classList.toggle('spectate', game.spectate); this.bSpeed.style.display = this.bPause.style.display = game.spectate ? 'none' : '';
    const nC = hand.length, scroll = nC > 7, cw = scroll ? 52 : Math.min(58, Math.floor((this.root.clientWidth - 14) / nC) - 5); this.cards.style.gap = (nC > 6 ? 4 : 6) + 'px'; this.cards.classList.toggle('scroll', scroll); this.cards.scrollLeft = 0; // a long hand scrolls sideways instead of shrinking
    hand.forEach((kind, i) => {
      const D = pieceDef(kind), I = pieceInfo(kind), e2 = secondEl(D), c = el('card pop', this.cards); if (isCustom(kind)) c.classList.add('bp'); c.style.animationDelay = 0.5 + i * 0.07 + 's'; c.style.width = cw + 'px'; if (cw < 50) c.firstChild && 0; if (D.el) { c.style.setProperty('--c', EL[D.el].css); c.style.setProperty('--g', EL[D.el].css + '88'); }
      const art = el('art', c); art.appendChild(this.app.thumbs.piece(kind, 192)); if (D.el) { c.style.setProperty('--t', EL[D.el].css); el('tag', c).appendChild(badgeCanvas(D.el, 48)); if (e2) el('tag b', c).appendChild(badgeCanvas(e2, 40)); } const cost = el('cost', c); el('', cost, 'i'); el('', cost, 'span').textContent = kind === 'plank' ? '2/m' : D.cost; this.cardEls.push({ el: c, kind, D });
      let st = null; const cardInfo = () => { if (!I) return; if (this.infoKind === kind && this.info.classList.contains('on')) { this.hideInfo(); this.infoKind = null; return; } this.infoKind = kind; game.infoShown = null; this.showInfo(I.name + (kind === 'plank' ? '' : '  ◆' + D.cost), I.desc, D.el ? EL[D.el].css : '#ffe9a8', 9); };
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.app.audio.unlock(); try { c.setPointerCapture(e.pointerId); } catch (_) {} st = { x: e.clientX, y: e.clientY, drag: false, scroll: false, sl: this.cards.scrollLeft }; });
      c.addEventListener('pointermove', (e) => { if (!st) return; const p = this.pos(e), ddx = e.clientX - st.x, ddy = e.clientY - st.y; if (!st.drag && !st.scroll && scroll && Math.abs(ddx) > 9 && Math.abs(ddx) > Math.abs(ddy) * 1.3) st.scroll = true; if (st.scroll) { this.cards.scrollLeft = st.sl - ddx; return; } if (kind === 'plank') { if (!st.drag && Math.hypot(ddx, ddy) > 9) { st.drag = true; st.arm = true; } return; } if (!st.drag && Math.hypot(ddx, ddy) > 9) { st.drag = true; game.armed = null; c.classList.add('drag'); this.hideHint(); this.hideInfo(); game.beginPlace(kind, p.x, p.y, true); this.refreshCards(); } if (st.drag) { const bar = this.cards.getBoundingClientRect(), r = this.root.getBoundingClientRect(), back = p.y > bar.top - r.top - 2; if (back !== st.back) { st.back = back; c.classList.toggle('drag', !back); c.classList.toggle('back', back); this.cards.classList.toggle('cancel', back); if (back) this.app.audio.play('tap', 0.8); } if (game.place) game.place.cancel = back; game.updatePlace(p.x, p.y); } });
      const up = (e) => { if (!st) return; const s = st; st = null; c.classList.remove('drag', 'back'); this.cards.classList.remove('cancel'); if (s.scroll) return; const p = this.pos(e); if (kind === 'plank') { game.armed = s.arm ? 'plank' : game.armed === 'plank' ? null : game.mana >= D.cost ? 'plank' : null; if (game.armed) { game.setSelected(null); this.hideHint(); } if (s.arm) this.hideInfo(); else cardInfo(); this.app.audio.play(game.armed ? 'tap' : 'deny'); this.refreshCards(); return; }
        if (s.drag) game.endPlace(p.x, p.y, e.type === 'pointercancel' || !!s.back);   // let go over the hand: the card goes back, nothing is built
        else { game.armed = game.armed === kind ? null : game.mana >= D.cost ? kind : null; if (game.armed) { game.setSelected(null); this.hideHint(); } cardInfo(); this.app.audio.play(game.armed || game.mana >= D.cost ? 'tap' : 'deny'); }
        this.refreshCards(); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
    // elements: orbs up the left edge. Drag one onto a piece, or tap it and then the piece; let go over the hand and it goes back
    els.forEach((e, i) => {
      const term = elem(e), o = el('orb', this.orbs); o.style.animationDelay = 0.7 + i * 0.07 + 's'; o.style.setProperty('--c', EL[e].css); o.style.setProperty('--g', EL[e].css + '88'); o.appendChild(badgeCanvas(e, 96)); this.orbEls.push({ el: o, term });
      let st = null; const say = () => { if (this.infoKind === term && this.info.classList.contains('on')) { this.hideInfo(); this.infoKind = null; return; } this.infoKind = term; game.infoShown = null; const makes = hand.map((k) => BOOK.combine(k, term)).filter(Boolean).map((m) => `${pieceInfo(m.base).name}→${pieceInfo(m.out).name}`); this.showInfo(EL_NAME[e] + '元素', '拖到一件构件上（或先点它，再点构件）。亮着玫红色圈的都能加。' + (makes.length ? '手里的：' + makes.join('，') + '。' : '') + '加在成品上是嵌纹。', EL[e].css, 9); };
      o.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.app.audio.unlock(); try { o.setPointerCapture(ev.pointerId); } catch (_) {} st = { x: ev.clientX, y: ev.clientY, drag: false }; });
      o.addEventListener('pointermove', (ev) => { if (!st) return; const p = this.pos(ev); if (!st.drag && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) > 9) { st.drag = true; game.armed = null; o.classList.add('drag'); this.hideHint(); this.hideInfo(); game.beginPlace(term, p.x, p.y, true); this.refreshCards(); }
        if (st.drag) { const bar = this.cards.getBoundingClientRect(), col = this.orbs.getBoundingClientRect(), r = this.root.getBoundingClientRect(), back = p.y > bar.top - r.top - 2 || (p.x < col.right - r.left + 4 && p.y > col.top - r.top - 4); if (back !== st.back) { st.back = back; o.classList.toggle('drag', !back); o.classList.toggle('back', back); if (back) this.app.audio.play('tap', 0.8); } if (game.place) game.place.cancel = back; game.updatePlace(p.x, p.y); } });
      const up = (ev) => { if (!st) return; const s0 = st; st = null; o.classList.remove('drag', 'back'); const p = this.pos(ev);
        if (s0.drag) game.endPlace(p.x, p.y, ev.type === 'pointercancel' || !!s0.back); else { game.armed = game.armed === term ? null : term; if (game.armed) { game.setSelected(null); this.hideHint(); } say(); this.app.audio.play('tap'); }
        this.refreshCards(); };
      o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up);
    });
    for (let i = 0; i < game.waveCount; i++) el('', this.pips, 'i');
    this.hud.classList.add('on'); this.onHud(game);
  }
  unbind() { this.nextW.classList.add('off'); this._nw = -2; this.game = null; this.orbs.innerHTML = ''; this.hud.classList.remove('on'); this.radial.classList.remove('on'); this.hideHint(); this.pauseV.classList.remove('on'); this.resultV.classList.remove('on'); }
  refreshCards() { const g = this.game; if (!g) return; for (const c of this.cardEls) { const off = g.mana < c.D.cost; if (c.off === true && !off) { c.el.classList.remove('pop', 'ok'); void c.el.offsetWidth; c.el.classList.add('ok'); } c.off = off; c.el.classList.toggle('off', off); c.el.classList.toggle('armed', g.armed === c.kind); } for (const o of this.orbEls || []) o.el.classList.toggle('armed', g.armed === o.term); }
  onHud(g) {
    if (g !== this.game) return; const L = this.lamp, v = Math.ceil(g.lamp);
    if (L.last !== v) { if (L.last !== null && v < L.last) { L.el.classList.remove('hurt'); void L.el.offsetWidth; L.el.classList.add('hurt'); } L.last = v; L.v.textContent = v; }
    this.refreshCards(); this.bTac.classList.toggle('lit', !!this.app.opt.tac);
    const w = this.wave, ready = g.phase === 'build', busy = g.phase === 'wave'; w.classList.toggle('ready', ready); w.classList.toggle('busy', busy); w.style.opacity = g.phase === 'intro' || g.ended ? 0 : 1;
    const want = busy ? this.waveIcons.busy : this.waveIcons.play; if (this.waveCore.firstChild !== want) this.waveCore.replaceChild(want, this.waveCore.firstChild);
    [...this.pips.children].forEach((p, i) => { p.classList.toggle('done', i < g.wave || (i === g.wave && !busy)); p.classList.toggle('now', i === g.wave && busy); });
    const nwKey = ready ? g.wave + 1 : -1; if (this._nw !== nwKey || this._nwG !== g) { this._nw = nwKey; this._nwG = g; const W = g.def.waves[nwKey]; this.nextW.classList.toggle('off', !W); if (W) { this.nextW.innerHTML = ''; const m = new Map(); for (const q of W) { const k = q.t + '|' + (q.el || '') + '|' + (q.shield || ''); m.set(k, (m.get(k) || 0) + q.n); } for (const [k, n] of m) { const [t, e2, sh] = k.split('|'), d = el('nw', this.nextW); d.appendChild(this.app.thumbs.enemy(t, 96, e2 || null)); if (e2 || sh) { const tg = badgeCanvas(e2 || sh, 32); tg.className = 'tg'; d.appendChild(tg); } el('', d, 'span').textContent = '×' + n; } } }
    this.setIcon(this.bSpeed, g.speed > 1 ? 'fast' : 'play'); this.bSpeed.classList.toggle('lit', g.speed > 1);
    if (g.selected) this.select(g.selected);
  }
  select(p) {
    this.sel = p; const on = !!(p && p.alive); this.radial.classList.toggle('on', on); if (!on) { this.bUp.style.transform = this.bSell.style.transform = this.bKeep.style.transform = ''; this._said = null; this._adds = null; this.adds.innerHTML = ''; return; }
    const g = this.game, c = p.D.turret ? p.upgradeCost() : 0, made = !g.spectate && this.app.canKeep(p.kind); this.lv.style.display = p.D.turret ? '' : 'none'; [...this.lv.children].forEach((d, i) => d.classList.toggle('on', i < p.level));
    this.bUp.style.display = c ? '' : 'none'; this.upCost.textContent = c; this.bUp.classList.toggle('no', g.mana < c); this.sellGain.textContent = '+' + g.refund(p); this.bSell.classList.toggle('full', !!p.fresh); this.bKeep.style.display = made ? '' : 'none';
    const B = [c ? this.bUp : null, this.bSell, made ? this.bKeep : null].filter(Boolean); B.forEach((b, i) => { b.style.transform = `translate(${(i - (B.length - 1) / 2) * 62}px,-6px) scale(1)`; });
    // above it: everything in the hand that could go onto this piece, each shown as what it would make
    const O = g.spectate ? [] : g.offers(p), ak = p.id + p.kind + '|' + O.map((o) => o.term + (g.mana < o.m.cost ? '-' : '')).join(',');
    if (ak !== this._adds) { this._adds = ak; this.adds.innerHTML = ''; for (const o of O) { const b = el('rb', this.adds), D = pieceDef(o.m.out), e1 = isElem(o.term) ? elemOf(o.term) : secondEl(D) || D.el; if (e1) b.style.setProperty('--c', EL[e1].css); b.appendChild(this.app.thumbs.piece(o.m.out, 192)); if (isElem(o.term)) el('bd', b).appendChild(badgeCanvas(e1, 40)); el('', b, 'span').textContent = '◆' + o.m.cost; b.classList.toggle('no', g.mana < o.m.cost);
        this.tapBind(b, () => { this.hideHint(); if (!g.fuse(p, o.term)) { this.app.audio.play('deny'); if (g.mana < o.m.cost) this.showInfo('灵力不足', `合成「${pieceInfo(o.m.out).name}」要 ${o.m.cost} 灵力。`, '#ff9a9a', 3); } }); } }
    // a piece that was made of others has no card of its own to tap: say what it is when it is picked
    const key = p.id + p.kind; if ((isCustom(p.kind) || p.D.seat || p.D.plant === 'bud') && !g.spectate && this._said !== key) { const I = pieceInfo(p.kind); this.showInfo(I.name, I.desc, p.el ? EL[p.el].css : '#ffe9a8', 8); } this._said = key;
  }
  /** keep what a piece is made of as a blueprint for the workshop */
  keep(p) { if (!p || !p.alive) return; const why = this.app.saveBlueprint(p.kind); this.app.audio.play(why ? 'deny' : 'star', 1.3); this.showInfo(why === 'full' ? '蓝图已满' : '已存为蓝图', why === 'full' ? `工坊里最多留 ${BP_SLOTS} 张蓝图，先去删掉一张。` : `「${pieceInfo(p.kind).name}」记进了工坊。下次进关前，在选牌页把它放进卡槽。`, '#ffb4e0', 5); this.select(p); }
  /** per-frame: counters, radial tracking, wave ring */
  update(dt) {
    const g = this.game; if (!g) return;
    { const pl = g.place, sp = g.span && g.span.d > 0.6 ? g.span : null, fz = !sp && pl && !pl.cancel && pl.res && pl.res.fuse ? pl.res : null, risk = !sp && pl && pl.res && pl.res.ok ? pl.res.risk : null, show = !!(sp || fz || risk || (pl && pl.res && pl.res.ok && pl.res.node)); if (show) { const key = sp ? (sp.ok ? (sp.risk ? 'r' : sp.gap ? 'b' : 'p') : 'x') + sp.cost : fz ? 'f' + fz.match.out + fz.ok : risk ? 'r' + risk : 'ley'; if (key !== this.tipKey) { this.tipKey = key; this.tip.innerHTML = fz ? `<b>◆ ${fz.cost}</b>${fz.ok ? '合成 ' + pieceInfo(fz.match.out).name : '灵力不足'}` : sp ? `<b>◆ ${sp.cost}</b>${sp.why === 'mana' ? '灵力不足' : sp.why === 'short' ? '太短' : sp.why ? '出界' : sp.risk ? '太陡 会滑落' : sp.gap ? '成桥' : '木梁'}` : risk ? { slope: '<b>坡太陡</b> 可能倾倒摔碎', tilt: '<b>底座歪了</b> 可能倾倒摔碎', liquid: '<b>泡在里面</b> 会被淹坏或冲走', edge: '<b>太靠边</b> 可能坠落' }[risk] : '<b>地脉花</b> 伤害 +35% · 射程 +1.5'; this.tip.classList.toggle('bad', !!((sp && sp.ok && sp.risk) || risk)); this.tip.classList.toggle('no', !!((sp && !sp.ok) || (fz && !fz.ok))); this.tip.classList.toggle('ley', !sp && !risk && !fz); this.tip.classList.toggle('fuse', !!(fz && fz.ok)); } if (sp) { this._tv = this._tv || new N.THREE.Vector3(); this._tv.set((sp.a.x + sp.b.x) / 2, (sp.a.y + sp.b.y) / 2 + 1, (sp.a.z + sp.b.z) / 2); } const s = g.project(sp ? this._tv : g.ghostPos, this._tp || (this._tp = {})); this.tip.style.transform = `translate(${Math.round(Math.max(96, Math.min(this.root.clientWidth - 96, s.x)))}px,${Math.round(s.y - 118)}px) translate(-50%,0)`; } if (show !== this._tipOn) { this._tipOn = show; this.tip.classList.toggle('on', show); } }
    const cy = Math.round((g.rig.yaw - g.camHome.yaw) * 200) / 200; if (cy !== this._cy) { this._cy = cy; this.bComp.firstChild.style.transform = `rotate(${cy}rad)`; }
    if (this.manaShown !== g.mana) { const d = g.mana - this.manaShown; this.manaShown = Math.abs(d) < 1 ? g.mana : this.manaShown + d * Math.min(1, dt * 12); }
    const mv = Math.round(this.manaShown); if (this.mana.last !== mv) { if (this.mana.last !== null && mv > this.mana.last) { this.mana.el.classList.add('bump'); clearTimeout(this._bt); this._bt = setTimeout(() => this.mana.el.classList.remove('bump'), 140); } this.mana.last = mv; this.mana.v.textContent = mv; if (this.sel) this.bUp.classList.toggle('no', g.mana < (this.sel.D.turret ? this.sel.upgradeCost() : 0)); }
    if (this.sel && this.sel.alive) { const s = g.project(this.sel.pos, this._pr || (this._pr = {})), w = this.adds.children.length * 47 / 2 + 2, W = this.root.clientWidth; this.radial.style.transform = `translate(${s.x.toFixed(1)}px,${(s.y + 46).toFixed(1)}px)`; this.adds.style.marginLeft = Math.round(Math.max(Math.min(w + 54, W - w), Math.min(W - w, s.x)) - s.x) + 'px'; this.adds.style.top = Math.round(Math.max(-152, 150 - s.y)) + 'px'; } else if (this.sel) this.select(null);
    const k = g.phase === 'build' && g.wave >= 0 ? N.sat(g.buildT / g.buildMax) : g.phase === 'wave' ? 0 : 1; this.waveArc.style.strokeDashoffset = (188.5 * (1 - k)).toFixed(1);
  }
  // ── overlays ──
  pause(on) { this.pauseV.classList.toggle('on', on); if (on) this.hideHint(); }
  settings(on) { this.setV.classList.toggle('on', on); if (on) { this.bReset._arm = 0; this.bReset.children[1].textContent = '清除存档'; this.syncOptions(); } }
  syncOptions() { const o = this.app.opt, T = { quality: { auto: '自动', high: '高', low: '低' }[o.quality] }; for (const k in this.sw) { const v = k === 'quality' ? true : !!o[k]; this.sw[k].textContent = T[k] || (v ? '开' : '关'); this.sw[k].classList.toggle('on', v); } }
  /** choose the hand before a level: `slots` cards out of every piece there is and the player's own blueprints */
  picker(def, pool, slots, sel, rec, onGo) {
    const v = this.pickV, th = this.app.thumbs, I = LEVEL_INFO[def.id] || ['', '']; v.innerHTML = ''; sel = sel.slice();
    const hd = el('hd', v), mc = N.makeCanvas(132); badge(mc.getContext('2d'), 'fire', 66, 66, 62, def.medal || ['#7fb0ff', '#2a3c80'], def.glyph || 'lamp'); hd.appendChild(mc); const ht = el('', hd); el('', ht, 'b').textContent = def.id + ' · ' + I[0]; el('', ht, 'span').textContent = I[1];
    const cnt = el('cnt', v), sl = el('slots', v), info = el('info', v), pl = el('pool', v), row = el('row', v);
    const card = (k, parent) => { const D = pieceDef(k), c = el('pc', parent); if (isCustom(k)) el('bpm', c).appendChild(glyphCanvas('fuse', 32, '#ffb4e0')); if (D.el) { c.style.setProperty('--c', EL[D.el].css); c.style.setProperty('--t', EL[D.el].css); } c.appendChild(th.piece(k, 192)); el('', c, 'i').textContent = k === 'plank' ? '2/m' : D.cost; return c; };
    const say = (k) => { info.innerHTML = ''; if (!k) { info.textContent = '塔是在战场上拼的：放下元构件，再加元素——七种元素每一关都带着。这里选的是七张牌：元构件之外，也可以带现成的塔和你在工坊拼的蓝图（粉色记号），一拖即成。'; return; } el('', info, 'b').textContent = pieceInfo(k).name; info.appendChild(document.createTextNode(pieceInfo(k).desc)); };
    const draw = () => {
      cnt.textContent = '卡槽 ' + sel.length + ' / ' + slots; sl.innerHTML = ''; pl.innerHTML = '';
      for (let i = 0; i < slots; i++) { const k = sel[i]; if (!k) { el('slot', sl); continue; } const c = card(k, sl); c.style.animationDelay = '0s'; this.tapBind(c, () => { this.app.audio.play('tap', 0.8); sel.splice(sel.indexOf(k), 1); say(k); draw(); }); }
      pool.forEach((k, i) => { const c = card(k, pl), inn = sel.includes(k); c.style.animationDelay = Math.min(i, 14) * 0.02 + 's'; c.classList.toggle('in', inn);
        this.tapBind(c, () => { say(k); if (inn) sel.splice(sel.indexOf(k), 1); else if (sel.length < slots) sel.push(k); else { this.app.audio.play('deny'); sl.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 220 }); return; } this.app.audio.play('tap', inn ? 0.8 : 1.2); draw(); }); });
      go.classList.toggle('no', !sel.length);
    };
    this.button(row, 'home', () => { this.app.audio.play('tap'); v.classList.remove('on'); }).classList.add('big');
    this.menuBtn(row, 'fuse', '工坊', () => { v.classList.remove('on'); this.workshop(() => this.app.startLevel(def.id, { cards: sel })); });
    this.menuBtn(row, 'star', '推荐', () => { sel = rec.filter((k) => pool.includes(k)).slice(0, slots); draw(); });
    const go = this.button(row, 'next', () => { if (!sel.length) return; this.app.audio.play('tap', 1.3); v.classList.remove('on'); onGo(sel.slice()); }); go.classList.add('big', 'gold');
    say(null); draw(); void v.offsetWidth; v.classList.add('on');
  }
  // ── workshop: blueprints put together before a battle, by the same book that rules what stacks in the field ──
  workshop(onClose) {
    const v = this.shopV, app = this.app, th = app.thumbs, bench = new Bench(BOOK, STOCK, 3); v.innerHTML = ''; let note = '';
    const hd = el('hd', v); hd.appendChild(glyphCanvas('fuse', 80, '#ffb4e0')); const ht = el('', hd); el('', ht, 'b').textContent = '工坊'; el('', ht, 'span').textContent = '把常用的组合拼成蓝图，当一张牌带进关卡，一拖即成。战场上用元素现拼，用的是同一本配方。';
    this.button(hd, 'close', () => { app.audio.play('tap'); v.classList.remove('on'); if (onClose) onClose(); });
    const lab1 = el('lab', v), bps = el('bps', v), bn = el('bench', v), eq = el('eq', bn), tx = el('tx', bn), acts = el('acts', bn), lab2 = el('lab', v), st = el('stock', v);
    const tile = (t, parent) => { const c = el('pc', parent), e1 = isElem(t) ? elemOf(t) : pieceDef(t).el; if (e1) { c.style.setProperty('--c', EL[e1].css); c.style.setProperty('--t', EL[e1].css); } if (isElem(t)) { c.classList.add('el'); c.appendChild(badgeCanvas(e1, 96)); el('', c, 'i').textContent = termName(t).slice(0, 1); } else { c.appendChild(th.piece(t, 192)); el('', c, 'i').textContent = BOOK.cost(t); } return c; };
    const deny = (node) => { app.audio.play('deny'); node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 220 }); };
    // a finished thing goes on the bench taken apart, so that what it is made of can be seen (and changed); failing that, as itself
    const lay = (kind) => { for (const bp of [recipeOf(kind), Blueprint.of(kind), new Blueprint(kind)]) { bench.load(bp); if (bench.out === kind) return true; } bench.clear(); return false; };
    const bClear = this.menuBtn(acts, 'retry', '清空', () => { bench.clear(); note = ''; draw(); });
    const bSave = this.menuBtn(acts, 'star', '存为蓝图', () => {
      const out = bench.out; if (!bench.made || !isCustom(out)) return deny(bn);
      if (app.blueprints.includes(out)) { app.dropBlueprint(out); note = '蓝图已删除。'; } else { const why = app.saveBlueprint(out); if (why) { note = `最多留 ${BP_SLOTS} 张蓝图：先点上面的一张，把它删掉。`; draw(); return deny(bps); } app.audio.play('star', 1.3); note = '已存为蓝图。进关前，在选牌页把它放进卡槽。'; }
      draw();
    }); bSave.classList.add('rose');
    const draw = (pop) => {
      const S = app.blueprints, out = bench.out, D = out && pieceDef(out), mine = bench.made && isCustom(out), have = mine && S.includes(out), parts = bench.bp.empty ? [] : [bench.bp.base, ...bench.bp.adds], sy = st.scrollTop;
      lab1.innerHTML = ''; el('', lab1, 'span').textContent = '我的蓝图'; el('', lab1, 'span').textContent = S.length + ' / ' + BP_SLOTS;
      bps.innerHTML = ''; for (let i = 0; i < BP_SLOTS; i++) { const k = S[i]; if (!k) { el('slot', bps); continue; } const c = tile(k, bps); c.classList.toggle('cur', have && k === out); this.tapBind(c, () => { app.audio.play('tap'); lay(k); note = ''; draw(true); }); }
      eq.innerHTML = ''; for (let i = 0; i <= bench.max; i++) { if (i) el('', eq, 'b').textContent = '+'; const t = parts[i]; if (!t) { el('slot', eq).textContent = i ? '' : '?'; continue; } const c = tile(t, eq); if (pop && i === parts.length - 1) c.classList.add('in'); this.tapBind(c, () => { app.audio.play('tap', 0.8); bench.take(i); note = ''; draw(); }); }
      el('', eq, 'b').textContent = '→'; const r = el('res' + (bench.made ? ' made' : out ? '' : ' none'), eq); if (out) { const e1 = secondEl(D) || D.el; if (e1) r.style.setProperty('--c', EL[e1].css); r.appendChild(th.piece(out, 192)); } else r.textContent = '?';
      tx.innerHTML = ''; if (!out) tx.textContent = note || '先点一件构件作底，再点亮着的材料往上加，最多加三样。点一座现成的塔，会把它拆开摆上来。点上面的格子可以把它拿下来。'; else { const I = pieceInfo(out), b = el('', tx, 'b'); b.textContent = I.name; el('', b, 'em').textContent = '◆ ' + bench.cost; tx.appendChild(document.createTextNode(note || (!bench.made ? '这是底。亮着的材料可以加上去——看看能拼出什么。' : mine ? I.desc : '这就是牌库里的那一张：' + I.desc))); }
      bSave.lastChild.textContent = have ? '删除蓝图' : mine || !bench.made ? '存为蓝图' : '已在牌库'; bSave.classList.toggle('dim', !mine); bClear.classList.toggle('dim', !out);
      lab2.innerHTML = ''; el('', lab2, 'span').textContent = '材料'; el('', lab2, 'span').textContent = !out ? '选一件构件作底' : bench.full ? '加满了' : '亮着的可以加';
      st.innerHTML = ''; for (const o of bench.offers()) { const c = tile(o.term, st); c.classList.toggle('no', !o.can); c.classList.toggle('go', !!o.can && !!out);
        this.tapBind(c, () => { if (!o.can) return deny(c); if (o.can === 'base') lay(o.term); else bench.put(o.term); note = ''; app.audio.play(o.can === 'base' ? 'tap' : 'upgrade', 1.2); draw(true); }); }
      st.scrollTop = sy;
    };
    draw(); void v.offsetWidth; v.classList.add('on');
  }
  codex(on) { this.dexV.classList.toggle('on', on); if (on) this.fillCodex(); }
  fillCodex() {
    const L = this.dlist, app = this.app, seen = app.seen, th = app.thumbs; L.innerHTML = ''; L.scrollTop = 0; [...this.tabs.children].forEach((d, i) => d.classList.toggle('on', i === this.dexTab));
    const row = (i, unk) => { const d = el('de' + (unk ? ' unk' : ''), L); d.style.animationDelay = Math.min(i, 10) * 0.035 + 's'; return d; };
    if (this.dexTab === 0) REACTIONS.forEach((r, i) => { const d = row(i, false), p = el('pic rx', d); p.appendChild(badgeCanvas(r.a, 68)); el('', p, 'i').textContent = '+'; p.appendChild(r.id === 'swirl' || r.id === 'crystal' ? glyphCanvas('burst', 68, '#cfd6ff') : badgeCanvas(r.b, 68)); const t = el('tx', d); el('', t, 'b').textContent = r.name; t.appendChild(document.createTextNode(r.desc)); });
    else if (this.dexTab === 1) ROSTER.forEach((k, i) => { const I = PIECE_INFO[k], D = pieceDef(k), d = row(i, false), p = el('pic', d); if (D.el) p.style.setProperty('--c', EL[D.el].css); p.appendChild(th.piece(k, 192)); const t = el('tx', d); el('', t, 'b').textContent = I.name; el('', t, 'em').textContent = '◆ ' + (k === 'plank' ? '2/米' : D.cost); if (D.turret) { el('', t, 'em').textContent = '射程 ' + D.range; el('', t, 'em').textContent = '间隔 ' + D.cd + 's'; } if (D.rule) { t.appendChild(document.createElement('br')); el('', t, 'em').textContent = '＝ ' + recipeText(k); } t.appendChild(document.createElement('br')); t.appendChild(document.createTextNode(I.desc)); });
    else if (this.dexTab === 2) this.fillRecipes(row);
    else if (this.dexTab === 3) Object.keys(ENEMY_INFO).forEach((k, i) => { const I = ENEMY_INFO[k], T = ETYPES[k], unk = false, d = row(i, unk), p = el('pic', d); p.style.setProperty('--c', '#7a68c8'); p.appendChild(th.enemy(k, 192)); const t = el('tx', d); el('', t, 'b').textContent = unk ? '？？？' : I.name; if (!unk) { el('', t, 'em').textContent = '生命 ' + T.hp; el('', t, 'em').textContent = '速度 ' + T.speed; t.appendChild(document.createElement('br')); } t.appendChild(document.createTextNode(unk ? '尚未遭遇。' : I.desc)); });
    else { TIPS.forEach((tp, i) => { const d = row(i), p = el('pic', d); p.style.setProperty('--c', '#c89a3a'); p.appendChild(glyphCanvas(['fuse', 'star', 'spark', 'up', 'plank'][i], 132, '#ffe9a8')); const t = el('tx', d); el('', t, 'b').textContent = tp[0]; t.appendChild(document.createTextNode(tp[1])); }); app.levels.forEach((Lv, i) => { const I = LEVEL_INFO[Lv.id] || ['', ''], d = row(i), p = el('pic', d), c = N.makeCanvas(132), ctx = c.getContext('2d'); badge(ctx, 'fire', 66, 66, 60, Lv.medal || ['#7fb0ff', '#2a3c80'], Lv.glyph || 'lamp'); p.style.background = 'none'; p.style.border = 'none'; p.appendChild(c); const t = el('tx', d); el('', t, 'b').textContent = Lv.id + ' · ' + I[0]; const st = app.progress[Lv.id] || 0; el('', t, 'em').textContent = '★'.repeat(st) + '☆'.repeat(3 - st); t.appendChild(document.createElement('br')); t.appendChild(document.createTextNode(I[1])); }); }
  }
  /** a term as a small picture: an element's badge, a piece's portrait */
  termPic(t, size = 96) { return isElem(t) ? badgeCanvas(elemOf(t), size) : this.app.thumbs.piece(t, size * 2); }
  fillRecipes(row) {
    const app = this.app, th = app.thumbs, g = row(0, false); g.style.cssText += ';flex-direction:column;align-items:stretch;gap:8px'; const t0 = el('tx', g); el('', t0, 'b').textContent = '元构件 × 元素'; t0.appendChild(document.createTextNode('每座塔都是一件元构件加一种元素。灵座出核心，石垒出装置，灵芽出植物，滚石带上元素。'));
    const tb = el('', g); tb.style.cssText = 'display:grid;grid-template-columns:40px repeat(7,1fr);gap:5px 3px;align-items:center;justify-items:center'; el('', tb);
    for (const e of ELS) { const c = badgeCanvas(e, 56); c.style.cssText = 'width:26px;height:26px'; tb.appendChild(c); }
    for (const r of GRID.rows) { const h = th.piece(r, 192); h.style.cssText = 'width:42px;height:42px'; tb.appendChild(h);
      for (const e of ELS) { const k = GRID.cell(r, e), c = el('', tb); c.style.cssText = 'width:100%;aspect-ratio:1;border-radius:9px;background:rgba(10,12,30,.45);border:1px solid rgba(255,255,255,.1);display:grid;place-items:center;overflow:hidden'; if (!k) { c.style.opacity = 0.35; continue; } const p = th.piece(k, 192); p.style.cssText = 'width:118%;height:118%'; c.appendChild(p); } }
    RECIPE_INFO.forEach((r, i) => { const d = row(i + 1, false), p = el('pic rx', d), m = BOOK.combine(r.ex[0], r.ex[1]); p.style.width = '104px'; r.ex.forEach((t, n) => { const c = this.termPic(t, 68); c.style.cssText = isElem(t) ? '' : 'width:44px;height:44px;margin:0 -5px'; p.appendChild(c); if (!n) el('', p, 'i').textContent = '+'; });
      const t = el('tx', d); el('', t, 'b').textContent = r.name; el('', t, 'em').textContent = '例：' + termName(r.ex[0]) + ' + ' + termName(r.ex[1]) + ' → ' + pieceInfo(m.out).name; t.appendChild(document.createElement('br')); t.appendChild(document.createTextNode(r.desc)); });
    const d = row(RECIPE_INFO.length + 1, false), t = el('tx', d); el('', t, 'b').textContent = '三条路，同一本配方'; t.appendChild(document.createTextNode(`战场上现拼：把元素珠或牌拖到一件构件上，亮起玫红色圈的都能合，松手即成；或者选中构件，点它头顶列出的选项。战场上的元素自己也会渗进去：滚石一碰就带上，空灵座被同一种元素波及五次变成那种核心，灵芽三次长成那种植物。地图页的「工坊」里可以把配方先拼成蓝图（最多 ${BP_SLOTS} 张），当一张牌带进关卡；战场上拼出来的东西点一下，也可以存成蓝图。`));
  }
  result(res, hasNext) {
    const v = this.resultV; this.hideHint(); this.stars.innerHTML = ''; this.emblem.innerHTML = ''; this.resRow.innerHTML = '';
    if (res.win) { this.stars.style.display = ''; for (let i = 0; i < 3; i++) this.stars.appendChild(starCanvas(i < res.stars, 216)); for (let i = 0; i < res.stars; i++) setTimeout(() => this.app.audio.play('star', 1 + i * 0.12), 250 + i * 250); }
    else { this.stars.style.display = 'none'; this.emblem.appendChild(glyphCanvas('lamp', 240, '#8fa0d8')); }
    if (this.unl) { this.unl.remove(); this.unl = null; }
    this.button(this.resRow, 'home', () => this.app.home()).classList.add('big'); const r = this.button(this.resRow, 'retry', () => this.app.retry()); r.classList.add('big'); if (!res.win) r.classList.add('gold');
    if (res.win && hasNext) this.button(this.resRow, 'next', () => this.app.next()).classList.add('big', 'gold');
    this.resMore.innerHTML = ''; this.menuBtn(this.resMore, 'chart', '战报', () => this.app.review.openReport()); this.menuBtn(this.resMore, 'reel', '回放', () => this.app.watch());
    void v.offsetWidth; v.classList.add('on');
  }
  hideOverlays() { this.shopV.classList.remove('on'); this.pickV.classList.remove('on'); this.pauseV.classList.remove('on'); this.resultV.classList.remove('on'); this.setV.classList.remove('on'); this.dexV.classList.remove('on'); }
  /** wordless tutorial: a hand that drags from a to b, looping */
  /** a short explanation above the hand: a card that was tapped, or scenery tapped in tactical view */
  showInfo(title, text, color = '#ffe9a8', hold = 7) { this.infoB.textContent = title; this.infoS.textContent = text; this.info.style.setProperty('--ic', color); this.info.classList.add('on'); clearTimeout(this.infoT); this.infoT = setTimeout(() => this.hideInfo(), hold * 1000); }
  hideInfo() { if (!this.info) return; clearTimeout(this.infoT); this.info.classList.remove('on'); if (this.game) this.game.infoShown = null; }
  hint(a, b, { dur = 1500, hold = 350 } = {}) {
    this.hideHint(); const h = this.hand; h.style.opacity = 1;
    this.handAnim = h.animate([{ transform: `translate(${a.x}px,${a.y}px) scale(1.15)`, opacity: 0 }, { transform: `translate(${a.x}px,${a.y}px) scale(.92)`, opacity: 1, offset: 0.16 }, { transform: `translate(${b.x}px,${b.y}px) scale(.92)`, opacity: 1, offset: 0.78, easing: 'ease-in' }, { transform: `translate(${b.x}px,${b.y}px) scale(1.2)`, opacity: 0 }], { duration: dur + hold, iterations: 6, easing: 'cubic-bezier(.4,0,.2,1)' });
    this.handAnim.onfinish = () => this.hideHint();
  }
  hideHint() { if (this.handAnim) { this.handAnim.cancel(); this.handAnim = null; } this.hand.style.opacity = 0; }
  orbPos(i = 0) { const o = this.orbEls && this.orbEls[i]; if (!o) return null; const r = o.el.getBoundingClientRect(), R = this.root.getBoundingClientRect(); return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 }; }
  cardPos(kind) { const c = this.cardEls && this.cardEls.find((c) => c.kind === kind); if (!c) return null; const r = c.el.getBoundingClientRect(), R = this.root.getBoundingClientRect(); return { x: r.left - R.left + r.width / 2, y: r.top - R.top + 20 }; }
  /** a combination flashed as pictures: A + B → what it made */
  made(m) { const t = this.toast; t.innerHTML = ''; for (const x of [m.base, m.add]) { const c = this.termPic(x, 76); if (!isElem(x)) c.className = 'th'; t.appendChild(c); if (x === m.base) el('', t, 'i').textContent = '+'; } el('', t, 'i').textContent = '→'; const o = this.termPic(m.out, 76); o.className = 'th'; t.appendChild(o); el('', t, 'em').textContent = pieceInfo(m.out).name; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 3200); }
  /** a reaction recipe flashed as icons: A + B */
  recipe(a, b) { const t = this.toast; t.innerHTML = ''; t.appendChild(badgeCanvas(a, 76)); el('', t, 'b').textContent = '+'; t.appendChild(badgeCanvas(b, 76)); t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2600); }
}
