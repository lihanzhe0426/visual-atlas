# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/the-last-boring-slide.html`（S07，5,039,647 B） |
| 取用范围 | 演讲者 UI L12–26、`#stage / #ui` 骨架 L28–29、后期 uniform L4329、转场名与节拍计数（`beats:` 13 处、`dur:` 61 处） |
| 改动 | 未取用任何混淆代码；八种转场按行为观察重新实现；音频全部去掉；场景文案与图表数据不取 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段（user-confirmed） |

## 明确的边界

**没有解包。** 原件运行时全量压缩混淆，L4341 单行 87,079 字符，无 sourcemap。还原源码的收益远低于成本，本条目只做行为观察与等价重写。

**八种转场是视觉等价，不是逐帧还原。** 原件转场由 canvas/WebGL 的渲染状态驱动，本条目用 CSS 的 `opacity / clip-path / transform / mask` 重写。观感上能区分八种，但位移曲线、边缘噪声、色差与音效都不一致。任何「与原件一致」的说法都不成立。

## 取用并有改动

- `.notes / .over / .help / .toast / .load`（L12–26）：保留结构与网格写法；颜色换成 `tokens/` 槽位；`.over` 的 `repeat(auto-fill, minmax(min(260px,100%),1fr))` 与 `aspect-ratio:16/9` 原样保留（列宽变成 `--thumb-min`）。
- `#stage / #ui` 骨架（L28–29）：保留 fixed 满屏 + `pointer-events` 分层，改为 `#ui` 内的按钮可点。
- 后期 uniform 名（L4329）：`uBloom uGrain uCA uHal uVig uTone uSat uCon uFade uFadeC uLift uGain uExp` 全部列出；只对 `uGrain` 与 `uVig` 做了 CSS 模拟，其余保留为读数。
- 八种转场名（`enterWith`）：`fade / wash / fold / tear / slam / flaps / line / daybreak` 原样保留。
- 节拍模型：`advance()` 先推进 beat、beat 用尽才换场景。本条目把它实现为 `state.si` 与 `state.bi` 两个独立索引，后退同样先退 beat。

## 未取用

- L53 的 3.4 MB 单行 base64（9 套字体 + 14 张 JPEG），未读取。
- L4341 的混淆运行时、13 个场景的文案与图表数据、标题。
- 每种转场的程序化音效（`h("pink",...)`、`h("rip",...)`、`h("brown",...)` 等）。
- WebGL 后期管线与着色器。demo 用 `filter: contrast() saturate()` + 噪点层 + 暗角层近似，不是同一条 pass。

## 重新实现

- 八种 CSS 转场的关键帧（`src/transitions.css`）。
- 两级状态机与转场提交逻辑（`src/transitions.js`）。
- 舞台上的八个场景是自拟的占位版式，用于展示转场，不对应原件任何一页。
- 颗粒层用内联 SVG `feTurbulence` 生成，不是原件的 `hash13` 噪声。
- 节拍进度条是自加的提示，原件没有这个 UI；它不自动翻页，只显示当前拍的时长。

## 与原始件的差异（一句话版）

结构与参数名对应，视觉与运行时不对应：原件是 WebGL 幻灯片，本条目是纯 CSS 的转场实验台。

补一条工程说明：demo 为了保持单文件，把两级状态机内联在页尾；`src/transitions.js` 是抽出的可复用版本，逻辑一致但没有被 demo import。改节拍规则时两边要同步。

## 没做到的部分

- 没有还原转场期间的相机运动、景深、色差与半调印刷。
- 没有还原 `uTone` 的 AgX 曲线、`uBloom` 的多级模糊、`uCA` 的径向色差；CSS 只能近似对比度与饱和度。
- 没有做双屏备注窗口（`P` 键）与深链 `#scene-beat`。
- 没有做自动播放（`A`）与黑屏（`.`）。
