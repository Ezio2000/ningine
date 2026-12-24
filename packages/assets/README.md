# @ningine/assets · 素材库

角色、建筑、自然物、材质、贴图、动画、特效与图标在运行时生成。场景主题把这些视觉素材和本地音频组合起来。
只依赖引擎：不含玩法规则，也不认识任何游戏。

```js
import { makeCreature, coreMesh, FX, THEMES, EL } from '@ningine/assets';
const c = makeCreature(atm, 'nib', { scale: 1.6 });   // {group, mesh, anim, mat, spec}
```

## 目录

| 目录 | 内容 |
| --- | --- |
| `characters/` | SDF 生物（两足 / 四足 / 飞鳐），自动蒙皮，三档细节：`makeCreature`、`creatureLod`；`prepareCreatures(kinds, eng.jobs)` 让要来的生物在帧间先做好（等不及的当场做完）|
| `animation/` | 生物骨架的程序动画片段与弹簧骨：`bipedClips`、`quadClips`、`rayClips` |
| `buildings/` | `structures`（石垒、木梁、岩嶂、闸门、桥面、残柱）、`cores`（空灵座、七种元素核心与六种装置）、`landmarks`（灯龛、裂隙、风车、石灯、拱门）、`fixtures`（关卡摆下的机关：火药桶、雷樱、火盆、燃素喷口、镇雷石、棱镜、共鸣水晶、弹伞菇——只有模型，它们做什么归游戏） |
| `nature/` | `trees`（六种树、巨根）、`rocks`（岩石、水晶、滚石、石笋、浮空岩）、`plants`（花、睡莲、种子、地脉花、蘑菇、灵芽与五种植物）、`dressing`（把它们种到舞台上） |
| `materials/` | 卡通材质预设：石、木、岩、发光、叶簇、树冠 |
| `textures/` | 地表贴图（草 / 岩 / 土 / 沙 / 雪 / 熔岩 / 石砖 / 木）与叶簇贴图，同一规格只画一次；大片的明暗已压平，铺开看不出重复 |
| `fx/` | `FX`：特效词汇——命中、爆炸、各元素反应、质变、元素珠落地、冰刺、旋风、蒸汽、落痕、环境粒子，以及「沾着什么就往下掉什么」（`cling`：一滴水、一片霜、一舌火、一道电花、一片叶——构件和活物用同一份）。**全部由物质构成**（见下） |
| `audio/` | `sfx`（47 个音效片段）、`music`（13 首配乐、6 段环境声）、`clips/`（本地 MP3） |
| `icons/` | 画布绘制的图形符号、徽章、元素图标图集 |
| `themes/` | `elements`（七种元素的配色与图标位置）、`themes`（十一套场景主题：光照、雾、天空、云海、地表、水、后期、环境粒子、音乐） |
| `catalog.js` | 素材目录：每个能单独看 / 听的素材一条记录，供 `tools/preview` 使用 |

## 约定

- 需要材质的函数第一个参数是 `ctx`：任何带 `atm`（引擎的 `Atmosphere`）的对象即可。`FX` 的 `ctx` 另需 `particles`、`iconSprites`、`ribbons`、`shake()`。
- 材质和几何体按键共享、从不 clone（材质共用大气的 uniform 引用）。手工模型用 `craft.G(键, 做法, 遮蔽)`：做一次，顺手把凹处的遮蔽烘进顶点色；撒在野外的树石花按「种类 + 种子 + 参数」只做一次。
- `dressing` 是给引擎 `Stage` 用的一组方法（`addTrees` / `addRocks` / `addCrystals` / `addFlowers`），混入 Stage 的原型后关卡的 `decorate` 就能直接调用。它们会告诉 Stage 哪里立着东西（`foot`），脚下的地就暗一点。

## 声音素材

原始音乐、环境声和音效由 OpenAI Sound 为《霁野》生成，经过剪辑、响度调整和编码。配乐和环境声在片段内部做了循环接缝，使用整段循环即可。单声道音效合在 `clips/effects.mp3` 中，各段之间留了短暂静音。替换片段时同步维护 `sfx.js` 中的 `start` 和 `duration`（毫秒），以及 `gap`（秒）、`volume` 和 `priority`。

`THEMES` 的 `music`、`battle`、`ambience` 分别指向场景配乐、战斗配乐和环境声。原有的 `ambient` 仍指定环境粒子。素材预览从同一份目录读取曲名和片段，构建时把 `clips/` 复制到 `dist/audio/`。通过静态服务器部署时保留此目录。

## 预览

```bash
npm run preview && npx serve dist     # 打开 /preview/
```

## 特效守则：物质，不是光

`FX` 里没有光晕、光圈、符阵、光芒、冲击波环。一个效果由它涉及的东西组成，并且这些东西会动：

| 要表达的 | 用什么 |
| --- | --- |
| 一种元素 | 它的那块物质：水是水滴和湿痕，冰是晶体和霜纹，火是火苗和焦痕，岩是碎石和尘土，草是叶子和芽，风是它卷起来的东西，雷是一闪即逝的细线，蒸汽是云团 |
| 冲击 | `kick`：贴地被推出去的尘土和碎屑，停在冲击够到的地方——读的是它推动了什么，不是一个亮环 |
| 生成 / 质变 | `gather`：物质从四周被吸向一点，再迸开（`turn`）；升级是碎屑绕着往上爬（`level`） |
| 结果 | `stain`：留在地上的痕迹——焦痕、霜、湿斑、裂纹；落在开阔水面上只有一圈涟漪 |
| 火 | `flame`：每一朵都是一团实色加一小颗亮芯，在任何地面上都读得出是火，照亮的只有它自己 |

会发光的东西（火芯、火星、电弧）才用加色，而且只有那样东西那么大；其余全部是透明混合。二十个效果叠在一起，战场依然看得清。
图集和特效库里出现任何一格 / 一个配方叫 glow、ring、rune、flare、shock、hex，或者任何一层去调用它们，`tools/test/matter.mjs` 会直接失败。
模型上同理：核心的水晶、灯坛的火、地脉花的花蕊周围转的是几枚晶屑（`craft.orbitGeo`），不是光环。
