# CSS 切片故障

## 它解决什么问题

给标题加故障感，最省事的做法是整段 `filter` 或叠一张噪点图，结果是字先糊掉，故障感还没出来。

> 切片数量、位移、色差、周期四个量挤在一个关键帧里，调的时候只能整体加码；想收一点，字又变回完全干净的样子。

这里把四个量拆开：标题被切成若干百分比条带，每片有自己的横向位移，色差由两层 `text-shadow` 与两层 ghost 副本承担，周期只控制抖动节奏。关闭动画后就是可读的静态标题，方便做对照。

## 怎么跑

零依赖。浏览器打开 `demo/index.html`；样式引用 `../../../tokens/` 的槽位表，没有网络请求，也没有外部字体。

- 舞台上的标题是唯一被处理的元素，正文与页脚保持常规排版；
- 参数栏的五组控件实时写进 CSS 变量，切片数量变化时重建条带；
- 「关闭动画」把切片与色差层一起隐藏，留下干净的标题；
- 系统偏好 `prefers-reduced-motion` 命中时，自动勾选关闭并把 JS 定时器一起清掉。

`src/glitch.js` 是可复用的控制器，`src/glitch.css` 是视觉层：

```js
var g = GlitchTitle.mount(document.querySelector('.glitch-title'), {
  stage: document.querySelector('.glitch-stage'),
  slices: 14,
  amp: 10,
  ca: 6,
  cycle: 4,
  trigger: 'always'
});
g.set({ slices: 20, ca: 4 });
g.off(true);
```

## 三层结构

| 层 | 作用 | 关键属性 |
|---|---|---|
| `.glitch-title__base` | 正常文字，决定盒子尺寸与基线 | 无动画，保证可读 |
| `.glitch-title__ghost` | 红蓝两层色差副本 | `mix-blend-mode: screen`，偏移由 `--ca` 控制 |
| `.glitch-title__slice` | 按百分比切开的条带，每片独立位移 | `clip-path: inset(top 0 bottom 0)` + `translate3d` |

切片层与 ghost 层都标了 `aria-hidden`，读屏只读 base 一次。条带边界用元素自身的百分比，不用 px，避免窗口变化后整体错位。

## 触发方式

| 值 | 行为 | 适用 |
|---|---|---|
| `always` | 抖动关键帧常驻，位移每周期重新随机 | 封面、展台循环播放 |
| `hover` | 指针进入舞台才启动，离开归零 | 交互演示、链接标题 |
| `random` | 每隔一个周期爆发约 210ms，再回到静置 | 演讲停顿、视频录制 |
| 关闭动画 | 切片与 ghost 全部隐藏，只剩 base | 静态对照、截图、reduce-motion |

## 怎么改

| 参数 | 默认 | 影响 |
|---|---|---|
| 切片数量 | 14 | 3–32。片数越多，条带越薄，故障越细碎 |
| 每片位移 | 10 px | 0–28。超过字重两倍后笔画会断开 |
| 色差偏移 | 6 px | 0–14。同时作用于 ghost 与 text-shadow |
| 动画周期 | 4.0 s | 1.5–8。也是定时随机的间隔基准 |
| 触发方式 | 常驻 | 常驻 / 悬停 / 定时随机 |

要换标题文字，同时改 HTML 里的 base、两层 ghost 与 `src/glitch.js` 的 `text` 来源；要换字号，只改 `.glitch-title` 的 `font-size`，条带是百分比，不需要重算。颜色只从 tokens 取，红蓝两色分别用 `--warn` 与 `--focus`。

## 已知坑

见 `meta.json` 的 `pitfalls[]`。最要紧的两条：

1. `clip-path` 的百分比相对元素自身盒子。换行、字体回退与 `line-height` 变化都会改变盒高，按 px 预算的条带会错位；切片数量变化时要重建。
2. `prefers-reduced-motion` 只停 CSS 动画，停不掉 `setInterval`。命中 reduce 时要把定时器清掉并归零位移，否则切片仍在跳。
