# Tools & Editors · 工具

不属于任何一层、可以用任何一层的东西。

| 目录 | 工具 | 说明 |
| --- | --- | --- |
| `build/` | `build.mjs` | **构建**：把一个游戏连同框架、素材库、引擎、three 打成 `dist/index.html` + `dist/game.js`（有 `style.css`、`static/` 的一起带上），声音、模型（gzip，引擎自己拆）、手绘的云分别放进 `dist/audio/`、`dist/models/`、`dist/textures/`；`--preview` 另外打包素材预览；`--dev` 未压缩带 sourcemap；`--watch` 监听。引用了不存在的导出会直接报错 |
| | `layers.mjs` | **分层检查**：游戏 → 框架 / 素材库 → 引擎 → three，出现反向或越级的 import 就失败。构建前自动执行 |
| `make/` | `pictures.cjs` | **出图**：把游戏自己的画面拍成界面要用的图——每方野地从高处看下去的样子（连同住在那里的几只）、每只野灵的小像 → `games/<游戏>/static/`。改了地貌或模型就再跑一遍（页面带 `?lab` 打开时台上空着，`window.__g.lab` 里有摆东西要用的一切） |
| | `fonts.py` | **裁字体**：把字体裁到游戏里出现过的字。加了新字就再跑一遍（没裁进去的字会退回系统字体） |
| `test/` | `engine.mjs` | **引擎等价测试**：凡是「跳过不算」或「留到以后再算」的地方，结果必须和老老实实算的一样——造型函数的提前返回逐位等于原式（战局站在这片地上）、烘焙图接过来的高度、分步做的模型和一次做完的、车削体朝外、后台任务的先后；还有 `Cover`：立着的挡路，矮的、头顶上的、随风摆的不挡。纯 node 运行 |
| | `evolve.mjs` | **元素演化规则测试**：玩法框架的 `evolve`（材质、容器、交换），用一套不属于任何游戏的材质，纯 node 运行。相遇的三种形式、留下的还是元素、风搬岩凝、成了什么就只装什么、装不下的交还世界、来源自己涌回、传导都在这里；地面、活物、余波、因果也在这里（草火、河冰、连片的水、地面变成另一种地面、经历成性、吃饱了就吃不动、一串事怎么连起来）；还有「只有来源产出」：材质不许自己变旺、来源越权会抛错、接触与溢出守恒，以及一个随机世界跑 1200 步的总账；护盾只是一层元素（水灭火盾、风掀走、岩凝成晶石、同种元素补满、岩盾不吃任何元素），没有单独的克制表 |
| | `motor.mjs` | **行动测试**：框架的 `motor` 在有坎的地上——被推过坎的掉下去、被推到坎下的撞住，够低的一步迈过；自己跳的落在说好的地方；被掀出去的、飞着的撞上立着的东西会被拦下。轻的、重的、冻着的结果都一样。还有框架的 `Site`：放在离手最近的空地上，贴着石头和别人滑，不来回跳。纯 node 运行 |
| | `elbow.mjs` | **站位测试**：框架的 `ElbowRoom`——身子不互相插进去、不进实体和崖壁、不出桥面；飞的并排不叠着，从东西和崖沿上面过，掉下来沿直线落到原位；谁都不会突然跳开，位置（`pos`）一点没动。纯 node 运行 |
| | `matter.mjs` | **表现守则测试**：粒子图集里没有单纯的光（glow / ring / rune / flare / shock / hex），特效库里没有这样的配方，引擎、素材库、游戏里也没有任何一处去要它。纯 node 运行 |
| | `lingye.cjs` | **《灵野》测试**：战局里除了「朝谁走、瞄着谁、谁赢了」没有一处读阵营；同一方地、同样的队伍、同一个种子，从头到尾是同一场仗（回看靠它）；身边的自己人一样挨烧；七方野地换着种子搭，大半走得上去，放在哪儿都走得到对方；受了伤的往养它的地方去。需要先打包 lingye |
| | `assets.cjs` | **素材测试**：在素材预览里把目录中的每个素材展示一遍，任何一个生成或绘制时报错就失败；可按分类存截图 |
| `preview/` | `main.js` | **素材预览**：浏览素材库目录——模型上转台、贴图与图标看原图、特效循环播放、音效、音乐和环境声试听、主题套到光照和天空上。只用引擎和素材库，不依赖任何游戏 |

架构图里的**场景编辑**还没有做。

## 用法

```bash
node tools/build/build.mjs <目录名>          # 打包 games/<目录名>
node tools/build/build.mjs --preview       # 打包素材预览 → dist/preview/（可与目录名同用）
node tools/build/layers.mjs                # 只做分层检查

node tools/test/engine.mjs                 # 引擎里省下的计算与原式等价
node tools/test/evolve.mjs                 # 元素演化规则
node tools/test/motor.mjs                  # 走、摔、撞、跳、放下
node tools/test/elbow.mjs                  # 单位画在哪儿
node tools/test/matter.mjs                 # 表现守则：没有光圈
node tools/test/lingye.cjs                 # 《灵野》：不读阵营、同种子同一场仗、处处走得通（需要先构建 lingye）
node tools/test/assets.cjs [截图目录]       # 需要先 --preview 构建

node tools/make/pictures.cjs lingye        # 重拍地貌与小像（需要先构建）
python tools/make/fonts.py lingye <得意黑.woff2> <小薇.woff2>
```

`lingye.cjs`、`assets.cjs`、`pictures.cjs` 需要 `playwright`（及其 Chromium），`fonts.py` 需要 `fonttools` 与 `brotli`，其余都是纯 node。
