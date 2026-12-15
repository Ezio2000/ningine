import { Stage, T, clamp, distance, ease } from "ningine";
import { Battle, realms } from "./game.js";
import {
  hues,
  pedestal,
  actor,
  haze,
  stone,
  crag,
  skyway,
  foliage,
} from "./art.js";
import { icons } from "./icons.js";

const $ = (s) => document.querySelector(s),
  stage = new Stage($("#world")),
  scene = stage.scene,
  overlay = $("#light"),
  ctx = overlay.getContext("2d"),
  panel = $("aside");
const price = [3, 3, 3, 3, 3, 2],
  names = ["焰", "潮", "雷", "霜", "风", "岩球"];
let meadow,
  bridge,
  game,
  heart,
  paused = false,
  rate = 1,
  selection = -1,
  drag,
  tipTimer,
  t = 0,
  shake = 0,
  zoom = 1,
  fxs = [],
  objects = new Map(),
  sounds,
  silent = false;
let cleared = JSON.parse(localStorage.getItem("tide-cleared") || "[]");
const chime = (f, d = 0.16, volume = 0.032) => {
  if (!sounds || silent) return;
  let o = sounds.createOscillator(),
    v = sounds.createGain(),
    now = sounds.currentTime;
  o.type = "sine";
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(f * 0.97, now + d);
  v.gain.setValueAtTime(volume, now);
  v.gain.exponentialRampToValueAtTime(0.0001, now + d);
  o.connect(v);
  v.connect(sounds.destination);
  o.start();
  o.stop(now + d);
};
document.addEventListener("pointerdown", () => {
  if (!sounds && window.AudioContext) sounds = new AudioContext();
  sounds?.resume();
});
function tip(message) {
  $("#tip").textContent = message;
  $("#tip").style.opacity = 1;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => ($("#tip").style.opacity = 0), 2100);
}
function effect(label, p, type, end) {
  fxs.push({ label, x: p.x, y: p.y, z: p.z, type, end, age: 0 });
  if (label === "超载" || label === "breach" || label === "碎冰") shake = 0.105;
  if (label === "wave") tip("第 " + game.wave + " 波");
  if (label !== "arc")
    chime(
      label === "burst"
        ? 340 + type * 67
        : label === "breach"
          ? 120
          : 650 + type * 110,
      0.32,
    );
}
function select(i) {
  selection = i;
  document
    .querySelectorAll("nav button")
    .forEach((b, k) => b.classList.toggle("selected", i === k));
}
function dispose(group) {
  scene.remove(group);
  group.traverse((m) => {
    if (m.isSkinnedMesh) m.skeleton.dispose();
    else if (m.isMesh) m.geometry.dispose();
    m.material?.dispose();
  });
}
function load(n) {
  paused = false;
  panel.hidden = true;
  rate = 1;
  drag = null;
  select(-1);
  $("#speed").textContent = "1×";
  $("#go").hidden = false;
  $("#tip").style.opacity = 0;
  for (let g of objects.values()) dispose(g);
  objects.clear();
  fxs = [];
  zoom = 1.045;
  game = new Battle(n, stage.depth, effect);
  if (meadow) dispose(meadow);
  if (bridge) dispose(bridge);
  meadow = foliage(game.h, n);
  scene.add(meadow);
  bridge = n === 7 ? skyway(game.h) : null;
  if (bridge) scene.add(bridge);
  stage.terrain(game.h, new T.TextureLoader().load("/" + n + ".webp"));
  $("#level").textContent = realms[n][0];
  heart = { heart: true, p: { ...game.goal, y: game.h(0, game.goal.z) } };
  history.replaceState(null, "", "#" + (n + 1));
}
function menu(title, content, options) {
  paused = true;
  panel.hidden = false;
  select(-1);
  drag = null;
  panel.innerHTML = "<article><h2>" + title + "</h2>" + content + "</article>";
  for (let [label, action] of options) {
    let b = document.createElement("button");
    b.textContent = label;
    b.onclick = action;
    $("article").append(b);
  }
}
function resume() {
  paused = false;
  panel.hidden = true;
}
function levels() {
  menu("十境", '<div class="grid"></div>', [["返回", resume]]);
  realms.forEach(([name], i) => {
    let b = document.createElement("button");
    b.style.backgroundImage =
      "linear-gradient(#16264328,#0612398a),url(/" + i + ".webp)";
    b.textContent =
      (cleared.includes(i) ? "✦ " : String(i + 1).padStart(2, "0") + " ") +
      name;
    b.onclick = () => {
      load(i);
      tip(realms[i][1]);
    };
    $(".grid").append(b);
  });
}
$("#map").onclick = levels;
$("#compass").innerHTML = icons[6];
$("#help").onclick = () =>
  menu(
    realms[game.n][0],
    "<p>" +
      realms[game.n][1] +
      "</p><p>守住蓝色星核，抵御三波灵兽。击败灵兽可获得晶石。</p><p>拖动底部元素至空地建塔，叠到塔上拼装双芯。拖动塔可随时换位，轻点可回收。</p><p>从岩球向敌群划动发射。将岩球拖到塔上系链，撞击会附带塔的元素。轻点岩球解链。</p><p>火水蒸发 · 火冰融化 · 火雷超载<br>水雷感电 · 水冰冻结 · 冰雷超导<br>风扩散附着，岩球可碎冰。超导使撞击伤害翻倍。</p>",
    [["继续", resume]],
  );
function pause() {
  menu("星汐守境", "", [
    ["继续", resume],
    ["重新挑战", () => load(game.n)],
    ["十境地图", levels],
    [
      silent ? "开启音效" : "静音",
      () => {
        silent = !silent;
        pause();
      },
    ],
  ]);
}
$("#pause").onclick = pause;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused && game.state === "play") pause();
});
$("#speed").onclick = () => {
  $("#speed").textContent = (rate = 3 - rate) + "×";
  chime(590);
};
$("#go").onclick = () => {
  game.start();
  $("#go").hidden = true;
  chime(523, 0.65);
  setTimeout(() => chime(784, 0.72), 160);
};
function finish() {
  let won = game.state === "won";
  if (won && !cleared.includes(game.n)) {
    cleared.push(game.n);
    localStorage.setItem("tide-cleared", JSON.stringify(cleared));
  }
  menu(
    won ? "守境成功" : "星核破碎",
    won ? "<h2>✦ " + Math.max(0, game.hp) + " / 8 ✦</h2>" : "",
    [
      [
        won && game.n < 9 ? "下一境" : "重新挑战",
        () => load(won && game.n < 9 ? game.n + 1 : game.n),
      ],
      ["十境地图", levels],
    ],
  );
}
function point(ev) {
  let r = overlay.getBoundingClientRect();
  return stage.pick(
    (ev.clientX - r.left) / r.width,
    (ev.clientY - r.top) / r.height,
  );
}
const nearest = (p, items, r) =>
  items
    .filter((o) => distance(p, o.p) < r)
    .sort((a, b) => distance(p, a.p) - distance(p, b.p))[0];
function touch(e, i) {
  if (paused || drag) return;
  let p = point(e),
    obj =
      i == null && p ? nearest(p, [...game.towers, ...game.rocks], 1.06) : null;
  if (!obj && i == null && selection === -1) return;
  if (selection !== -1 && i == null) obj = null;
  drag = {
    id: e.pointerId,
    obj,
    i: i ?? (obj ? obj.type : selection),
    x: e.clientX,
    y: e.clientY,
    p,
    icon: i != null,
    moved: false,
  };
  if (i != null) select(i);
  e.currentTarget.setPointerCapture(e.pointerId);
}
icons.slice(0, 6).forEach((icon, i) => {
  let b = document.createElement("button");
  b.style.setProperty("--hue", hues[i]);
  b.innerHTML = icon + "<small>" + price[i] + "</small>";
  b.ariaLabel = names[i];
  b.onpointerdown = (e) => touch(e, i);
  $("nav").append(b);
});
$("#world").onpointerdown = (e) => touch(e);
window.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.p = point(e);
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) drag.moved = true;
};
window.onpointercancel = () => {
  drag = null;
  select(-1);
};
window.onpointerup = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  let { obj, i, icon, moved } = drag,
    p = point(e);
  drag = null;
  if (icon && !moved) {
    tip(names[i] + " · 点选位置或拖动放置");
    return;
  }
  select(-1);
  if (!p) return;
  if (obj && !moved) {
    if (obj.rock && obj.anchor) {
      game.join(obj, null);
      tip("已解链");
      return;
    }
    if (obj.rock) {
      tip("向敌人划动发射 · 拖至塔上系链");
      return;
    }
    menu(obj.mods.map((k) => names[k]).join(" · ") + " 星塔", "", [
      [
        "回收  +" + obj.mods.length * 2,
        () => {
          game.cash += obj.mods.length * 2;
          for (let r of game.rocks) if (r.anchor === obj) game.join(r, null);
          game.space.remove(obj.body);
          game.towers.splice(game.towers.indexOf(obj), 1);
          resume();
        },
      ],
      ["取消", resume],
    ]);
    return;
  }
  let tower = nearest(p, game.towers, 1.05);
  if (obj?.rock) {
    if (tower) {
      game.join(obj, tower);
      tip("系链 · " + names[tower.type]);
    } else {
      let s = clamp(distance(obj.p, p) * 4, 8, 23) / (distance(obj.p, p) || 1);
      obj.body.wakeUp();
      obj.body.velocity.set((p.x - obj.p.x) * s, 1, (p.z - obj.p.z) * s);
      if (game.state === "ready") $("#go").click();
    }
    chime(185);
    return;
  }
  if (!obj && game.cash < price[i]) return tip("晶石不足");
  if (!obj && tower && i < 5) {
    if (tower.mods.length > 1 || i === tower.type)
      return tip("可拼装两种不同元素");
    tower.mods.push(i);
    tower.keys = [{}, {}];
    tip(names[tower.type] + " + " + names[i] + " · 双芯");
  } else {
    if (
      Math.abs(p.x) > 4.25 ||
      p.z > game.goal.z + 0.24 ||
      p.z < -game.depth * 0.34 ||
      distance(p, game.goal) < 1.6 ||
      (tower && tower !== obj) ||
      nearest(p, game.rocks, 1.15) ||
      nearest(p, game.crags, 1.47)
    )
      return tip("此处无法建造");
    if (obj) {
      obj.p.set(p.x, p.y + 0.57, p.z);
      obj.body.aabbNeedsUpdate = true;
    } else game.place(i, p.x, p.z);
  }
  if (!obj) game.cash -= price[i];
  if (!tower) $("#tip").style.opacity = 0;
  effect("burst", p, i);
  chime(880, 0.45);
};
let H;
function screen(p, y = p.y) {
  let [u, v] = stage.project(p.x, y, p.z);
  return [u * 390, v * H];
}
function line(x, y, a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a, b);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function ring(x, y, r, color, w = 1, aspect = 0.84, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * aspect, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
function spark(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.22, y - r * 0.22);
  ctx.lineTo(x + r * 0.68, y);
  ctx.lineTo(x + r * 0.2, y + r * 0.2);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.2, y + r * 0.2);
  ctx.lineTo(x - r * 0.68, y);
  ctx.lineTo(x - r * 0.22, y - r * 0.22);
  ctx.fill();
}
function create(o) {
  let g = new T.Group(),
    body = o.enemy
      ? actor(o.kind)
      : o.crag
        ? crag(game.n)
        : o.rock
          ? stone()
          : pedestal(o.heart ? 3 : o.type, o.heart);
  g.body = body;
  g.shadow = haze("#211330", o.heart ? 4 : o.enemy ? 2 : 2.85, 0.84, true);
  g.add(body, g.shadow);
  g.growth = 0.06;
  objects.set(o, g);
  scene.add(g);
  return g;
}
function draw(dt) {
  if (paused) return;
  if (
    overlay.width !== $("#world").width ||
    overlay.height !== $("#world").height
  ) {
    overlay.width = $("#world").width;
    overlay.height = $("#world").height;
    H = (390 * overlay.height) / overlay.width;
  }
  ctx.setTransform(overlay.width / 390, 0, 0, overlay.width / 390, 0, 0);
  ctx.clearRect(0, 0, 390, H);
  if (meadow.clock) meadow.clock.value = t;
  t += dt;
  zoom = ease(zoom, 1, 4, dt);
  shake *= Math.exp(-10 * dt);
  stage.camera.zoom = zoom;
  stage.camera.position.x =
    shake * Math.sin(t * 104) + Math.sin(t * 0.47) * 0.042;
  stage.camera.updateProjectionMatrix();
  stage.camera.updateMatrixWorld();
  let group = [
    heart,
    ...game.towers,
    ...game.enemies,
    ...game.rocks,
    ...game.crags,
  ];
  for (let [o, g] of objects)
    if (!group.includes(o)) {
      dispose(g);
      objects.delete(o);
    }
  for (let o of group) {
    let g = objects.get(o) || create(o),
      p = o.p,
      ground = game.h(p.x, p.z);
    g.growth = ease(g.growth, 1, 12, dt);
    g.scale.setScalar(g.growth);
    if (o.enemy || o.rock || !g.entered) g.position.set(p.x, ground, p.z);
    else
      g.position.lerp(new T.Vector3(p.x, ground, p.z), 1 - Math.exp(-dt * 18));
    g.entered = true;
    g.shadow.position.y = 0.14;
    let [x, y] = screen(g.position);
    if (o.crag) continue;
    if (o.enemy) {
      g.body.position.y =
        p.y -
        ground -
        o.body.radius +
        (o.flying ? 0.12 * Math.sin(t * 4 + o.id) : 0);
      g.body.animate(dt * rate, o, t);
      let [a, b] = screen(p, p.y + 2.44 * o.size);
      if (!o.dead && o.hp === o.max && o.flying) {
        spark(a, b, 6, "#d7faff");
      }
      if (!o.dead && o.hp < o.max) {
        let w = o.boss ? 46 : 28;
        line(a - w / 2 - 1, b, a + w / 2 + 1, b, "#301631df", 5);
        line(
          a - w / 2,
          b,
          a - w / 2 + (w * o.hp) / o.max,
          b,
          o.freeze > 0 ? "#a8faff" : "#ff5a68",
          3,
        );
        let i = 0;
        for (let k of o.aura.keys())
          spark(a - w / 2 + 7 * i++, b - 7, 5, hues[k]);
        if (o.freeze > 0) ring(x, y - 18, 23, "#cdffff", 1.6, 1.1, "#6cedff80");
      }
    } else if (o.rock) {
      g.body.position.y = p.y - ground;
      g.body.quaternion.copy(o.body.quaternion);
      g.body.material.emissive
        .set(o.anchor ? hues[o.charge] : "#000")
        .multiplyScalar(0.48);
      if (!o.anchor && game.state === "ready") {
        let v = y - 12;
        ring(x, v, 10, "#f7cd77", 1.25);
        spark(x, v, 9, "#ffdf83");
        for (let k = 0; k < 4; k++) {
          let a = t + (k * Math.PI) / 2;
          spark(x + 14 * Math.cos(a), v + 12 * Math.sin(a), 3, "#fff0a5");
        }
      }
      if (o.anchor) line(x, y - 10, ...screen(o.anchor.p), "#ffe196", 2.2);
    } else {
      g.body.tick(t + p.x);
      let [a, b] = screen(g.position, g.position.y + (o.heart ? 1.98 : 1.34)),
        c = hues[o.heart ? 3 : o.type];
      ctx.save();
      ctx.shadowColor = c;
      ctx.shadowBlur = 14;
      ring(x, y, o.heart ? 43 : 25, c + "cc", 1.6);
      ring(x, y, o.heart ? 47 : 28, "#fff4bfa8", 0.8);
      for (let k = 0; k < 6; k++) {
        let r = o.heart ? 44 : 26,
          u = t * 0.68 + (k * Math.PI) / 3;
        spark(x + r * Math.sin(u), y + r * 0.84 * Math.cos(u), 3.8, "#fffacf");
      }
      spark(a, b, 8 + 3 * Math.sin(t * 3), "#fff");
      if (o.mods?.length === 2) {
        let h = hues[o.mods[1]],
          u = t * 2;
        ring(a + 19 * Math.cos(u), b + 9 * Math.sin(u), 8, "#fff", 1, 1, h);
      }
      ctx.restore();
      if (o.heart) {
        let by = y + 35;
        line(x - 37, by, x + 37, by, "#162436", 9);
        for (let i = 0; i < game.hp; i++)
          line(x - 35 + i * 9, by, x - 27 + i * 9, by, "#56ffdf", 5);
      }
    }
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let shot of game.shots) {
    if (shot.life < 0) continue;
    let [x, y] = screen(shot.tower.p, shot.tower.p.y + 0.8),
      [u, v] = screen(shot.target.p),
      s = shot.life / 0.27,
      c = hues[shot.type];
    for (let i = 0; i < 10; i++) {
      let f = Math.max(0, s - i * 0.026);
      let a = x + (u - x) * f,
        b = y + (v - y) * f - 29 * Math.sin(f * Math.PI);
      ring(a, b, 4 - i * 0.36, c + "40", 1, 1, c + "70");
      if (!i) spark(a, b, 12, "white");
    }
  }
  ctx.restore();
  fxs = fxs.filter((f) => {
    let a = (f.age += dt * rate);
    if (a > 0.84) return false;
    let [x, y] = screen(f),
      c = hues[f.type];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - a / 0.84);
    if (f.end) {
      let [u, v] = screen(f.end);
      for (let i = 1; i <= 6; i++) {
        let px =
            i === 6 ? u : x + (u - x) / (7 - i) + Math.sin(i * 34 + a * 10) * 7,
          py = i === 6 ? v : y + (v - y) / (7 - i);
        line(x, y, px, py, "#b551ff", 4);
        line(x, y, px, py, "#fff", 1.6);
        x = px;
        y = py;
      }
    }
    let big = !["burst", "arc", "wave", "breach"].includes(f.label);
    ring(x, y, (big ? 78 : 28) * Math.sqrt(a), c, 2);
    for (let j = 0; j < 11; j++) {
      let u = j * 2.4,
        r = Math.sqrt(a) * (big ? 78 : 32) * (1 + (j % 3) * 0.18);
      spark(
        x + r * Math.cos(u),
        y + r * Math.sin(u) + a * a * 30,
        (1 - a) * 7,
        j % 2 ? c : "#fff",
      );
    }
    if (big) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.85);
      ctx.globalCompositeOperation = "lighter";
      let ice = ["碎冰", "冻结", "超导"].includes(f.label);
      let radius = 12 + 54 * Math.pow(a, 0.58);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(radius * 0.47, 0);
        if (ice) {
          ctx.lineTo(radius, -5);
          ctx.lineTo(radius * 1.25, 0);
          ctx.lineTo(radius, 5);
        } else {
          ctx.quadraticCurveTo(
            radius * 1.27,
            -10,
            radius * 0.6,
            -radius * 0.72,
          );
          ctx.quadraticCurveTo(radius, -6, radius * 0.47, 0);
        }
        ctx.closePath();
        ctx.fillStyle = ice ? "#6deaff80" : c + "88";
        ctx.fill();
        ctx.strokeStyle = "#ffffffaa";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
      ctx.textAlign = "center";
      ctx.font = "bold 17px system-ui";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#231733bb";
      ctx.fillStyle = "white";
      ctx.strokeText(f.label, x, y - 26 - a * 46);
      ctx.fillText(f.label, x, y - 26 - a * 46);
    }
    ctx.restore();
    return true;
  });
  for (let i = 0; i < 58; i++) {
    let x = (i * 171.42 + Math.sin(i + t * 0.75) * 27 + 390) % 390,
      y = (i * 223.54 + t * (10 + (i % 14))) % H;
    ctx.globalAlpha = 0.65 + 0.32 * Math.sin(t * 2 + i);
    if (i % 3 === 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + t);
      ctx.fillStyle = [
        "#ffc3dd",
        "#ff9653",
        "#fff",
        "#fff",
        "#ff8521",
        "#95ffe8",
        "#ffef97",
        "#fb6637",
        "#a4eaff",
        "#eabeff",
      ][game.n];
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else spark(x, y, 2 + (i % 4), "#ffffde");
  }
  ctx.globalAlpha = 1;
  if (drag?.p) {
    let [x, y] = screen(drag.p);
    if (drag.obj?.rock) {
      let [a, b] = screen(drag.obj.p);
      for (let i = 0; i < 14; i++) {
        let u = (t + i / 14) % 1;
        ring(a + (x - a) * u, b + (y - b) * u, 2, "#fff", 1, 1, "#ffda72");
      }
    } else ring(x, y, 154, "#fff", 1, 0.84, hues[drag.i] + "29");
    ring(x, y, 22, "#fff", 2, 0.84, hues[drag.i] + "a0");
  }
  let money = String(Math.floor(game.cash));
  if ($("#balance b").textContent !== money)
    $("#balance b").textContent = money;
  let wave = "✦  " + game.wave + " / 3";
  if ($("#wave").textContent !== wave) $("#wave").textContent = wave;
}
load(clamp(parseInt(location.hash.slice(1)) || 1, 1, 10) - 1);
stage.run((dt) => {
  if (paused) return;
  for (let j = 0; j < rate; j++) game.step(dt);
  if (["won", "lost"].includes(game.state)) finish();
}, draw);
