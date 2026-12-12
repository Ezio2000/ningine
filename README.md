# Ningine 0.1

用 JSONC 定义部位点、材料、特性和行为的 3D 确定性模拟引擎。修改数据即可组合已有的选择器、条件和效果。添加新的底层操作需要扩展引擎。

## 运行

使用 Node 22 或更高版本、npm。测试还需要 Bun。

```bash
npm ci
npm run dev -- --project demos/elements
```

打开 [播放器](http://localhost:8000/)，切换场景会重新开始模拟。可暂停、重新开始、点击物体施加冲量，在「模拟信息」查看步数、当前状态哈希和耗时。手机与电脑在同一局域网时，可打开终端输出的 Network 地址。

| 场景 | 自动演示 |
| --- | --- |
| [Torches](http://localhost:8000/?scene=Torches) | 第一根火炬头的初始温度为 500。第二根受热变黄、点燃变橙，最后两个木头部位耗尽，留下铁柄和底座。 |
| [Bridge](http://localhost:8000/?scene=Bridge) | 中间的木板烧尽后，两段桥面分别从桥墩上落下。 |
| [Reinforced](http://localhost:8000/?scene=Reinforced) | 增加一条跨过中央木板的逻辑连接，木板消失后桥面仍属同一刚体。 |

试一试把 [火炬场景](demos/elements/scenes/torches.jsonc) 的第二根火炬从 `[0.4, 0, 0]` 移到 `[0.8, 0, 0]`。两根火炬的间距变成 1.2，超过[热辐射半径](demos/elements/modifiers/radiation.jsonc) 0.9。保存后等终端显示编译成功，刷新页面，只有第一根会燃烧。恢复原数据后再跑基准测试。

```bash
npm run validate -- --project demos/elements
npm run build -- --project demos/elements
npm run build:core
```

前三个项目命令（dev、validate、build）省略项目参数时默认加载 demos/elements。网页输出到 dist/web/，可部署到静态 HTTP 服务器。独立核心输出到 dist/core/，包含 ESM 和对应的 Rapier WASM。

## 编写数据项目

创建目录，放入一个或多个 .jsonc 文件。编译器递归读取这些文件，支持注释和尾逗号。每个文件可声明多个分区，同一分区下的定义名必须唯一。名称支持英文字母、数字、下划线和连字符，首字符为字母或下划线。用 `$schema` 指向 [项目 Schema](packages/compiler/schemas/project.json) 可获得编辑器提示。

| 分区 | 用法 |
| --- | --- |
| attributes / tags | 声明标量属性的默认值和可选上下界，以及标签名称。 |
| modifiers | 描述每次规律步的条件、目标和效果。 |
| traits | 组合属性默认值、标签和 Modifier。特性之间不嵌套。 |
| materials | 组合特性、指定特性参数、绑定材料自身的状态和规律。 |
| prefabs | 定义命名部位点、材料、形状和无向连接。部位点也可以带特性。 |
| scenes | 用有序数组放置预制体实例，用 `overrides` 覆盖单个部位的属性。 |
| defaultScene | 可选的首个场景名，省略时按名称排序。 |
| presentation | 材料颜色和有序的条件样式，优先使用首个匹配的样式。 |

看看 [Wood](demos/elements/materials/materials.jsonc) 如何绑定 [Flammable](demos/elements/traits/flammable.jsonc)，再看 [Torch](demos/elements/prefabs/torch.jsonc) 如何组合不同材料。新增一种材料仅需在项目中添加以下数据并在部位点上引用它。

```jsonc
{
  "materials": {
    "DryWood": {
      "traits": { "Flammable": { "IgnitionTemperature": 150 } }
    }
  }
}
```

属性按全局默认值、材料特性及其参数、材料自身、部位特性及其参数、部位自身、实例覆盖的顺序应用。同层特性默认值冲突时，必须在使用者的 attributes 中显式指定值。标签取并集，重复绑定的 Modifier 只执行一次。定义及命名部位按名称排序分配 ID，显式数组保留声明顺序。

### Modifier 语义

- `trigger` 目前支持 `OnTick`。每秒 60 个物理步，每 6 步跑一次规律，每次代表 0.1 秒。
- `requirements` 检查来源点，`targetRequirements` 逐个检查选中的目标点。条件数组默认全部满足，可以嵌套 `all` 和 `any`，支持标签存在性和六种数值比较。
- `target` 可用 `"Self"`、`"Connected"` 或 `{ "type": "Nearby", "radius": 2 }`。附近查询按形状中心的真实距离过滤，包含边界，排除自身，按点编号返回所有结果。直接连接只查一跳。
- `effects` 可用 SetAttribute、AddAttribute、SubtractAttribute、AddTag、RemoveTag 和 RemovePoint。数值可写常量、`{ "self": "Power" }` 或 `{ "target": "Power" }`。指定 `perSecond: true` 会乘以规律步时长。
- 所有 Modifier 读取同一步开始时的状态。按来源点编号、绑定顺序、目标点编号、效果顺序累计写入。设置会覆盖之前的写入，标签以最后一次操作为准。最终数值统一限幅并舍入到 Float32。下次规律步才能观察到变化。
- 新增且绑定行为的点、发生状态变化的点会激活。只作用自身且状态稳定的点休眠。符合来源条件的范围和连接规律保持活跃，确保能响应后续目标变化。
- 使用简化温度模型。传热和燃料消耗速度由内容作者指定，未模拟能量守恒。

## 包与接口

采用 npm Workspaces。包之间使用公开入口，构建工具负责装配。

| 包 | 职责 |
| --- | --- |
| @ningine/core | 无 DOM 的模拟内核、属性列、标签位集、命令、事件和回放。只有 physics.ts 接触 Rapier。 |
| @ningine/compiler | Node 端通过 jsonc-parser 和 Ajv 校验并解析引用，生成可序列化的 CompiledProject。 |
| @ningine/player | 平台适配、固定步长驱动、只读视图、OGL 实例化渲染和点选。运行时只加载编译产物。 |
| @ningine/elements | 独立演示项目，只有包元数据与 JSONC。 |

`compileProject(readProject(directory))` 返回版本、模拟定义、预制体、场景和表现数据。宿主先用 `initPhysics(instantiate)` 注入 WASM 加载器，随后调用 `createSim(project.definitions)` 和 `loadScene(sim, project.scenes[0])`。使用 `stepSim(sim)` 推进一步，通过 `viewOf(sim)` 只读查询。读取事件后调用 `clearEvents(sim)`，结束时用 `destroySim(sim)` 释放 WASM 内存。编译产物在模拟期间按只读数据使用。

- 属性 ID 是 definitions.attributes 的下标，标签 ID 是 definitions.tags 的下标。通过 `view.attribute(point, id)` 和 `view.hasTag(point, id)` 查询。运行中生成物体也会初始化所有属性和标签。
- 连续三维坐标，Y 轴向上。每个物体是一个刚体，每个部位点是一个碰撞形状。盒子参数为半边长，旋转用单位四元数。连接是逻辑关系，不要求形状接触。
- 外部用 enqueueCommand 发送 impulse、spawn 或 remove。每个物理步先按队列顺序执行命令，再执行物理。到达规律步后运行已注册的原生规律和数据 Modifier。原生规律主要供测试夹具使用，立即写入。数据规律延迟提交。
- 同批点按编号排序去重移除，再按物体编号处理消失与拆分。保留最小点编号的一块沿用原物体，其余按最小点编号分配新物体，角速度不变，线速度按新重心换算。点和物体编号不回收。事件顺序为 POINT_REMOVED、OBJECT_REMOVED、OBJECT_SPLIT。
- 命令日志可 JSON 往返。replay 在第一步之前检查场景名、初始状态、模拟定义及执行版本指纹、Rapier 版本。颜色和取景框不参与校验。使用原生规律时需自行按同一顺序注册。旧版日志缺少内容指纹，不能直接回放。
- 构建时 esbuild 用转发模块替换 Rapier 的 WASM 导入，运行平台提供 performance.now 和 WebAssembly。升级 Rapier 时要复核胶水模块与确定性结果。

## 验证

| 命令 | 检查 |
| --- | --- |
| npm test | 类型、包边界、模拟行为、回放、数据编译、演示与网页构建 |
| npm run test:core | 独立构建核心，运行 41 项行为测试和 600 步 Node、Bun 确定性对照，无需演示、播放器或编译器 |
| npm run test:content | 数据错误、纯数据信号传播、冲突、动态生成、3 个演示的状态和事件 |
| npm run test:content:determinism | Node 和 Bun 上的演示基准 |

CI 在 Linux x64 跑完整测试，Linux arm64 和 macOS arm64 跑确定性测试。测试按稳定行为增长，材料和场景用统一校验，避免枚举两两组合。调试和 2005 点压力场景保留在 tests/data 中作为夹具。

基准变更必须说明原因。拆包后原有 600 步基准仍为 `ea20ef88`。迁移通用属性后，哈希覆盖所有属性列（包括夹具的材料属性）、标签位集和每点的 Modifier 绑定，改材料时按新定义重置状态。新基准为 `a12cf599`，Rapier 仍为 0.21.0。
