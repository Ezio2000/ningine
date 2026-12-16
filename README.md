# ningine · 霁野

两个相互独立的包：

| 包 | 说明 |
| --- | --- |
| [`packages/ningine`](packages/ningine) | 自研 3D 游戏引擎（渲染后端为 three.js）：风格化渲染、程序化世界、SDF 建模与骨骼动画、自研刚体物理、自由寻路、合成音频。 |
| [`packages/game`](packages/game) | 《霁野》——用 ningine 制作的元素反应 × 刚体物理塔防，十一个差异巨大的关卡（含一个室内关），竖屏全触屏。 |

## 运行

```bash
npm install
node tools/build.mjs          # 产出 dist/index.html + dist/game.js（--dev 为未压缩 + sourcemap）
npx serve dist                # 或任意静态服务器
```

## 自测工具

`tools/shots.cjs` 用无头 Chromium 以手机竖屏尺寸（390×844）驱动游戏：真实触控（拖卡建造、弹射）、
无渲染快进（`ff(sec)`）、连续截帧（`seq`）、以及一个会自己花钱布防并打完整关的 bot（`autoplay()`），
用来反复截图检查画面、动作流畅度与数值平衡。

```bash
node tools/shots.cjs steps.json 1 "?level=4&fast"
```

`tools/sim.js` 里还有一组性能探针：`perf()`（各子系统每帧毫秒数）、`gpu()`（同步等待光栅化的整帧耗时）、
`heavy()`（按三角面排序的网格清单）、`ablate()`（逐项关闭功能测耗时）。
