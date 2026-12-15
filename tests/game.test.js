import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, realms } from "../packages/tide/game.js";
import { steer } from "ningine";

test("steering changes side with the obstacle", () => {
  let solve = (x) => steer({ x: 0, z: 0 }, { x: 0, z: 6 }, [{ x, z: 1 }], []).x;
  assert.ok(solve(0.5) < 0 && solve(-0.5) > 0);
});
test("application has a separate cooldown and ordered consumption", () => {
  let g = new Battle(0, 30),
    [e, q] = g.enemies;
  g.apply(e, 1, "a");
  g.apply(e, 0, "a");
  assert.equal(e.hp, e.max);
  g.apply(e, 0, "b");
  assert.equal(e.aura.get(1), 0.5);
  g.apply(q, 0, "a");
  g.apply(q, 1, "b");
  assert.equal(q.aura.size, 0);
  assert.ok(q.max - q.hp > e.max - e.hp);
});
test("wet/electric coexist, ice freezes and heavy impact shatters", () => {
  let g = new Battle(0, 30),
    [e, q] = g.enemies,
    r = g.rocks[0];
  g.apply(e, 1, 1);
  g.apply(e, 2, 2);
  assert.equal(e.aura.size, 2);
  g.apply(q, 1, 1);
  g.apply(q, 3, 2);
  assert.ok(q.freeze > 0);
  r.p.copy(q.p);
  r.p.z += 1.1;
  r.body.velocity.z = -12;
  g.start();
  for (let i = 0; i < 6; i++) g.step(1 / 60);
  assert.equal(q.freeze, 0);
  assert.equal(q.dead, true);
});
test("overload pushes boulders and joints detach", () => {
  let g = new Battle(0, 30),
    r = g.rocks[0],
    e = g.enemies[0];
  g.join(r, g.towers[0]);
  assert.equal(g.space.world.constraints.length, 1);
  r.p.copy(e.p);
  r.p.x += 1.6;
  g.apply(e, 0, 1);
  g.apply(e, 2, 2);
  assert.ok(r.body.velocity.x > 0);
  g.join(r, null);
  assert.equal(g.space.world.constraints.length, 0);
});
for (let i = 0; i < 10; i++)
  test(realms[i][0] + " can be cleared with legal dual cores", () => {
    let b = new Battle(i, 30);
    for (let tower of b.towers) {
      tower.mods.push(tower.type === 2 ? 0 : 2);
      tower.keys = [{}, {}];
      b.cash -= 3;
    }
    b.start();
    let builds = [
      [-1, 4, 0],
      [1, 4, 2],
      [-2.1, -3, 1],
      [1, -4, 3],
    ];
    for (let frame = 0; frame < 60 * 160 && b.state === "play"; frame++) {
      if (b.cash >= 3 && builds.length) {
        let [x, z, type] = builds.shift();
        if (
          ![...b.crags, ...b.rocks, ...b.towers].some(
            (q) => Math.hypot(q.p.x - x, q.p.z - z) < 1.5,
          )
        ) {
          b.cash -= 3;
          b.place(type, x, z);
        }
      }
      b.step(1 / 60);
    }
    assert.equal(b.state, "won");
  });
