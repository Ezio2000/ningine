// Review — looking back at the battle just fought: its report, and the bar that steers its replay.
import * as N from 'ningine';
import { EL } from './elements.js';
import { PIECES } from './pieces.js';
import { glyphCanvas } from './icons.js';
import { LEVEL_INFO, PIECE_INFO, ENEMY_INFO, ENV_NAMES, RX_NAMES } from './codex.js';
import { levelCtx } from './stage.js';
import { el } from './ui.js';

const CSS = `
.rv{--ink:#fff;--ink2:#b9c3ea;--line:rgba(255,255,255,.13);--s1:#338ced;--s2:#e76624;--s3:#00a888}
.rbar{position:absolute;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));padding:10px 12px 8px;border-radius:20px;background:linear-gradient(180deg,rgba(34,38,72,.88),rgba(16,18,38,.92));border:1px solid rgba(255,255,255,.2);box-shadow:0 8px 24px rgba(0,0,20,.45);opacity:0;pointer-events:none;transform:translateY(30px);transition:opacity .3s,transform .35s cubic-bezier(.2,.9,.3,1);z-index:3}
.rbar.on{opacity:1;transform:none;pointer-events:auto}.rbar:not(.on) *{pointer-events:none!important}
.track{position:relative;height:30px;cursor:pointer;touch-action:none}
.track::before{content:'';position:absolute;left:0;right:0;top:14px;height:4px;border-radius:2px;background:rgba(255,255,255,.18)}
.track .fill{position:absolute;left:0;top:14px;height:4px;border-radius:2px;background:#8fd8ff;pointer-events:none}
.track .knob{position:absolute;top:9px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#fff;box-shadow:0 1px 5px rgba(0,0,30,.6);pointer-events:none}
.track .wv{position:absolute;top:11px;width:2px;height:10px;margin-left:-1px;background:rgba(255,255,255,.45);pointer-events:none}
.track .hl{position:absolute;top:0;width:9px;height:9px;margin-left:-4.5px;transform:rotate(45deg);border-radius:2px;background:#ffd978;pointer-events:none}
.rctl{display:flex;align-items:center;gap:7px}.rctl .tm{flex:1;font-size:12.5px;font-variant-numeric:tabular-nums;color:#dfe6ff;white-space:nowrap}
.rctl .rb.sp{font-size:12.5px;letter-spacing:0}
.rnote{position:absolute;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translate(-50%,-8px);width:max-content;max-width:88%;padding:7px 14px;border-radius:15px;font-size:12.5px;line-height:1.4;text-align:center;color:#fff;background:rgb(38,44,84);border:1px solid rgba(255,255,255,.3);box-shadow:0 6px 20px rgba(0,0,20,.5);opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;z-index:8}
.rnote.on{opacity:1;transform:translate(-50%,0)}
.rdrift{position:absolute;left:12px;top:calc(54px + env(safe-area-inset-top));padding:4px 10px;border-radius:12px;font-size:12px;color:#3a2404;background:#ffcf6a;display:none}.rdrift.on{display:block}
.rseek{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(10,12,30,.6);font-size:14px;z-index:2}.rseek.on{display:flex;pointer-events:auto}
.rseek i{width:160px;height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}.rseek i b{display:block;height:100%;background:#8fd8ff}
.rmom{position:absolute;left:10px;right:10px;bottom:calc(112px + env(safe-area-inset-bottom));max-height:46%;overflow-y:auto;padding:6px;border-radius:18px;background:rgba(22,25,52,.95);border:1px solid rgba(255,255,255,.2);display:none;flex-direction:column;gap:4px;touch-action:pan-y;z-index:3}.rmom.on{display:flex;pointer-events:auto}
.rmom .m{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:12px;cursor:pointer;font-size:13.5px}.rmom .m:active{background:rgba(255,255,255,.1)}.rmom .m canvas{width:22px;height:22px}.rmom .m span{flex:1}.rmom .m em{font-style:normal;color:#b9c3ea;font-variant-numeric:tabular-nums}
#ui.bare .hud,#ui.bare .rbar,#ui.bare .rmom{opacity:0!important;pointer-events:none}#ui.bare .hud *,#ui.bare .rbar *,#ui.bare .rmom *{pointer-events:none!important}
.rv.dex{z-index:7}
.rv .empty{margin:auto;padding:40px 30px;text-align:center;font-size:13.5px;line-height:1.7;color:var(--ink2);font-weight:500}
.sb{display:flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:12px;font-size:12.5px;background:rgba(90,100,160,.45);border:1px solid rgba(255,255,255,.16);cursor:pointer;touch-action:none;white-space:nowrap}.sb:active{transform:scale(.95)}.sb canvas{width:16px;height:16px}.sb.gold{background:linear-gradient(180deg,#ffd978,#e79a2e);color:#3a2408;border-color:#fff3c4}.sb.on{background:linear-gradient(180deg,#7fd8ff,#3a8ae8)}
.sec{flex:none;font-size:13px;letter-spacing:1px;color:#fff;margin:10px 2px 0}.sec small{font-weight:500;font-size:11.5px;letter-spacing:0;color:var(--ink2);margin-left:8px}
.kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;flex:none}.kp div{padding:9px 10px;border-radius:14px;background:rgba(60,68,116,.42);border:1px solid rgba(255,255,255,.1)}.kp b{display:block;font-size:20px;line-height:1.25;font-weight:800}.kp span{font-size:11.5px;font-weight:500;color:var(--ink2)}
.lg{display:flex;gap:14px;flex:none;flex-wrap:wrap;font-size:12px;font-weight:500;color:var(--ink2);padding:2px}.lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:var(--k)}.lg i.ln{height:3px;width:14px;border-radius:2px;vertical-align:3px}.lg i.rd{border-radius:50%}
.br{flex:none;display:grid;grid-template-columns:34px 1fr 62px;column-gap:9px;align-items:center;padding:5px 4px;border-radius:12px;cursor:pointer}.br.o{background:rgba(60,68,116,.42)}.br .p{width:34px;height:34px;display:grid;place-items:center}.br .p canvas{width:34px;height:34px}.br .n{font-size:12.5px;font-weight:600;color:#fff;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.br .n small{font-weight:500;color:var(--ink2);margin-left:6px;font-size:11.5px}.br .v{text-align:right;font-size:14px;font-variant-numeric:tabular-nums}.br .b{display:flex;gap:2px;height:8px}.br .b i{display:block;height:8px;background:var(--k);min-width:2px}.br .b i:last-child{border-radius:0 4px 4px 0}.br .d{grid-column:2/4;font-size:11.5px;font-weight:500;line-height:1.6;color:var(--ink2);padding-top:5px;display:none}.br.o .d{display:block}
.kv{flex:none;display:grid;grid-template-columns:1fr auto;gap:5px 10px;font-size:12.5px;font-weight:500;color:var(--ink2);padding:10px 12px;border-radius:14px;background:rgba(60,68,116,.3)}.kv b{color:#fff;text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.cols{flex:none;display:flex;align-items:flex-end;gap:10px;height:128px;padding:0 6px;border-bottom:1px solid var(--line)}.cols .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px;font-size:11px;font-weight:500;color:var(--ink2)}.cols .c i{width:100%;max-width:24px;border-radius:4px 4px 0 0;background:var(--s1);min-height:1px}.colx{flex:none;display:flex;gap:10px;padding:0 6px;font-size:11px;font-weight:500;line-height:1.45;color:var(--ink2);text-align:center}.colx div{flex:1}.colx em{display:block;font-style:normal;color:#ffb0b0}
.rmap{flex:none;align-self:center;border-radius:14px;border:1px solid rgba(255,255,255,.18);max-width:100%}
.ft{flex:none;display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
`;
const MOMENT = { chain: ['burst', (n) => `连锁反应 ×${n}`], streak: ['skull', (n) => `连续击杀 ×${n}`], fall: ['shock', (n) => `群体坠落 ×${n}`], boss: ['star', () => '击破守卫'] };
const SPEEDS = [1, 2, 4, 0.25, 0.5], MANA_IN = { kill: '击杀', wave: '波次奖励', honey: '蜜露花', bastion: '岩嶂结晶', crystal: '结晶反应' };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, big = (n) => Math.round(n).toLocaleString('en-US'), pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0) + '%', sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const text = (cls, parent, s, tag = 'div') => { const e = el(cls, parent, tag); e.textContent = s; return e; };
const levelName = (id) => `${id} · ${(LEVEL_INFO[id] || [''])[0]}`, pieceName = (k) => (PIECE_INFO[k] || { name: k }).name;

export class Review {
  constructor(app) {
    this.app = app; const ui = (this.ui = app.ui), root = ui.root; text('', document.head, CSS, 'style'); this.rp = null; this.bare = false;
    this.seekV = el('rseek', root); text('', this.seekV, '正在重演…', 'span'); this.seekB = el('', el('', this.seekV, 'i'), 'b');
    this.mom = el('rmom', root); this.drift = el('rdrift', ui.hud); const bar = (this.bar = el('rv rbar', root)), tr = (this.track = el('track', bar)), ctl = el('rctl', bar);
    this.tm = el('tm', ctl); this.bMom = ui.button(ctl, 'star', () => { this.mom.classList.toggle('on'); app.audio.play('tap'); }); this.bPlay = ui.button(ctl, 'pause', () => { this.rp.play(); app.audio.play('tap'); });
    this.bRate = ui.button(ctl, 'fast', () => { const r = this.rp; r.speed = SPEEDS[(SPEEDS.indexOf(r.speed) + 1) % SPEEDS.length]; this.sync(); }); this.bRate.classList.add('sp'); ui.button(ctl, 'frame', () => this.strip(true)); ui.button(ctl, 'close', () => app.unwatch());
    const at = (e) => { const r = tr.getBoundingClientRect(); return N.sat((e.clientX - r.left) / r.width) * this.rp.duration; }; let drag = false;
    tr.addEventListener('pointerdown', (e) => { if (!this.rp || this.rp.seeking) return; e.preventDefault(); e.stopPropagation(); tr.setPointerCapture(e.pointerId); drag = true; this.want = at(e); });
    tr.addEventListener('pointermove', (e) => { if (drag) this.want = at(e); });
    tr.addEventListener('pointerup', () => { if (drag && this.rp && this.want !== null) this.rp.seek(this.want); drag = false; this.want = null; }); tr.addEventListener('pointercancel', () => { drag = false; this.want = null; });
    this.want = null; this.note = el('rnote', root);
    const v = (this.rep = el('rv dex', root)), hd = el('hd', v); text('', hd, '战报', 'b'); ui.button(hd, 'close', () => { this.hide(); app.audio.play('tap'); }); this.tabs = el('tabs', v); this.list = el('dlist', v); this.tab = 0; this.by = 'dmg';
    ['总览', '单位', '反应', '地图'].forEach((t, i) => ui.tapBind(text('', this.tabs, t), () => { this.tab = i; this.fillReport(); app.audio.play('tap'); }));
  }
  say(s, hold = 2.6) { this.note.textContent = s; this.note.classList.add('on'); clearTimeout(this._nt); this._nt = setTimeout(() => this.note.classList.remove('on'), hold * 1000); }
  small(parent, icon, label, fn) { const b = el('sb', parent); if (icon) b.appendChild(glyphCanvas(icon, 32)); text('', b, label, 'span'); this.ui.tapBind(b, fn); return b; }
  hide() { this.rep.classList.remove('on'); }

  // ── a running replay ──
  bind(rp) {
    this.rp = rp; this.track.innerHTML = ''; this.fill = el('fill', this.track); const at = (o, t) => { o.style.left = (t / rp.duration) * 100 + '%'; }, rec = rp.rec;
    for (const w of rec.report.waves) at(el('wv', this.track), w.t); for (const m of rec.moments) at(el('hl', this.track), m.t); this.knob = el('knob', this.track);
    this.mom.innerHTML = ''; this.mom.classList.remove('on'); for (const m of rec.moments) { const M = MOMENT[m.type], d = el('m', this.mom); d.appendChild(glyphCanvas(M[0], 44, '#ffe08a')); text('', d, M[1](m.n), 'span'); text('', d, clock(m.t), 'em'); this.ui.tapBind(d, () => this.jump(m)); }
    if (!this.mom.children.length) text('m', this.mom, '这一局没有特别突出的瞬间'); this.bar.classList.add('on'); this.strip(false); this.sync();
  }
  unbind() { this.rp = null; this.bar.classList.remove('on'); this.mom.classList.remove('on'); this.seekV.classList.remove('on'); this.drift.classList.remove('on'); this.strip(false); this._t = null; }
  jump(m) { const rp = this.rp, rig = this.app.rig; this.mom.classList.remove('on'); this.app.audio.play('tap'); rig.goal.x = m.x; rig.goal.z = m.z; rig.goalDist = Math.min(rig.goalDist, 62); rig._clamp(); rp.playing = true; rp.seek(Math.max(0, m.t - 2.5)); }
  sync() {
    const rp = this.rp; if (!rp) return; this.ui.setIcon(this.bPlay, rp.done ? 'retry' : rp.playing ? 'pause' : 'play'); this.bRate.textContent = rp.speed + '×'; this.bRate.classList.toggle('lit', rp.speed !== 1); this.seekV.classList.toggle('on', rp.seeking);
    this.drift.classList.toggle('on', rp.drift !== null); if (rp.drift !== null) this.drift.textContent = `自 ${clock(rp.drift)} 起与原局有出入`;
  }
  update() {
    const rp = this.rp; if (!rp) return; if (rp.seeking) this.seekB.style.width = rp.progress * 100 + '%'; const t = this.want ?? (rp.seeking ? rp.at[rp.goal] : rp.time); if (t === this._t) return; this._t = t;
    const s = (t / rp.duration) * 100 + '%'; this.fill.style.width = s; this.knob.style.left = s; this.tm.textContent = `${clock(t)} / ${clock(rp.duration)}`;
  }
  /** everything but the battle out of the way; a tap anywhere brings it back */
  strip(on) { this.bare = on; this.ui.root.classList.toggle('bare', on); if (on) this.say('轻点画面恢复界面', 1.6); }
  reveal() { if (!this.bare) return false; this.strip(false); return true; }

  // ── the report ──
  openReport() { this.rec = this.app.fought.rec; this.tab = 0; this.fillReport(); this.rep.classList.add('on'); }
  fillReport() { const L = this.list; L.innerHTML = ''; L.scrollTop = 0; [...this.tabs.children].forEach((d, i) => d.classList.toggle('on', i === this.tab)); [this.overview, this.unitTable, this.reactions, this.map][this.tab].call(this, L, this.rec.report); }
  sec(L, title, sub) { const s = text('sec', L, title); if (sub) text('', s, sub, 'small'); return s; }
  legend(L, items) { const g = el('lg', L); for (const [c, label, cls = ''] of items) { const s = el('', g, 'span'), k = el(cls, s, 'i'); k.style.setProperty('--k', c); s.appendChild(document.createTextNode(label)); } }
  kv(L, rows) { const k = el('kv', L); for (const [a, b] of rows) { text('', k, a, 'span'); text('', k, b, 'b'); } }
  /** total damage, summed over everything that dealt any */
  total(R) { return [...R.units, ...Object.values(R.env)].reduce((a, u) => a + u.dmg, 0); }
  overview(L, R) {
    const M = R.mana, got = M.start + sum(M.in), put = M.build + M.upgrade - M.back, dmg = this.total(R), leaked = R.leaks.length, kp = el('kp', L);
    for (const [v, k] of [[R.win ? '★'.repeat(this.rec.stars) : '失守', levelName(R.level)], [clock(R.time), '战斗时长'], [`${R.lamp}/${R.lampMax}`, '剩余灯火'], [big(R.kills), '击杀'], [big(R.reactions), '元素反应'], [big(leaked), '漏怪']]) { const d = el('', kp); text('', d, v, 'b'); text('', d, k, 'span'); }
    this.sec(L, '每波伤害', '柱下为击杀数与漏怪扣除的灯火'); const top = Math.max(1, ...R.waves.map((w) => w.dmg)), cols = el('cols', L), cx = el('colx', L);
    R.waves.forEach((w, i) => { const c = el('c', cols); text('', c, w.dmg >= 1e4 ? (w.dmg / 1e3).toFixed(1) + 'k' : big(w.dmg), 'span'); el('', c, 'i').style.height = (w.dmg / top) * 100 + 'px'; const x = el('', cx); x.appendChild(document.createTextNode(`第${i + 1}波`)); text('', x, `${w.kills} 杀`).style.color = '#dfe6ff'; if (w.leaks) text('', x, `灯火 −${w.leaks}`, 'em'); });
    this.sec(L, '敌人的下场'); this.kv(L, [['被构件击杀', big(R.ends.slain)], ['坠落（摔出地图或摔死）', big(R.ends.fell)], ['落水或掉进冰洞', big(R.ends.swept)], ['环境与机关击杀', big(R.ends.env)], ['走到灯前', big(leaked)]]);
    this.sec(L, '灵力去向', `投入 ${pct(put, got)} · 每 100 灵力打出 ${put > 0 ? big((dmg / put) * 100) : 0} 伤害`);
    this.kv(L, [['开局', big(M.start)], ...Object.entries(M.in).map(([k, v]) => [MANA_IN[k] || k, '+' + big(v)]), ['建造', '−' + big(M.build)], ['升级', '−' + big(M.upgrade)], ['拆除收回', '+' + big(M.back)], ['结束时剩余', big(M.left)]]);
    if (M.lost > 0) text('lg', L, `其中价值 ${big(M.lost)} 灵力的构件被毁（占投入的 ${pct(M.lost, put)}）`);
    const ft = el('ft', L); this.small(ft, 'reel', '看回放', () => this.app.watch()).classList.add('gold');
  }
  /** one ranked row: picture, name, bar of [value, colour] parts against `max`, figure; a tap unfolds the details */
  rankRow(L, { pic, name, note, parts, max, value, more }) {
    const r = el('br', L), p = el('p', r), mid = el('', r); p.appendChild(pic); const n = text('n', mid, name); if (note) text('', n, note, 'small'); const b = el('b', mid); for (const [v, c] of parts) if (v > 0) { const i = el('', b, 'i'); i.style.width = `calc(${(v / max) * 100}% - 1px)`; i.style.setProperty('--k', c); }
    text('v', r, value); if (more) { text('d', r, more); this.ui.tapBind(r, () => r.classList.toggle('o')); } return r;
  }
  unitTable(L, R) {
    const BY = { dmg: '伤害', kills: '击杀', ctrl: '控制' }, by = this.by, ft = el('ft', L); for (const k in BY) this.small(ft, '', BY[k], () => { this.by = k; this.fillReport(); }).classList.toggle('on', k === by);
    if (by === 'dmg') this.legend(L, [['var(--s1)', '直接伤害'], ['var(--s2)', '反应伤害']]); else text('lg', L, by === 'ctrl' ? '让敌人停下的秒数；减速按减掉的比例折算' : '最后一击归谁；推下去的算推的人');
    const seen = {}, rows = [...R.units].sort((a, b) => a.id - b.id).map((u) => { seen[u.kind] = (seen[u.kind] || 0) + 1; return { ...u, no: seen[u.kind] }; }), all = [...rows.map((u) => ({ ...u, name: pieceName(u.kind) + (seen[u.kind] > 1 ? ' ' + u.no : '') })), ...Object.entries(R.env).map(([k, v]) => ({ ...v, env: k, name: ENV_NAMES[k] || k }))].filter((u) => u[by] > 0 || (by === 'dmg' && u.kind)).sort((a, b) => b[by] - a[by]);
    if (!all.length) { text('empty', L, '没有记录。'); return; } const max = Math.max(...all.map((u) => u[by]), 1e-6), total = all.reduce((a, u) => a + u[by], 0), END = { sold: '已拆除', lost: '被毁', used: '已用掉' };
    for (const u of all) this.rankRow(L, { pic: u.env ? glyphCanvas('burst', 68, '#cfd6ff') : this.app.thumbs.piece(u.kind, 96), name: u.name, note: u.env ? '场景' : (PIECES[u.kind].turret ? `${u.level} 级` : '') + (u.end ? ` ${END[u.end]}` : ''), parts: by === 'dmg' ? [[u.dmg - u.rx, 'var(--s1)'], [u.rx, 'var(--s2)']] : [[u[by], 'var(--s1)']], max, value: by === 'ctrl' ? u.ctrl.toFixed(1) + 's' : big(u[by]),
      more: `占全队 ${pct(u[by], total)} · 伤害 ${big(u.dmg)}（反应 ${big(u.rx)}）· 击杀 ${u.kills} · 控制 ${u.ctrl.toFixed(1)} 秒${u.spent ? ` · 花费 ${u.spent} 灵力，每 100 灵力 ${big((u.dmg / u.spent) * 100)} 伤害` : ''}` });
  }
  reactions(L, R) {
    const total = this.total(R), rows = Object.entries(R.react).sort((a, b) => b[1].dmg - a[1].dmg || b[1].n - a[1].n), rx = rows.reduce((a, [, v]) => a + v.dmg, 0), kp = el('kp', L);
    for (const [v, k] of [[pct(rx, total), '反应伤害占比'], [big(rx), '反应造成的伤害'], [big(R.reactions), '触发次数']]) { const d = el('', kp); text('', d, v, 'b'); text('', d, k, 'span'); }
    if (!rows.length) { text('empty', L, '这一局没有触发元素反应。'); return; } text('lg', L, '条长为伤害；增幅类只计多打出来的那部分。结晶、冻结这类不直接造成伤害。'); const max = Math.max(1, ...rows.map(([, v]) => v.dmg)), G = { vaporize: 'steam', melt: 'steam', overload: 'burst', charged: 'shock', superconduct: 'shock', frozen: 'frost', shatter: 'frost', swirl: 'vortex', crystal: 'gem', burning: 'ember', quicken: 'spark', aggravate: 'spark', spread: 'spark' };
    for (const [k, v] of rows) this.rankRow(L, { pic: glyphCanvas(G[k] || 'seed', 68, '#ffe9a8'), name: RX_NAMES[k] || k, note: v.n ? `×${v.n}` : '', parts: [[v.dmg, 'var(--s2)']], max, value: big(v.dmg), more: `占总伤害 ${pct(v.dmg, total)}${v.n ? ` · 平均每次 ${big(v.dmg / v.n)}` : ''}` });
  }
  map(L, R) {
    this.legend(L, [['#eb6263', '漏怪走过的路', 'ln'], ['#ffffff', '最后一次挨打的地方', 'rd'], ['#8fd8ff', '坠落与落水', 'rd'], ['#ffd978', '你的构件']]); L.appendChild(this.drawMap(R));
    if (!R.leaks.length) { text('empty', L, '没有敌人走到灯前。').style.margin = '0 auto'; return; } this.sec(L, '漏怪', '按波次'); const rows = new Map(); for (const k of R.leaks) { const key = k.wave + '|' + k.kind, r = rows.get(key) || { n: 0, dmg: 0, hp: 0 }; r.n++; r.dmg += k.dmg; r.hp += k.hp; rows.set(key, r); }
    this.kv(L, [...rows].map(([key, r]) => { const [w, k] = key.split('|'); return [`第 ${w} 波 ${(ENEMY_INFO[k] || { name: k }).name} ×${r.n}`, `灯火 −${r.dmg}，平均剩 ${Math.round((r.hp / r.n) * 100)}% 血`]; }));
  }
  /** the level from above, drawn from its own height functions, with the battle's traces on it */
  drawMap(R) {
    const def = this.app.def(R.level), [W, D] = def.size, K = Math.min(9, 340 / W), dpr = 2, cv = document.createElement('canvas'); cv.width = W * K * dpr; cv.height = D * K * dpr; cv.style.width = W * K + 'px'; cv.className = 'rmap'; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const ctx = levelCtx(def, new N.Noise(def.seed || 1)), isl = (def.islands || []).map((i) => ({ in: i.mask(ctx), y: (x, z) => i.height(x, z, ctx) })), st = 0.5, at = (x, z) => { let y = def.ground === false ? -1e9 : def.height(x, z, ctx), wet = false; for (const w of def.water || []) { const lv = typeof w.level === 'function' ? w.level(x, z, ctx) : w.level; if (y > -1e8 && lv > y && lv > -1e8) wet = w.kind || 'water'; } for (const i of isl) if (i.in(x, z) < 0) { const h = i.y(x, z); if (h > y) { y = h; wet = false; } } return [y, wet]; };
    const cells = []; let lo = 1e9, hi = -1e9; for (let z = -D / 2; z < D / 2; z += st) for (let x = -W / 2; x < W / 2; x += st) { const [y, wet] = at(x + st / 2, z + st / 2); cells.push([x, z, y, wet]); if (y > -1e8) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
    c.fillStyle = '#0e1128'; c.fillRect(0, 0, W * K, D * K); for (const [x, z, y, wet] of cells) { if (y < -1e8) continue; const k = (y - lo) / (hi - lo || 1), v = Math.round(44 + k * 58); c.fillStyle = wet === 'lava' ? '#7a3424' : wet === 'ice' ? '#5f86a8' : wet ? '#27507c' : `rgb(${v},${v + 6},${v + 26})`; c.fillRect((x + W / 2) * K, (z + D / 2) * K, st * K + 0.5, st * K + 0.5); }
    const P = (x, z) => [(x + W / 2) * K, (z + D / 2) * K], dot = (x, z, r, col) => { const [a, b] = P(x, z); c.beginPath(); c.arc(a, b, r + 2, 0, 7); c.fillStyle = '#161a38'; c.fill(); c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = col; c.fill(); };
    for (const [, x, z] of R.pieces) { const [a, b] = P(x, z); c.fillStyle = '#161a38'; c.fillRect(a - 5, b - 5, 10, 10); c.fillStyle = '#ffd978'; c.fillRect(a - 3.5, b - 3.5, 7, 7); }
    c.lineWidth = 2; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#eb6263'; c.globalAlpha = Math.max(0.35, 1 - R.leaks.length * 0.06); for (const k of R.leaks) { c.beginPath(); for (let i = 0; i + 1 < k.trail.length; i += 2) c.lineTo(...P(k.trail[i], k.trail[i + 1])); c.lineTo(...P(def.goal.x, def.goal.z)); c.stroke(); } c.globalAlpha = 1;
    for (const [x, z] of R.falls) dot(N.clamp(x, -W / 2 + 0.6, W / 2 - 0.6), N.clamp(z, -D / 2 + 0.6, D / 2 - 0.6), 3.2, '#8fd8ff'); for (const k of R.leaks) if (k.last) dot(k.last[0], k.last[1], 4, '#ffffff');
    const mark = (x, z, icon, col) => { const [a, b] = P(x, z); c.drawImage(glyphCanvas(icon, 64, col), a - 12, b - 12, 24, 24); }; for (const s of def.spawns) mark(s.x, s.z, 'vortex', '#d0b4ff'); mark(def.goal.x, def.goal.z, 'lamp', '#bff4ff'); return cv;
  }
}
