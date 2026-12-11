# ningine

3D 塔防游戏的项目骨架。核心想法是塞尔达式的涌现：少量通用规律（热、火、电、水）互相叠加，产生没被专门写过的现象。

目前只有骨架：分层、物理封装、部位点的数据结构、规律和事件的接口、一个调试场景。**还没有任何规律、塔、敌人、UI。**

## 运行

需要 Node（开发时用的是 22）和 npm。确定性测试还需要 [Bun](https://bun.sh)。

```bash
npm install
```

```bash
npm run dev
```

然后打开 http://localhost:8000/ 。能看到一个围起来的场地，里面有盒子、球和一根“火炬”（长条）。点击任何一个物体，它会被推一把。改代码后刷新页面即可。

页面左上角会显示确定性校验的结果：页面画出头几帧之后，会用一个独立的模拟跑一遍和 `npm run test:determinism` 完全相同的 600 步，把哈希显示出来，并和基准值比较。

```
确定性校验 600 步
哈希 c808c7b0  ✓ 与基准一致
rapier 0.21.0
```

不一致时会显示 ✗、基准值，以及每 100 步的中间哈希（用来看是从哪一段开始出现差异的）。

相机是固定的斜俯视角度。屏幕比较窄（比如手机竖屏）时相机会自动拉远，保证横屏和竖屏都能看全场地。

**在手机上核对**：手机和电脑连同一个局域网，`npm run dev` 启动时会打印一行 `Network: http://<电脑的局域网地址>:8000/`，用手机浏览器打开这个地址，看左上角的哈希是不是和上面一样。

只构建不启动服务器：

```bash
npm run build
```

产物在 `dist/web/`（`index.html`、`main.js`、`rapier_wasm3d_bg.wasm`），可以放到任何静态服务器上。

## 测试

```bash
npm test
```

依次跑四项，任何一项失败都会以非零状态退出：

| 命令 | 检查什么 |
|---|---|
| `npm run typecheck` | 类型检查。data 和 sim 会额外用不含浏览器类型的配置检查一遍，用了 `window`、`document` 之类会直接报错 |
| `npm run check:layers` | 分层检查：没有违规 import；data 和 sim 里没有不确定的 API（见下文“确定性”） |
| `npm run test:sim` | sim 的行为测试：活跃列表、规律、事件、输入命令、射线查询。测试内容在 `src/app/simTest.ts` |
| `npm run test:determinism` | 确定性测试：调试场景跑 600 步，分别在 Node 和 Bun 上输出位置和旋转的哈希，要求两边完全一致，并且等于记录的基准值 |

确定性测试通过时的输出：

```
--- node v22.23.5 ---
rapier 0.21.0  objects 18  steps 600
step 100  …
…
final     c808c7b0

--- bun 1.4.4 ---
（同上）

通过：node 和 bun 输出一致，且与基准值相同（hash c808c7b0）
```

基准值记录在 `src/app/determinism.ts` 的 `GOLDEN` 里，测试脚本和调试页面用的是同一个。升级 Rapier、改调试场景、改模拟节拍或步进顺序都会让它变化；确认变化是有意的之后，把 `GOLDEN` 改成输出里的新值。

## 分层

五层，加一个只负责接线的装配目录。**下层不 import 上层。**

```
platform → data → sim → game → view → app（装配）
 最下层                                  最上层
```

| 目录 | 职责 | 可以 import |
|---|---|---|
| `src/platform/` | 平台适配：画布、加载 wasm、帧回调、真实时间、输入。`types.ts` 是接口，每个平台一个子目录 | 只有 platform |
| `src/data/` | 只有数据和描述数据的类型：材料表、场景描述 | 只有 data |
| `src/sim/` | 模拟：物理、部位点、活跃列表、事件、规律接口、输入命令。纯 TypeScript，不知道渲染和平台的存在 | sim、data；Rapier 只在 `physics.ts` |
| `src/game/` | 玩法（塔、敌人、关卡）。现在是空的 | platform、data、sim、game |
| `src/view/` | 渲染和点选。**只读 sim**：对 sim 只能 `import type`，拿到的是只读接口 `SimView` | 以上各层、view、`ogl` |
| `src/app/` | 装配：把平台、sim、view 接起来，跑主循环。不放逻辑。每个平台一个几行的入口文件 | 全部 |

这些规则由 `scripts/check-layers.mjs` 自动检查。

几个容易疑惑的地方：

- **sim 不依赖平台，但 wasm 要靠平台加载。** 做法是注入：`app/run.ts` 把平台的 `instantiateWasm` 包成函数传给 sim 的 `initPhysics()`。
- **view 只读 sim，那点击怎么推物体？** view 只算出“点中了哪个物体、在哪、视线方向”，通过 `onPick` 回调交出去；`app/run.ts` 把它写成一条输入命令放进 sim 的命令队列，sim 在下一步开头执行。外部影响 sim 的入口只有命令队列，以后做回放只需要记录命令。

## sim 的约定

- **坐标**：3D 连续坐标，Y 向上。没有格子，没有体素。
- **部位点**：物体由若干个部位点组成，状态（热量、燃烧、潮湿、带电）挂在点上，不挂在物体上。例如火炬是一个长条，头上的点是木头，尾上的点是铁。字段定义在 `sim/points.ts`，目前只有字段，没有变化规则。
- **材料属性是占位的**：`data/materials.ts` 里的可燃性、导热等字段待定，后续会重新设计。
- **节拍**：物理每秒 60 步，规律每秒 10 步（每 6 个物理步跑一次）。常量在 `sim/constants.ts`。
- **每个物理步的顺序**（`sim/world.ts` 的 `stepSim`）：执行输入命令 → 物理前进一步 → 刷新变换 → 步数加一 → 如果到了规律步，按注册顺序跑所有规律。
- **活跃列表**：规律步只遍历“状态在变化”的点，不遍历所有点。通过规律上下文写状态、且值确实变了，点就自动加入活跃列表；规律调用 `sleep(point)` 把点移出。遍历顺序固定为点编号升序。
- **规律**：`registerRule(sim, { name, step(ctx) })`。规律通过 `ctx` 只能读到点的材料属性和状态，接口里没有物体的类型、名字或编号，所以规律无法按物体身份写判断。接口在 `sim/rules.ts`。
- **事件**：规律用 `ctx.emit()` 发事件，带物理步数戳；game 和 view 读，装配代码每帧读完后清空。
- **还没有物体移除**：物体和点只能生成。编号按创建顺序分配，不回收。

### 空间查询的规矩（还没实现）

规律以后需要查“某个点附近有哪些点”（比如热量传给邻近的点）。为了不每次都遍历所有点，会用空间分桶来加速。分桶本身等写第一条规律时再实现，但规矩先定在这里，实现时必须全部满足：

1. **坐标仍然是连续的。** 分桶只是用来缩小查找范围的索引。点的位置不会被对齐到桶上，规律也看不到桶的存在。
2. **结果按真实距离过滤。** 桶只用来找出候选点；一个点算不算“在附近”，只看它和查询位置的真实距离是否在半径之内，和它落在哪个桶里无关。
3. **结果按点编号升序返回。** 不能按桶的遍历顺序返回。
4. **改变桶的大小不能改变任何结果。** 桶的大小只影响快慢。

由此推出的实现要求：

- 候选范围必须覆盖查询球碰到的所有桶，不能因为桶的划分漏掉半径内的点。
- 距离判断用同一个算式（比较距离的平方，不需要开方），不能随桶的大小走不同的计算路径。
- 如果以后要限制“最多返回 N 个”，要在按编号排序之后再截断，不能在遍历桶的过程中截断。

**实现分桶时必须同时加这个测试**：用两种不同的桶大小跑同一个场景（带有会用到邻近查询的规律），最终哈希必须相同。这个测试要进 `npm test`。

### 确定性

目标是以后能做回放：同样的输入，在任何设备上结果逐位相同。为此 data 和 sim 里：

- `Math` 只允许 `sqrt`、`abs`、`min`、`max`、`floor`、`fround`、`imul`——这些的结果由规范保证精确。`sin`、`cos`、`pow`、`hypot` 等以及 `**` 运算符不保证各引擎逐位一致，所以禁用。需要旋转时直接写四元数，不从角度换算。
- 不用 `Math.random`、`Date`、`performance`、定时器。
- 遍历顺序固定：物体、点都按编号（创建顺序），活跃点按编号升序，规律按注册顺序，命令按入队顺序。
- 物理用 `@dimforge/rapier3d-deterministic`（Rapier 的跨平台确定性版本）。

前三条由 `npm run check:layers` 检查。检查是基于文本的，发现它误报或漏报时改 `scripts/check-layers.mjs`。

真实时间只出现在 `app/run.ts` 里，用来决定每帧推进几个物理步，不进入 sim。

## 依赖和版本

| 包 | 版本 | 用途 |
|---|---|---|
| `ogl` | 1.0.11 | 渲染 |
| `@dimforge/rapier3d-deterministic` | 0.21.0 | 物理 |
| `typescript` | 7.0.2 | 类型检查（不负责产出代码） |
| `esbuild` | 0.28.2 | 构建和开发服务器 |

`package.json` 里全部是精确版本号，没有 `^` 或 `~`；`.npmrc` 里的 `save-exact=true` 让以后 `npm install <包>` 也这样写。原因：Rapier 版本一变，物理结果就可能变，确定性校验码会对不上。升级 Rapier 要当成一次有意的改动：升级、跑 `npm test`、确认后更新基准值。

### Rapier 的 wasm 是怎么加载的

Rapier 包里的 `rapier_wasm3d.js` 直接 `import` 了 `.wasm` 文件，这只有部分打包器支持，也没法让平台自己决定怎么加载。所以：

1. 构建时，`scripts/build.mjs` 里的 esbuild 插件把 `rapier_wasm3d.js` 的内容替换成 `export * from "./rapier_wasm3d_bg.js";`。
2. 运行时，`sim/physics.ts` 的 `initPhysics(instantiate)` 用 `{ './rapier_wasm3d_bg.js': bg }` 作为 imports 调用平台提供的实例化函数，再把得到的 exports 交给 `bg.__wbg_set_wasm()`。

如果升级后 Rapier 的包结构变了，插件一次都替换不到，构建会直接报错并提示这一点。

## 如何新增平台

以新增一个叫 `foo` 的平台为例。除了下面列的文件，其他层都不用改。

1. **实现平台接口。** 新建 `src/platform/foo/index.ts`，导出一个返回 `Platform`（定义在 `src/platform/types.ts`）的函数。参照 `src/platform/browser/index.ts`，需要提供：
   - `canvas`：能创建 WebGL 上下文的画布
   - `instantiateWasm(file, imports)`：按平台自己的方式读到 wasm 文件并实例化，返回实例的 exports
   - `now()`、`requestFrame()`：真实时间和帧回调
   - `onResize()`、`onPointerDown()`：尺寸变化和按下事件
   - `showDebugText(text)`（可选）：在屏幕角落显示几行调试文字，用来显示确定性校验的哈希，方便在这个平台的真机上核对。不实现也能正常运行，只是不显示调试文字，启动时也不会跑确定性校验
2. **新建入口。** `src/app/foo.ts`，内容就是 `run(createFooPlatform())`，参照 `src/app/browser.ts`。
3. **加构建目标。** 在 `scripts/build.mjs` 里仿照 `webOptions` 加一组配置（入口是 `src/app/foo.ts`），并把 `rapier_wasm3d_bg.wasm` 和该平台需要的静态文件复制到产物目录。

新平台的运行环境必须满足：

- **必须提供全局的 `performance.now()`。** Rapier 的 wasm 在每个物理步里都会通过全局对象调用它（内部计时用）。缺了它，wasm 能实例化、也能创建物体，但第一个物理步就会抛出 `RuntimeError: unreachable`，Rapier 无法运行。`app/run.ts` 在启动时会先检查并给出明确的报错。如果平台没有这个函数，在平台层补一个挂到 `globalThis.performance` 上即可；它的返回值不影响模拟结果（实测让它返回乱数，哈希不变），返回任意数字都行。
- 有 `WebAssembly`。
- 有 WebGL（1 或 2）。

平台层的代码不受确定性规则约束，可以随意使用平台 API；但平台相关的东西不要漏进 sim。
