# S07 The Last Boring Slide — 解剖报告

归档件：`sources/originals/the-last-boring-slide.html`｜5,039,647 B｜SHA-256 `c0219937cce2590e…`

## 一句话

全屏 canvas 幻灯片 deck，13 个场景约 61 个节拍。视觉极强，但**运行时全量混淆**，
本库只取三层可读的东西：演讲者 UI 的 CSS、八种转场的参数与节拍模型、单 pass 后期的 uniform 组。

## 依赖与自包含

- 零外链。唯一 `http://` 是 `w3.org/1999/xhtml` 命名空间，不产生请求。
- three.js **r187** 内嵌（L54 起，`qm="187"`）。
- **9 套字体 base64 内联**（L53 同一行）：`GeistMono-latin.woff2`、`Newsreader-roman/italic.woff2`、
  `geist-latin.woff2`、`anton.woff`、`jbmono700.woff`、`pixel.woff`、`unb300.woff`、`unb800.woff`。
  字体清单表在 L4341。加载函数 `M3(i="fonts/")` 带相对路径回退，但 `window.__FONTS` 已内联，永不触发请求。
- 体积构成：**L53 单行 3,564,538 字符，占全文 71%**，全是字体与 14 张 JPEG 的 base64。
- 离线可开，需 WebGL2。

## 结构

- `body{overflow:hidden}`（L7），单个 `<canvas id="stage">`（L28）+ `<div id="ui">`（L29）。
- 翻页不靠 CSS，靠 JS 状态机 `st`：`advance()/back()/go(n,{with,reverse,beat})/jump()/setAuto()/on()/info()`（L4341 尾部）。
  `advance()` 先推进节拍，节拍用尽才 `st.go(g+1,{with:t[g+1].enterWith||"fade"})`。
- 键位：`→/↓/Space/PageDown/Enter` 前进，`←/↑/PageUp/Backspace` 后退，`Home/End` 首尾，
  `F` 全屏，`A` 自动播放，`M` 静音，`N` 备注，`P` 副屏备注窗口，`O` 总览，`.` 黑屏。
- 深链：`history.replaceState(null,"","#"+scene+(beat?"-"+(beat+1):""))`。
- 总览浮层 `.over`：`grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))`，`aspect-ratio:16/9`（L15–19）。
- 规模：13 个场景 / 约 61 个节拍（`beats:` 13 处、`dur:` 61 处）。

场景清单：office(The Future of AI) / tower(The real chart) / boat(Anchor) / loop(The loop) /
swarm(A country of them) / dominoes(Thirty steps) / calendar(2027) / lamp(How far you can see) /
selectall(Select all) / aim(Aim) / futures(Two aims) / pile(You are here) / questions(Any questions?)

## 技法

### WebGL（three.js + 自写 GLSL，全在 canvas 内，CSS 基本不参与）

- 光线步进金属招牌/浮雕：90 步球体追踪 + 36 步软阴影 + AO（L4344–4350）
- 水面/湿润反射：`H(p)` 高度场 + `env(d)` 程序化环境球（L4351–4353）
- 体积天空/大气：`sky()/hazeCol()/fogAmt()/sunAt()/sunCol()/ambCol()`（L4369–4386）
- 纸/绢挂轴：`uS[48]` 片元 + `onSheet(k,q,lift,n)`（L4391–4399）
- 涂料/纸张纹理：`hash11/hash12/vnoise/fbm` + `fwidth` 抗锯齿接缝（L4402–4422、L5551–5555）
- 水墨扩散：`beads/rivulets/sliders/lip/drain` + Worley（L5750–5760）
- 粒子：instanced quad，`gl_InstanceID` 驱动（L5897–5899）

### 后期（单 pass，L4329）

uniform 组：`uBloom uGrain uCA uHal uVig uTone uSat uCon uFade uFadeC uLift uGain uExp`
= bloom + 颗粒 + 色差 + 半调印刷 + 暗角 + lift/gain 分级 + 曝光。**这组参数可直接搬到自己的 deck。**

### 转场与音频

- 八种 `enterWith`：`fade / wash / fold / tear / slam / flaps / line / daybreak`
- 每种配程序化音效（`case "daybreak": h("pink","lowpass",…)`）
- 音频全合成：`AudioContext` ×3、`createBiquadFilter` ×6、`createConvolver` ×2，
  音色表 `k3()`：`hum room pink strings air warm low brown iron hiss organ choir oo`

### 文本

canvas2D 生成字形图集（`Qp.font=Ln(font,size)`，L4334–4342），再以四边形贴回 3D。
调用形如 `i.text("Agenda",{x:130,y:150,size:80,font:"arial"})`。

未使用：`mix-blend-mode`、`backdrop-filter`、`clip-path`、`mask-image`、`feTurbulence`、CSS 渐变、`@keyframes` 全为 0。

## 设计 token（仅 6 个，L5）

```
--bg:#ffffff  --ink:#14161c  --panel:rgba(16,18,24,.92)
--text:#f2f4f8  --dim:#a4abb8  --sel:#2b5cff
```

正文 `15px/1.5 Geist`。零圆角、零阴影——质感全在 canvas。
场景内独立色板（L5139）：`#c4523a`(朱) `#f1ede4` `#cdc6ba` `#a49c90` `#57514a` `#c99a66` `#a3a98f` `#8b9279`。
字号在 canvas 逻辑坐标 1920×1080 内：标题 96、副标 44、议程标题 80、条目 46、大数字 236。

## 可复用分层

| 颗粒度 | 内容 | 判断 |
|---|---|---|
| 演讲者 UI | `.notes/.over/.help/.toast/.load` 样式块（L12–26）+ `#stage/#ui` 骨架 | **可读，可直接搬** |
| 转场模型 | 八种转场名 + 节拍推进逻辑（节拍用尽才换场景） | 参数可抄，实现要重写 |
| 后期 | 单 pass uniform 组 | **参数可直接用**，着色器重写 |
| 文本 | 字形图集 → 3D 四边形 | 模式可复用 |
| 不可复用 | 13 场景文案、图表数据（`wA/To/at/co/Ms`）、14 张 JPEG、标题 | — |

## 风险

- **全量压缩混淆**：L4341 单行 87,079 字符，L4254/L4278 同为压缩 bundle，无 sourcemap、无注释。
  **本库不做解包**（3.4 MB 单行的还原收益远低于成本），只做行为观察 + 等价重写。
- HTML 结构不合法：L1 已有 `<body>`，L2 才出现 `<title>`；L1 还有一对空 `<style></style>`。
- L4341 里的 `<style>…</style>` 不是页面样式，是 `window.open` 副屏备注窗口的模板字符串——别误读。
- 字体回退路径 `fonts/` 指向不存在的目录（被内联资源短路，无实际风险）。
- 无 `prefers-reduced-motion`；可访问性仅 1 个 `aria-label` + `tabindex`。

## 待抽取的条目

07 deck 转场与后处理（deep）、16 单 pass 后期、17 字形图集与竖排。
