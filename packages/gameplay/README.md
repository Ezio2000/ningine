# @ningine/gameplay · 玩法框架

不止一个游戏用得上的规则与机制。只依赖引擎（数学与向量）：**不画画面、不出声音、不认识任何素材**——长相由游戏从素材库里拿来接上。

```js
import { Aura, pickTarget, Ballistic, Deeds, Recorder } from '@ningine/gameplay';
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
| `replay` | `Deeds`（玩家指令表：可记录、可重放）、`Recorder` / `Playback`（记每帧时长与指令，再原样重打一遍）、`StateHash`（按浮点位做状态指纹） |

## 约定：宿主接口

框架不继承、不注册，只对传进来的对象有几条字段约定。

- **`Aura` 的宿主**（能附着元素的任何东西）：`onReaction(type, data)`、`creditNow()`、`freezeBlocked()`，可选 `freezeResist`。
- **目标**（`pickTarget` / `areaDamage`）：`{dead, spawnT, pos, radius, height, damage(amount, el, opts)}`，可选 `innate`、`shield`、`shieldEl`。
- **单位**（`control/motor`）：`{pos, vel, mass, radius, airborne, link}`。
- **状态**直接写在目标的字段上（`stunT/stunBy`、`dsK/dsT/hinderBy`、`vulnEl/vulnT`），由目标自己的 update 倒计时。
- **重放**要求世界是确定性的：玩家对世界的任何改动都走 `Deeds.issue`，世界只用自己那一个随机数发生器。

## 还在游戏里的部分

架构图里框架还列了**属性**与**技能**。目前它们在《霁野》里是数值表（`PIECES`、`ETYPES`）加按种类分支的行为，只有一个游戏在用，还看不出通用的形状，所以没有硬抽。
等第二个游戏出现、同一段逻辑要写第二遍时，再把它下沉到这里。
