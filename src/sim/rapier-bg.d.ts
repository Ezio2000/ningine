// Rapier 包里 wasm-bindgen 生成的胶水模块没有自带类型声明。
// 只有 physics.ts 会 import 它：整个模块对象作为 wasm 的 imports，
// 实例化后把 wasm 的 exports 交回给 __wbg_set_wasm。
declare module '@dimforge/rapier3d-deterministic/rapier_wasm3d_bg.js' {
  export function __wbg_set_wasm(exports: unknown): void;
}
