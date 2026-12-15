# 星汐守境 · Tideguard

手机竖屏的三维塔防，使用 npm workspaces 管理两个独立的 ES 模块包。需要 Node.js 22.12+ 与 WebGL 2。

```sh
npm ci
npm run dev
npm test
npm run build
```

根目录构建生成可静态托管的 dist。安装 Chromium 的 Linux 机器可运行 `npm run test:render`。测试直接从构建目录响应资源请求，使用 360×640 与 390×844 两种触屏视口，截图存入 /tmp 与 /tmp/qa。每关 strip 文件包含八个连续的动画帧，截取战场双画布，不含 HTML 控件。这种软件渲染测试不能代表手机 GPU 的帧率。

## 包边界

- [ningine](packages/ningine) 自研场景调度、投影和地形拾取、固定步长、局部避障、截面建模、骨骼绑定、刚体与地表的耦合。底层渲染和蒙皮使用 Three.js，碰撞检测和约束求解使用 cannon-es。引擎不依赖游戏。
- [tideguard](packages/tide) 使用 ningine 的游戏。game.js 是可以在 Node 中跑的战斗模拟，art.js 定义原创灵兽、星塔与环境模型，main.js 处理触摸、画面和声音。地形用十张为本作生成的手绘风场景贴图作相机投影，远景、树冠和瀑布画在贴图中。战斗区高度场、草叶、晶簇、空桥、星塔、岩球和骨骼角色实时渲染。相机为固定方向正交相机。

## 玩法

点左上角选择任意关卡，或用网址片段 #1 到 #10 直接进入。星号表示该设备上已通关。每关三波，王兽突破扣四点耐久，其余敌人扣一点。点右上角问号查当前地貌规则。无需登录，进度保存在浏览器本地。

拖动元素到地面建塔，或叠在已有星塔上拼装双芯。双芯按拼装顺序间隔 0.18 秒出手。战斗中拖走星塔能改变灵兽避让方向。轻点塔可回收。岩球沿手势方向弹射，拖到塔上用距离约束系住，轻点解开。系链球继承第一枚核心的元素。冻结后撞击可碎冰，超导会加倍碰撞伤害，超载能同时抛起灵兽与岩球。

## 元素机制研究与取舍

设计参考 KQM Theorycrafting Library 的 [Elemental Gauge Theory](https://library.keqingmains.com/combat-mechanics/elemental-effects/elemental-gauge-theory)、[Internal Cooldown](https://library.keqingmains.com/combat-mechanics/internal-cooldown) 和 [Transformative Reactions](https://library.keqingmains.com/combat-mechanics/elemental-effects/transformative-reactions)。

- 原体系区分攻击命中、施加附着、触发反应。元素量随时间衰减，后手可按不同系数消耗先手。本作将单次普通附着归一到 1，每秒衰减 0.21，同源对同一目标的附着冷却 0.58 秒。直接命中伤害独立结算。
- 水触火、火触冰以两倍消耗量清除附着，额外造成 36 点伤害。反向只消耗 0.5，额外造成 20 点，保留再次触发的机会。
- 感电可水雷共存，周期消耗双方附着并传导给附近带水目标。冻结作为单独状态控制移动，岩球冲击触发第二阶段碎冰。风不驻留，会扩散已有元素、推球并暂时击落飞翼。
- 为突出物理，本作没有照搬七元素全表。岩是实体装置，草系分支未采用。物理效果、冷却、伤害、关卡规则均为本作设计。

## 十境

| 地图 | 关卡变量 |
| --- | --- |
| 樱落溪谷 | 右岸水附着 |
| 绯叶风庭 | 两翼突袭、交替横风 |
| 霜月冰湖 | 冰附着、低阻尼 |
| 天穹浮屿 | 飞翼越障，风击落地 |
| 烬龙裂谷 | 火附着、击飞落崖 |
| 萤梦深林 | 分裂、林侧增援 |
| 流金沙海 | 陡坡滚石、侧袭 |
| 云上重楼 | 上下层交错，高处射程加成 |
| 沉星海庭 | 全场湿润、周期潮流 |
| 永夜星宫 | 旋转引力、星蚀、混合空袭 |

