# @ningine/gameplay · 玩法框架

不止一个游戏用得上的规则与机制。只依赖引擎（数学与向量）：**不画画面、不出声音、不认识任何素材**——长相由游戏从素材库里拿来接上。

```js
import { Aura, pickTarget, Ballistic, Recipes, Bench, Deeds, Recorder } from '@ningine/gameplay';
```

## 模块

| 模块 | 内容 |
| --- | --- |
| `elements/aura` | 元素量表模型：`Aura`（附着量、衰减、按反应比例消耗）与全部反应判定——蒸发、融化、超载、感电、冻结 / 碎冰、超导、扩散、结晶、燃烧、绽放、激化 → 超激化 / 蔓激化 |
| `elements/reactions` | `pairReaction(a, b)`：两种元素并排会发生什么（用于提示与规划）；`TICK_OF`：持续反应归属于哪个反应 |
| `combat/damage` | 高地规则 `heightReach` / `heightDamage`；元素护盾克制表 `SHIELD_EFF` 与 `shieldWear`；范围伤害 `areaDamage` |
| `combat/targeting` | `pickTarget`：射程内离终点最近的目标，射程随高差变化，免疫 / 同属性护盾的目标排最后 |
| `combat/credit` | `Credit`：谁为眼下发生的事负责。`as(src, rx, fn)` 包住一段逻辑，里面的每次伤害、击退、控制都记到这个名字下 |
| `combat/moments` | `Moments`：从事件流里挑出值得回看的片段（短时间内密集发生的同类事件） |
| `status/control` | `stun`（定身）、`hinder`（减速）、`expose`（元素易伤） |
| `projectiles` | 投射物怎么飞：`Ballistic`（带提前量的抛物线）、`Homing`（追踪）、`Zone`（原地存在一段时间、按间隔生效） |
| `control/motor` | 会走会被打飞的单位：`knock`（击退）、`separation`（人群互相挤开）、`walkStep`（贴着不可走区域滑行） |
| `combine` | 通用组合：`Recipes`（规则书——两样东西放在一起是什么）、`Blueprint` / `assemble` / `Bench`（蓝图与工作台）、`soak` / `dry`（元素渗进物件）。见下文 |
| `replay` | `Deeds`（玩家指令表：可记录、可重放）、`Recorder` / `Playback`（记每帧时长与指令，再原样重打一遍）、`StateHash`（按浮点位做状态指纹） |

## 组合

构件 + 构件、构件 + 元素都能合成新构件。框架不知道什么是石垒、什么是火：游戏给出目录（每种东西的标签和价格）和规则，框架负责匹配、给结果命名和定价。

```js
const book = new Recipes({ describe: (term) => CATALOGUE[term] })          // 目录：原子（最简单的构件和元素）是什么
  .rule({ base: 'seat', add: '@', need: 5, make: (seat, el) => ({ ... }) })   // 灵座 + 任意元素 → 由 make 造出定义；need：战场上渗够 5 份会自己发生
  .rule({ base: '#core', add: '#core', when: (a, b) => a.el !== b.el, make }) // 按标签匹配：两座不同元素的核心
  .name('seat+@fire', 'fire');                                               // 给合成结果起名：现成的东西就成了更简单东西的蓝图

book.combine('seat', '@fire')        // → { out: 'fire', rule, cost, … }；没有规则接这一对则为 null
book.info('fire+volt')               // 合成物的定义（由规则的 make 生成并缓存）
```

- **词项**：一种构件写作 `'block'`，元素写作 `'@fire'`（`elem('fire')`），没有名字的合成物写作它的拼法 `'fire+volt+@ice'`（左结合；被加进去的东西若本身是合成物，用括号）。
- **选择器**：`'block'` 精确、`'#core'` 按标签、`'@'` 任意元素、`'*'` 任意构件、数组（任一）、函数。指得越准的规则越优先，同样准则先写的优先。两件构件默认可以任意一方在下（`ordered` 关掉）；元素永远是加上去的那个。
- **同一本规则书，三个入口**：
  - 战场上直接叠：把一件放到另一件上时问 `book.combine(站着的, 放上去的)`，结果里的 `cost` 就是这一步该收的钱；
  - 元素渗透：`soak(book, host, el)` 累积元素，攒够规则的 `need` 就返回该发生的组合（没有 `need` 的规则只响应主动操作），`dry` 让它随时间散掉；
  - 战前蓝图：`Bench` 是一张工作台（放上去、拿下来、库存里哪些还能加），`assemble(book, blueprint)` 用同样的 `combine` 一步步算出结果和价格，`blueprintOf(book, term)` 把任何东西拆回它的配方。
- **命名**：`book.name(拼法, 名字)` 之后，规则书处处用这个名字称呼那个合成物；名字和拼法是同一个东西（`norm` / `spell` 互转）。游戏已有的东西因此可以改成「更简单的东西 + 配方」，而不必改它们在关卡、存档里的名字。
- 规则本身的测试见 `tools/test/combine.mjs`（纯 node，用一份不属于任何游戏的目录）。

## 约定：宿主接口

框架不继承、不注册，只对传进来的对象有几条字段约定。

- **`Aura` 的宿主**（能附着元素的任何东西）：`onReaction(type, data)`、`creditNow()`、`freezeBlocked()`，可选 `freezeResist`。
- **目标**（`pickTarget` / `areaDamage`）：`{dead, spawnT, pos, radius, height, damage(amount, el, opts)}`，可选 `innate`、`shield`、`shieldEl`。
- **单位**（`control/motor`）：`{pos, vel, mass, radius, airborne, link}`。
- **状态**直接写在目标的字段上（`stunT/stunBy`、`dsK/dsT/hinderBy`、`vulnEl/vulnT`），由目标自己的 update 倒计时。
- **浸染的宿主**（`soak`）：`{kind, soaked?}`，由宿主自己的 update 调 `dry`。
- **重放**要求世界是确定性的：玩家对世界的任何改动都走 `Deeds.issue`，世界只用自己那一个随机数发生器。

## 还在游戏里的部分

架构图里框架还列了**属性**与**技能**。目前它们在《霁野》里是数值表（`kinds.js`、`ETYPES`）加按种类分支的行为，只有一个游戏在用，还看不出通用的形状，所以没有硬抽。
等第二个游戏出现、同一段逻辑要写第二遍时，再把它下沉到这里。
