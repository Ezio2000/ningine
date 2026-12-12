import type { Platform } from '@ningine/player';

export function createBrowserPlatform(reportFailure: (error: unknown) => void): Platform {
  return {
    async instantiateWasm(file, imports) {
      const url = new URL(file, document.baseURI);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`加载 ${file} 失败：HTTP ${response.status}`);
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), imports as WebAssembly.Imports);
      return instance.exports;
    },
    now: () => performance.now(),
    requestFrame(callback) {
      const id = requestAnimationFrame(() => {
        try {
          callback();
        } catch (error) {
          reportFailure(error);
        }
      });
      return () => cancelAnimationFrame(id);
    },
    showDebugText(text) {
      document.querySelector('#debug')!.textContent = text;
    },
  };
}
