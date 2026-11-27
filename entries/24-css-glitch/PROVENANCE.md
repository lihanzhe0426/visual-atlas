# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程页面，未落到 `sources/originals/`：`http://tympanus.net/Tutorials/CSSGlitchEffect/`（S15） |
| 取用范围 | `css/demo1.css` 第 9–12 行的 `--gap-horizontal` / `--gap-vertical` / `--time-anim`，第 17–22 行的第五层混合色，第 74–122 行的五层 `.glitch__img`，第 333–377 行的 `glitch-anim-text` 关键帧 |
| 改动 | 只取「多层 + clip-path 条带 + translate3d」的手法与 10px / 5px / 4s 三个量级；文字版、动态切片、text-shadow 色差、触发方式与控件全部重写 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段；本条目为技法复现，不复制原件的图片、字体与文案 |

## 抓取记录

访问日期 2026-11-27，VPN 开启，浏览器 UA。

| URL | 结果 | 用途 |
|---|---|---|
| `https://tympanus.net/codrops/hub/` | HTTP 200，328,300 B | 汇总站。`glitch` 与 `clip-path` 标签存在，确认 S15 的分类 |
| `http://tympanus.net/Tutorials/CSSGlitchEffect/` | HTTP 200，5,993 B | 页面标题是 `Image Glitch Effect | Demo 1`，不是文字故障；入口引用 `css/base.css`、`css/demo1.css`、`js/demo.js`、`js/imagesloaded.pkgd.min.js`，并外链 Google Fonts |
| `.../css/demo1.css` | HTTP 200，10,800 B，388 行 | 五层 `.glitch__img`、`glitch-anim-1/2/3/text` 四组关键帧、`--gap-horizontal: 10px`、`--gap-vertical: 5px`、`--time-anim: 4s`、`--delay-anim: 2s` |
| `.../css/base.css` | HTTP 200，6,457 B | 只用于确认 `@supports (clip-path: polygon(...))` 的降级提示；没有取样式 |
| `.../js/demo.js` | HTTP 200，1,252 B | 只做 `render` / `imgloaded` 类切换与方向键导航，不生成切片；证明效果本身是 CSS |
| `https://tympanus.net/codrops/?p=33498` | HTTP 200，151,580 B | 文章。作者 Manoela Ilic，2017-12-21；正文写明「several layers of images where each one will have a clip-path, a blend mode and a translation」 |

### 页面与题目的差异

任务里给的路径是 `CSSGlitchEffect`，实际返回的是同一系列的 **Image Glitch Effect** Demo 1：五层图片、`background-blend-mode`、`#af4949` 的第五层闪光，没有 `text-shadow`。文章标题仍是 CSS Glitch Effect，技法描述与任务一致。本条目按文章描述保留 `clip-path` 条带 + 位移 + 混合的结构，把图片换成文字，并按任务要求补上 `text-shadow` 色差。

## 取用明细

| 原始位置 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| `demo1.css` L9–L12 | `--gap-horizontal:10px`；`--gap-vertical:5px`；`--time-anim:4s`；`--delay-anim:2s` | `meta.json` 的位移与周期默认值、demo 的 10px / 4s | 保留量级；垂直位移缩到横向的 0.1，避免条带上下穿插 |
| L17–L22 | 第五层 `background-blend-mode: overlay`，色值 `#af4949` | `.is-band` 的背景带 | 不复制色值；改成 `--accent` 的 6% 透明叠加，避免新增色板 |
| L74–L122 | `.glitch__img` 五层，每层 `top/left` 负偏移、`width/height` 加两倍 gap，第二层起 `opacity:0`，加载后挂 `glitch-anim-1/2/3` | `.glitch-title__slice` 的生成逻辑 | 五层固定结构改成 k 条按百分比切开的条带；不再需要图片预加载类 |
| L124–L331 | 三组图片关键帧，每 2% 换一个 `polygon()`，大多数是 `0 15%,100% 15%,100% 15%,0 15%` 这种零高度条带 | `.slice` 的 `clip-path: inset(top 0 bottom 0)` | 硬编码的二十多个多边形改成一条 `inset()`，由 `--top` / `--bot` 驱动 |
| L333–L377 | `glitch-anim-text`：`translate3d(calc(-1*var(--gap-horizontal)),0,0) scale3d(-1,-1,1)`，配 `polygon(0 20%,100% 20%,100% 21%,0 21%)` 等条带；9.9% 处回到 `scale3d(1,1,1)` | `.glitch-title__slice` 的关键帧与 `--dx` | 去掉整体镜像 `scale3d(-1,-1,1)`；改成每片独立的 `--dx`，并在 `steps(1,end)` 下跳变 |
| L378–L386 | `glitch-anim-flash`：前 5% 的 `opacity .2` 与位移 | 无 | 没有闪光层；它的作用是整屏提亮，会盖掉文字细节 |

## 改动记录

- 2026-11-27 建条目。抓页面与 `demo1.css`，取出条带写法、10px/5px/4s 三个量级与 `glitch-anim-text` 的节奏；把图片层改成文字层，补 `text-shadow` 色差、触发方式、关闭开关与 reduce-motion 降级。

## 与原始件的差异

**是否重写：是，除条带手法与三个量级外全部重写。**

- **对象不同。** 原件处理的是图片（`.glitch__img` 的 `background: url(../img/img1.jpg)`），本条目处理文字。文字没有图片的连续色块，条带错位会直接切断笔画，所以位移幅度要按字重收，不能照搬 10px。
- **层数不同。** 原件固定五层，每层一条时间线；本条目按切片数量生成 3–32 层，层数变化时重建 DOM。原件的五层是「同一张图的不同裁切」，本条目是「同一行字的不同条带」。
- **色差来源不同。** 原件靠 `background-color` + `background-blend-mode`（第五层 `overlay`，`#af4949`）；本条目没有图片背景，改用 `text-shadow` 与 `mix-blend-mode: screen` 的 ghost 层。色值不复制，红蓝分别取 `--warn` 与 `--focus`。
- **没有镜像。** 原件的 `glitch-anim-text` 在 0% 与 9.9% 用 `scale3d(-1,-1,1)` 把整行字翻面，形成一帧「倒影」。本条目去掉镜像，只保留条带平移，因为中文标题翻面后几乎不可读。
- **触发与降级是新增的。** 原件只有「加载后一直播」；本条目有常驻、悬停、定时随机三种触发，以及关闭动画与 `prefers-reduced-motion` 的自动降级。
- **字体不同。** 原件外链 Google Fonts 的 IM Fell English 与 Playfair Display；本条目用系统字体栈，避免任何网络请求。

## 没有验证的部分

- 没有在浏览器里打开原件的 Demo 1 做视觉对照，只读了 HTML/CSS/JS 源码；原件的五层叠加在真实图片上的观感未逐帧比对。
- `index2.html` 与 `index3.html` 两个变体没有抓取，本条目没有用到。
- 原件在 Safari 与 Firefox 下 `clip-path` 的像素对齐没有实测；本条目只在 Chrome 120 的 headless 截图中确认了条带与色差。
- `mix-blend-mode: screen` 在文字上的实际颜色受底色影响，截图确认了深色底，浅色底未测。
- 原件的 `#af4949` 闪光层没有实现，因此「整屏闪一下」的节奏与本条目不同。
