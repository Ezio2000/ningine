// 构建脚本。
//   node scripts/build.mjs           构建一次
//   node scripts/build.mjs --serve   开发模式：监听改动 + 本地服务器
//
// 产物：
//   dist/web/   浏览器版：index.html + main.js + rapier_wasm3d_bg.wasm
//   dist/test/  测试包：determinism.mjs + simTest.mjs + rapier_wasm3d_bg.wasm

import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rapierDir = join(root, 'node_modules/@dimforge/rapier3d-deterministic');
const WASM_FILE = 'rapier_wasm3d_bg.wasm';
const SERVE_PORT = 8000;

// Rapier 包里的 rapier_wasm3d.js 会直接 `import ... from "./rapier_wasm3d_bg.wasm"`，
// 这只有部分打包器支持。这里把它替换成只转发胶水模块的导出，
// wasm 改由平台层实例化后交给 __wbg_set_wasm（见 src/sim/physics.ts）。
function rapierWasmPlugin() {
  return {
    name: 'rapier-wasm',
    setup(build) {
      let replaced = 0;
      build.onStart(() => {
        replaced = 0;
      });
      build.onLoad({ filter: /[\\/]rapier3d-deterministic[\\/]rapier_wasm3d\.js$/ }, () => {
        replaced++;
        return { contents: 'export * from "./rapier_wasm3d_bg.js";', loader: 'js' };
      });
      build.onEnd(() => {
        if (replaced !== 1) {
          return {
            errors: [{
              text: `rapier-wasm 插件应当恰好替换 1 次 rapier_wasm3d.js，实际 ${replaced} 次。` +
                'Rapier 的包结构可能变了，需要重新确认 wasm 的加载方式。',
            }],
          };
        }
      });
    },
  };
}

const common = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  sourcemap: true,
  logLevel: 'info',
  plugins: [rapierWasmPlugin()],
};

const webOptions = {
  ...common,
  entryPoints: [join(root, 'src/app/browser.ts')],
  outfile: join(root, 'dist/web/main.js'),
  platform: 'browser',
};

const testOptions = {
  ...common,
  entryPoints: {
    determinism: join(root, 'src/app/determinismTest.ts'),
    simTest: join(root, 'src/app/simTest.ts'),
  },
  outdir: join(root, 'dist/test'),
  outExtension: { '.js': '.mjs' },
  // neutral = 不假设 Node 或浏览器，同一份产物给 Node 和 Bun 跑。
  // neutral 下 esbuild 默认不读 package.json 的入口字段，要显式指定。
  platform: 'neutral',
  mainFields: ['module', 'main'],
};

async function copyStatic() {
  await mkdir(join(root, 'dist/web'), { recursive: true });
  await mkdir(join(root, 'dist/test'), { recursive: true });
  await copyFile(join(root, 'src/platform/browser/index.html'), join(root, 'dist/web/index.html'));
  await copyFile(join(rapierDir, WASM_FILE), join(root, 'dist/web', WASM_FILE));
  await copyFile(join(rapierDir, WASM_FILE), join(root, 'dist/test', WASM_FILE));
}

await copyStatic();

if (process.argv.includes('--serve')) {
  const context = await esbuild.context(webOptions);
  await context.watch();
  const { port } = await context.serve({ servedir: join(root, 'dist/web'), port: SERVE_PORT });
  console.log(`\n调试场景： http://localhost:${port}/\n`);
} else {
  await esbuild.build(webOptions);
  await esbuild.build(testOptions);
}
