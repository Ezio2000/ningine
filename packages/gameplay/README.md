# @ningine/gameplay · 玩法框架

不止一个游戏用得上的规则与机制。只依赖引擎（数学与向量）：**不画画面、不出声音、不认识任何素材**——长相由游戏从素材库里拿来接上。

```js
import { Aura, pickTarget, Ballistic, material, Vessel, Exchange, Deeds, Recorder } from '@ningine/gameplay';
```

## 模块

| 模块 | 内容 |
| --- | --- |
| `elements/aura` | 元素量表模型：`Aura`（附着量、衰减、按反应比例消耗）与全部反应判定——蒸发、融化、超载、感电、冻结 / 碎冰、超导、扩散、结晶、燃烧、绽放、激化 → 超激化 / 蔓激化 |
| `elements/reactions` | `pairReaction(a, b)`：两种元素并排会发生什么（用于提示与规划）；`TICK_OF`：持续反应归属于哪个反应；`meeting(a, b)`：两种元素在没有生命的东西上相遇——互相耗掉并留下产物，或一种整个变成另一种 |
| `combat/damage` | 高地规则 `heightReach` / `heightDamage`；元素护盾克制表 `SHIELD_EFF` 与 `shieldWear`；范围伤害 `areaDamage` |
| `combat/targeting` | `pickTarget`：射程内离终点最近的目标，射程随高差变化，免疫 / 同属性护盾的目标排最后 |
| `combat/credit` | `Credit`：谁为眼下发生的事负责。`as(src, rx, fn)` 包住一段逻辑，里面的每次伤害、击退、控制都记到这个名字下 |
| `combat/moments` | `Moments`：从事件流里挑出值得回看的片段（短时间内密集发生的同类事件） |
| `status/control` | `stun`（定身）、`hinder`（减速）、`expose`（元素易伤） |
| `projectiles` | 投射物怎么飞：`Ballistic`（带提前量的抛物线）、`Homing`（追踪）、`Zone`（原地存在一段时间、按间隔生效） |
| `control/motor` | 会走会被打飞的单位：`knock`（击退）、`separation`（人群互相挤开）、`walkStep`（贴着不可走区域滑行） |
| `evolve` | 元素演化：`Material`（材质——元素能否附着、能否渗透、存多少、到阈值变成什么）、`Vessel`（容器：量变 → 反应 → 渗透 → 质变）、`Exchange`（元素交换：一次释放、贴近传递与顺风扩散、持续供给）。见下文 |
| `replay` | `Deeds`（玩家指令表：可记录、可重放）、`Recorder` / `Playback`（记每帧时长与指令，再原样重打一遍）、`StateHash`（按浮点位做状态指纹） |

## 元素演化

世界里的每样东西——一块地、一块石头、一座桥、一个空基座——都能让元素附在表面、渗进里面，渗够了就变成另一样东西。框架不知道什么是石垒、什么是火：游戏给出材质和元素，框架负责「一份元素到了之后发生什么」和「元素怎么从一样东西到另一样东西」。

```
来源（一次定量释放 / 自然的持续供给）
        │
        ▼
   Exchange 元素交换 ── 贴近传递 · 顺风扩散 ──▶ 世界里的每个节点
        │
        ▼
   Vessel   量变（附着在表面、累积）──▶ 渗透（余量进入内部）──▶ 质变（到阈值，换一种材质）
              │                                                         │
              ▼                                                         ▼
            反应（与已有的元素相遇并消耗）──▶ 产物（融水、蒸汽、种子）──▶ 交还宿主，放回世界
```

```js
// 材质：数字说明一切
const seat = material('seat', { hold: 1, pour: 1, seep: 0.5, store: 20, leak: 0.1, turns: [{ el: 'fire', at: 3, to: 'core:fire' }] });   // 一灌就进，3 份变核心
const core = material('core:fire', { own: 'fire', store: 20, pour: 0.5, steps: [9, 17], spent: 'seat', proof: 1 });                    // 靠自己的元素活着：多了升级，耗尽变回基座
const wood = material('wood', { only: ['fire', 'water'], fade: { fire: -0.5 }, feeds: { fire: 1 }, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] });   // 火以它为燃料

// 容器：宿主被告知发生了什么，自己决定那意味着什么
const v = new Vessel(host, seat);
v.take('fire', 4);            // 量变 → 渗透 → host.onTurn({el: 'fire', at: 3, to: 'core:fire'})；宿主换材质：v.become(core)
v.take('water', 0.5);         // → 0：成型的东西对这么一点完全不沾（proof）；v.take('water', 0.5, true) 则一定沾上（持续的供给，不是溅射）
v.take('water', 4);           // 表面装不下的一半渗进去，和里面的火相遇：host.onReact('vaporize', {product: 'steam', inside: true, …})
v.foresee('water', 8).spent   // 不改动任何东西地预演：再来 8 份水它会不会被耗尽
v.update(dt);                 // 表面消退（或被材质助长）、继续下渗、内部流失

// 交换：谁挨着谁，递多少
const ex = new Exchange({ period: 0.5, carried: { fire: 1 }, drift: 2.5 });
ex.add(node);                                  // 节点：{pos, reach, take(el, units, src, how, at), offers?(out), gives?(node), gave?(…), distTo?(x, y, z)}
ex.release(x, y, z, r, 'fire', 4, src);        // 一次定量释放：r 内的节点各取其份（中心全额，边缘四分之一）
ex.supply({ el: 'water', units: 1, every: 2, reach: (n) => (n.roofed ? 0 : 1) });   // 自然的持续 / 间歇供给：雨、河、严寒
ex.wind.x = 1; ex.step(dt);                    // 每一轮：挨着的互相传递表面的元素；风带得动的（carried）顺风多够 drift 米
```

- **材质**（`Material`）只是数字：`hold` 表面容量，`fade` 表面每秒消退（负数＝在这种材质上自己变旺），`pour` 余量当场渗入的比例，`seep` 表面每秒下渗，`feeds` 表面元素每秒往里烧而自己不减，`store` 内部容量，`leak` 内部每秒流失，`proof` 一次到达少于这么多就完全不沾，`turns` 质变阈值，`own` / `steps` / `spent` 已经成为某种元素的东西靠它活着、因它升级、耗尽后退回什么，`only` / `shuns` 收哪些元素。逐元素的量可以写一个数，也可以写 `{fire: 1, _: 0}`。
- **容器**（`Vessel`）一条路走到底：到达的元素先与表面已有的元素反应（`meeting`），剩下的附着；装不下的余量按材质渗入，在内部再反应一次、存下；内部够阈值就通知宿主质变。宿主接口全部可选：`onReact`、`onTurn`、`canTurn`、`onSpent`、`onStep`。`brewing` / `progress` 给界面读进度，`foresee` 预演，`sum` 进状态指纹。
- **相遇**（`meeting`）只有两种：互相耗掉（火 × 水 → 蒸汽；火 × 冰 → 融水留在原地；草 × 水 → 种子；火 × 雷 → 爆炸），或一种整个变成另一种（寒气让水冻成冰；草喂给火）。没列出的元素并排共存。有生命的东西用更细的 `Aura`。
- **交换**（`Exchange`）不认识元素也不认识材质，只管距离和数量。节点拿到一份元素之后做什么是它自己的事：死物交给 `Vessel`，活物交给 `Aura`，关卡里的机关随意。不是圆的东西（一根梁、一座桥、无处不在的地面）给一个 `distTo`。
- **只有这一条路**：交换没有旁听接口。要对元素有反应，就做一个节点、写 `take`；要给出元素，就 `release`、`supply` 或 `offers`。这样同一个原因不会被两套逻辑各处理一遍。
- `Vessel.draw(el, units, inside = false)` 返回实际取走的量。取内部储量时重新判断等级与耗尽。`foresee` 返回的 `out` 和 `in` 是这次施加后、切换材质前的独立副本。
- 每轮接触先收集所有 `offers`，再逐一结算。刚收到的新元素下一轮才能向前传。`portion(el, units, node)` 限制当前接收者能分到多少，`gave(el, taken, node)` 按实收量扣除。由父节点统一接收投放和天气的局部表面可设置 `contactOnly`，避免重复处理。
- 规则本身的测试见 `tools/test/evolve.mjs`（纯 node，用一套不属于任何游戏的材质）。

## 约定：宿主接口

框架不继承、不注册，只对传进来的对象有几条字段约定。

- **`Aura` 的宿主**（能附着元素的任何东西）：`onReaction(type, data)`、`creditNow()`、`freezeBlocked()`，可选 `freezeResist`。
- **目标**（`pickTarget` / `areaDamage`）：`{dead, spawnT, pos, radius, height, damage(amount, el, opts)}`，可选 `innate`、`shield`、`shieldEl`。
- **单位**（`control/motor`）：`{pos, vel, mass, radius, airborne, link}`。
- **状态**直接写在目标的字段上（`stunT/stunBy`、`dsK/dsT/hinderBy`、`vulnEl/vulnT`），由目标自己的 update 倒计时。
- **`Vessel` 的宿主**（能被元素改变的任何死物）：`onReact` / `onTurn` / `canTurn` / `onSpent` / `onStep`，全部可选；宿主自己的 update 调 `vessel.update(dt)`。
- **`Exchange` 的节点**：`{pos, reach, take}`，可选 `offers` / `gives` / `gave` / `distTo`。
- **重放**要求世界是确定性的：玩家对世界的任何改动都走 `Deeds.issue`，世界只用自己那一个随机数发生器。

## 还在游戏里的部分

架构图里框架还列了**属性**与**技能**。目前它们在《霁野》里是数值表（`kinds.js`、`ETYPES`）加按种类分支的行为，只有一个游戏在用，还看不出通用的形状，所以没有硬抽。
等第二个游戏出现、同一段逻辑要写第二遍时，再把它下沉到这里。
