// App — what stays from one land to the next: the engine, the air, the particles, the ear, the eye. It puts a land on stage and takes it off again; what is played on it is not its affair.
import * as N from 'ningine';
import { iconAtlas, defineSfx } from '@ningine/assets';
import { Field, STEP } from './field.js';
import { Show } from './show.js';
import { Slab, makeLand } from './lands.js';

export const store = { get(k, d) { try { const v = localStorage.getItem('shuitu.' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { if (v === null) localStorage.removeItem('shuitu.' + k); else localStorage.setItem('shuitu.' + k, JSON.stringify(v)); } catch {} } };

export class App {
  constructor(canvas) {
    const eng = (this.eng = new N.Engine({ canvas, maxPixelRatio: 2, screenDepth: false })); this.atm = new N.Atmosphere({ shadowSize: 1536 }); this.atm.attach(eng); this.atm.uniforms.uCloudTex.value = N.sharedNoise(); this.post = eng.post = new N.PostFX(eng.renderer, {}); eng.resize();
    this.particles = new N.Particles(this.atm, N.sharedAtlas()); this.icons = new N.Particles(this.atm, iconAtlas(), { maxAdd: 16, maxAlpha: 200, texMix: 1, order: 9 }); this.marks = new N.Particles(this.atm, N.sharedAtlas(), { maxAdd: 16, maxAlpha: 1600, order: 8 }); this.ribbons = new N.Ribbons(); eng.scene.add(this.particles.group, this.icons.group, this.marks.group, this.ribbons.mesh);
    this.audio = new N.Audio(); defineSfx(this.audio); this.opt = { music: 70, sfx: 80, shake: true, ...store.get('opt', {}) }; this.rig = new N.TopDownRig(eng.camera, { dist: 46, pitch: 42, fov: 26, minDist: 18, maxDist: 120 }); this.show = new Show(this); this.field = null; this.running = false; this.speed = 1; this.acc = 0; this.scene = null;
    eng.add({ update: (dt, e, real) => this.frame(dt, real), lateUpdate: (dt, e, real) => { this.rig.update(real); if (this.field) this.field.stage.cull(e.camera); this.atm.update(e.realTime, this.rig.target, e.camera, e.height); this.particles.update(real * (e.paused ? 0 : 1)); this.icons.update(real); this.marks.update(real); this.ribbons.update(real, e.camera.position); } });
  }
  /** a land comes on stage (and whatever was there goes) → its field */
  open(land) {
    this.shut(); const stage = new Slab({ eng: this.eng, atm: this.atm }, land), p = land.def.theme.post || {}; this.eng.scene.add(stage.root); this.post.params.set(p.bloom ?? 0.6, p.saturation ?? 1.1, p.contrast ?? 1.05, p.vignette ?? 0.12); this.post.mBright.uniforms.th.value = p.threshold ?? 0.86;
    const f = (this.field = new Field(land, stage, this.show)); this.show.open(f); this.rig.heightFn = () => 0; stage.setQuality(this.eng.quality); return f;
  }
  shut() { if (!this.field) return; this.show.close(); this.field.stage.dispose(); this.field = null; this.particles.clear(); this.ribbons.clear(); this.running = false; }
  frame(dt, real) {
    this.particles.begin(); this.icons.begin(); this.marks.begin(); let went = 0; const f = this.field;
    if (f && this.running && dt > 0) { this.acc += dt * this.speed; for (let n = 0; this.acc >= STEP && n < 8; n++) { this.acc -= STEP; f.step(STEP); went += STEP; } if (this.acc > STEP * 4) this.acc = 0; }
    if (f) { f.stage.update(real); this.show.frame(went, real); if (this.running) this.show.lines(real); } if (this.scene && this.scene.frame) this.scene.frame(dt, real, went);
  }
}
export { makeLand };
