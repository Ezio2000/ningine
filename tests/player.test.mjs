// 仅使用独立播放器产物和宿主回调。不依赖浏览器、编译器、演示或具体渲染器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { run } from '../dist/player/index.mjs';

const project = {
  version: 2,
  definitions: {
    attributes: [], tags: [], modifiers: [], materials: [{ name: 'Ball', values: [], tags: [] }],
  },
  prefabs: {},
  scenes: [{
    name: 'Test',
    bounds: { min: [-1,-1,-1], max: [1,1,1] },
    objects: [{ position: [0,0,0], points: [
      { material: 0, position: [0,0,0], shape: { kind: 'sphere', radius: 1 } },
    ] }],
  }],
  presentation: { colors: ['#ff0000'], styles: [] },
};

function host() {
  let now = 0, next;
  const stats = [];
  return {
    stats,
    get pending() { return next !== undefined; },
    frame(ms = 20) {
      const callback = next;
      next = undefined;
      now += ms;
      callback();
    },
    platform: {
      now: () => now,
      showDebugText: text => stats.push(text),
      requestFrame(callback) {
        assert.equal(next, undefined);
        next = callback;
        return () => { next = undefined; };
      },
      async instantiateWasm(file, imports) {
        const bytes = readFileSync(new URL('../dist/player/' + file, import.meta.url));
        return (await WebAssembly.instantiate(bytes, imports)).instance.exports;
      },
    },
  };
}

test('无渲染器时仍推进、暂停、统计，挂载和替换不重置模拟，旧输入失效', async () => {
  const clock = host();
  const app = await run(clock.platform, project);
  const calls = [];
  const picks = [];
  const renderer = name => context => {
    assert.equal(context.sim, app.sim);
    assert.deepEqual(context.bounds, project.scenes[0].bounds);
    assert.deepEqual(context.colorOf(0), [1,0,0]);
    picks.push(context.onPick);
    return {
      render: () => calls.push(name),
      dispose: () => calls.push('-' + name),
    };
  };
  try {
    clock.frame();
    assert.equal(app.sim.tick, 1);
    app.paused = true;
    app.setRenderer(renderer('a'));
    clock.frame(500);
    assert.equal(app.sim.tick, 1);
    assert.equal(clock.stats.length, 1);
    app.setRenderer(renderer('b'));
    clock.frame();
    assert.deepEqual(calls, ['a','-a','b']);
    const pick = { object: 0, point: [0,0,0], direction: [1,0,0] };
    app.paused = false;
    picks[0](pick);
    clock.frame();
    assert.equal(app.sim.transforms[0], 0);
    picks[1](pick);
    clock.frame();
    assert.ok(app.sim.transforms[0] > 0);
    app.setRenderer(null);
    assert.throws(() => app.setRenderer(() => { throw new Error('attach'); }), /attach/);
    const tick = app.sim.tick;
    clock.frame();
    assert.ok(app.sim.tick > tick);
    assert.deepEqual(calls, ['a','-a','b','b','b','-b']);
    app.setRenderer(renderer('c'));
  } finally {
    app.destroy();
  }
  app.destroy();
  assert.equal(clock.pending, false);
  assert.deepEqual(calls.slice(-1), ['-c']);
  assert.equal(calls.length, 7);
  assert.throws(() => app.setRenderer(null), /销毁/);
});

test('装配失败不遗留调度，运行中绘制失败只释放一次', async () => {
  const clock = host();
  let disposed = 0;
  const fail = () => { throw new Error('renderer failure'); };
  await assert.rejects(run(clock.platform, project, { renderer: fail }), /renderer failure/);
  assert.equal(clock.pending, false);
  const app = await run(clock.platform, project, {
    renderer: () => ({ render: fail, dispose() { disposed++; } }),
  });
  assert.throws(() => clock.frame(), /renderer failure/);
  assert.equal(clock.pending, false);
  app.destroy();
  assert.equal(disposed, 1);
});
