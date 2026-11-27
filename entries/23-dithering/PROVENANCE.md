# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程页面，未落到 `sources/originals/`：`https://tympanus.net/Tutorials/VisualizingDitheringThreejs/`（S15） |
| 取用范围 | 打包脚本 `assets/index-CMDRNX-q.js` 中 `thresholdMaps` 的 `bayer4x4` 与 `bayer8x8` 两个数组，以及顶点着色器里的 `step(ditheringThreshold, imageColor)` 比较式 |
| 改动 | 只取阈值数组与比较式；递归生成器、Floyd–Steinberg、线性光量化、Canvas2D 渲染、版面与控件全部重写 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段；本条目为技法复现，不复制原件的业务文案与图像 |

## 抓取记录

访问日期 2026-11-27，VPN 开启，浏览器 UA。

| URL | 结果 | 用途 |
|---|---|---|
| `https://tympanus.net/codrops/hub/` | HTTP 200，328,300 B | 汇总站。页面列出 `dithering` 标签（7 条）与 `glitch` 标签，确认 S15 的分类 |
| `https://tympanus.net/Tutorials/VisualizingDitheringThreejs/` | HTTP 200，2,723 B | 教程页。入口是 `<script type="module" src="./assets/index-CMDRNX-q.js">`，画面只有一个 `<canvas class="webgl">` |
| `.../assets/index-CMDRNX-q.js` | HTTP 200，781,230 B | Three.js 打包件。`bayer4x4` 在字符偏移 480,652，`bayer8x8` 在 480,985，`voidAndCluster` 在 481,224；`step(ditheringThreshold, imageColor)` 在 478,523 |
| `.../assets/index-BunX8IiE.css` | HTTP 200，2,676 B | 只用于确认页面是全屏 canvas，没有版面可复用 |
| `https://tympanus.net/codrops/?p=108906` | HTTP 200，182,026 B | 文章。作者 Damar Aji Pramudita，2026-04-01；正文说明 16 万个立方体的阈值比较 |

## 取用明细

原件 `thresholdMaps` 一共四张：`bayer4x4`、`halftone`（8×8）、`bayer8x8`、`voidAndCluster`（14×14）。本条目只用前两张里的 4×4 与 8×8：

- `bayer4x4.data`：`[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]`，原件按 `data.length`（16）归一化。
- `bayer8x8.data`：`[0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21]`，归一化除以 64。
- 原件着色器：`float ditheredColor = step(ditheringThreshold, imageColor);`，阈值与图像亮度比较后二值化；阈值来自实例属性，每个立方体一格。

原件把 4×4 与 8×8 写成行优先的字面量；按 `v*4 + [0,2,3,1]` 递归生成后，二者与原件数组逐项一致（已在 Node 里比对 4×4 与 8×8 的全部 64 个值）。本条目仍用生成器，确保 2×2 与 16×16 也能拿到，不手抄大表。

## 改动记录

- 2026-11-27 建条目。抓教程页与打包件，取出两张 Bayer 阈值表与 `step()` 比较式；写递归生成器、Floyd–Steinberg、线性光量化与四格 Canvas2D 界面。

## 标签选择

`rules/entry-authoring.md` 的技法词表里没有 `dithering`。这里选了 `halftone` 与 `post-process` 两个最接近的：前者同属「用空间点阵换色调」的家族，后者说明它发生在画面后处理阶段。两者都不精确——halftone 的网点形状与角度不在本条目里，dithering 也不一定在后处理阶段发生。检索时如果出现 `dithering` 或 `ordered-dither` 的同义词，应先把词补进词表，再替换这里的两个标签。

## 与原始件的差异

**是否重写：是，除阈值数组外全部重写。**

- **渲染方式不同。** 原件是 Three.js 的 16 万个实例化立方体，阈值映射到每个立方体的颜色，摄像机推进时观察整面墙从连续图变成点阵。本条目是 Canvas2D 逐像素处理，四格静态并排。没有 WebGL 上下文（`perf.webgl_contexts = 0`）。
- **没有动画时间轴。** 原件用 `uAnimationProgress` 把 `imageColor` 混到 `ditheredColor`，演示「一个像素如何跨过阈值」。本条目直接给出量化结果，用色阶滑杆代替时间轴。
- **Floyd–Steinberg 是新增的。** 原件只有阈值矩阵（含 halftone 与 void-and-cluster），没有误差扩散；在打包件里搜 `floyd` 没有命中。第四格是为了对照「有序」与「扩散」两类方法而补的。
- **源图是新的。** 原件用 `dithering_object-DpNWNKjB.jpg` 与一张 400×400 的网格；本条目用代码生成渐变与低频噪声，不含原件的图片与文案。
- **阈值归一化方式不同。** 原件除以 `data.length`，本条目用 `(M+0.5)/n²`，把阈值落在 `[0,1)` 的开区间里；否则 2 级时最亮一档取不到。
- **色阶数可调是新增的。** 原件是二值化（`step` 只输出 0/1），本条目把目标级数扩展到 2/4/8/16，用来观察「降精度」与「抖动」两个变量分开后的效果。

## 没有验证的部分

- 没有在浏览器里运行原件的 WebGL 场景，无法逐帧比对 16 万立方体的实际观感；只核对了源码里的阈值数组与比较式。
- 没有验证原件在移动端的降级策略；本条目不涉及。
- 原件文章提到的 `halftone` 与 `voidAndCluster` 两张表已抓到但没有使用，蓝噪声变体只写进了 `meta.json` 的 `variants[]`，没有实现。
- 线性光量化的视觉结果按 sRGB 传递函数推算，没有用色度计实测；不同显示器的 gamma 会让 2 级对照的中间调略有差异。
