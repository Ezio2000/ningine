import { Dynamics, C, clamp, distance, steer, ease } from "ningine";
export const realms = [
  ["樱落溪谷", "溪水使右岸的灵兽附水。用冰封住它们，再弹射岩球。", 1, 0],
  ["绯叶风庭", "两翼交替突袭。横风会吹偏灵兽与岩球。", 4, 0],
  ["霜月冰湖", "冰面上惯性更强。火焰能融化冰霜。", 3, 0],
  ["天穹浮屿", "飞翼越过路障，风击能将它们短暂击落。", 4, 2],
  ["烬龙裂谷", "熔流持续附火，侧边裂隙会吞没被击飞的灵兽。", 2, 1],
  ["萤梦深林", "暗影灵兽倒下时会分裂成幼兽。", 2, 0],
  ["流金沙海", "沙丘起伏，沙暴中段突袭。岩球可弹射反击。", 4, 3],
  ["云上重楼", "双层进攻，上层沿拱桥越过下层。高处建塔射程更远。", 3, 1],
  ["沉星海庭", "潮汐反复冲刷全场。雷击在湿润的敌群间传导。", 2, 3],
  ["永夜星宫", "星蚀轮转附火或附水。王兽率领飞翼交替来袭。", 2, 4],
];
export const reactions = {
  "01": "蒸发",
  "02": "超载",
  "03": "融化",
  12: "感电",
  13: "冻结",
  23: "超导",
};
export const height = (n, x, z) => {
  let hills =
    0.19 * Math.sin(x * 1.1 + z * 0.45) + 0.14 * Math.cos(z * 0.98 - x * 0.4);
  return (
    hills * (n === 6 ? 2.4 : 1) +
    (n === 7 ? 1.2 * (1 - Math.tanh((z + 1) * 0.9)) : 0) -
    Math.max(0, Math.abs(x) - 4.3) ** 2 * 0.55
  );
};
export class Battle {
  constructor(n, depth, fx = () => {}) {
    this.n = n;
    this.fx = fx;
    this.depth = depth;
    this.h = (x, z) => height(n, x, z);
    this.space = new Dynamics(this.h);
    this.goal = {
      x: [0, 1.15, -1.4, 0, 0, -1.25, 1.3, 0, -1, 0][n],
      z: Math.min(depth * 0.262, depth * 0.5 - 6.93),
    };
    this.time = 0;
    this.hp = 8;
    this.cash = 8;
    this.wave = 1;
    this.left = 0;
    this.next = 0;
    this.impacts = [];
    this.enemies = [];
    this.towers = [];
    this.rocks = [];
    this.shots = [];
    this.state = "ready";
    this.serial = 0;
    let [, , a, b] = realms[n];
    const layouts = [
      [
        [-2.25, 0.58],
        [2.1, -0.45],
        [-2.58, 4.25],
      ],
      [
        [-1.65, 1.5],
        [2.4, 1.7],
        [0.2, -1],
      ],
      [
        [-2.2, -1.8],
        [0.85, 2.2],
        [2.25, -1],
      ],
      [
        [0.1, 1.3],
        [2.55, -2.5],
        [-2.5, -0.3],
      ],
      [
        [-1.9, 2.35],
        [1.9, 2.35],
        [0, 0.25],
      ],
      [
        [-2.45, 0.85],
        [1.55, 1.95],
        [-1.18, -1.55],
      ],
      [
        [0.2, 2.75],
        [2.45, -0.2],
        [-2.5, 1.1],
      ],
      [
        [-2.8, -1.55],
        [2.55, 2.3],
        [-2.5, 3.5],
      ],
      [
        [0.8, -2.2],
        [-2, 1.3],
        [1.75, 2.7],
      ],
      [
        [-2.35, 1.1],
        [2.35, 1.1],
        [0, 3.7],
      ],
    ];
    let [left, right, ball] = layouts[n];
    this.place(a, ...left);
    this.place(b, ...right);
    this.place(5, ...ball);
    this.crags = [];
    const crags = [
      [],
      [],
      [
        [0, -1.25],
        [-3.4, 2.8],
      ],
      [],
      [
        [-2.8, -2.1],
        [2.7, -2.1],
      ],
      [
        [0.2, 0.2],
        [2.9, -3.2],
      ],
      [
        [0.5, -0.45],
        [-2.6, -3.9],
      ],
      [],
      [
        [-2.4, -3],
        [2.55, 0.2],
      ],
      [
        [0, -0.45],
        [-3.3, -3],
        [3.3, -3],
      ],
    ];
    for (let [x, z] of crags[n]) {
      let o = { crag: true },
        b = this.space.body(x, z, 0.84, 0, o);
      o.p = b.position;
      o.p.clearance = 1.5;
      this.crags.push(o);
    }
    const formations = [
      [
        [-0.63, -0.111],
        [1.07, -0.174],
        [-1.52, -0.245],
        [0.47, -0.302],
      ],
      [
        [-3.2, -0.12],
        [3.28, -0.13],
        [-2.3, -0.21],
        [2, -0.235],
      ],
      [
        [-1.45, -0.16],
        [1.78, -0.165],
        [0.34, -0.22],
        [-0.5, -0.3],
      ],
      [
        [-0.1, -0.11],
        [-1.5, -0.167],
        [1.3, -0.17],
        [-2.6, -0.22],
        [2.45, -0.22],
      ],
      [
        [0, -0.125],
        [-1.32, -0.195],
        [1.32, -0.195],
        [0, -0.28],
      ],
    ];
    for (let [x, z] of formations[n % 5]) this.spawn(x, z * depth);
  }
  place(type, x, z) {
    let rock = type === 5,
      data = { type, rock, mods: [type], cd: 0, age: 0 };
    let b = this.space.body(x, z, rock ? 0.61 : 0.57, rock ? 2.4 : 0, data, {
      linearDamping: this.n === 2 ? 0.08 : 0.55,
    });
    data.body = b;
    data.p = b.position;
    if (rock) {
      this.rocks.push(data);
      b.addEventListener("collide", ({ body, contact }) => {
        let e = body.data,
          speed = Math.abs(contact.getImpactVelocityAlongNormal());
        if (e.enemy && speed > 1.35)
          this.impacts.push(() => {
            if (e.dead) return;
            this.damage(
              e,
              (e.freeze > 0 ? 65 : Math.min(44, 6 * speed)) *
                (e.weak > 0 ? 2 : 1),
            );
            if (e.freeze > 0) {
              e.freeze = 0;
              this.fx("碎冰", e.p, 3);
            }
            if (data.charge != null) this.apply(e, data.charge, data);
            this.fx("burst", e.p, 5);
          });
      });
    } else this.towers.push(data);
    return data;
  }
  join(rock, tower) {
    if (rock.joint) this.space.world.removeConstraint(rock.joint);
    rock.anchor = tower;
    rock.joint = tower
      ? this.space.link(
          rock.body,
          tower.body,
          clamp(distance(rock.p, tower.p), 1.55, 3.2),
          155,
        )
      : null;
    rock.charge = tower?.mods[0];
    rock.body.wakeUp();
  }
  spawn(x, z, tiny = false) {
    let i = this.serial++,
      n = this.n,
      boss = !tiny && this.wave === 3 && this.left === 1;
    let flying =
      !tiny &&
      !boss &&
      (n === 3 || (n === 9 && i % 3 === 1) || (n === 7 && i % 2 === 0));
    let kind = boss
      ? 3
      : flying
        ? 1
        : tiny
          ? 0
          : n === 5
            ? 3
            : i % 3 === 2
              ? 2
              : 0;
    let hp =
      (43 + n * 8 + this.wave * 13) *
      (1 + n * 0.038) *
      (n === 9 ? 1.38 : 1) *
      (boss ? 4.1 : tiny ? 0.38 : kind === 2 ? 1.32 : 1);
    let e = {
      id: i,
      kind,
      hp,
      max: hp,
      enemy: true,
      tiny,
      boss,
      size: boss ? 1.42 : tiny ? 0.54 : kind === 2 ? 1.01 : 0.88,
      flying,
      alt: flying ? 1.7 : 0,
      angle: -x * 0.16,
      hit: 0,
      fall: 0,
      freeze: 0,
      weak: 0,
      down: 0,
      aura: new Map(),
      icd: new Map(),
      pulse: 0,
      stuck: 0,
    };
    let b = this.space.body(x, z, e.size * 0.49, boss ? 3 : 1, e, {
      fixedRotation: true,
      linearDamping: 0.1,
    });
    e.body = b;
    e.p = b.position;
    e.p.y += e.alt;
    this.enemies.push(e);
    return e;
  }
  damage(e, d) {
    if (e.dead) return;
    e.hp -= d;
    e.hit = 1;
    if (e.hp <= 0) {
      this.kill(e);
      this.cash += e.tiny ? 0.25 : 0.54;
      if (this.n === 5 && !e.tiny)
        for (let k of [-1, 1]) this.spawn(e.p.x + k * 0.34, e.p.z, true);
    }
  }
  kill(e) {
    e.dead = true;
    this.space.remove(e.body);
  }
  nearby(e, r) {
    return this.enemies.filter(
      (q) => q !== e && !q.dead && distance(e.p, q.p) < r,
    );
  }
  apply(e, type, src, spread = false) {
    if (e.dead) return;
    let a = e.aura;
    if ((e.icd.get(src) ?? -1) > this.time) return;
    e.icd.set(src, this.time + 0.58);
    let first = [...a.keys()].find((i) => i !== type);
    if (type === 4) {
      e.down = 2.1;
      e.body.velocity.z -= 5;
      for (let r of this.rocks) {
        let d = distance(r.p, e.p);
        if (d > 0 && d < 3.25) {
          r.body.wakeUp();
          r.body.velocity.x += (6 * (r.p.x - e.p.x)) / d;
          r.body.velocity.z += (6 * (r.p.z - e.p.z)) / d;
        }
      }
      if (first != null) {
        this.fx("扩散", e.p, first);
        for (let q of this.nearby(e, 3.1)) {
          this.apply(q, first, src, true);
          this.damage(q, 11);
        }
      }
      return;
    }
    if (first == null) {
      a.set(type, Math.max(a.get(type) || 0, spread ? 0.55 : 1));
      return;
    }
    let key = [first, type].sort().join(""),
      strong = key === "01" ? type === 1 : key === "03" ? type === 0 : false;
    this.fx(reactions[key], e.p, type);
    let amount =
      a.get(first) -
      (strong
        ? 2
        : key === "01" || key === "03"
          ? 0.5
          : key === "12"
            ? 0.35
            : 1);
    if (amount <= 0) a.delete(first);
    else a.set(first, amount);
    switch (key) {
      case "01":
      case "03":
        this.damage(e, strong ? 36 : 20);
        e.freeze = 0;
        break;
      case "12":
        a.set(type, 0.85);
        e.pulse = 0;
        break;
      case "13":
        e.freeze = 2.3;
        this.damage(e, 7);
        break;
      case "23":
        e.weak = 5;
        this.damage(e, 13);
        break;
      case "02":
        for (let q of [
          e,
          ...this.nearby(e, 2.7),
          ...this.rocks.filter((r) => distance(r.p, e.p) < 3.5),
        ]) {
          let d = distance(q.p, e.p) || 1;
          q.body.wakeUp();
          q.body.velocity.x += ((q.p.x - e.p.x) * 9) / d;
          q.body.velocity.z += q === e ? -7 : ((q.p.z - e.p.z) * 9) / d;
          q.body.velocity.y = 3;
          if (q.enemy) this.damage(q, 24);
        }
    }
  }
  start() {
    this.state = "play";
    this.left = 3 + this.wave * 2 + Math.floor(this.n / 2);
    this.next = this.wave === 1 ? 1.3 : 2.2;
  }
  step(dt) {
    if (this.state !== "play") return;
    this.time += dt;
    let t = this.time,
      n = this.n;
    if (this.left && (this.next -= dt) <= 0) {
      let x = Math.sin(this.serial * 2.4) * 2.86,
        z = -this.depth * 0.41;
      if (
        n === 1 ||
        (n === 6 && this.left % 2) ||
        (n === 5 && this.left % 3 === 0) ||
        (n === 9 && this.left % 3 === 1)
      ) {
        x = this.serial % 2 ? 4 : -4;
        z = -this.depth * (n === 1 ? 0.22 : n === 9 ? 0.03 : 0.09);
      }
      this.spawn(x, z);
      this.left--;
      this.next = 1.53 - this.wave * 0.16 - n * 0.035;
    }
    let live = this.enemies.filter((e) => !e.dead);
    let peers = live.map((e) => e.p),
      walls = [...this.towers, ...this.crags, ...this.rocks].map((q) => q.p);
    for (let e of live) {
      let { body: b, p, aura: a } = e,
        v = b.velocity;
      e.hit = Math.max(0, e.hit - dt * 4);
      e.freeze -= dt;
      e.weak -= dt;
      e.down -= dt;
      for (let [k, u] of a)
        if (u <= dt * 0.21) a.delete(k);
        else a.set(k, u - dt * 0.21);
      if (e.pulse <= 0 && a.has(1) && a.has(2)) {
        for (let q of [
          e,
          ...this.nearby(e, 3.8).filter((q) => q.aura.has(1)),
        ]) {
          this.damage(q, 10);
          this.fx("arc", e.p, 2, q.p);
        }
        for (let k of [1, 2]) a.set(k, a.get(k) - 0.32);
        e.pulse = 0.72;
      }
      e.pulse -= dt;
      if (e.dead) continue;
      if (t >= (e.weather || 0)) {
        e.weather = t + 1.75;
        let element = [
          p.x > 1.25 ? 1 : null,
          null,
          3,
          null,
          0,
          null,
          null,
          null,
          1,
          Math.floor(t / 5) % 2,
        ][n];
        if (element != null) this.apply(e, element, this);
      }
      if (e.dead) continue;
      if (distance(p, this.goal) < 1.22 || p.z > this.goal.z + 0.6) {
        this.kill(e);
        this.hp -= e.boss ? 4 : 1;
        this.fx("breach", p, 0);
        continue;
      }
      if (n === 4 && Math.abs(p.x) > 4) {
        this.damage(e, 999);
        continue;
      }
      let flying = e.flying && e.down <= 0 && e.freeze <= 0;
      e.alt = ease(
        e.alt,
        flying ? (n === 7 ? 2.5 * Math.max(0, 1 - (p.z / 8) ** 2) : 1.7) : 0,
        6,
        dt,
      );
      if (e.alt > 0.12) {
        v.y = 0;
        p.y = this.h(p.x, p.z) + b.radius + e.alt;
      }
      let dir = steer(
        p,
        this.goal,
        flying ? [] : walls,
        peers,
        e.id % 2 ? 1 : -1,
      );
      if (n === 7 && flying && Math.abs(p.z) < 8) {
        let x = 1.35 * Math.sin((p.z + 0.64) * 0.65);
        dir.x = clamp((x - p.x) * 2, -1.45, 1.45);
        dir.z = 0.92;
      }
      let speed =
        (1.05 + 0.037 * n + this.wave * 0.095) *
        (e.tiny ? 1.36 : e.boss ? 0.76 : flying ? 1.12 : 1);
      if (e.freeze > 0) speed = 0;
      else if (a.has(3)) speed *= 0.69;
      let grip = e.freeze > 0 ? 16 : n === 2 ? 2.6 : 4.7;
      v.x = ease(
        v.x,
        dir.x * speed + (n === 1 && speed ? 0.74 * Math.sin(t * 1.6) : 0),
        grip,
        dt,
      );
      v.z = ease(v.z, dir.z * speed, grip, dt);
      if (speed) e.angle = Math.atan2(dir.x, dir.z);
      if (speed && n === 8) v.x += Math.sin(t * 1.4 + p.z * 0.6) * dt * 5;
      if (speed && n === 9) {
        v.x -= p.z * dt * 0.82 * Math.cos(t * 0.76);
        v.z += p.x * dt * 0.82 * Math.cos(t * 0.76);
      }
      if (Math.abs(p.x) > 4.1) v.x -= Math.sign(p.x) * dt * 22;
      e.stuck = speed && v.z < 0.45 ? e.stuck + dt : 0;
      if (e.stuck > 1.6) {
        v.y = 7;
        v.z = 3.5;
        e.stuck = 0;
      }
    }
    for (let r of this.rocks) {
      if ([1, 8, 9].includes(n)) r.body.wakeUp();
      if (n === 8)
        r.body.velocity.x += Math.sin(t * 1.4 + r.p.z * 0.6) * dt * 3.5;
      if (n === 9) {
        r.body.velocity.x -= r.p.z * dt * 1.2 * Math.cos(t * 0.76);
        r.body.velocity.z += r.p.x * dt * 1.2 * Math.cos(t * 0.76);
      }
      if (n === 1) r.body.velocity.x += dt * 2 * Math.sin(t * 1.6);
      if (Math.abs(r.p.x) > 4.35 || Math.abs(r.p.z) > this.depth * 0.37) {
        r.p.x = clamp(r.p.x, -4.35, 4.35);
        r.p.z = clamp(r.p.z, -this.depth * 0.37, this.depth * 0.37);
        if (Math.abs(r.p.x) >= 4.35)
          r.body.velocity.x =
            -Math.sign(r.p.x) * Math.abs(r.body.velocity.x) * 0.72;
        if (Math.abs(r.p.z) >= this.depth * 0.37)
          r.body.velocity.z =
            -Math.sign(r.p.z) * Math.abs(r.body.velocity.z) * 0.72;
      }
    }
    this.space.step(dt);
    for (let impact of this.impacts.splice(0)) impact();
    for (let tower of this.towers) {
      tower.cd -= dt;
      if (tower.cd > 0) continue;
      let range = 4.75 + (n === 7 ? Math.max(0, tower.p.y - 0.6) : 0);
      let target = live
        .filter((e) => !e.dead && distance(tower.p, e.p) < range)
        .sort((a, b) => distance(a.p, this.goal) - distance(b.p, this.goal))[0];
      if (!target) continue;
      tower.cd = 0.96;
      tower.mods.forEach((type, i) =>
        this.shots.push({
          type,
          tower,
          target,
          life: -i * 0.18,
          src: tower.mods.length === 1 ? tower : tower.keys[i],
        }),
      );
    }
    this.shots = this.shots.filter((s) => {
      if ((s.life += dt) < 0.27) return true;
      let e = s.target;
      if (!e.dead) {
        this.apply(e, s.type, s.src);
        this.damage(e, s.type === 4 ? 7 : 14);
        this.fx("burst", e.p, s.type);
      }
      return false;
    });
    this.enemies = this.enemies.filter(
      (e) => !e.dead || (e.fall += dt * 1.68) < 1,
    );
    if (this.hp <= 0) this.state = "lost";
    else if (!this.left && !this.enemies.length) {
      if (this.wave === 3) this.state = "won";
      else {
        this.wave++;
        this.cash += 3;
        this.start();
        this.fx("wave", this.goal, 5);
      }
    }
  }
}
