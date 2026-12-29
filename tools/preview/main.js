// Asset previewer — walks the asset library's catalog and shows each entry on its own: models on a turntable, textures and icons as images,
// effects fired on a stage, sounds and music played, themes applied to the light and sky. It uses the engine and the asset library only (no game),
// which is also the proof that the library stands on its own.
import * as N from 'ningine';
import { CATALOG, CATEGORIES, FX, iconAtlas, defineSfx, defineVoices, THEMES, plainMat, MODELS, SKIES, loadSkies, cloudBank } from '@ningine/assets';
MODELS.base = '../models/'; SKIES.base = '../textures/';
const { THREE } = N;

const LABEL = { characters: '角色', buildings: '建筑', nature: '自然', textures: '贴图', icons: '图标', fx: '特效', sfx: '音效', music: '音乐', ambience: '环境声', themes: '主题' };
const $ = (id) => document.getElementById(id), canvas = $('gl'), flat = $('flat'), info = $('info');

// ── a small stage: light, sky, a disc to stand on ──
const eng = new N.Engine({ canvas, maxPixelRatio: 2 }), atm = new N.Atmosphere(); atm.attach(eng); atm.uniforms.uCloudTex.value = N.sharedNoise();
const post = (eng.post = new N.PostFX(eng.renderer, {})); eng.autoQuality = false; eng.resize();
const particles = new N.Particles(atm, N.sharedAtlas()), icons = new N.Particles(atm, iconAtlas(), { maxAdd: 16, maxAlpha: 64, texMix: 1, order: 9 }), ribbons = new N.Ribbons();
eng.scene.add(particles.group, icons.group, ribbons.mesh);
const ctx = { atm, particles, iconSprites: icons, ribbons, shake() {} }, fx = new FX(ctx), audio = new N.Audio({ baseURL: '../' }); defineSfx(audio); defineVoices(audio); audio.prepare();
document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));
const rig = new N.TopDownRig(eng.camera, { dist: 16, pitch: 24, fov: 30, minDist: 3, maxDist: 90 });
const disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.3, 64), plainMat(ctx, 'preview-disc', { rim: 0.1, outline: 0 })); disc.position.y = -0.15; disc.receiveShadow = true;
{ const n = disc.geometry.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([0.62, 0.66, 0.6], i * 3); disc.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
eng.scene.add(disc);
let sky = null, theme = null;
function setTheme(th) { theme = th; atm.apply(th.atm); if (sky) { sky.removeFromParent(); sky.geometry.dispose(); sky.material.dispose(); } sky = N.buildSky(atm, { ...th.sky, bank: cloudBank(th.sky.bank) }); eng.scene.add(sky); const p = th.post || {}; post.params.set(p.bloom ?? 0.7, p.saturation ?? 1.12, p.contrast ?? 1.06, p.vignette ?? 0.3); post.mBright.uniforms.th.value = p.threshold ?? 0.84; }
setTheme(THEMES.meadow); loadSkies().then(() => setTheme(theme));   // (its clouds come a moment later)

// ── what is on show ──
let shown = null, entry = null, spin = true, fxT = 0, cat = null;
const holder = new THREE.Group(); eng.scene.add(holder);
function clear() { if (shown && shown.object) shown.object.removeFromParent(); shown = null; flat.style.display = 'none'; flat.textContent = ''; audio.stopMusic(); audio.clearSfx(); }
function frame(obj) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= box.min.y;
  const r = Math.max(size.x, size.y, size.z, 0.5); rig.goal.set(0, size.y * 0.5, 0); rig.goalDist = N.clamp(r * 3.4, rig.minDist, rig.maxDist); rig.snap();
}
async function show(e) {
  clear(); entry = e; if (e.load) { await e.load(); if (entry !== e) return; } let note = ''; if (e.category !== cat || !$('list').children.length) listCat(e.category);
  if (e.kind === 'model') { shown = e.make(ctx); shown.object.traverse((o) => { if (o.isMesh) o.castShadow = true; }); holder.add(shown.object); holder.rotation.y = 0.6; frame(shown.object); note = '拖动旋转 · 滚轮缩放'; }
  else if (e.kind === 'texture' || e.kind === 'icon') { const src = e.kind === 'texture' ? e.texture().image : e.draw(256), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.style.width = c.style.height = 'min(56vmin, 512px)'; flat.appendChild(c); flat.style.display = 'flex'; note = `${src.width}×${src.height}`; }
  else if (e.kind === 'fx') { rig.goal.set(0, 1, 0); rig.goalDist = 22; fxT = 0; note = '循环播放 · 点击画面再放一次'; }
  else if (e.kind === 'sfx') { audio.unlock(); const play = () => { if (entry === e) audio.play(e.name); }; if (audio.loading) audio.loading.then(play); else play(); note = e.title + ' · 点击列表项再听一次'; }
  else if (e.kind === 'music') { audio.unlock(); audio.startMusic(e.score); note = e.title + ' · 循环播放'; }
  else if (e.kind === 'theme') { setTheme(e.theme); rig.goal.set(0, 1, 0); rig.goalDist = 30; note = `环境粒子：${e.theme.ambient || '无'}`; }
  info.innerHTML = `<b>${e.id}</b>　${note}`; location.hash = e.id;
  for (const b of $('list').children) b.classList.toggle('on', b.dataset.id === e.id);
}

// ── lists ──
function listCat(c) {
  cat = c; for (const b of $('cats').children) b.classList.toggle('on', b.dataset.c === c);
  const L = $('list'); L.textContent = '';
  for (const e of CATALOG.filter((x) => x.category === c)) { const b = document.createElement('button'); b.textContent = e.title || e.id.split('/')[1]; b.dataset.id = e.id; b.onclick = () => show(e); L.appendChild(b); }
}
for (const c of CATEGORIES) { const b = document.createElement('button'); b.textContent = `${LABEL[c]} ${CATALOG.filter((x) => x.category === c).length}`; b.dataset.c = c; b.onclick = () => show(CATALOG.find((x) => x.category === c)); $('cats').appendChild(b); }

// ── view control: drag turns the turntable, wheel and pinch zoom ──
const input = new N.Input(canvas);
input.on('move', (p, dx, dy) => { spin = false; holder.rotation.y += dx * 0.01; rig.goalPitch = N.clamp(rig.goalPitch + dy * 0.005, 0.08, 1.3); });
input.on('pinch', (f) => rig.zoom(1 / f));
input.on('tap', () => { if (entry && entry.kind === 'fx') fxT = 0; else spin = !spin; });
canvas.addEventListener('wheel', (e) => { rig.zoom(e.deltaY > 0 ? 1.1 : 0.9); e.preventDefault(); }, { passive: false });

eng.add({
  update: (dt) => {
    if (shown && shown.update) shown.update(dt, eng.time);
    if (spin && entry && entry.kind === 'model') holder.rotation.y += dt * 0.5;
    if (entry && entry.kind === 'fx') { fxT -= dt; if (fxT <= 0) { fxT = 1.8; entry.fire(fx, 0, 0, 0); } }
    if (entry && entry.kind === 'theme') fx.ambient(theme.ambient, dt, { x: 0, y: 0, z: 0 });
  },
  lateUpdate: (dt, e, rdt) => { rig.update(rdt); atm.update(e.time, rig.target, e.camera, e.height); particles.update(dt); icons.update(dt); ribbons.update(dt, e.camera.position); },
});
eng.start();
const first = CATALOG.find((x) => x.id === decodeURIComponent(location.hash.slice(1))) || CATALOG[0];
show(first);
window.__p = { N, eng, rig, atm, show, CATALOG, holder, audio, disc, shown: () => shown };   // (for tools/test and the console)
