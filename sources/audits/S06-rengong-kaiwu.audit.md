# S06 人工开物 — 解剖报告

归档件：`sources/originals/rengong-kaiwu.html`｜293,075 B｜SHA-256 `8f83bee91c4c360f…`
SHA-256 全值见 `sources/manifest.json`。

## 一句话

单文件纵向滚动「标本册」，十节九件展品。**本批唯一未压缩、注释完整的源码**，是三份 HTML 里
唯一可以直接阅读与改造的。

## 依赖与自包含

- 零第三方库、零 CDN。`https?://` 仅 4 处 `w3.org/2000/svg` 命名空间。
- 三个字体内联 woff2（L10–L12）：`ZMX` 22.6 KB、`MSZ` 24.4 KB、`Fell` 55.5 KB，合计约 102 KB，
  占文件 35%。无图片、无音频文件。
- 离线可开，需 WebGL2 + 浮点渲染目标；缺失时插入中文提示卡（L1229）。

## 结构

- 纵向长页，非 deck、无 scroll-snap。`.plate{min-height:100svh}`（L95–99）。
- 十节：`#p1` 甲流 / `#p2` 乙字 / `#p3` 丙布 / `#p4` 丁永 / `#p5` 戊声 / `#p6` 己斑 /
  `#p7` 庚石 / `#p8` 辛星 / `#p9` 壬式 / `#p10` 跋（L633–979）。
- 左侧固定纵向导航 `.stems`，宽 `--nav:74px`（L62–92）。
- 调度：三套 `IntersectionObserver` —— `near`（rootMargin 100% 预初始化）、`vis`（真可见才跑帧）、
  `mid`（`-48% 0 -48%` 中线高亮导航）（L3515–3538）。帧循环只对 `visible && ready` 的 plate 调 `frame()`，
  并统计每片耗时（L1237–1254）。

## 技法

### WebGL2，六个独立上下文

| 节 | 内容 | 位置 | 实现要点 |
|---|---|---|---|
| 甲 | 墨流 | L1311–1625 | 稳定流体 + MacCormack 染料平流 + 24 次 Jacobi 压力迭代 + 涡量补偿 |
| 乙 | 金粉 | L1626–1851 | 24,000 粒子弹簧归位 + 文字采样目标 + curl noise + 指针吹散 |
| 丙 | 挂轴 | L1852–2396 | 3D Verlet 布料（约千点 / 七千约束）、可撕裂、双面着色、卷轴展开 |
| 己 | 斑 | L2908–3054 | GPU Gray–Scott 反应扩散 + 浮雕金色打光 |
| 庚 | 石 | L3055–3234 | 单 SDF raymarch 太湖石 + 软阴影 + AO + 白描线模式 |
| 辛 | 星 | L3235–3389 | 每帧百万点 GPU 迭代奇异吸引子 + 二十八宿 SVG 罗盘叠加 |

### Canvas2D

- 丁 永：SVG Geometry 取字形轮廓 → DFT（共享旋转因子表）→ 前 K 个本轮重绘，双钩/填墨两模式（L2397–2630）
- 戊 声：Karplus–Strong 弦 + 程序化脉冲响应混响 `makeIR()`（L2647–2660）+ 阻尼二维波动方程波纹（L2773）

### 纯 CSS 展柜（壬，技法密度最高）

- 算盘：`:has(:checked)` 驱动珠子位移 + `counter-increment` 累加 + `counter(total, simp-chinese-informal)` 输出中文数字（L306–370）
- 玉璧：`@property --turn{syntax:"<angle>"}` 让 `conic-gradient(from var(--turn))` 可动画（L372–390）
- 走马灯：双层 `preserve-3d` + `rotateY(calc(var(--i)*30deg)) translateZ(66px)`（L392–430）
- 调色：`color-mix(in srgb|oklab|oklch)` 三空间对比 + `linear-gradient(to right in oklab,…)`（L432–446）
- 名帖：`container: card / inline-size` + `@container card (max-width:230px)` 翻转 `writing-mode`（L448–472）
- 手卷：`scroll-timeline: --hs inline` + `animation-timeline` 双层视差（1000px / 380px），
  无 SDA 时退化 `--hp` 变量（L474–496）
- 多宝格：`grid-template-areas` 12 宫格 + 单元格级 `@container cell` 缩放（L276–291、L499–516）

### 全局材质

- 噪声底：`body` 背景叠两层 `feTurbulence`(fractalNoise) + `feColorMatrix` 的 data-URI SVG + `radial-gradient`（L46–49）
- 印章油墨：`feTurbulence → feDisplacementMap(3.2) → feTurbulence → feColorMatrix → feComposite`（L602–607）+ `<mask>` 阴文（L1180）
- 竖排乌丝栏：`writing-mode: vertical-rl` + `repeating-linear-gradient(to left, … var(--col))`（L119–135）
- 写字动画：`@property --p` + `mask-image: linear-gradient(to bottom, #000 calc(var(--p) - 22%), transparent var(--p))`（L208–223）

未使用：`mix-blend-mode`、`backdrop-filter`、View Transitions。

## 设计 token（17 个，L15–35）

```
--ground:#1b2850  --ground-deep:#121b39  --ground-hi:#263870
--gold:#cfae6a    --gold-hi:#f0dca4      --gold-lo:#8e7038
--silver:#c7ccd6  --text:#e3dacb         --dim:#9da6bd
--cinnabar:#c53a2c  --seal-paper:#f6eddc --rule:rgba(207,174,106,.26)
--col:34px  --serif/--brush/--kai/--mono  --nav:74px
```

字号：巨字 `clamp(84px,11vh,124px)`（L128）、跋 90–130px、印谱题 46px、节名 21px、
正文 16px/行高 34px、控件 14px、注 12–13px。
版式：`.plate{padding:6vh 4.5vw 6vh calc(var(--nav) + 2.5vw)}`；`.frame` 双列 + 11px 内衬 +
双层金线（2.5px 外框 + inset 1px `::before`）；内容最大宽 1520px，高 `min(88vh,980px)`。
圆角 1–3px。阴影以 `inset` 为主，如 `.cell{box-shadow: inset 0 16px 30px -10px rgba(0,0,0,.65), inset 0 0 0 1px rgba(207,174,106,.25)}`。

## 可复用分层

| 颗粒度 | 内容 | 判断 |
|---|---|---|
| 整套展陈骨架 | `.stems` + `.plate/.frame/.leaf/.stage/.ctrl` + `Plates/plate()/ensure()/loop()/tele()` + `GL.*` + 印章系统 + 跋自审 | 最高，换内容即可用 |
| 单 demo | 九个 `plate(key, factory)` 工厂彼此独立，各自建 context、各自 `frame()` | 可逐个抽走 |
| 不可复用 | 每页中文散文、`SEALS` 印文、二十八宿数据、印谱与跋文案、`<h1>人工开物</h1>` | — |

## 风险

- 六个 WebGL2 上下文常驻，接近浏览器上限（通常 8–16，移动端更低）
- 辛（百万点）、庚（raymarch）在低端 GPU 有压力；`fitCanvas()` 有 `dprCap=2`，但无画质档位
- 降级完善：WebGL2 缺失插提示卡、`REDUCED` 只醒 12 秒、`document.hidden` 跳帧、单板 try/catch 互不拖垮
- 无本地绝对路径、无缺失外链、无混淆代码

## 待抽取的条目

06 展陈骨架（deep）、10 纯 CSS 技法包（deep）、11 流体染料、12 Gray-Scott、13 Verlet 挂轴、
14 DFT 本轮、15 Karplus-Strong、17 字形与竖排、08 降级策略参照。
