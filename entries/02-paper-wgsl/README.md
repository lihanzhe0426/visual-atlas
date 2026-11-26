# 三种纸感着色器

## 它解决什么问题

屏幕上的图太干净，边缘平直、底色均匀，放在展陈页里像直接贴上去的。

纸张的线索来自三处：表面被弯折、纤维在侧光下有凹凸、靠近看时局部被放大。这个条目把三件事拆成三个可切换的片元着色器，参数独立，可以只取其中一种。

## 怎么跑

零依赖。用浏览器打开 `demo/index.html`。

顶部三个按钮切换纸张扭曲、纸纹浮雕、透镜畸变；底部滑杆调强度、纹理频率与光照方向。`?mode=1` 可以直接落在浮雕模式，方便截图。

画布是 WebGL2，单个上下文。没有 WebGL2 时页面显示静态提示，不报错也不留空白。

## 怎么改

| 参数 | 默认 | 影响 |
|---|---|---|
| `warpFreq` | 3.4 | 噪声频率，越高褶皱越碎 |
| `warpAmp` | 0.06 | UV 扰动幅度，过大扯断细线 |
| `lightAngle` | 135 | 浮雕方向光角度 |
| `reliefDepth` | 0.30 | 浮雕深度，过大像迷彩 |
| `lensRadius` | 0.34 | 透镜半径 |
| `lensStrength` | 0.9 | 放大强度与色散 |
| `paperScale` | 1.0 | 纸纤维频率倍率 |

着色器在 `demo/index.html` 的 `<script id="fs">` 里，同一份文本也放在 `src/paper-fragment.glsl`。顶点着色器只画一个覆盖屏幕的三角形，没有顶点缓冲。

上游 WGSL 原文在 `src/vendor/`，没有改动。它依赖 `@lama/domgl` 的材质与后处理接口，不能直接贴进普通 WebGL 页面，所以 `runtime.integration` 写的是 `needs-rewrite`。WGSL 到 GLSL 的逐函数对应关系见 `src/README.md`。

## 变体

| 名称 | 说明 |
|---|---|
| 纯纸纹 | `warpAmp = 0`，只留纤维与浮雕，适合做正文底 |
| 静态截图版 | 冻结 `uTime`、停掉 rAF，只渲染一帧用于导出 |
| 透镜叠浮雕 | 透镜结果再进浮雕 pass，放大区也有纸纹 |

## 已知坑

没有 WebGL2 时不能只留一个空 canvas，要先检测再显示静态提示。片元着色器的 `highp` 在部分移动 GPU 上不可用，需要 `GL_FRAGMENT_PRECISION_HIGH` 判断后回退 `mediump`。

其余四条（低精度哈希的带状重复、透镜边缘黑边、DPR 导致的纸纹模糊、headless 截图的软件渲染）见 `meta.json` 的 `pitfalls[]`。
