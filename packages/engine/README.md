# ningine

一个为「风格化、竖屏触控、程序化内容」而写的 3D 游戏引擎。渲染后端是 three.js，其余全部自研。
没有外部模型、贴图或音频资源：引擎提供的是**生成它们的工具**（画贴图、SDF 建模、合成音色），具体的角色、树、音效配方在素材库（`@ningine/assets`）里。

引擎是最底层：只依赖 three.js，不认识玩法框架、素材库或任何游戏。

```js
import * as N from 'ningine';
const eng = new N.Engine({ canvas });
const atm = new N.Atmosphere(); atm.attach(eng.scene);
```

## 模块

十个模块，对外是同一个命名空间（`import * as N from 'ningine'`）。

| 模块 | 文件 | 内容 |
| --- | --- | --- |
| **Core** | `core/engine` | 主循环（固定步长物理 + 可变步长逻辑）、系统、补间（游戏时钟 / 墙钟两套）、自适应画质、无渲染步进 |
| | `core/math` | 缓动表、可复现随机数、分形/脊状噪声、阻尼与弹簧、折线距离 |
| **Input** | `input/input` | 统一的指针手势：点按 / 拖动 / 双指缩放与旋转 |
| **Resources** | `resources/resources` | `ResourceCache`：按键共享贵重资源（贴图、材质、几何体），首次使用时生成；全局 `resources`、`sharedNoise()`、`sharedAtlas()` |
| **Render** | `render/env` | `Atmosphere`：所有材质共享的一组 uniform——日光、半球光、阴影色、高度雾、风、云影、草的压弯体（`bend(list)`：这一帧谁在压草） |
| | `render/toon` | 卡通材质：两段色阶 + 软明暗交界、边缘光、反向外扩描边、溶解、冰霜、受击闪白、三平面贴图、顶点摆动 |
| | `render/textures` | 画贴图的工具：画布 → 贴图、分层手绘笔触 `paintTexture`、可平铺噪声、粒子图集。图集里每一格都是一块物质（水滴、碎片、云团、叶子、霜纹、落痕……），没有一格是单纯的光：没有光晕、光圈、光芒 |
| | `render/particles` | 实例化粒子池（加色 / 透明两池）、一帧即抛的世界空间精灵、拖尾 / 闪电带。加色池只给会发光的东西本身用（火苗的芯、火星、电弧），其余一律走透明池、吃场景的光 |
| | `render/gizmos` | `Gizmos`：世界内的界面，用墨线画——地上的点线圈（`hoop`）、贴着地形的圈（`ring`）、随高差鼓出 / 收窄的射程圈（`reach`）、一排血量点（`pips`）、进度小表盘（`dial`）。全是一帧即抛的精灵，是标记不是光，镜头拉远时保持屏上大小 |
| | `render/snapshot` | `Snapshots`：把任意物体单独放在中性影棚光下渲染成一张小画布（卡面、列表、图鉴），拍完把场景自己的光照还回去 |
| | `render/sky` `render/post` | 天穹与流动的云、可铺在脚下的云海层；泛光、调色、暗角、MSAA |
| **Mesh** | `mesh/geom` `mesh/sdf` | 放样管、车削体、噪声软盒、团块；`SDFModel` 用圆锥胶囊与椭球做有机建模，surface nets 网格化并自动蒙皮 |
| **Animation** | `animation/animator` | 程序骨骼动画：加权基础片段的缓入缓出混合、步幅同步、一次性叠加层、弹簧骨、受击冲量 |
| **Physics** | `physics/physics` | 自研刚体：盒/球、多层高度场接触、SAT + 面裁剪流形、带热启动的顺序冲量、休眠、流体浮力与水流、射线。地面抓不抓得住由地面说（`Ground.gripOf`），它不认识冰 |
| **Navigation** | `navigation/nav` | 自由寻路：每层一张代价栅格、跨层链接、Dijkstra 距离场、双线性任意角度流向；建筑只是「更贵」而非不可通行；可设多个目标，各带起步代价（`d0`），用来做“宁可绕路也要先去”的诱饵 |
| **World** | `world/shape` | 写世界用的塑形词汇：`bump`（圆丘）、`mesa`（带噪声边的平顶台）、`channel` / `pdist`（沿折线开槽）、`vista`（界外远山）、`blobMask` / `boxMask` / `rectOf`、`isle`（由几个圆拼成的浮岛定义）、`playRect`。都是 (x, z) 与关卡上下文的纯函数，不认识任何游戏 |
| | `world/terrain` | 连续高度场 `Surface`、多层 `Ground`、四层 splat 地表材质（岩层纹、发光层）、带岩石底面的浮岛网格 |
| | `world/water` | 由地形深度驱动的风格化水/熔岩/冰面：等宽岸线泡沫、双相流动、焦散、熔壳、可升降液面、整片冰面与冰洞（`frozen` / `uHoles`） |
| | `world/vegetation` | 把很多东西便宜地画出来：随风起伏并被角色压弯的实例化草、`instanced()` 与逐副本剔除、泊松撒点 |
| | `world/camera` | 2.5D 俯视相机：阻尼平移/缩放/环绕旋转、边界、震屏、电影式飞行；`project`（世界点 → 屏幕）、`ray`（屏幕点 → 射线）、`frame`（调整机位，让一组远点和一个近点正好落在屏幕的两条横线之间） |
| | `world/span` | `Span`：两块可走表面之间的一道跨越——一条寻路链接加一排跟着垂度 / 拱度走的实体桥面（可以在上面建造、滚东西）；`drop()` 时链接关闭、桥面消失、上面的东西掉下去。`fitSpan` 把一条线裁到两岸可走的边上，`surfAt` 取某处最高的可走表面。长相和会不会烧归使用者 |
| | `world/stage` | `Stage`：把一份世界定义（尺寸、高度函数、地表分层、浮岛、水体、主题、装饰回调）变成地形、水、天空、寻路与物理；地表贴图由调用方注入。可查询某处是否长草（`grassAt`）、最高的可走表面（`surfAt`）、附近的可走点（`navPointNear`）、到最近目标的路线折线（`routeLine`）；`cull(camera)` 做草块与实例副本的视锥剔除，`setLiquidOffset` 升降液面；水体写 `frozen: true` 就是从岸到岸结了冰，`holed(x, z)` 说哪里有洞。液面上那层承重的硬壳就是那里的地面（`Ground.crusts` / `crustAt`）：走的、掉的、滚的、瞄准的、寻路的都一样 |
| **Audio** | `audio/audio` | 无资源合成器：音色配方、共享延迟混响、生成式环境音乐 |

## 重演

一帧 = `advance(dt)`（`fixedUpdate` → 补间 → `update`）+ `lateUpdate` + 绘制。给 `eng.clock` 挂一个带 `frame(realDt, eng)` 的对象，就由它决定每帧推进多少；不推进时世界静止，镜头照常。
`eng.reset()` 清掉跨帧的残留：之后同一个世界按同样的 `dt` 序列推进，在同一浏览器里结果逐位相同。

## 约定

- 颜色全程在显示空间：`ColorManagement` 关闭、输出 `LinearSRGB`，贴图 `NoColorSpace`。
- 材质共享 `Atmosphere.uniforms` 的引用，因此不要 `material.clone()`；需要新实例就再调一次 `N.toon(...)`。
- 模块之间只向下引用：`core` 不依赖任何模块；`world/stage` 是唯一把地形、水、寻路、物理装配到一起的地方。
- 加色特效共用一份逐像素的「光量预算」：场景缓冲的 alpha 记录剩余额度，叠得再多也不会泛白。因此不透明材质必须输出 alpha = 1；必须始终可读的标记用 `new N.Particles(..., { order: 8 })` 画在特效之上。
- 接触法线方向约定为「从 b（或地面）指向 a」。

## 性能

每帧的脚本开销不到 1 毫秒，瓶颈在 GPU，所以优化都花在「少画、少算、画面不变」上：

- **多级细节**：`lodGeometry([细, 中, 粗])` 把同一模型的几档密度打进一个几何体，`useLod(mesh, level, shadowLevel)` 按索引区间选择——视图用一档，阴影通道固定用最粗的一档，不增加绘制调用。
- **剔除**：草地按 8 米地块切分并逐块做包围盒剔除；`instanced()` 的每个副本单独判定，`cullInstances()` 只把视野内的副本排到前面绘制（投影物保留一圈余量）。
- **阴影**：阴影贴图每秒最多刷新约 30 次；采样核由 three 默认的 17 次读取改为 5 次旋转采样。
- **草**：阴影、云影、雾都在顶点阶段算完，片元着色器只输出颜色。
- **绘制顺序**：地面和天空在所有实体之后绘制，被遮住的像素不再着色。
- **自适应画质**：帧时间持续超标时逐级降低渲染分辨率和草密度，恢复后逐级升回；暂停时每三帧才绘制一次。
