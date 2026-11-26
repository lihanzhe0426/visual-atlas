# 新增一个条目

## 五步

1. 复制 `entries/_template/`，目录名 `NN-slug`（两位数字 + 连字符小写）。
2. 改 `meta.json`。`one_liner` 写「解决什么问题」，不写「这是什么」。
3. 写 `demo/index.html`：单文件、零外链、双击能开。从原始件里抽出来的最小可运行版本。
4. 写 `README.md`（三段）与 `PROVENANCE.md`（取用了哪些文件、哪些行、改了什么）。
5. `python scripts/verify_assets.py --only NN-slug`，再 `python scripts/build_index.py`。

## 六件套

| 文件 | 缺了会怎样 |
|---|---|
| `README.md` | 下次看见条目不知道怎么跑 |
| `meta.json` | AI 索引不到，条目等于不存在 |
| `PROVENANCE.md` | 三个月后不知道这段代码哪来的 |
| `demo/index.html` | 无法判断效果 |
| `src/` | 无法复用，只剩一张图 |
| `preview/thumb.png` | 目录页没法看 |

## 硬性要求

- **零外链**。不引 CDN，字体走系统栈。`verify_assets.py` 会扫 `http` 链接。
- **单 demo 单 WebGL 上下文**。滚出视口就 `loseContext()`。超过 4 个上下文要考虑同页共存。
- **不新增色值**。色值只能来自 `tokens/`。需要用色时引用槽位名。
- **`integration` 要诚实**。只有真能把 `src/` 贴进别人项目才能写 `copy-paste`；
  需要改架构才能用的写 `needs-rewrite`；只有文字说明的写 `concept-only`。
- 从原始件整段搬来的代码放 `src/vendor/`，并在 `PROVENANCE.md` 里写明文件与行号区间。

## 技法标签词表

`meta.json` 的 `tags.technique` 只能从这里取，新词先加进本表再使用。
词表受控的理由不是洁癖：索引靠它做倒排，同义词会让检索漏掉一半。

**滚动与时间**

`scroll-pin` `scroll-timeline` `camera-follow` `stagger` `typewriter` `state-machine`

**CSS 能力**

`css-has` `css-counter` `css-property` `preserve-3d` `color-mix` `container-query`
`mask-image` `clip-path` `blend-mode` `fe-turbulence` `fe-displacement` `writing-mode`

**SVG 与 Canvas2D**

`svg-path-draw` `svg-filter` `dft-outline` `glyph-atlas` `wave-equation`

**WebGL / WebGPU**

`gpu-fluid` `gray-scott` `sdf-raymarch` `verlet-cloth` `xpbd` `particle-system`
`strange-attractor` `atmosphere-scattering` `procedural-geometry` `merged-geometry`
`shader-injection` `instanced-mesh` `tone-mapping`

**后处理**

`post-process` `bloom` `chromatic-aberration` `halftone` `vignette` `film-grain`

**界面系统**

`hud-overlay` `compass` `reticle` `panel-system` `type-scale` `safe-area`

**工程**

`degraded-fallback` `intersection-observer` `quality-tiers` `print-pagination`

## `use_case` 词表

用任务语，不用技法语。AI 检索时想的是「我要讲方法论流程」，不是「我要 scroll-pin」。

`封面转场` `方法论流程讲解` `架构图逐段拆解` `时间线推进` `数据规模对比`
`对照说明` `权威引述` `目录与导航` `长页叙事` `沉浸式展陈`
`交互演示` `界面系统` `移动端适配`

## `ppt_compat.verdict` 怎么判

| 值 | 判据 |
|---|---|
| `safe` | 静态版式，纯色与 1px 线，进 PPTX 不变形 |
| `screenshot` | 动效或渐变，但关键帧能截成图讲；必须写 `fallback` |
| `html_only` | 依赖滚动时间轴、实时交互；进 PPT 只剩一张图，讲不清 |
| `n-a` | 不是视觉资产（文档、规范） |

判 `safe` 要保守。判错成 `safe` 的代价是现场导出崩掉，判成 `screenshot` 只是多截几张图。
