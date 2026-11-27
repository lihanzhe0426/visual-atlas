# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/the-last-boring-slide.html`（5,039,647 B，5,902 行，编号 S07）|
| 取用范围 | 单 pass 后期片元 L4322–4328；`u` 默认值与 `post()` 参数映射在 L4329 |
| 改动 | 只取 13 个参数名、执行顺序与各自公式；着色器不复制，全部改成 CSS filter、渐变叠层与 SVG 噪声。画面换成新画的 CSS 几何构成 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段 |

## 取用明细

| 原始行号 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| L4322–4323 | `vec2 d=vUv-.5`；`uCA>0` 时按 `d*dot(d,d)*uCA` 分别采样 R/G/B | `--ca` 与 `.ca-stack` 三副本 | 三次方径向偏移改为 `scale(1±ca*0.028)` 的均匀缩放；通道分离用 `feColorMatrix`，合回用 `screen` |
| L4324 | `c+=b*uBloom*vec3(1+.35uHal,1,1-.35uHal); c*=uExp;` | `.bloom`、`.halo`、`--exp` | bloom 用整幅模糊副本近似（无亮部阈值、无 mip 链）；halation 做成同一副本的 `sepia` 版本；曝光用 `brightness()` |
| L4325 | `uTone>1.5` 走 ACES，`>0.5` 走 AgX | `--tone` 与 `--tone-con/--tone-sat` | CSS 无 tonemap，退化为三档对比度/饱和度系数；滑杆保留 0/1/2 |
| L4326 | `toSrgb` 后 `(c-.5)*uCon+.5`；`mix(luma,c,uSat)`；`c*uGain+uLift*(1-c)` | `filter: contrast()`、`saturate()`、`--gain`、`.lift` | contrast/saturate 公式一致；逐通道 gain 压成单标量 `brightness()`；lift 用 accent 纯色 `screen` 近似 |
| L4327 | `c*=1-uVig*smoothstep(.25,1.05,len(d*aspect*1.1))`；`mix(c,uFadeC,uFade)` | `.vig`、`.fade` | 暗角改成 `radial-gradient` 的椭圆衰减；褪色改成纯色层 opacity，`uFadeC` 用 `color-mix()` 在暗面与纸色之间取 |
| L4328 | `hash13(vec3(gl_FragCoord.xy,fract(uTime*7.3)*97))`，乘 `(1-abs(luma-.5))` | `.grain` | 逐像素 hash 改为 180×180 的 `feTurbulence` 平铺块 + `steps` 位移；中间调加权无法在 CSS 里复制，只在文档里说明 |
| L4329 | `{uExp:1,uBloom:0,uTone:1,uCon:1,uSat:1,uVig:0,uGrain:0,uCA:0,uHal:0,uFade:0,uLift:F,uGain:F(1),uFadeC:F}`；`post()` 里 `uBloom=y/c*1.6` | `meta.json` 的 `params[].default` | 原件默认全关；demo 给一组能看出效果的初值（bloom 0.42、grain 0.14 等），并在 README 注明这不是原件默认 |

## 改动记录

- 2026-11-27 建条目。从 L4322–4329 抽出 13 个 uniform 的名称、顺序、公式与默认值，写成 CSS 近似层与 13 滑杆面板；未复制任何 GLSL。

## 与原始件的差异

**是否重写：是，全部重写。** 原件是 three.js 场景之后的一次全屏片元 pass，输入是渲染纹理 `tA` 与降采样亮部 `tB`；本条目没有 3D 场景，也没有离屏缓冲，输入是一段纯 CSS 几何构成的 DOM。

- **bloom 没有阈值与 mip 链。** 原件先做多级降采样、再逐级上采样相加，只有超过 `threshold` 的亮部进入 bloom；这里把整幅画面模糊后 `screen` 回去，暗部也会被抬一点。这是最明显的一处不等价。
- **色差是均匀缩放，不是径向三次方。** 原件的偏移在中心为零、边缘最快；`scale` 的偏移与半径成正比，所以中心也会有轻微色边。半径小的时候看不出来，全屏大字会露馅。
- **`uTone` 只有三档系数。** AgX 与 ACES 的高光滚降、色相偏移都没有复制，只能用 `contrast()` 与 `saturate()` 模拟「压高光、退饱和」的方向。
- **`uLift` 与 `uGain` 被压成一维。** 原件都是三分量，可以只抬红不抬蓝；这里的滑杆只能整体抬或整体乘。
- **颗粒是静态块位移，不是逐帧哈希。** 原件的噪声每个像素每帧都变；这里是一块 180×180 的噪声按 `steps(3)` 平移，近看能看出重复，远看足够。
- **画面是新的。** 太阳、色带、棋盘与小字都是为了暴露参数而画的探针，不来自原件的 13 个场景，也不含原件的文案与图表。
