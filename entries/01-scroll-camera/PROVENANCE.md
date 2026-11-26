# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程来源，无本地原件。编号 `S01`，登记在 `sources/README.md` 的「远程来源编号」表 |
| 地址 | https://codepen.io/creativeocean/pen/jEVVvOr （Scroll Graph） |
| 访问日期 | 2026-11-26 |
| 取用范围 | CodePen 页面未在本地归档，也没有抓取整页副本。依据其 JS 面板的 20 行时间轴结构重写：`gsap.quickTo` 两次、`gsap.timeline` 的 ScrollTrigger 配置、五条 tween（graph 淡入、path 描边、focal-point 的 motionPath、dots 的 stagger、pov-scale 的缩放） |
| 改动 | 全部改为原生实现，未复制 GSAP 代码；数据与文案换成「项目里程碑推进」 |
| 授权 | 权利人已授权本仓库使用，用户确认；编号 `S01` 见 `sources/README.md` |

## 改动记录

- 2026-11-26 建条目。按原件 20 行的时间轴结构重写为 scroll + rAF + sticky，删除 GSAP、ScrollTrigger、DrawSVG、MotionPath 依赖。

## 与原始件的差异

原件依赖四个 GSAP 插件，demo 要求零外链，因此逐个替换：

| 原件 | 本条目 |
|---|---|
| `ScrollTrigger` 的 `pin: ".graph"`、`scrub: 1` | `position: sticky` 固定 SVG，`scroll` 事件算进度，`requestAnimationFrame` 做 lerp |
| `gsap.quickTo(..., "x", { duration: 0.3 })` | `current += (target - current) * 0.14`，每帧逼近目标 |
| `.from(".path", { drawSVG: 0 })` | `stroke-dasharray` 设为路径总长，`stroke-dashoffset` 由进度驱动 |
| `.to(".focal-point", { motionPath: ".path" })` | `path.getPointAtLength(progress * totalLength)` |
| `.from(".dots *", { attr: { r: 0 }, stagger: 0.102 })` | 圆点用 CSS `transform: scale()`，每个点写 `transition-delay` |
| `ease: "expo.inOut"` | 手写 expo.inOut、cubic.inOut、linear 三档 |
| 原件的示例数据 | 换成六个中性里程碑：立项、调研、原型、内测、发布、复盘 |

另外三处是本条目自己的处理，不是原件内容：

1. **反向平移与缩放分两层 `<g>`**。外层 `translate(-focus)`，内层 `translate(anchor + (1 - s) * focus) scale(s)`。这样缩放围绕焦点发生，不会被 viewBox 原点拉飞。
2. **线宽、圆点半径、字号按 `1/s` 反补**。组缩放会一起放大这些属性，不反补的话收尾时标签只有 5px 高。
3. **首屏保留 0.22 的底图透明度**。原件从 0 淡入，进入区间前整块是空的；这里留一点轮廓，长页缩略图不至于全黑。`?p=` 参数只用于静帧截图，不影响正常滚动。

原始件的页面结构（三个 section、50vh / 300vh / 100vh）保持不变，这是效果成立的前提。
