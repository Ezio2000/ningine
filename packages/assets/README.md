# @ningine/assets · 素材库

角色、建筑、自然物、材质、贴图、动画、特效、音效、音乐、图标、主题。**没有任何外部文件**：全部用引擎的工具在运行时生成。
只依赖引擎：不含玩法规则，也不认识任何游戏。

```js
import { makeCreature, coreMesh, FX, THEMES, EL } from '@ningine/assets';
const c = makeCreature(atm, 'nib', { scale: 1.6 });   // {group, mesh, anim, mat, spec}
```

## 目录

| 目录 | 内容 |
| --- | --- |
| `characters/` | SDF 生物（两足 / 四足 / 飞鳐），自动蒙皮，三档细节：`makeCreature`、`warmCreatures`、`creatureLod` |
| `animation/` | 生物骨架的程序动画片段与弹簧骨：`bipedClips`、`quadClips`、`rayClips` |
| `buildings/` | `structures`（石垒、木梁、岩嶂、闸门、桥面、残柱）、`cores`（空灵座、七种元素核心与六种装置）、`landmarks`（灯龛、裂隙、风车、石灯、拱门） |
| `nature/` | `trees`（六种树、巨根）、`rocks`（岩石、水晶、滚石、石笋、浮空岩）、`plants`（花、睡莲、种子、地脉花、蘑菇、灵芽与五种植物）、`dressing`（把它们种到舞台上） |
| `materials/` | 卡通材质预设：石、木、岩、发光、叶簇、树冠 |
| `textures/` | 地表贴图（草 / 岩 / 土 / 沙 / 雪 / 熔岩 / 石砖 / 木）与叶簇贴图，同一规格只画一次 |
| `fx/` | `FX` 和 `Facets` 用普通透明粒子、路径与实体碎片表现命中、元素转移、反应和环境 |
| `audio/` | `sfx`（42 个合成音效的配方）、`music`（每个主题一份生成式乐谱） |
| `icons/` | 画布绘制的图形符号、徽章、元素图标图集 |
| `themes/` | `elements`（七种元素的配色与图标位置）、`themes`（十一套场景主题：光照、雾、天空、地表、水、后期、环境粒子、音乐） |
| `catalog.js` | 素材目录：每个能单独看 / 听的素材一条记录，供 `tools/preview` 使用 |

## 约定

- 需要材质的函数第一个参数是 `ctx`：任何带 `atm`（引擎的 `Atmosphere`）的对象即可。`FX` 的 `ctx` 另需 `particles`、`iconSprites`、`ribbons`、`shake()`。每帧调用 `fx.update(dt)`，切换预览时调用 `fx.clear()`，销毁场景时调用 `fx.dispose()`。同一位置短时间内的同类效果会合并，冰棱和碎片共享一批最多 192 个实体的实例网格。
- 材质和几何体按键共享、从不 clone（材质共用大气的 uniform 引用）。
- `dressing` 是给引擎 `Stage` 用的一组方法（`addTrees` / `addRocks` / `addCrystals` / `addFlowers`），混入 Stage 的原型后关卡的 `decorate` 就能直接调用。

## 预览

```bash
npm run preview && npx serve dist     # 打开 /preview/
```
