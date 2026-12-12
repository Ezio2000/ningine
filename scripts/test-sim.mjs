// sim 的行为测试：活跃列表、规律、事件、输入命令、只读查询。
// 测试内容在 tests/simTest.ts，这里只负责加载 wasm、运行、打印结果。
//
//   node scripts/build.mjs --test && node scripts/test-sim.mjs

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const testDir = join(dirname(fileURLToPath(import.meta.url)), '../dist/test');

const { runSimTests } = await import(pathToFileURL(join(testDir, 'simTest.mjs')).href);
const results = await runSimTests(async (imports) => {
  const bytes = await readFile(join(testDir, 'rapier_wasm3d_bg.wasm'));
  const { instance } = await WebAssembly.instantiate(bytes, imports);
  return instance.exports;
});

for (const result of results) {
  console.log(`${result.ok ? '  ok  ' : 'FAIL  '}${result.name}`);
  if (!result.ok) console.log(`      ${result.detail}`);
}

const failed = results.filter((result) => !result.ok).length;
if (failed > 0) {
  console.error(`\n失败：${results.length} 项里有 ${failed} 项没通过`);
  process.exit(1);
}
console.log(`\n通过：${results.length} 项全部通过`);
