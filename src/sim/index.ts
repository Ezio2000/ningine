// sim 层对外的导出。上层一律从这里 import，不直接伸手进内部文件。

export { PHYSICS_DT, PHYSICS_HZ, PHYSICS_STEPS_PER_RULE_STEP, RULE_DT, RULE_HZ } from './constants';

export { initPhysics, physicsVersion, RAPIER_WASM_FILE, TRANSFORM_STRIDE } from './physics';
export type { RayHit, WasmImports, WasmInstantiate } from './physics';

export {
  clearEvents,
  createSim,
  destroySim,
  enqueueCommand,
  hashTransforms,
  loadScene,
  registerRule,
  spawnObject,
  stepSim,
  viewOf,
} from './world';
export type { ReadonlyNumbers, Sim, SimView } from './world';

export type { Command, ImpulseCommand } from './commands';
export type { SimEvent } from './events';
export type { Rule, RuleContext } from './rules';
export { hashToHex } from './hash';
