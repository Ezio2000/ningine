import { T, Sculpt, rig, canvasMap, ease, turn } from "ningine";
export const hues = [
  "#ff5426",
  "#149fff",
  "#ad54ff",
  "#4be8ff",
  "#11d8a0",
  "#ffbd42",
];
const gold = "#ffc356",
  bone = "#fff6df",
  night = "#292148",
  brass = "#a65f33";
const rosette = (m, y, r, len, c, count = 8, high = 0.5) => {
  for (let i = 0; i < count; i++) {
    let a = (i * Math.PI * 2) / count,
      x = Math.sin(a),
      z = Math.cos(a);
    m.sweep(
      [
        [y, 0.01, 0.01, x * r, z * r],
        [
          y + 0.1,
          len * 0.27,
          len * 0.27,
          x * (r + len * 0.22),
          z * (r + len * 0.22),
          gold,
        ],
        [
          y + high * 0.56,
          len * 0.19,
          len * 0.19,
          x * (r + len * 0.8),
          z * (r + len * 0.8),
          c,
        ],
        [y + high, 0.001, 0.001, x * (r + len), z * (r + len), bone],
      ],
      gold,
      7,
    );
  }
};
const soft = canvasMap((c, n) => {
  let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "white");
  g.addColorStop(0.48, "#ffffff80");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
});
export function haze(color, size, opacity = 0.9, shadow = false) {
  let s = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: soft,
      opacity,
      depthWrite: false,
      blending: shadow ? T.NormalBlending : T.AdditiveBlending,
    }),
  );
  s.scale.set(size, shadow ? size * 0.72 : size, 1);
  return s;
}
export function pedestal(type, heart = false) {
  let root = new T.Group(),
    stone = new Sculpt(),
    c = hues[type],
    gem = new Sculpt();
  stone.sweep(
    [
      [0, 0.02],
      [0.015, 0.59],
      [0.09, 0.7],
      [0.17, 0.68, 0.68, 0, 0, gold],
      [0.2, 0.53, 0.53, 0, 0, bone],
      [0.28, 0.49],
      [0.36, 0.41, 0.41, 0, 0, gold],
      [0.45, 0.32],
      [0.58, 0.38, 0.38, 0, 0, bone],
      [0.61, 0.001],
    ],
    night,
    12,
  );
  rosette(stone, 0.12, 0.39, 0.44, bone, 8, 0.42);
  rosette(stone, 0.35, 0.19, 0.43, c, 6, 0.74);
  if (heart) rosette(stone, 0.14, 0.51, 0.56, "#8affff", 10, 0.8);
  root.add(stone.mesh({ metalness: 0.25 }));
  gem.sweep(
    [
      [-0.75, 0.001],
      [-0.22, 0.41, 0.41, 0, 0, c],
      [0.22, 0.46, 0.46, 0, 0, c],
      [0.78, 0.001, 0.001, 0, 0, "white"],
    ],
    night,
    6,
  );
  let crystal = gem.mesh({
    flatShading: true,
    emissive: c,
    emissiveIntensity: 0.38,
  });
  let glow = haze(c, 2.35);
  let orbit = new T.Group();
  for (let i = 0; i < (heart ? 6 : 3); i++) {
    let f = new Sculpt()
      .sweep(
        [
          [-0.51, 0.008],
          [-0.07, 0.085],
          [0.03, 0.11, 0.1, 0, 0, bone],
          [0.53, 0.003],
        ],
        gold,
        5,
      )
      .mesh({ flatShading: true });
    let a = (i * Math.PI * 2) / (heart ? 6 : 3);
    f.position.set(0.64 * Math.sin(a), 0, 0.64 * Math.cos(a));
    f.rotation.z = 0.4;
    orbit.add(f);
  }
  root.add(crystal, orbit, glow);
  if (heart) root.scale.setScalar(1.38);
  root.tick = (t) => {
    crystal.rotation.y = t;
    glow.position.y = crystal.position.y = 1.34 + Math.sin(t * 2) * 0.09;
    orbit.position.y = 1.15 + Math.cos(t * 2) * 0.1;
    orbit.rotation.y = -t * 0.9;
  };
  return root;
}
const shapes = new Map();
function familiar(kind) {
  let m = new Sculpt(),
    coat = ["#4a306b", "#117990", "#ad2948", "#241e54"][kind],
    tip = ["#ff4579", "#5bfbff", "#ffd16d", "#ee8cff"][kind];
  let pivots = [
    [-1, 0, 0.49, 0],
    [0, 0, 0.3, 0],
    [1, 0, 0.28, 0.12],
  ];
  m.sweep(
    [
      [0.22, 0.02],
      [0.31, 0.34, 0.39],
      [0.58, 0.42, 0.5, 0, -0.08, coat, 1, 0.55],
      [0.83, 0.36, 0.34, 0, 0, coat, 1],
      [0.95, 0.01, 0.02, 0, 0, tip, 1],
    ],
    coat,
  );
  m.sweep(
    [
      [0.73, 0.01, 0.01, 0, 0.18],
      [0.78, 0.43, 0.37, 0, 0.18],
      [0.97, 0.6, 0.49, 0, 0.15],
      [1.24, 0.61, 0.5, 0, 0.11],
      [1.46, 0.47, 0.39, 0, 0.1],
      [1.6, 0.02, 0.01, 0, 0.09],
    ],
    coat,
    22,
    2,
  );
  // Porcelain mask, inset eyes, glints and gold brows.
  m.sweep(
    [
      [0.81, 0.01, 0.01, 0, 0.61],
      [0.92, 0.33, 0.14, 0, 0.57],
      [1.18, 0.52, 0.19, 0, 0.49],
      [1.39, 0.35, 0.11, 0, 0.44],
      [1.49, 0.01, 0.01, 0, 0.45],
    ],
    bone,
    18,
    2,
  );
  m.sweep(
    [
      [0.92, 0.01, 0.01, 0, 0.72],
      [0.99, 0.065, 0.038, 0, 0.72],
      [1, 0.01, 0.01, 0, 0.72],
    ],
    night,
    8,
    2,
  );
  m.sweep(
    [
      [1.24, 0.001, 0.01, 0, 0.68],
      [1.36, 0.085, 0.038, 0, 0.6],
      [1.49, 0.003, 0.01, 0, 0.47],
    ],
    tip,
    6,
    2,
  );
  for (let s of [-1, 1]) {
    let x = s * 0.24;
    m.sweep(
      [
        [1.015, 0.01, 0.01, x, 0.673],
        [1.065, 0.091, 0.045, x, 0.665, tip],
        [1.19, 0.103, 0.05, x, 0.653],
        [1.27, 0.003, 0.01, x * 1.6, 0.61],
      ],
      night,
      12,
      2,
    );
    m.sweep(
      [
        [1.13, 0.004, 0.01, x, 0.7],
        [1.18, 0.035, 0.02, x, 0.7],
        [1.21, 0.004, 0.01, x, 0.7],
      ],
      "#fff",
      8,
      2,
    );
    let j = pivots.push([2, 0.35 * s, 0.31, 0]) - 1;
    let h = kind === 1 ? 1.78 : 2.13;
    m.sweep(
      [
        [1.24, 0.09, 0.1, s * 0.33, 0.1],
        [1.47, 0.226, 0.169, s * 0.44, 0.08, coat, j, 0.4],
        [1.69, 0.162, 0.13, s * 0.55, 0.028, tip, j],
        [h, 0.004, 0.005, s * 0.66, -0.12, bone, j],
      ],
      coat,
      12,
      2,
    );
    m.sweep(
      [
        [1.4, 0.03, 0.01, s * 0.43, 0.25],
        [1.56, 0.106, 0.04, s * 0.47, 0.24],
        [h - 0.12, 0.005, 0.005, s * 0.63, 0.003],
      ],
      tip,
      8,
      j,
    );
    for (let k of [-1, 1]) {
      let limb = pivots.push([0, s * 0.245, 0.07, k * 0.27]) - 1;
      let paw = pivots.push([limb, 0, -0.3, 0]) - 1;
      m.sweep(
        [
          [0.01, 0.04, 0.03, x, k * 0.28 + 0.06, bone, paw],
          [0.1, 0.17, 0.21, x, k * 0.28 + 0.06, bone, paw],
          [0.22, 0.132, 0.15, x, k * 0.28, gold, paw, 0.5],
          [0.39, 0.18, 0.16, x, k * 0.29],
          [0.59, 0.12, 0.12, x, k * 0.26],
        ],
        coat,
        10,
        limb,
      );
    }
    let wing = pivots.push([1, s * 0.34, 0, -0.12]) - 1;
    for (let i = 0; i < 3; i++) {
      let w = kind === 1 ? 1.32 : 0.62;
      m.sweep(
        [
          [0.63, 0.02, 0.04, 0.31 * s, -0.15],
          [0.83, 0.19, 0.12, 0.47 * s, -0.25],
          [1 + i * 0.07, 0.1, 0.09, w * 0.73 * s, -0.54 + i * 0.16, tip],
          [
            1.13 + i * 0.15,
            0.01,
            0.01,
            (w - i * 0.09) * s,
            -0.9 + i * 0.29,
            bone,
          ],
        ],
        tip,
        8,
        wing,
      );
    }
  }
  let tail = pivots.push([0, 0, 0, -0.34]) - 1;
  m.sweep(
    [
      [0.42, 0.05, 0.08, 0, -0.31],
      [0.67, 0.23, 0.26, 0, -0.69],
      [1, 0.3, 0.28, 0, -0.95, tip],
      [1.43, 0.01, 0.01, 0.19, -1.18, bone],
    ],
    coat,
    12,
    tail,
  );
  return [m.geometry(), pivots];
}
export function actor(kind) {
  if (!shapes.has(kind)) shapes.set(kind, familiar(kind));
  let [geo, pivots] = shapes.get(kind);
  let { mesh, bones: b } = rig(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true }),
    pivots,
  );
  let root = new T.Group();
  root.add(mesh);
  let clock = Math.random() * 5,
    stride = 0,
    stagger = 0;
  root.animate = (dt, e, t) => {
    let v = e.body.velocity;
    stride = ease(stride, Math.min(1, Math.hypot(v.x, v.z)), 10, dt);
    let f = e.freeze > 0 ? 0.035 : 1;
    clock += dt * (2.3 + stride * 8) * f;
    let swing = Math.sin(clock) * stride,
      fall = e.fall ** 2;
    stagger = ease(stagger, e.hit, 20, dt);
    root.rotation.y = turn(root.rotation.y, e.angle, 9, dt * f);
    b[0].position.y = 0.49 + Math.abs(swing) * 0.105 - fall * 0.32;
    b[0].rotation.set(-stagger * 0.5 + 0.08 * stride, 0, fall * 1.62);
    b[1].rotation.y = swing * 0.13;
    b[1].scale.y = 1 + Math.sin(clock) * 0.045;
    b[2].rotation.x = -0.67 + 0.065 * Math.sin(clock) - stagger * 0.3;
    for (let s of [0, 1]) {
      let j = 3 + s * 6;
      b[j].rotation.z = (s ? 1 : -1) * (0.08 + 0.16 * Math.sin(clock + 0.3));
      b[j + 5].rotation.z =
        (s ? 1 : -1) * Math.sin(t * 10) * (kind === 1 ? 0.7 : 0.12);
      for (let k of [0, 1]) {
        let a = j + 1 + 2 * k,
          val = swing * (s === k ? 1 : -1);
        b[a].rotation.x = 0.68 * val;
        b[a + 1].rotation.x = -0.55 * Math.max(0, val);
      }
    }
    b.at(-1).rotation.y = Math.sin(clock * 0.83) * 0.45;
    mesh.material.emissive
      .set(e.freeze > 0 ? "#54eaff" : "#ff485b")
      .multiplyScalar(e.freeze > 0 ? 0.7 : stagger);
    mesh.scale.setScalar(e.size * (1 - fall ** 4));
  };
  return root;
}
export function stone() {
  let s = new Sculpt();
  s.sweep(
    [
      [-0.61, 0.02],
      [-0.5, 0.43],
      [-0.18, 0.63],
      [-0.055, 0.62, 0.65, 0, 0, gold],
      [0.04, 0.66],
      [0.41, 0.51],
      [0.59, 0.17, 0.18, 0, 0, brass],
      [0.61, 0.01],
    ],
    "#393953",
    10,
    0,
    0.13,
  );
  return s.mesh({ flatShading: true });
}

// The upper route projects a translucent, gold-edged skyway over the stairs.
export function skyway(h) {
  let group = new T.Group();
  for (let [lo, hi, c, opacity] of [
    [-1, 1, "#78efff", 0.29],
    [-1, -0.95, gold, 0.92],
    [0.95, 1, gold, 0.92],
    [-0.85, -0.83, bone, 0.75],
    [0.83, 0.85, bone, 0.75],
  ]) {
    let p = [],
      idx = [];
    for (let i = 0; i <= 80; i++) {
      let z = -8 + i * 0.2;
      for (let side of [lo, hi]) {
        let x = 1.35 * Math.sin(z * 0.65) + side * 1.14;
        p.push(x, h(x, z) + 0.025 + 2.5 * (1 - (z / 8) ** 2), z);
      }
      let j = i * 2;
      if (j) idx.push(j - 2, j - 1, j, j - 1, j, j + 1);
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setIndex(idx);
    group.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          color: c,
          opacity,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }
  return group;
}
export function foliage(h, n) {
  let m = new Sculpt(),
    seed = 901 + n;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let palette = [
    ["#528e39", "#daf86e", "#fffef2"],
    ["#bc4528", "#ff9b27", "#ffde68"],
    ["#4782bb", "#7ff3ff", "#d7f8ff"],
    ["#208862", "#88ffad", "#dfacff"],
    ["#862046", "#fb5131", "#ff9a3a"],
    ["#264ca2", "#34f5ee", "#e994ff"],
    ["#9b652d", "#fed26e", "#ff873d"],
    ["#982b21", "#ef7923", "#ffffae"],
    ["#2557aa", "#65ece6", "#ff8dd1"],
    ["#77245c", "#ffb820", "#ffff79"],
  ][n];
  for (let i = 0; i < 64; i++) {
    let a = (3.2 + rand() * 1.7) * (i % 2 ? 1 : -1),
      b = rand() * 22 - 11;
    for (let k = 0; k < 6; k++) {
      let x = a + rand() * 0.48 - 0.24,
        z = b + rand() * 0.47,
        y = h(x, z),
        r = rand() * 0.19 + 0.08,
        w = rand() * 0.33 - 0.16;
      m.sweep(
        [
          [y - 0.05, 0.014, 0.01, x, z],
          [y + r * 0.5, 0.042, 0.029, x + w * 0.22, z, palette[1]],
          [y + r, 0.002, 0.001, x + w, z + 0.09, palette[k % 3 === 0 ? 2 : 1]],
        ],
        palette[0],
        3,
      );
      if (k === 2)
        m.sweep(
          [
            [y + r - 0.08, 0.01, 0.01, x + w, z],
            [y + r, 0.092, 0.092, x + w, z, palette[2]],
            [y + r + 0.065, 0.01, 0.01, x + w, z],
          ],
          palette[2],
          5,
        );
    }
  }
  let mesh = m.mesh();
  mesh.material.onBeforeCompile = (s) => {
    s.uniforms.uTime = { value: 0 };
    mesh.clock = s.uniforms.uTime;
    s.vertexShader =
      "uniform float uTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x += uv.y*.06*sin(uTime*2.+position.x+position.z);",
      );
  };
  return mesh;
}
export function crag(n) {
  let m = new Sculpt(),
    color = hues[[0, 0, 3, 3, 0, 2, 5, 0, 1, 2][n]];
  for (let i = 0; i < 7; i++) {
    let a = i * 2.4,
      x = i ? 0.52 * Math.sin(a) : 0,
      z = i ? 0.52 * Math.cos(a) : 0,
      h = i ? 0.9 + Math.sin(i) * 0.34 : 1.92;
    m.sweep(
      [
        [-0.2, 0.21, 0.21, x * 0.7, z * 0.7],
        [h * 0.27, 0.35, 0.32, x, z, night],
        [h * 0.72, 0.25, 0.22, x * 1.35, z * 1.35, color],
        [h, 0.002, 0.002, x * 1.56, z * 1.56, bone],
      ],
      night,
      5,
    );
  }
  return m.mesh({ flatShading: true, metalness: 0.18 });
}
