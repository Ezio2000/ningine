import * as N from 'ningine';
import { FX, iconAtlas, defineSfx, defineVoices, loadCreatures } from '@ningine/assets';
import { View, loadThings } from './show/view.js';
import { Words } from './show/words.js';
import { makeLand, loadLand, LANDS } from './lands.js';
import { BEASTS, KINDS } from './bestiary.js';
class App {
  constructor() {
    const canvas = document.getElementById('gl'), eng = (this.eng = new N.Engine({ canvas, maxPixelRatio: 2, screenDepth: false })); this.atm = new N.Atmosphere(); this.atm.attach(eng); this.atm.uniforms.uCloudTex.value = N.sharedNoise(); this.post = eng.post = new N.PostFX(eng.renderer, {}); eng.resize();
    this.particles = new N.Particles(this.atm, N.sharedAtlas()); this.icons = new N.Particles(this.atm, iconAtlas(), { maxAdd: 8, maxAlpha: 8, texMix: 1, order: 9 }); this.ribbons = new N.Ribbons(); eng.scene.add(this.particles.group, this.ribbons.mesh);
    this.rig = new N.TopDownRig(eng.camera, { dist: 34, pitch: 46, fov: 34, minDist: 14, maxDist: 70 }); this.fx = new FX({ atm: this.atm, particles: this.particles, iconSprites: this.icons, ribbons: this.ribbons, shake: (k) => this.view && this.view.shake(k) }); this.audio = new N.Audio(); defineSfx(this.audio); defineVoices(this.audio); this.opt = { shake: true }; this.words = new Words(document.getElementById('ui'), this.rig, eng); this.view = null;
    eng.add({ fixedUpdate: (h) => { if (this.view) this.view.fixed(h); }, update: (dt, e, rdt) => { if (this.view) this.view.frame(dt, rdt); }, lateUpdate: (dt, e, rdt) => { this.rig.update(rdt); this.words.update(rdt); if (this.view) this.view.stage.cull(e.camera); this.atm.update(e.time, this.rig.target, e.camera, e.height); this.particles.update(rdt); this.ribbons.update(rdt, e.camera.position); } });
    window.__g = this; this.lab = { makeLand, loadLand, LANDS, View, BEASTS, KINDS, loadCreatures, loadThings, N };
  }
  onEnd(d) { this.result = d; } onWeather() {}
  async open(key, seed, kinds = KINDS) { await Promise.all([loadLand(key), loadThings(), loadCreatures(kinds)]); if (this.view) this.view.dispose(); this.view = new View(this, makeLand(key, seed)); this.rig.goal.set(0, 0, 0.5); this.rig.snap(); return this.view; }
}
new App();
