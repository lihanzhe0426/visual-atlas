# 球面六边形星球

## 它解决什么问题

把一颗星球切成几千块地砖，逐块上色、逐块画，是这类效果最直觉的做法；几千个 mesh 就是几千次 draw call，还没等海面动起来，帧率先掉到个位数。

这个条目用两条约束把它压回一次性开销：所有格子的几何在构建期合并成一个顶点缓冲，运行时只发一次绘制；每格的局部基由切平面算出，于是同一段挤出代码既能贴到赤道，也能贴到极附近。

## 怎么跑

零依赖，用浏览器打开 `demo/index.html`。没有构建步骤，也不引 CDN 的 three.js：几何与着色器都是手写的 WebGL2。

- 拖拽旋转，滚轮缩放，「重置视角」回到初始机位。
- 右上角三个读数在运行时更新：六边形数、draw call 数、顶点数。
- 五个滑杆对应 `meta.json` 的 `params[]`。改细分与海洋阈值会重建缓冲，其余只改 uniform。

单个 WebGL2 上下文。没有 WebGL2 的设备上画布隐藏、显示一句说明，不留黑屏。

## 怎么改

| 参数 | 默认 | 影响 |
|---|---|---|
| `detail` | 10 | 二十面体每面的细分行数。顶点数 10·d²+2，d=10 时 1002 个格子 |
| `ocean` | 0.08 | fbm 低于此值的格子判为海面。调低陆地变多，调高整颗球变水 |
| `wave` | 0.50 | 顶点着色器里海面的正弦位移幅度，0 时海面静止 |
| `band` | 0.11 | 陆地配色的高程跨度。调小则雪线压低，山尖大面积发白 |
| `spin` | 0.06 | 未拖拽时的自转角速度 |

几何在 `src/hexsphere.js`：`buildCells(rows)` 出格子，`buildPlanetGeometry()` 出合并后的 Float32Array（position 3 + normal 3 + type 1）。着色器原文在 `src/planet.vert` 与 `src/planet.frag`，与 demo 内联的那两份逐字一致，改动时两处同步。

demo 用的是原生 WebGL2 的缓冲布局，搬进 three.js 项目要换成 `BufferGeometry` 与 `onBeforeCompile`，所以 `runtime.integration` 判 `needs-rewrite`；`buildCells` 与噪声函数是纯 JS，可以原样拿走。

## 变体

| 名称 | 说明 |
|---|---|
| 静态图版 | 冻结 `uTime`、停掉 rAF，只渲一帧用于截图，配 `ppt_compat` 的 screenshot 判定 |
| 低细分移动端版 | `detail` 取 8，顶点数降到约 5 万，关掉抗锯齿，滚轮缩放改双指 |
| 云层版 | 每个 hex 单独一个 mesh，按 fbm 采样逐帧切 `visible`；draw call 从 1 变成格子数，只在截图时值得 |

## 已知坑

球面上不可能只用正六边形铺满：欧拉公式决定了必然存在 12 个五边形，位置正好在二十面体的 12 个顶点上。按六边形假设写的邻接或 UV 会在这 12 处错位。

顶面与侧壁若共用顶点，法线会被平均，`step(dot(normal, position), 0.7)` 的判定在交界处落在 0.6 到 0.8 之间，颜色忽明忽暗。把三角形展开成独立顶点、法线取面法线，才稳定。

其余四条（细分增长的量级、构建期阻塞、`onBeforeCompile` 的 chunk 名依赖、隐藏海面格的浪费）见 `meta.json` 的 `pitfalls[]`。
