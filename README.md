# ningine

3D 塔防游戏的地基。核心想法是塞尔达式的涌现：少量通用规律（热、火、电、水）互相叠加，产生没被专门写过的现象。

目前只有地基：分层、物理封装、部位点、规律和事件的接口、命令与回放、空间查询、两个调试场景。**还没有任何规律、塔、敌人、UI。**

## 运行

需要 Node（开发时用的是 22）和 npm；测试还需要 [Bun](https://bun.sh)。

```bash
npm install
```

```bash
npm run dev
```

打开 http://localhost:8000/ ，点击物体会推它一把。右下角切换场景：**调试**（十几个物体）和**压力**（305 个物体、2000 个点，带一个合成负载）。切换会重新加载页面，也可以直接用 `?scene=stress`。

左上角的调试文字：

- **确定性校验**：页面启动后用一个独立的模拟跑一遍基准场景，显示哈希并和基准值比较。任何设备上都应该是 `✓ 与基准一致`；不一致时会列出每 100 步的哈希。
- **性能面板**：当前场景的物体数、活跃点数、每个物理步和每次规律步的耗时（半秒内的平均和最大）。浏览器计时精度有限，看平均值。

在手机上看：手机和电脑连同一个局域网，打开 `npm run dev` 打印的 `Network:` 地址。

`npm run build` 只构建，产物在 `dist/web/`，可以放到任何静态服务器上。

## 测试

```bash
npm test
```

| 命令 | 检查什么 |
|---|---|
| `npm run typecheck` | 类型检查。data 和 sim 额外用不含浏览器类型的配置检查一遍 |
| `npm run check:layers` | 分层没有违规 import；data 和 sim 里没有不确定的 API |
| `npm run test:sim` | sim 的行为测试，内容在 `src/app/simTest.ts` |
| `npm run test:determinism` | 基准场景跑 600 步，Node 和 Bun 的哈希必须相同，并且等于基准值 |

**CI**（`.github/workflows/ci.yml`）每次推送都跑：Linux x64 跑全部测试；Linux arm64 和 macOS arm64 只跑确定性测试。三种机器乘两种运行时，6 种组合的哈希都必须等于基准值。

**基准场景**（`src/app/determinism.ts`）是调试场景加一段固定脚本，覆盖冲量、运行中生成和移除物体、改材料、邻近查询、规律申请移除。哈希覆盖全部模拟状态。基准值是同一个文件里的 `GOLDEN`。

### 测试规模的规矩

测试数量随功能数量线性增长，不能出现两两组合。

- 每条规律只测它自己：用构造的属性值搭最小场景，不针对具体材料，不写规律与规律的组合测试。
- 材料只有一个测试：遍历所有材料，检查格式和数值范围。新增材料不新增测试。场景数据同理。
- 组合效果只由一组数量固定的场景测试和确定性基准场景覆盖。
- 跨平台 CI 只运行确定性测试。
- 和暴力算法对照时，只用小规模数据。
- 更新基准哈希时，必须在报告里说明结果为什么应该改变。

## 分层

五层，加一个只负责接线的装配目录。**下层不 import 上层**，由 `scripts/check-layers.mjs` 检查。

| 目录 | 职责 | 可以 import |
|---|---|---|
| `src/platform/` | 平台适配：画布、加载 wasm、帧回调、真实时间、输入 | 只有 platform |
| `src/data/` | 只有数据和描述数据的类型：材料表、场景 | 只有 data |
| `src/sim/` | 模拟。纯 TypeScript，不知道渲染和平台的存在 | sim、data；Rapier 只在 `physics.ts` |
| `src/game/` | 玩法（塔、敌人、关卡）。现在是空的 | platform、data、sim、game |
| `src/view/` | 渲染和点选。**只读 sim**：对 sim 只能 `import type` | 以上各层、view、`ogl` |
| `src/app/` | 装配和测试入口：把平台、sim、view 接起来。不放玩法 | 全部 |

- sim 不依赖平台，wasm 的加载函数由 `app/run.ts` 注入给 sim。
- view 不改 sim：点击只产生“点中了什么”，由 `app/run.ts` 写成输入命令。
- 真实时间只出现在 `app/run.ts`（决定每帧走几步、给性能面板计时），不进 sim。
- `app/fixtures.ts` 里是测试夹具（两条“假规律”），不是玩法。

## sim 的约定

- **坐标**：3D 连续坐标，Y 向上。没有格子，没有体素。
- **部位点**：物体由若干个部位点组成，状态（热量、燃烧、潮湿、带电、材料）挂在点上。例如火炬的头是木头、尾是铁。
- **材料属性是占位的**：`data/materials.ts` 里的字段待定，后续会重新设计。
- **节拍**：物理每秒 60 步，规律每秒 10 步（每 6 个物理步一次）。
- **每一步的顺序**：执行输入命令 → 物理前进一步 → 到了规律步就按注册顺序跑所有规律 → 统一执行规律申请的移除。
- **活跃列表**：规律步只遍历状态在变化的点。通过规律上下文写入且值确实变了，点就自动激活；规律调用 `sleep(point)` 把它移出。遍历按点编号升序。
- **规律**：`registerRule(sim, { name, step(ctx) })`，接口在 `sim/rules.ts`。规律只能读到点的材料属性和状态，接口里没有物体的类型、名字或编号，所以无法按物体身份写判断。
- **事件**：带步数；装配代码每帧读完后清空。规律用 `ctx.emit()` 发出的事件只带点编号。物体被移除时（命令移除和规律申请的移除都算）sim 发出 `OBJECT_REMOVED` 事件，带物体编号。
- **输入命令**：外部（玩家、game 层）影响 sim 的唯一入口，有冲量、生成、移除三种，在下一个物理步开头执行。
- **生成和移除**：外部走命令。规律产生的后果（例如烧尽）用 `ctx.requestRemoval(point)` 申请，在本规律步结束时按物体编号升序统一移除。物体和点的编号从不回收。
- **改材料**：规律用 `ctx.setMaterial(point, 材料编号)`，例如草烧成焦土。
- **命令日志与回放**：执行过的命令连同步数记在 `sim.commandLog` 里，全程记录，不设上限；头部记着场景名和 Rapier 版本。日志是普通数据，可以 JSON 序列化，存盘格式还没定。`replay()` 从初始状态按日志重跑，每一步的状态都和原始运行逐位相同；头部任何一项和当前不一致就直接报错，一步都不走。

### 空间查询

`ctx.nearby(point, radius, out)` 返回附近的点，内部用分桶加速（`sim/spatial.ts`）。规矩：

1. 坐标是连续的。分桶只是缩小查找范围的索引，规律看不到桶。
2. 结果按真实距离过滤，和点落在哪个桶无关。
3. 结果按点编号升序返回；放不下时先排序再截断。
4. 改变桶的大小不改变任何结果，只影响快慢。有测试用两种桶大小跑基准场景，哈希必须相同。

### 确定性

目标是同样的输入在任何设备上结果逐位相同。为此 data 和 sim 里：

- `Math` 只允许 `sqrt`、`abs`、`min`、`max`、`floor`、`fround`、`imul`；`sin`、`cos`、`pow`、`hypot` 和 `**` 禁用。需要旋转时直接写四元数。
- 不用 `Math.random`、`Date`、`performance`、定时器。
- 遍历顺序固定：物体和点按编号，活跃点按编号升序，规律按注册顺序，命令按入队顺序。
- 物理用 Rapier 的跨平台确定性版本。

前两条由 `npm run check:layers` 检查（基于文本，误报或漏报时改脚本）。

## 依赖

`ogl` 1.0.11（渲染）、`@dimforge/rapier3d-deterministic` 0.21.0（物理）、`typescript` 7.0.2（只做类型检查）、`esbuild` 0.28.2（构建）。

全部锁定精确版本，`.npmrc` 的 `save-exact=true` 让以后安装也如此。Rapier 版本一变物理结果就可能变，升级要当成一次有意的改动：升级、跑测试、说明原因后更新基准值。

**Rapier 的 wasm 加载**：包里的 `rapier_wasm3d.js` 直接 `import` 了 `.wasm`，所以构建时用 esbuild 插件把它替换成 `export * from "./rapier_wasm3d_bg.js";`；运行时 `sim/physics.ts` 用 `{ './rapier_wasm3d_bg.js': bg }` 作为 imports 调用平台的实例化函数，再把 exports 交给 `bg.__wbg_set_wasm()`。包结构变了的话构建会直接报错。

## 如何新增平台

以平台 `foo` 为例，其他层都不用改：

1. **实现接口**：新建 `src/platform/foo/index.ts`，返回 `Platform`（定义在 `src/platform/types.ts`，参照 `browser/index.ts`）：
   - `canvas`：能创建 WebGL 上下文的画布
   - `instantiateWasm(file, imports)`：读到 wasm 文件并实例化
   - `now()`、`requestFrame()`、`onResize()`、`onPointerDown()`
   - `showDebugText(text)`（可选）：显示调试文字。不实现也能运行，只是不显示确定性校验和性能面板
2. **新建入口**：`src/app/foo.ts`，内容是 `run(createFooPlatform())`。
3. **加构建目标**：在 `scripts/build.mjs` 里仿照 `webOptions` 加一组配置，并复制 `rapier_wasm3d_bg.wasm`。

运行环境必须有：

- **全局的 `performance.now()`**。Rapier 在每个物理步里都会调用它（内部计时）。缺了它 wasm 能实例化，但第一个物理步就抛 `RuntimeError: unreachable`。`app/run.ts` 启动时会先检查。没有的话在平台层补一个挂到 `globalThis.performance` 上，返回任意数字都行，不影响模拟结果。
- `WebAssembly` 和 WebGL（1 或 2）。
