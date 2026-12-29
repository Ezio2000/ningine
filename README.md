# ningine

一个自研 3D 引擎，以及站在它上面的玩法框架、素材库和游戏。目前 `games/` 里还没有游戏。四层，自上而下单向依赖：

```
┌───────────────────────────────────────────────────────────────┐
│  Games  游戏                                     games/*      │
│      （暂无）                                                 │
└───────────────┬────────────────────────────────┬──────────────┘
                ▼                                ▼
┌──────────────────────────────┐ ┌──────────────────────────────┐
│  Gameplay Framework 玩法框架 │ │  Asset Library  素材库       │
│  packages/gameplay           │ │  packages/assets             │
│                              │ │                              │
│  元素反应、伤害、索敌        │ │  角色、建筑、自然环境        │
│  状态、投射物、角色位移      │ │  材质、贴图、动画、特效      │
│  战斗归因、元素演化、回放    │ │  音效、音乐、图标、主题      │
└───────────────┬──────────────┘ └───────────────┬──────────────┘
                ▼                                ▼
┌───────────────────────────────────────────────────────────────┐
│  Ningine Engine  技术引擎                    packages/engine  │
│                                                               │
│  Core    Render   Physics      Animation   Audio              │
│  Input   World    Navigation   Mesh        Resources          │
└───────────────────────────────┬───────────────────────────────┘
                                ▼
                   Three.js / WebGL / Web Audio

┌───────────────────────────────────────────────────────────────┐
│  Tools & Editors  工具                             tools/     │
│  素材预览、性能分析、自动化测试、构建、调试                   │
└───────────────────────────────────────────────────────────────┘
```

| 层 | 位置 | 包名 | 说明 |
| --- | --- | --- | --- |
| 游戏 | [`games`](games) | — | 每个游戏一个目录，目前为空 |
| 玩法框架 | [`packages/gameplay`](packages/gameplay) | `@ningine/gameplay` | 不止一个游戏用得上的规则与机制：不画画面、不出声音、不认识任何素材 |
| 素材库 | [`packages/assets`](packages/assets) | `@ningine/assets` | 运行时生成的角色、建筑、自然物、材质、贴图、特效与图标，场景主题、本地配乐和音效 |
| 引擎 | [`packages/engine`](packages/engine) | `ningine` | 渲染后端为 three.js，其余自研：风格化渲染、程序化世界、SDF 建模与骨骼动画、刚体物理、自由寻路、Web Audio 混音 |
| 工具 | [`tools`](tools) | — | 构建、分层检查、测试、素材预览 |

## 分层规则

**一层只能用它下面的层。** 具体到 import：

| 谁 | 可以 import |
| --- | --- |
| `games/*` | `@ningine/gameplay`、`@ningine/assets`、`ningine` |
| `packages/gameplay` | `ningine`（不能碰素材库：规则不认识长相） |
| `packages/assets` | `ningine`（不能碰玩法框架：长相不认识规则） |
| `packages/engine` | `three` |

玩法框架与素材库互不相识，由游戏把二者接在一起（例如：框架的 `Ballistic` 只管抛物线怎么飞，游戏里的火球继承它，再用素材库的 `FX` 画出拖尾和爆炸）。
这条规则由 `tools/build/layers.mjs` 检查，构建前自动执行，违反就不打包。

## 运行

```bash
npm install
npm run build -- <目录名>   # 分层检查 + 打包 games/<目录名> → dist/index.html + dist/game.js + dist/audio/
npx serve dist       # 或任意静态服务器
```

```bash
npm run dev -- <目录名>     # 未压缩 + sourcemap，监听改动
npm run preview      # 打包素材预览 → dist/preview/（不需要有游戏）
npm run check        # 只做分层检查
npm test             # 引擎等价测试 + 元素演化规则单测 + 站位单测 + 表现守则 + 素材测试（最后一项需要 playwright）
```

请通过静态服务器打开游戏，并将 `dist/audio/` 随页面一起部署。浏览器要在首次点按后才允许出声。运行 `npm run preview` 后，可在 `/preview/` 的「音乐」「环境声」「音效」中逐项试听。

工具的完整说明见 [`tools/README.md`](tools/README.md)。

## 新增一个游戏

在 `games/` 下建目录（`package.json` 依赖三个包，入口 `src/main.js`，页面 `index.html`），然后 `node tools/build/build.mjs <目录名>`。
游戏里只放这个游戏独有的东西：关卡、数值表、单位行为、界面、流程。发现某段规则第二个游戏也要用，就把它下沉到玩法框架；某个模型或特效要复用，就下沉到素材库；和画面、世界、物理打交道却不涉及任何规则的（地形怎么塑、桥怎么架、镜头怎么取景、世界里的标记怎么画），下沉到引擎。
