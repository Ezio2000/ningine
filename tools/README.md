# Tools & Editors · 工具

不属于任何一层、可以用任何一层的东西。

| 目录 | 工具 | 说明 |
| --- | --- | --- |
| `build/` | `build.mjs` | **构建**：把一个游戏连同框架、素材库、引擎、three 打成 `dist/index.html` + `dist/game.js`；`--preview` 另外打包素材预览；`--dev` 未压缩带 sourcemap；`--watch` 监听。引用了不存在的导出会直接报错 |
| | `layers.mjs` | **分层检查**：游戏 → 框架 / 素材库 → 引擎 → three，出现反向或越级的 import 就失败。构建前自动执行 |
| `test/` | `regress.cjs` | **回归测试**：bot 无渲染地打完每一关，把结局和状态指纹与 `golden.json` 对比。重构后应逐位一致；改了规则或数值，哪一关变了一目了然 |
| | `evolve.mjs` | **元素演化规则测试**。纯 Node 运行，逐对检查元素的转化与总量，验证来源声明、接收门槛、接触扣减、反应产物、分摊、淬和传导 |
| | `matter.mjs` | **表现守则测试**：粒子图集里没有单纯的光（glow / ring / rune / flare / shock / hex），特效库里没有这样的配方，引擎、素材库、游戏里也没有任何一处去要它。纯 node 运行 |
| | `evolve.cjs` | **游戏演化测试**。覆盖投珠、质变、承重、火势蔓延、结冰、天气、机关和敌人。检查初始元素只发一次、接触与扩散会扣减、浸水取决于底部高度、相同剂量效果一致，以及两次战斗与指令回放的指纹一致性 |
| | `assets.cjs` | **素材测试**：在素材预览里把目录中的每个素材展示一遍，任何一个生成或绘制时报错就失败；可按分类存截图 |
| | `shots.cjs` `shot.cjs` | **脚本化试玩与截图**：无头 Chromium 以手机竖屏尺寸（390×844）驱动游戏——真实触控（拖卡建造、弹射、双指手势）、连续截帧 |
| `debug/` | `sim.js` | **调试助手**（注入页面或贴进控制台）：`ff(sec)` 无渲染快进、`put()` 放构件、`orb()` 往地上投元素珠、`vessel()` 看一件构件里外各有多少元素和它淬了什么、`ground()` 看地上每一块带着什么、`info()` 看状态、`cam()` 摆镜头、`autoplay()` 自己花钱布防并打完整关的 bot、`probe()` 可建造位置审计 |
| `perf/` | `probes.js` | **性能分析**：`perf()` 各子系统每帧毫秒数、`gpu()` 同步等待光栅化的整帧耗时、`census()` / `heavy()` 按三角面排序的网格清单、`ablate()` 逐项关闭功能测耗时 |
| `preview/` | `main.js` | **素材预览**：浏览素材库目录——模型上转台、贴图与图标看原图、特效循环播放、音效音乐试听、主题套到光照和天空上。只用引擎和素材库，不依赖任何游戏 |

架构图里的**场景编辑**还没有做。

## 用法

```bash
node tools/build/build.mjs                 # 打包《霁野》
node tools/build/build.mjs --preview       # 同时打包素材预览 → dist/preview/
node tools/build/layers.mjs                # 只做分层检查

node tools/test/regress.cjs                # 对比 golden.json，有差异则退出码 1
node tools/test/regress.cjs --levels 1,4   # 只跑指定关卡
node tools/test/regress.cjs --update       # 有意改了战局之后，重写 golden.json
node tools/test/evolve.mjs                 # 元素演化规则（不需要浏览器）
node tools/test/matter.mjs                 # 表现守则：没有光圈（不需要浏览器）
node tools/test/evolve.cjs                 # 《霁野》里的元素演化
node tools/test/assets.cjs [截图目录]       # 需要先 --preview 构建

node tools/test/shots.cjs steps.json 1 "?level=4&fast"
```

测试工具需要 `playwright`（及其 Chromium）。

## 关于指纹

`regress.cjs` 用的是游戏回放同一套状态指纹（`games/jiye/src/replay.js`）：随机数状态、时间、灵力、灯火，每个敌人、构件、种子的位置和血量，以及每件构件和每块地面带着的元素量的**浮点位**。
同一浏览器里同一份代码按同样的步长推进，结果逐位相同，所以它能发现任何对战局的无意改动；
代价是 `golden.json` 属于生成它的那个浏览器版本（记在文件的 `browser` 字段里），换了版本先 `--update`。

`steps.json` 的每一步可以有：`eval`（在页面里执行）、`tap` / `tapAt`、`drag` / `dragAt`、`twist`（双指）、`down` / `move` / `up`、`seq`（快进并连续截帧）、`wait`、`out`（截图路径）。
