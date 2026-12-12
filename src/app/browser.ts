// 浏览器入口。

import { createBrowserPlatform } from '../platform/browser';
import { run } from './run';

// 场景由地址里的 ?scene= 决定，例如 ?scene=stress。切换场景 = 带着新参数重新加载页面。
const scene = new URLSearchParams(location.search).get('scene');

run(createBrowserPlatform(), { scene }).then(
  (app) => {
    // 方便在控制台里查看模拟状态（只读）
    (globalThis as { __ningine?: unknown }).__ningine = app;
  },
  (error: unknown) => {
    console.error(error);
    document.body.append(String(error));
  },
);
