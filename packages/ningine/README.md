# ningine

一个为「风格化、竖屏触控、程序化内容」而写的 3D 游戏引擎。渲染后端是 three.js，其余全部自研：
没有外部模型、贴图或音频资源——世界、角色、贴图、粒子图集、音效都在运行时生成。

```js
import * as N from 'ningine';
const eng = new N.Engine({ canvas });
const atm = new N.Atmosphere(); atm.attach(eng.scene);
```

## 模块

| 模块 | 内容 |
| --- | --- |
| `core/engine` | 主循环（固定步长物理 + 可变步长逻辑）、系统、补间（游戏时钟 / 墙钟两套）、自适应画质、无渲染步进 |
| `core/math` | 缓动表、可复现随机数、分形/脊状噪声、阻尼与弹簧、折线距离 |
| `core/input` | 统一的指针手势：点按 / 拖动 / 双指缩放与旋转 |
| `render/env` | `Atmosphere`：所有材质共享的一组 uniform——日光、半球光、阴影色、高度雾、风、云影、草的压弯体 |
| `render/toon` | 卡通材质：两段色阶 + 软明暗交界、边缘光、反向外扩描边、溶解、冰霜、受击闪白、三平面贴图、顶点摆动 |
| `render/textures` | 画布手绘风格的地表贴图（草/岩/土/沙/雪/熔岩/石砖/木）、可平铺噪声、叶簇贴图、4×4 粒子图集 |
| `render/particles` | 实例化粒子池（加色 / 透明两池）、一帧即抛的世界空间精灵、拖尾 / 闪电 / 光束带 |
| `render/sky` `render/post` | 天穹与流动的云、可铺在脚下的云海层；泛光、调色、暗角、MSAA |
| `world/terrain` | 连续高度场 `Surface`、多层 `Ground`、四层 splat 地表材质（岩层纹、发光层）、带岩石底面的浮岛网格 |
| `world/water` | 由地形深度驱动的风格化水/熔岩/冰面：等宽岸线泡沫、双相流动、焦散、熔壳、可升降液面、冰洞 |
| `world/vegetation` | 随风起伏并被角色压弯的实例化草、叶片卡树冠、岩石/水晶/花、泊松撒点 |
| `world/camera` | 2.5D 俯视相机：阻尼平移/缩放/环绕旋转、边界、震屏、电影式飞行 |
| `mesh/geom` `mesh/sdf` | 放样管、车削体、噪声软盒、团块；`SDFModel` 用圆锥胶囊与椭球做有机建模，surface nets 网格化并自动蒙皮 |
| `anim/animator` | 程序骨骼动画：加权基础片段的缓入缓出混合、步幅同步、一次性叠加层、弹簧骨、受击冲量 |
| `physics/physics` | 自研刚体：盒/球、多层高度场接触、SAT + 面裁剪流形、带热启动的顺序冲量、休眠、流体浮力与水流、爆炸、射线 |
| `nav/nav` | 自由寻路：每层一张代价栅格、跨层链接、Dijkstra 距离场、双线性任意角度流向；建筑只是「更贵」而非不可通行 |
| `audio/audio` | 无资源合成器：音色配方、共享延迟混响、生成式环境音乐 |

## 约定

- 颜色全程在显示空间：`ColorManagement` 关闭、输出 `LinearSRGB`，贴图 `NoColorSpace`。
- 材质共享 `Atmosphere.uniforms` 的引用，因此不要 `material.clone()`；需要新实例就再调一次 `N.toon(...)`。
- 接触法线方向约定为「从 b（或地面）指向 a」。
