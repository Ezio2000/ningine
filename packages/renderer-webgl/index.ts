import type { RendererFactory } from '@ningine/player';
import { createFixedCamera } from './camera';
import { pickObject } from './picking';
import { createSceneRenderer } from './renderer';

/** 每个实例拥有独立的画布和上下文。同一容器可在卸载后交给其他后端。 */
export function webGLRenderer(host: HTMLElement, onError?: (error: unknown) => void): RendererFactory {
  return ({ sim, bounds, colorOf, onPick }) => {
    const canvas = host.ownerDocument.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    const scene = createSceneRenderer(canvas, sim, colorOf);
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.remove();
      scene.dispose();
    }

    function pointerDown(event: PointerEvent) {
      try {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const pick = pickObject(fixedCamera.camera, sim,
          (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
        if (pick) onPick(pick);
      } catch (error) {
        if (!onError) throw error;
        onError(error);
      }
    }

    let fixedCamera: ReturnType<typeof createFixedCamera>;
    try {
      fixedCamera = createFixedCamera(scene.gl, bounds);
      host.append(canvas);
      canvas.addEventListener('pointerdown', pointerDown);
    } catch (error) {
      dispose();
      throw error;
    }
    let width = 0, height = 0, ratio = 0;
    return {
      render() {
        if (disposed) return;
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        const dpr = host.ownerDocument.defaultView?.devicePixelRatio || 1;
        if (w !== width || h !== height || ratio !== dpr) {
          scene.resize(w, h, dpr);
          fixedCamera.setAspect(w / h);
          width = w;
          height = h;
          ratio = dpr;
        }
        scene.render(fixedCamera.camera);
      },
      dispose,
    };
  };
}
