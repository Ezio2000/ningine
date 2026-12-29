# @ningine/assets · 素材库

二十六只野灵、它们身上长出来的东西、奇物、各地的树石与遗迹，用 Blender 建模（脚本在 `blender/`，成品是 `src/models/*.glb`）；建筑、材质、地表贴图、动画、特效与图标在运行时生成。场景主题把这些视觉素材和本地音频组合起来。
只依赖引擎：不含玩法规则，也不认识任何游戏。

```js
import { loadCreatures, makeCreature, loadProps, makeProp, FX, THEMES, EL } from '@ningine/assets';
await loadCreatures(['liaowei']); const c = makeCreature(atm, 'liaowei', { scale: 1.4, element: 'fire' });   // {group, mesh, anim, mat, girth: [半长, 半宽], tall}
c.play('walk'); c.update(dt, { speed: 2 }, [0.3, 0]); c.anim.fire('act'); c.wear('water', tweens, 0.9);        // 走路、看人、做它那件事、换成水性
```

## 目录

| 目录 | 内容 |
| --- | --- |
| `blender/` | 建模脚本（Python，跑在 Blender 里）。见下文「模型从哪来」 |
| `characters/` | `creatures`：二十六只野灵的登记（天生的性、体格与动作编制、垂着的部位、步幅、飞不飞）与 `Creature`：`play` / `update` / `wear(元素)`（花纹和尾、鳍、冠换成那种元素的颜色）/ `setScale`；三档细节 `creatureLod`；`girth` / `tall` 是从网格上量的。`loadCreatures` 打开它们；`fetchCreatures` 只把文件先取来放着，等真的上场再打开。`motion`：它们想怎么动——十种体格（四足、两足、飘的、涉水的、飞的、爬的、跳的、猿、巨物、长虫）各有自己的步态（先迈哪只脚、几只脚同时着地、背怎么起伏，从慢走、小跑到奔跃）和站姿（闲着、候场、打盹），二十四样招式各有预备、出手、收势（出手总在一半处），十来样没事时的小动作（嗅、抖、伸懒腰、挠、回头、梳毛…）。分量、脚步、垂着的东西、翻滚和爬起由引擎的 `Physique` 去算。`growths`：性长在身上——火苗、水鳍、雷角、冰晶、羽、岩片、叶子，按模型上留好的位置长出来，也长在着火、结冰、疯长的地上 |
| `props.js` | 其余用 Blender 建的东西：八样奇物、招式留下的（笋、竹、石柱、晶石、草种、雪球、刺）、七方野地的树、花、蘑菇、岩、遗迹，和地面断开处的构件（`blender/props/terrain.py`：岩台、钙华、浪蚀礁、土崖、藤根、雪檐、柱岩、云台边，每种两三块，再加河岸、石阶、卵石、倒木……）。`loadProps` / `makeProp` / `propMaterial`；参与玩法的有描边，只是布景的没有。模型只留用得着的：换一处地方时 `keepModels(atm, 名字们)`，名单以外的（野灵也算）都放掉 |
| `dresser.js` | `Dresser`：把上面这些摆到舞台上——单个、成群、沿一条线、绕着场边、贴着一道坎的脚下，谁都不插进谁；给坎铺断面（`face`）、开出水口（`lips`）、挂跌水（`fall`）、架石阶（`stair`）、让一处一直冒着什么（`vent`：水雾、热气、火星、烟） |
| `buildings/` | `structures`（石垒、木梁、岩嶂、闸门、桥面、残柱）、`cores`（空灵座、七种元素核心与六种装置）、`landmarks`（灯龛、残坛、风车、石灯、拱门）、`fixtures`（关卡摆下的机关：火药桶、雷樱、火盆、燃素喷口、镇雷石、棱镜、共鸣水晶、弹伞菇——只有模型，它们做什么归游戏） |
| `nature/` | `trees`（六种树、巨根）、`rocks`（岩石、水晶、滚石、石笋、浮空岩）、`plants`（花、睡莲、种子、地脉花、蘑菇、灵芽与五种植物）、`dressing`（把它们种到舞台上） |
| `materials/` | 卡通材质预设：石、木、岩、发光、叶簇、树冠、刚从黑水里起来的湿石 |
| `textures/` | 地表贴图（草 / 岩 / 土 / 沙 / 雪 / 熔岩 / 石砖 / 木，以及裂开的石板 `plates`、缝里透着火的 `embers`、潮水走过的 `ripple`）、叶簇贴图与墨色水面，同一规格只画一次；大片的明暗已压平，铺开看不出重复。`skies`：地平线上的两道云（`painted/`，手绘，灰度），`loadSkies` / `cloudBank` |
| `fx/` | `FX`：特效词汇——命中、爆炸、各元素反应、质变、元素珠落地、冰刺、旋风、蒸汽、落痕、环境粒子，从黑水里冒出来的水花、`splash`（溅起来的就是那儿的东西：`wetAt` 说那里是水还是岩浆），以及「沾着什么就往下掉什么」（`cling`：一滴水、一片霜、一舌火、一道电花、一片叶——构件和活物用同一份）。**全部由物质构成**（见下） |
| `audio/` | `sfx`（47 个音效片段）、`voices`（二十六种叫声与十个提示音）、`music`（16 首配乐、6 段环境声）、`clips/`（本地 MP3） |
| `icons/` | 画布绘制的图形符号、徽章、元素图标图集 |
| `themes/` | `elements`（七种元素与黑水的配色、图标位置）、`themes`（十四套场景主题：光照、雾、天空与云、云海、地表、水、后期、环境粒子、音乐） |
| `catalog.js` | 素材目录：每个能单独看 / 听的素材一条记录，供 `tools/preview` 使用 |

## 约定

- 需要材质的函数第一个参数是 `ctx`：任何带 `atm`（引擎的 `Atmosphere`）的对象即可。`FX` 的 `ctx` 另需 `particles`、`iconSprites`、`ribbons`、`shake()`。
- 材质和几何体按键共享、从不 clone（材质共用大气的 uniform 引用）。手工模型用 `craft.G(键, 做法, 遮蔽)`：做一次，顺手把凹处的遮蔽烘进顶点色；撒在野外的树石花按「种类 + 种子 + 参数」只做一次。
- `dressing` 是给引擎 `Stage` 用的一组方法（`addTrees` / `addRocks` / `addCrystals` / `addFlowers`），混入 Stage 的原型后关卡的 `decorate` 就能直接调用。花是一片一片长的，每种有自己的地方，不是匀着撒的。它们会告诉 Stage 哪里立着东西（`foot`），脚下的地就暗一点。撒下去的东西只占剩下的地方（`stage.room`）：地方小就长小一点，没地方就不长——签已经抽过了，少一棵不会挪动别的。所以关卡里先 `addProp` 再撒。

## 模型从哪来

```bash
pip install bpy scipy pillow                                   # Blender 作为 Python 模块（bpy 5.3 要 Python 3.13）
python packages/assets/blender/make.py liaowei oak            # 做几个；--all 全部，--jobs N 并行，--blend 另存 .blend 到 dist/blend/ 供打开细看
```

每个模型是一段脚本：先有参考图（`games/lingye/design/`），再照图写。`forge` 是工具箱——

| 做什么 | 怎么做 |
| --- | --- |
| 长出来的身子 | 一节节锥胶囊、椭球用 SDF 体素熔成一体，左右两半分开熔再合上，腿不会连成蹼；口腔、眼窝最后挖 |
| 铆上去的硬零件 | 角、甲片、晶体、爪、羽、叶是另做的网格，各绑在一根骨头上；叶子是真的几何，受光按整簇的法线（`puff`） |
| 颜色 | 直接画在一张贴图上：渐变、花纹、腮红、腹面都用公式按静止姿态落笔，边缘利落；凹处的遮蔽由 Cycles 烘。另有一张遮罩说哪些地方穿着元素的颜色、是深是浅 |
| 眼睛 | 只留位置，画法在引擎（`render/eyes`） |
| 成品 | 三档密度、骨架、蒙皮权重、两张 WebP、身上能长东西的位置，写进一个 GLB（`glb.py`） |

约定：头朝 +Z，脚底在 y = 0，左右对称的只写一边；一只的「特色」先在轮廓上，再在头和背上，躯干保持简单。

## 声音素材

原始音乐、环境声和音效由 OpenAI Sound 生成，经过剪辑、响度调整和编码。配乐和环境声在片段内部做了循环接缝，使用整段循环即可。单声道音效合在 `clips/effects.mp3`、叫声合在 `clips/voices.mp3` 中，各段之间留了短暂静音。替换片段时同步维护 `sfx.js` / `voices.js` 中的 `start` 和 `duration`（毫秒），以及 `gap`（秒）、`volume` 和 `priority`。

`THEMES` 的 `music`、`battle`、`ambience` 分别指向场景配乐、战斗配乐和环境声。原有的 `ambient` 仍指定环境粒子。素材预览从同一份目录读取曲名和片段，构建时把 `clips/` 复制到 `dist/audio/`，模型压好放进 `dist/models/`，云放进 `dist/textures/`。通过静态服务器部署时保留这些目录。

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
