// Node 和 Bun 的确定性测试入口。浏览器由 run.ts 初始化物理引擎。
import type { WasmInstantiate } from '@ningine/core';
import { initPhysics } from '@ningine/core';
import { runDeterminismNow } from './determinism';

export { GOLDEN } from './determinism';

export async function runDeterminism(instantiate: WasmInstantiate) {
  await initPhysics(instantiate);
  return runDeterminismNow();
}
