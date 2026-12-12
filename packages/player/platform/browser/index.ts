// 浏览器平台。

import type { Platform, WasmImports } from '../types';

export function createBrowserPlatform(reportFailure: (error: unknown) => void, canvasId = 'app'): Platform {
  const element = document.getElementById(canvasId);
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error(`找不到 <canvas id="${canvasId}">`);
  }
  const canvas = element;

  // 启动完成后，浏览器异步调用的回调已不在 start() 的异常边界内。
  let failed = false;
  function dispatch(callback: () => void): void {
    if (failed) return;
    try {
      callback();
    } catch (error) {
      failed = true;
      reportFailure(error);
    }
  }

  return {
    canvas,

    async instantiateWasm(file: string, imports: WasmImports) {
      // wasm 文件和页面放在同一目录
      const url = new URL(file, document.baseURI);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`加载 ${file} 失败：HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, imports as WebAssembly.Imports);
      return instance.exports;
    },

    now() {
      return performance.now();
    },

    requestFrame(callback) {
      requestAnimationFrame(() => dispatch(callback));
    },

    onResize(callback) {
      // 画布铺满窗口，所以量窗口而不是画布：OGL 会给画布写死内联的像素尺寸，
      // 之后再读 canvas.clientWidth 得到的是它上次设的值，不是窗口的新尺寸。
      const notify = () => callback(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
      window.addEventListener('resize', () => dispatch(notify));
      notify();
    },

    showDebugText(text) {
      let element = document.getElementById('debug');
      if (element === null) {
        element = document.createElement('pre');
        element.id = 'debug';
        document.body.append(element);
      }
      element.textContent = text;
    },

    onPointerDown(callback) {
      canvas.addEventListener('pointerdown', (event) => dispatch(() => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        callback((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
      }));
    },
  };
}
