// Portrait renderer — snapshots real in-game models (cores, pieces, creatures) into small canvases for cards, previews and the codex.
import * as N from 'ningine';
import * as M from './models.js';
import { makeCreature, creatureLod } from './creatures.js';
import { EL } from './elements.js';
import { ETYPES } from './enemies.js';
import { PIECES } from './pieces.js';
const { THREE } = N;
const NEUTRAL = { sunDir: [0.5, 0.75, 0.55], sun: 0xfff6e6, sky: 0xd6e6ff, ground: 0xa89a90, shadow: 0x7a84cc, fog: 0xffffff, fog2: 0xffffff, fogParams: [900, 1800, -500, 0.0001], cloud: [0.01, 0, 0.01, 0] };

export class Thumbs {
  constructor(app) { this.app = app; this.cache = new Map(); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100); this.rt = null; }
  _snap(obj, size, dir = [0.55, 0.5, 1], pad = 1.12, lift = 0) {
    const { eng, atm } = this.app, r = eng.renderer, px = size, u = atm.uniforms;
    if (!this.rt || this.rt.width !== px) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true, samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); }
    // neutral studio light, then put the level's atmosphere back
    const keep = {}; for (const k of ['uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uShadowColor', 'uFogColor', 'uFogColor2', 'uFogParams', 'uCloudParams']) keep[k] = u[k].value.clone();
    atm.apply(NEUTRAL);
    this.scene.add(obj); obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), rad = Math.max(s.x, s.y, s.z) * 0.5 * pad, d = rad / Math.tan((this.cam.fov * Math.PI) / 360);
    const v = new THREE.Vector3(...dir).normalize(); this.cam.position.copy(c).addScaledVector(v, d); this.cam.position.y += lift; this.cam.lookAt(c); this.cam.updateMatrixWorld();
    const prevRT = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const a = r.getClearAlpha(), sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, this.cam);
    const buf = new Uint8Array(px * px * 4); r.readRenderTargetPixels(this.rt, 0, 0, px, px, buf);
    r.setRenderTarget(prevRT); r.setClearColor(col, a); r.shadowMap.autoUpdate = sm; this.scene.remove(obj);
    for (const k in keep) u[k].value.copy(keep[k]);
    const cv = N.makeCanvas(px), ctx = cv.getContext('2d'), img = ctx.createImageData(px, px);
    for (let y = 0; y < px; y++) img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    ctx.putImageData(img, 0, 0); return cv;
  }
  /** a fresh canvas each call (DOM nodes can't be shared), drawn from one cached render */
  _get(key, make, size, dir, pad) { let src = this.cache.get(key); if (!src) { const lod = creatureLod.level; creatureLod.level = 0; try { src = this._snap(make(), size, dir, pad); creatureLod.level = lod; } catch (e) { creatureLod.level = lod; src = N.makeCanvas(size); } this.cache.set(key, src); } const c = N.makeCanvas(src.width); c.getContext('2d').drawImage(src, 0, 0); return c; }
  piece(kind, size = 192) {
    const g = { atm: this.app.atm };
    return this._get('p' + kind + size, () => { const o = new THREE.Group(); let m; const D = PIECES[kind]; if (D && D.gadget) { m = M.gadgetMesh(g, kind); if (kind === 'top') m.rotation.z = 0.25; } else if (D && D.plant) { m = M.plantMesh(g, kind); m.scale.setScalar(kind === 'thorn' ? 1.9 : 1.75); m.position.y = kind === 'thorn' ? 0.55 : 0.1; } else if (D && D.turret) m = M.coreMesh(g, D.el, D.dev).group; else if (kind === 'bastion') m = M.bastionMesh(g); else if (kind === 'block') m = M.blockMesh(g); else if (kind === 'plank') { m = M.plankMesh(g, 4.6); m.rotation.y = 0.5; } else m = M.boulderMesh(g, 0.8, 1); o.add(m); return o; }, size, kind === 'plank' ? [0.2, 0.75, 1] : [0.5, 0.42, 1], PIECES[kind] && PIECES[kind].turret ? 1.02 : 1.2);
  }
  enemy(kind, size = 192, el = null) {
    const T = ETYPES[kind];
    return this._get('e' + kind + (el || '') + size, () => { const c = makeCreature(this.app.atm, T.rig, { scale: 1, tint: el ? EL[el].color : undefined, tintAmt: T.jelly ? 0.86 : 0.5, glow: el ? EL[el].hi : undefined }); c.mat.uniforms.uDissolve.value = 0; c.anim.time = 1.3; c.anim.update(0.3, { speed: 0 }); c.group.rotation.y = 0.5; return c.group; }, size, T.fly ? [0.45, 0.7, 1] : T.swim || T.burrow || T.charger ? [1, 0.32, 0.02] : [0.4, 0.26, 1], 1.1);
  }
}
