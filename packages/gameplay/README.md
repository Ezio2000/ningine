# @ningine/gameplay · 玩法框架

不止一个游戏用得上的规则与机制。只依赖引擎（数学与向量）：**不画画面、不出声音、不认识任何素材**——长相由游戏从素材库里拿来接上。

```js
import { Aura, pickTarget, Ballistic, material, Vessel, Exchange, Deeds, Recorder } from '@ningine/gameplay';
```

## 模块

| 模块 | 内容 |
| --- | --- |
| `elements/aura` | 元素量表模型：`Aura`（附着量、衰减、按反应比例消耗）与全部反应判定——蒸发、融化、超载、感电、冻结 / 碎冰、超导、扩散、结晶、燃烧、绽放、激化 → 超激化 / 蔓激化 |
| `elements/reactions` | `pairReaction(a, b)`：两种元素并排会发生什么（用于提示与规划）；`TICK_OF`：持续反应归属于哪个反应；`meeting(a, b)`：两种元素在没有生命的东西上相遇——四种形式，留下的还是元素（见下文） |
| `combat/damage` | 高地规则 `heightReach` / `heightDamage`；元素护盾克制表 `SHIELD_EFF` 与 `shieldWear`；范围伤害 `areaDamage` |
| `combat/targeting` | `pickTarget`：射程内离终点最近的目标，射程随高差变化，免疫 / 同属性护盾的目标排最后 |
| `combat/credit` | `Credit`：谁为眼下发生的事负责。`as(src, rx, fn)` 包住一段逻辑，里面的每次伤害、击退、控制都记到这个名字下 |
| `combat/moments` | `Moments`：从事件流里挑出值得回看的片段（短时间内密集发生的同类事件） |
| `status/control` | `stun`（定身）、`hinder`（减速）、`expose`（元素易伤） |
| `projectiles` | 投射物怎么飞：`Ballistic`（带提前量的抛物线）、`Homing`（追踪）、`Zone`（原地存在一段时间、按间隔生效） |
| `control/motor` | 会走会被打飞的单位：`knock`（击退）、`separation`（人群互相挤开）、`walkStep`（贴着不可走区域滑行） |
| `evolve` | 元素演化：`Material`（材质——元素能否附着、能否渗透、存多少、到阈值变成什么、在它上面会不会蔓延）、`Vessel`（容器：量变 → 反应 → 渗透 → 质变，以及它的「淬」）、`Exchange`（元素交换：一次释放、贴近传递、顺风与传导、持续供给）。见下文 |
| `replay` | `Deeds`（玩家指令表：可记录、可重放）、`Recorder` / `Playback`（记每帧时长与指令，再原样重打一遍）、`StateHash`（按浮点位做状态指纹） |

## 元素演化

世界里的每样东西——一块地、一块石头、一座桥、一个空基座——都能让元素附在表面、渗进里面，渗够了就变成另一样东西。框架不知道什么是石垒、什么是火：游戏给出材质和元素，框架负责「一份元素到了之后发生什么」和「元素怎么从一样东西到另一样东西」。

规则只有四条，每一条都对所有东西一视同仁。丰富不是靠多写情形，是靠这四条互相咬合——一次相遇留下的东西还是元素，于是它会再相遇、再传递、再渗进去：

| 律 | 内容 | 在哪 |
| --- | --- | --- |
| **相遇** | 两种元素在同一处相遇，只有四种结果：互相耗掉（并留下第三种元素，或一样不是元素的东西）；一种整个变成另一种；一种把另一种**抛得更远**（风）；一种把另一种**凝成固体**（岩）。没列出的并排共存 | `elements/reactions`：`meeting` |
| **传递** | 元素只有三条路到达任何东西：一次释放、贴近传递、持续供给。贴近之外每种元素有自己的路：风带得动的顺风多够几米，两样东西都**传导**的可以隔着空隙过去 | `evolve/exchange` |
| **蔓延** | 元素在能养它的材质上会自己走到旁边同样的材质上（材质的 `creep`）。框架只给出这个数；“旁边”是哪里由铺开的那样东西（地面）自己回答 | `evolve/material` |
| **质变** | 里面攒够一种元素就变成另一样东西；已经成为某种元素的东西靠它活着、因它升级、耗尽退回——而它里面留着的别的元素是它的**淬**（`vessel.temper`），由宿主决定怎么一并给出去 | `evolve/vessel` |

```
来源（一次定量释放 / 自然的持续供给）
        │
        ▼
   Exchange 元素交换 ── 贴近传递 · 顺风 · 传导 ──▶ 世界里的每个节点
        │
        ▼
   Vessel   量变（附着在表面、累积）──▶ 渗透（余量进入内部）──▶ 质变（到阈值，换一种材质；别的留作「淬」）
              │                                                         │
              ▼                                                         ▼
            相遇（耗掉 / 变成 / 抛远 / 凝固）──▶ 留下的还是元素：这里装得下就留在这里，再相遇 ──┐
              ▲                                   装不下就交还宿主，回到世界 ──▶ Exchange ────┘
              └────────────────────────────────────────────────────────────────────────────┘
```

```js
// 材质：数字说明一切
const seat = material('seat', { hold: 1, pour: 1, seep: 0.5, store: 20, leak: 0.1, turns: [{ el: 'fire', at: 3, to: 'core:fire' }] });   // 一灌就进，3 份变核心
const core = material('core:fire', { own: 'fire', shuns: ['steam'], store: 20, pour: 0.5, steps: [9, 17], spent: 'seat', proof: 1 });   // 靠自己的元素活着：多了升级，耗尽变回基座
const turf = material('turf', { hold: { wind: 0, stone: 0, _: 6 }, fade: 0.4, creep: { fire: 0.5 } });                                   // 只带不吃；风和岩留不住；火在它上面会蔓延

// 容器：宿主被告知发生了什么，自己决定那意味着什么
const v = new Vessel(host, seat);
v.take('fire', 4);            // 量变 → 渗透 → host.onTurn({el: 'fire', at: 3, to: 'core:fire'})；宿主换材质：v.become(core)
v.take('water', 0.5);         // → 0：成型的东西对这么一点完全不沾（proof）；v.take('water', 0.5, true) 则一定沾上（持续的供给，不是溅射）
v.take('water', 4);           // 渗进去和火相遇：host.onReact('vaporize', {product: 'steam', inside: true, …})——核心留不住蒸汽，交还世界
v.take('wind', 2);            // 风不留下：把表面的东西掀走 → host.onReact('swirl', {product: 'scatter', with: 'water', amount})
v.take('volt', 4);            // 雷和火会炸；换成水核，它就留在里面：v.temper === 'volt'
v.foresee('water', 8)         // 不改动任何东西地预演 → {turn, spent, level, reacts, temper}
v.update(dt);                 // 表面消退（或被材质助长）、继续下渗、内部流失

// 交换：谁挨着谁，递多少
const ex = new Exchange({ period: 0.5, carried: { fire: 1, steam: 1 }, drift: 2.5 });
ex.add(node);                                  // 节点：{pos, reach, take(el, units, src, how, at), offers?(out), gives?(node), gave?(el, taken, node) → lost, conducts?(el), distTo?(x, y, z)}
ex.release(x, y, z, r, 'fire', 4, src);        // 一次定量释放：r 内的节点各取其份（中心全额，边缘四分之一）
ex.supply({ el: 'water', units: 1, every: 2, reach: (n) => (n.roofed ? 0 : 1) });   // 自然的持续 / 间歇供给：雨、河、严寒
ex.wind.x = 1; ex.step(dt);                    // 每一轮：挨着的互相传递；风带得动的顺风多够 drift 米；两头都传导的隔着空隙也过得去
```

- **材质**（`Material`）只是数字：`hold` 表面容量（0 = 这种元素在它上面留不住，只在到达的那一下起作用），`fade` 表面每秒消退（负数＝在这种材质上自己变旺），`pour` 余量当场渗入的比例，`seep` 表面每秒下渗，`feeds` 表面元素每秒往里烧而自己不减，`creep` 表面的元素往旁边同样材质上蔓延的份额，`store` 内部容量，`leak` 内部每秒流失，`proof` 一次到达少于这么多就完全不沾，`turns` 质变阈值，`own` / `steps` / `spent` 已经成为某种元素的东西靠它活着、因它升级、耗尽后退回什么，`only` / `shuns` 收哪些元素。逐元素的量可以写一个数，也可以写 `{fire: 1, _: 0}`。
- **相遇**（`meeting`）四种形式，一张表：
  - 互相耗掉——火 × 水留下**蒸汽**，火 × 冰留下融水，冰 × 蒸汽留下水，草 × 水结种，火 × 雷爆炸。留下的是元素（`leaves`）就留在原地接着相遇，这样东西带不动它（材质 `shuns`）才交还宿主；留下的不是元素（`product`：种子、爆炸）一律交还。
  - 一种变成另一种——寒气让水冻成冰；草喂给火。
  - 抛远（`moves`，风）与凝固（`fixes`，岩）——它们不停留，只在到达时对表面上的东西起作用，够不到里面：宿主收到一份 `scatter` 或 `crystal`（哪种元素、多少），放回世界是宿主的事。
  - 没列出的并排共存。水和雷并排就是带电的水，蒸汽和雷并排就是雷云——不需要为它们各写一条。
- **容器**（`Vessel`）一条路走到底：到达的元素先与表面已有的元素相遇，剩下的附着；装不下的余量按材质渗入，在内部再相遇一次、存下；内部够阈值就通知宿主质变。宿主接口全部可选：`onReact`、`onTurn`、`canTurn`、`onSpent`、`onStep`。`brewing` / `progress` 给界面读进度，`foresee` 预演，`temper` 是它的淬，`sum` 进状态指纹。
- **交换**（`Exchange`）不认识元素也不认识材质，只管距离和数量。节点拿到一份元素之后做什么是它自己的事：死物交给 `Vessel`，活物交给 `Aura`，关卡里的机关随意。不是圆的东西（一根梁、一座桥、无处不在的地面）给一个 `distTo`；会导电的东西给一个 `conducts(el)`（它把这种元素带出自己多远），两头取小。
- **接触传递守恒**：`offers` 报的是这一轮**总共**放出多少，不是给每个邻居各一份——挨着它的节点依次从同一份里取，取走的就从余量里扣掉，所以邻居再多也不会把一份变成几份。给出方的约定是两条：报的量不超过自己手里有的；`gave(el, taken, node)` 里把被取走的从自己身上扣掉，并返回自己实际少了多少（不返回＝全部）。返回 0 表示给出去并不减少它——从内部得到补给的火焰、炭盆——这才是源，每个邻居各得一份。`release` 与 `supply` 本来就是源，不在此列。
- **只有这一条路**：交换没有旁听接口。要对元素有反应，就做一个节点、写 `take`；要给出元素，就 `release`、`supply` 或 `offers`。这样同一个原因不会被两套逻辑各处理一遍。
- 规则本身的测试见 `tools/test/evolve.mjs`（纯 node，用一套不属于任何游戏的材质）。其中有一条没人写过的链：给一盏淬了草的冰灯浇火——叶子喂了火，火化进冰心，融水又让里面的草发了芽。三次相遇，出自同一张表。

## 约定：宿主接口

框架不继承、不注册，只对传进来的对象有几条字段约定。

- **`Aura` 的宿主**（能附着元素的任何东西）：`onReaction(type, data)`、`creditNow()`、`freezeBlocked()`，可选 `freezeResist`。
- **目标**（`pickTarget` / `areaDamage`）：`{dead, spawnT, pos, radius, height, damage(amount, el, opts)}`，可选 `innate`、`shield`、`shieldEl`。
- **单位**（`control/motor`）：`{pos, vel, mass, radius, airborne, link}`。
- **状态**直接写在目标的字段上（`stunT/stunBy`、`dsK/dsT/hinderBy`、`vulnEl/vulnT`），由目标自己的 update 倒计时。
- **`Vessel` 的宿主**（能被元素改变的任何死物）：`onReact` / `onTurn` / `canTurn` / `onSpent` / `onStep`，全部可选；宿主自己的 update 调 `vessel.update(dt)`。`onReact` 里收到的 `product`（带不动的元素、`seed`、`blast`、`scatter`、`crystal`）由宿主放回世界。
- **`Exchange` 的节点**：`{pos, reach, take}`，可选 `offers` / `gives` / `gave` / `conducts` / `distTo`。
- **重放**要求世界是确定性的：玩家对世界的任何改动都走 `Deeds.issue`，世界只用自己那一个随机数发生器。

## 还在游戏里的部分

架构图里框架还列了**属性**与**技能**。目前它们在《霁野》里是数值表（`kinds.js`、`ETYPES`）加按种类分支的行为，只有一个游戏在用，还看不出通用的形状，所以没有硬抽。
等第二个游戏出现、同一段逻辑要写第二遍时，再把它下沉到这里。
