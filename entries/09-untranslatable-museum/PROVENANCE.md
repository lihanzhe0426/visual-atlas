# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/untranslatable-museum.html`（1,487,892 B，4,332 行，编号 S08，合作作品） |
| 取用范围 | 站台状态机、纸幕分栏、金粉字、卷轴图录与立轴详情；见下表 |
| 改动 | 三维场景换成静态 SVG 线稿，配色改走 `tokens/` 的 ink-navy，文案全部重写为虚构的六种手艺 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段；共同作者已同意收录 |

## 解剖结论

原件是 Nuxt 的单文件产物：`<div id="app"></div>` 加一行内联模块（L16，起始字节 98,630），**应用代码全部压缩在同一行里**，所以行号只在 L1–L16 有意义，定位靠选择器与字节偏移。渲染后的结构是：

- **单视口，不是长滚动。** `main.museum` 固定 `height:100dvh; overflow:hidden`，页面没有滚动条，也没有 scroll-snap。
- **五个站台共用一块 three.js r185 场景。** `entry / classical / tea / modern / wall`（`data-station`），切站换机位、换展签、换纸幕；没有 GSAP、Lenis、IntersectionObserver，交互是 rAF + 状态切换。
- **左侧纸幕 + 右侧舞台。** `.museum-intro` 绝对定位在左侧 45vw；`.scene-veil` 是从左到右的纸色渐变，盖住三维画布的左半边；三维画布 `museum-world-canvas` 铺满整屏，可拖动环视，物件用屏幕投影的 `.world-label` 热区标注。
- **展签模板。** 竖线索引（甲乙）、金粉单字、馆名、英文、一句场景诗、两到四条词目、一个主按钮。
- **图录与立轴。** `.shelf-scrim > section.shelf` 是深靛底的「展品图鉴」，三列 `.scroll-card` 卷轴；点开后 `.hanging-scroll-stage` 从右侧滑入一幅整高立轴，木轴夹住绢面，内含词条、直译/修译对照与五维水墨图。
- **视觉。** 纸 `#f6f0e2`、墨绿 `#1f2721`、青 `#2e6253`、朱砂 `#b83b2e`、泥金 `#b5893e`；宋体栈 + Baskerville 斜体；纸纹与印章用内联 `feTurbulence` / `feDisplacementMap`；金粉标题是逐字采样的粒子，不是字体描边。

## 取用明细

| 位置 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| CSS 字节 15,895 | `.museum` 单视口、`100dvh`、`overflow:hidden` | `src/museum.css` 的 `.museum` | 高改为 `100svh` 并加 `min-height`，底色改成 token 的 `--surface-sunken` |
| CSS 字节 16,454 | `.scene-veil` 从左到右的纸幕渐变 | `.veil` | 五段渐变压成三段，右缘改为 `--veil` 参数；深色主题下改为「墨幕」 |
| CSS 字节 18,572 | `.museum-intro` 左侧 45vw、垂直居中 | `.placard` | 宽度改为 `min(40vw,560px)`，左侧让开竖排索引；新增 `.is-entry` 与 `.vertical` 两个形态 |
| CSS 字节 22,154 | `.station-nav` 菱形站标、当前项朱砂 | `.stops` / `.stems` | 分成底部站名与左侧竖排两套，同一个 `[data-go]` 状态机驱动 |
| CSS 字节 37,061 / 74,623 | `shelf-scrim` 深靛图鉴、`hanging-scroll-stage` 立轴 | `.catalogue` / `.leaf` / `.scroll-card` | 只保留「深底 + 双线金框 + 木轴夹绢面」三件事；筛选与五维图删去 |
| 字节 1,125,890 | three.js 场景初始化 | 未取用 | 换成 `demo/index.html` 里的静态 SVG 线稿（月门、钟、砚、织机、卷轴），零 WebGL |
| 字节 1,194,104–1,235,600 | 金粉字：canvas2d 采样字形 → 每点弹簧回位 → 指针斥力 / 点击爆散 | `src/museum.js` 的 `createGold` | 从 WebGL POINTS 改为 Canvas2D `fillRect`；粒子数按采样面积缩放；保留「等字体就绪后重采样」与「按 x 配对做扫过感」 |
| 字节 1,354,985 | 五站台表（甲乙丙丁戊、label、glyph、文案键） | `demo/index.html` 的 `MUSEUM_DATA.stations` | 换成虚构的「六种失落的手艺」；站数字段与结构保留 |
| 字节 1,361,771 | `#exhibit/...` 哈希路由与展品状态 | `src/museum.js` 的 `go()` / `#station` | 简化为站名哈希；展品详情改为本地 `leaf` 面板，不再编码语言/策略/目的四个维度 |
| 字节 1,367,601 | 主渲染：`world-surface / scene-veil / frame-rule / head / world-labels / intro / foot` | `demo/index.html` 的 `main.museum` | 保留层序与命名；删掉三维热区与实时状态标签 |

## 改动记录

- 2026-11-26 建条目。按渲染后的 DOM 解剖原件的单视口站台、纸幕、金粉字、卷轴图录与立轴，抽出骨架；三维场景换成 SVG 线稿，文案换成六种虚构手艺，配色从纸色改为 token 的 ink-navy。

## 与原始件的差异

- **没有三维。** 原件用 three.js 搭了一座可拖动环视的院落；demo 用同一套层序放静态 SVG 线稿，站台切换只淡入淡出。因此原件里「走近物件」的空间感没有了，换站靠展签与金粉单字建立身份。
- **金粉字改写。** 原件把字形采样成 WebGL 点云，在 GPU 上做弹簧与指针斥力；demo 用 Canvas2D 画同样的点，粒子数 4,200，按采样到的墨迹面积决定启用多少。观感接近，但大字号下的密度略低。
- **配色换了。** 原件是浅纸底；仓库的 token 只有三套主题，没有纸色博物馆主题，demo 改用 `theme-ink-navy`（同一套泥金语言，深底）。这是主动取舍，不是复刻原配色。
- **内容全换。** 六件器物、三步工艺、存续刻度、释文均为新写的虚构内容；没有使用原件的不可译词条、作者介绍、印文、二十八宿或任何散文。
- **图录简化。** 原件图鉴有「精选 / 全部 / 按馆 / 我的词签」四类筛选与收藏持久化；demo 只保留一墙六卷与上一件/下一件。收集与本地存储不在本条目范围内。
- **没有字体文件。** 原件内联了展示字体；demo 只用系统宋体栈与 Baskerville 回退，零字体请求。
- **站台从五个展馆改成五个「工序区」。** 序厅、火作、水作、丝作、图录；其中水作用竖排展签，对应原件茶室的竖排变体。
