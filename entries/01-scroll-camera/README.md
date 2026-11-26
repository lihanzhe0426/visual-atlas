# 滚动驱动的折线镜头跟随

## 它解决什么问题

讲一条推进曲线时，静态图只给出首尾两个点，中间为什么拐弯、在哪停过，听众看不出来。

把滚动区间当成时间轴：路径逐段描出，焦点沿路径移动，整个图形反向平移并缩小。观众跟着焦点走完一遍，弯折处才有停留。

## 怎么跑

零依赖。用浏览器打开 `demo/index.html`，向下滚动。页面分三段：`#s1` 50vh 提示、`#s2` 300vh 的 pin 区间、`#s3` 100vh 收尾。

`#s2` 里用 `position: sticky` 把 SVG 固定在视口，进度由 `-stage.getBoundingClientRect().top / (stage.offsetHeight - innerHeight)` 算出。截图时可以加 `?p=0.55` 直接落到区间中段（仅用于静帧）。

## 怎么改

| 参数 | 默认 | 影响 |
|---|---|---|
| `pinVh` | 300 | pin 区间高度，180 到 400vh |
| `startScale` | 2.0 | 进入时的放大倍数 |
| `endScale` | 0.4 | 收尾缩放 |
| `ease` | `expo.inOut` | 镜头与描边的缓动 |
| `drawUniform` | `false` | 描边是否匀速 |
| `stagger` | 0.06 | 圆点弹出间隔，单位是进度值 |
| `focusRadius` | 12 | 焦点圆环半径，按 1/s 反补 |

改 `demo/index.html` 顶部的 `CONFIG`。复用版本在 `src/scroll-camera.js`，`createScrollCamera({ stage, svg, points, config })` 会自己生成网格、路径、圆点与焦点。

镜头部分的算式只有三行：

```
pan   = translate(-focus.x, -focus.y)
scale = translate(anchor + (1 - s) * focus, 0) * scale(s)
anchor 从画面中心插值到「整图居中时的焦点位置」
```

外层 `<g>` 做反向平移，内层 `<g>` 做缩放与锚点补偿。两层分开是为了让缩放围绕焦点发生，而不是围绕 viewBox 原点。

## 变体

| 名称 | 说明 |
|---|---|
| 只竖向推进 | 去掉缩放与锚点漂移，只留描边与焦点平移 |
| 降级静态 | `prefers-reduced-motion` 下直接落到 p=1，整图淡入 |
| 双序列对照 | 两条路径共用 pin，第二条延迟 0.1 进度起笔 |

## 已知坑

`sticky` 的祖先不能有 `overflow: hidden`，否则整段滚过时图会直接滑走。反向平移要放在 `<g>` 上，放在 `<svg>` 上会被 viewBox 裁掉。

其余四条（smooth 滚动抢位置、iOS resize、弧长与 x 比例错位、组缩放放大字号）见 `meta.json` 的 `pitfalls[]`。
