# src — 纸感着色器

| 文件 | 作用 |
|---|---|
| `paper-fragment.glsl` | 与 demo 的 `#fs` 同一份 GLSL ES 3.00 片元着色器，可直接编译 |
| `vendor/paper.ts` | 上游 WGSL：`paperWarp` 纸张扭曲、`paperSheet` 纸纹 |
| `vendor/paperPost.ts` | 上游 WGSL：纸纹浮雕与方向光后期 |
| `vendor/lens.ts` | 上游 WGSL：透镜畸变与色散 |

`vendor/` 三个文件是原文，不改动、不参与运行。demo 与 `paper-fragment.glsl` 是 GLSL 重写。

## 编译与传参

着色器只有一个 fragment stage。顶点着色器用 `gl_VertexID` 生成覆盖屏幕的三角形，不需要顶点缓冲：

```glsl
const vec2 pos[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
gl_Position = vec4(pos[gl_VertexID], 0.0, 1.0);
```

uniform：

| 名称 | 类型 | 含义 |
|---|---|---|
| `uRes` | vec2 | CSS 像素尺寸，用于颗粒密度与宽高比 |
| `uTime` | float | 秒。仅扭曲模式使用 |
| `uMode` | int | 0 扭曲、1 浮雕、2 透镜 |
| `uAmp` | float | 扭曲幅度 |
| `uFreq` | float | 噪声频率 |
| `uLight` | float | 光照方向，弧度 |
| `uDepth` | float | 浮雕深度 |
| `uRadius` | float | 透镜半径，按短边归一 |
| `uLens` | float | 透镜强度 |
| `uPaper` | float | 纸纤维频率倍率 |

## 与上游的对应

- `paperWarpField` 的噪声扰动与旋涡项对应 `warpMode()`，去掉指针 `hand` 与条纹形状。
- `paperSheet` 的 `crumpled` / `sheetFolds` 对应 `paperBase()` 与 `reliefMode()` 的 fbm 高度场，折叠简化为有限差分法线。
- `paperPost` 的 `fs` 对应 `reliefMode()`，去掉 dye 纹理遮罩与滚动偏移。
- `lens.shade` 对应 `lensMode()`，17 次色散采样减到 3 次通道偏移。

上游依赖 `@lama/domgl` 的 `Post` 与 `MaterialDef` 接口，不能直接贴进普通 WebGL 页面，所以 `meta.json` 的 `runtime.integration` 是 `needs-rewrite`。

## 移植时容易踩的两点

`mediump` 下 sin 哈希的低位不够，颗粒会出现规则条纹，叠两层不同频率的 fbm 可以掩盖。透镜的所有采样坐标必须 `clamp` 到 [0,1]，越界采样在部分驱动上返回黑色而不是边缘颜色。
