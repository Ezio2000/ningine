// 浏览器入口。

import { createBrowserPlatform } from '../platform/browser';
import { run } from './run';

run(createBrowserPlatform()).then(
  (app) => {
    // 方便在控制台里查看模拟状态（只读）
    (globalThis as { __ningine?: unknown }).__ningine = app;
  },
  (error: unknown) => {
    console.error(error);
    document.body.append(String(error));
  },
);
