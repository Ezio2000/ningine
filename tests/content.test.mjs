import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { compileProject, readProject } from '@ningine/compiler';
import {
  createSim, destroySim, enqueueCommand, hashState, hashToHex, initPhysics,
  loadScene, OBJECT_SPLIT, POINT_REMOVED, replay, stepSim, viewOf,
} from '../dist/core/index.mjs';

const wasm = readFileSync(new URL('../dist/core/rapier_wasm3d_bg.wasm', import.meta.url));
await initPhysics(async imports => (await WebAssembly.instantiate(wasm, imports)).instance.exports);
const files = readProject('demos/elements');
const project = compileProject(files);

function run(data, name, check) {
  const sim = createSim(data.definitions);
  try {
    loadScene(sim, data.scenes.find(scene => scene.name === name));
    check(sim, viewOf(sim));
  } finally {
    destroySim(sim);
  }
}

function until(sim, tick) {
  while (sim.tick < tick) stepSim(sim);
}

test('演示只含数据，文件顺序不影响编译结果', () => {
  for (const file of readdirSync('demos/elements', { recursive: true, withFileTypes: true })) {
    if (!file.isDirectory()) assert.ok(file.name === 'package.json' || file.name.endsWith('.jsonc'));
  }
  assert.deepEqual(compileProject(Object.fromEntries(Object.entries(files).reverse())), project);
});

test('错误定位到文件和定义，拒绝歧义、无效引用、越界和非法连接', () => {
  for (const fragment of [
    '{"tags":[],"tags":[]}',
    '{"materials":{"Wood":{}}}',
    '{"materials":{"New":{"traits":{"Missing":{}}}}}',
    '{"attributes":{"X":{"default":-1,"min":0}}}',
    '{"modifiers":{"X":{"trigger":"OnTick","target":"Self","effects":[{"type":"Script"}]}}}',
    '{"traits":{"X":{"traits":{"X":{}}}}}',
    '{"prefabs":{"X":{"points":{"p":{"material":"Wood","position":[0,0,0],"shape":{"kind":"sphere","radius":1}}},"connections":[["p","p"]]}}}',
  ]) assert.throws(() => compileProject({ ...files, 'z.jsonc': fragment }), /z.jsonc:1:\d+/);
});

// 与演示无关的信号传递。全部行为由数据描述，验证同一步条件与右值均读取旧状态。
function circuit() {
  const point = { material: 'Metal', shape: { kind: 'sphere', radius: 0.1 }, position: [0, 0, 0] };
  return {
    tags: [...Array.from({ length: 32 }, (_, i) => 'Flag' + i), 'Powered'],
    attributes: { Power: { default: 0, max: 10 } },
    modifiers: {
      Send: {
        trigger: 'OnTick', target: 'Connected',
        requirements: [{ all: [{ tag: 'Powered', exists: true }] }],
        targetRequirements: [{ any: [{ attribute: 'Power', op: '<', value: { self: 'Power' } }] }],
        effects: [
          { type: 'SetAttribute', attribute: 'Power', value: { self: 'Power' } },
          { type: 'AddAttribute', attribute: 'Power', value: { target: 'Power' } },
          { type: 'AddTag', tag: 'Powered' },
        ],
      },
      Reset: {
        trigger: 'OnTick', target: 'Self', requirements: [{ tag: 'Powered', exists: true }],
        effects: [{ type: 'RemoveTag', tag: 'Powered' }],
      },
    },
    traits: { Signal: { attributes: { Power: 1 }, modifiers: ['Send', 'Reset'] } },
    materials: { Metal: { traits: { Signal: { Power: 2 } } } },
    prefabs: { Circuit: { fixed: true, points: {
      a: { ...point, tags: ['Powered'], attributes: { Power: 4 } },
      b: { ...point, position: [1, 0, 0] },
      c: { ...point, position: [2, 0, 0] },
    }, connections: [['a', 'b'], ['b', 'c']] } },
    scenes: { Test: { bounds: { min: [-2,-2,-2], max: [3,3,3] }, objects: [
      { prefab: 'Circuit', position: [0,0,0], overrides: { 'a.Power': 6 } },
    ] } },
  };
}

const compile = input => compileProject({ 'example.jsonc': JSON.stringify(input) });

test('新属性、跨字标签、连接选择、延迟提交、冲突覆盖与回放', () => {
  const data = compile(circuit());
  run(data, 'Test', (sim, view) => {
    const state = () => [0, 1, 2].map(p => [view.attribute(p, 0), view.hasTag(p, 32)]);
    assert.deepEqual(state(), [[6,true],[2,false],[2,false]]);
    until(sim, 6);
    assert.deepEqual(state(), [[6,false],[8,true],[2,false]]);
    enqueueCommand(sim, { type: 'spawn', desc: data.prefabs.Circuit });
    until(sim, 12);
    assert.deepEqual(state(), [[10,true],[8,false],[10,true]]);
    assert.equal(view.attribute(3, 0), 4);
    const log = JSON.parse(JSON.stringify(sim.commandLog));
    run(data, 'Test', copy => {
      replay(copy, log, 12);
      assert.equal(hashState(copy), hashState(sim));
    });
    const changed = circuit();
    changed.modifiers.Send.effects.pop();
    run(compile(changed), 'Test', other => {
      assert.throws(() => replay(other, log, 12), /模拟定义/);
      assert.equal(other.tick, 0);
    });
    const recolored = circuit();
    recolored.presentation = { materials: { Metal: '#ff0000' } };
    run(compile(recolored), 'Test', copy => replay(copy, log, 12));
  });
});

test('特性默认值冲突必须由使用者消解', () => {
  const input = circuit();
  input.traits.Second = { attributes: { Power: 9 } };
  input.materials.Metal.traits.Second = {};
  assert.throws(() => compile(input), /冲突/);
  input.materials.Metal.attributes = { Power: 3 };
  assert.equal(compile(input).definitions.materials[0].values[0], 3);
});

test('附近选择不截断，等待中的源点能影响后来生成的点', () => {
  const input = circuit();
  input.modifiers.Send.target = { type: 'Nearby', radius: 500 };
  input.traits.Signal.modifiers = ['Send'];
  input.prefabs.Single = { fixed: true, points: { p: input.prefabs.Circuit.points.b } };
  const data = compile(input);
  run(data, 'Test', (sim, view) => {
    until(sim, 18);
    for (let i = 0; i < 300; i++) {
      enqueueCommand(sim, { type: 'spawn', desc: { ...data.prefabs.Single, position: [i, 0, 0] } });
    }
    until(sim, 24);
    assert.equal(view.pointCount, 303);
    assert.ok(view.hasTag(302, 32));
    assert.equal(view.attribute(302, 0), 10);
  });
});

test('确定性：火炬先后引燃、烧尽，桥的连通性独立决定是否拆分', () => {
  for (const [name, expected] of Object.entries({ Torches: '5aee315d', Bridge: 'e9625516', Reinforced: '86b7a649' })) {
    run(project, name, (sim, view) => {
      const burning = () => Array.from({length: view.pointCount}, (_, i) => i)
        .filter(i => view.pointAlive[i] && view.hasTag(i, project.definitions.tags.indexOf('Burning'))).length;
      until(sim, 6);
      assert.equal(burning(), 1);
      until(sim, 132);
      assert.equal(burning(), name === 'Torches' ? 2 : 1);
      until(sim, 600);
      assert.equal(burning(), 0);
      assert.deepEqual(view.events.map(e => e.kind), name === 'Torches' ? [POINT_REMOVED, POINT_REMOVED] :
        name === 'Bridge' ? [POINT_REMOVED, OBJECT_SPLIT] : [POINT_REMOVED]);
      assert.equal(hashToHex(hashState(sim)), expected, name);
    });
  }
});
