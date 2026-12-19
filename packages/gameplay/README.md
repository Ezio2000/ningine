# @ningine/gameplay · 玩法框架

不止一个游戏用得上的规则与机制。只依赖引擎（数学与向量）：**不画画面、不出声音、不认识任何素材**——长相由游戏从素材库里拿来接上。

```js
import { Aura, pickTarget, Ballistic, material, Source, Vessel, Exchange, Deeds, Recorder } from '@ningine/gameplay';
```

## 模块

| 模块 | 内容 |
| --- | --- |
| `elements/aura` | `Aura` 观察容器表面，记录冻结、持续伤害、易伤和反应归属 |
| `elements/reactions` | `meeting` 定义所有材质的相遇，`pairReaction` 提供提示，`TICK_OF` 记录持续反应归属 |
| `combat/damage` | 高地规则 `heightReach` / `heightDamage`；元素护盾克制表 `SHIELD_EFF` 与 `shieldWear`；范围伤害 `areaDamage` |
| `combat/targeting` | `pickTarget`：射程内离终点最近的目标，射程随高差变化，同属性护盾的目标排最后 |
| `combat/credit` | `Credit`：谁为眼下发生的事负责。`as(src, rx, fn)` 包住一段逻辑，里面的每次伤害、击退、控制都记到这个名字下 |
| `combat/moments` | `Moments`：从事件流里挑出值得回看的片段（短时间内密集发生的同类事件） |
| `status/control` | `stun`（定身）、`hinder`（减速）、`expose`（元素易伤） |
| `projectiles` | 投射物怎么飞：`Ballistic`（带提前量的抛物线）、`Homing`（追踪）、`Zone`（原地存在一段时间、按间隔生效） |
| `control/motor` | 会走会被打飞的单位：`knock`（击退）、`separation`（人群互相挤开）、`walkStep`（贴着不可走区域滑行） |
| `evolve` | 元素演化：`Material`（材质——元素能否附着、能否渗透、存多少、到阈值变成什么、在它上面会不会蔓延）、`Vessel`（容器：量变 → 反应 → 渗透 → 质变，以及它的「淬」）、`Exchange`（元素交换：一次释放、贴近传递、顺风与传导、持续供给）。见下文 |
| `replay` | `Deeds`（玩家指令表：可记录、可重放）、`Recorder` / `Playback`（记每帧时长与指令，再原样重打一遍）、`StateHash`（按浮点位做状态指纹） |

## 元素演化

每个节点都有一个 `Vessel`。元素先经过材质的接收门槛，再与表面已有的元素相遇。余量按比例进入内部，在内部再相遇。储量达到阈值就通知宿主质变。敌人、构件、地面和机关走同一条路径。

**只有显式声明的 `Source` 可以产出新元素。** 产出的元素也要经过接收门槛。传递、蔓延和反应只分配已有的量，衰减、容量上限和无法落地的部分会造成损耗。

```js
const rain = new Source('rain', 'water', 1);
const cup = material('cup', { hold: 2, give: 0.5, fade: 0, pour: 1, store: 6 });
const ex = new Exchange({ period: 0.5 });
const a = ex.add({ pos: { x: 0, y: 0, z: 0 }, reach: 1 }, cup);
const b = ex.add({ pos: { x: 1, y: 0, z: 0 }, reach: 1 }, cup);

ex.deliver(a, rain.produce(), 'weather');
const part = a.vessel.withdraw('water', 0.5);
ex.deliver(b, part, a);                    // a 和 b 各有 0.5 份，part 已用尽
ex.supply({ source: rain, every: 2 });     // 每两秒向每个覆盖位置供给 1 份
ex.step(0.5);
```

### 来源与去向

- `source.produce(scale)` 返回一份可消耗的元素。`vessel.withdraw(el, limit, inside)` 先从表面或内部扣除，再交出实际取得的量。用 `part.split(limit)` 拆分时，原份额同步减少。
- `ex.release(x, y, z, r, part, src)` 按距离分摊一份有限的量。若传入的是 `Source`，则在覆盖范围按强度逐点产出。`src` 只记录归属。直接命中、范围释放、接触和持续供给都经过 `deliver`。
- 接触按轮次结算。先记录每个节点可以给出的量，再从浓度高的一侧扣除。风改变可达距离，潮湿的两端按共同的传导距离导电。每个节点每轮只有一份传递额度。
- `meeting(a, b)` 定义消耗、转化、共存、风的搬运和岩的凝固。产物能留在材质里就继续参与相遇。交给世界的元素以 `data.cargo` 传出，爆炸只产生冲击和伤害。显示和战斗系统可以读取反应事件。
- `vessel.discharge()` 只从材质声明的 `shot` 取得主元素。淬入的副元素每次发射从内部扣 0.5 份。多目标、多段攻击继续拆分发射时的份额。

### 材质数值

| 参数 | 作用 |
| --- | --- |
| `hold`、`fade`、`proof`、`intake` | 表面容量、每秒衰减、单次接收下限、按元素设置的接收比例（0 到 1） |
| `pour`、`seep`、`store`、`leak` | 溢出渗入比例、每秒从表面转入的量、内部容量、每秒流失 |
| `give`、`reserve`、`conduct`、`wet` | 每轮传递上限、表面保留量、潮湿时传导距离、固有湿度 |
| `start`、`creep`、`warmth`、`attraction` | 地块成形下限、扩散比例、供暖半径、引雷高度 |
| `freezeScale`、`exposure` | 冻结时长系数、每份元素的接触伤害系数 |
| `turns`、`own`、`steps`、`spent` | 质变阈值、本元素、等级阈值、耗尽后的形态 |
| `fuel`、`shot` | 点燃时每秒供给和发射时供给，均须引用声明过的来源 |

逐元素的量可写成一个数或 `{fire: 1, _: 0}`。数值须非负，比例上限为 1。

### 迁移现有节点

| 原有写法 | 迁移方式 |
| --- | --- |
| `take(el, units)`、`fill`、`Aura.apply` | 先取得来源产出或从容器取出一份元素，再用 `ex.deliver` 投递 |
| `offers`、`gives`、`gave`、`conducts` | 在材质中填写 `give`、`reserve` 和 `conduct` |
| `only`、`shuns` | 只收水可写 `intake: { water: 1, _: 0 }`，只排除蒸汽可写 `intake: { steam: 0 }` |
| 负的 `fade`、不扣表面存量的 `feeds` | 搬运用 `seep`，需要新元素时声明来源 |
| `canTurn`、强制接收参数 | 在材质上配置 `turns` 和 `proof`，由容器统一判定 |

## 宿主接口

- `Exchange` 读取节点的 `pos`、`reach` 和可选的 `distTo`。浸水和落地使用 `baseY`，省略时取 `pos.y`。用 `add(node, material)` 创建容器，已有容器时用 `add(node)`。每帧只调用一次 `ex.step(dt)`，它负责更新全部活动容器。
- `Vessel` 的可选通知有 `onReceive`、`onReact`、`onTurn`、`onSpent`、`onStep`。用 `become(material)` 更换材质，保留能容纳的存量。`out` 和 `in` 是只读视图，预览用 `foresee(el, units)`。
- `Aura` 读取宿主的 `vessel`，通过 `onReaction(type, data)` 和 `creditNow()` 处理战斗状态和归属。
- `pickTarget` 和 `areaDamage` 使用目标的 `dead`、`spawnT`、`pos`、`radius`、`height`、`damage(amount, el, opts)`，以及可选的 `shield`、`shieldEl`。
- `control/motor` 使用单位的 `pos`、`vel`、`mass`、`radius`、`airborne`、`link`。目标自行更新定身、减速和易伤计时。
- 重放要求世界可确定地重演。玩家改动走 `Deeds.issue`，世界使用自己的随机数发生器。

## 还在游戏里的部分

架构图里框架还列了**属性**与**技能**。目前它们在《霁野》里是数值表（`kinds.js`、`ETYPES`）加按种类分支的行为，只有一个游戏在用，还看不出通用的形状，所以没有硬抽。
等第二个游戏出现、同一段逻辑要写第二遍时，再把它下沉到这里。
