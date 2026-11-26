# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/rengong-kaiwu.html`（293,075 B，3544 行，编号 S06） |
| 取用范围 | 「壬 式」展柜的七组纯 CSS 技法，行号见下表 |
| 改动 | 文案全部改写为中性内容，配色改为 `tokens/` 槽位，去掉原件里的印章、马形 SVG 与 JS 滑杆 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段 |

## 取用明细

| 原始行号 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| L276–L291 | `.shelf` 的 `grid-template-areas` 与 `.cell` 的 `container: cell / size` | 07 的 `.shelf / .mini` | 12 宫格缩为 5 格（A1–E1），保留 areas 与单元格容器查询；格子编号与说明换成中性文字；阴影与底色改槽位 |
| L306–L370 | 算盘：`:has(:checked)` 移珠、`counter-increment` 累加、`counter(total, simp-chinese-informal)` 读数 | 01 的 `.abacus / .rod / .bead / .ab-read` | 4 杆缩为 3 杆（百、十、个），位值改为 500/100…5/1；木色与朱砂改为 `--warn` 与 `--surface-*` 的混合；保留上下珠的位移选择器与计数权重表 |
| L372–L390 | `@property --turn{syntax:"<angle>"}` 与 `conic-gradient(from var(--turn))` | 02 的 `.disc` | 保留 7s 的 `turn` 动画；玉色渐变改为 `--accent` 与 `--surface-*`；圆盘直径从 178px 缩到 168px；删除玉璧的语义命名 |
| L392–L430 | 双层 `preserve-3d` 走马灯，外层 12 片 30°、半径 66px，内层 8 片 45°、半径 36px | 03 的 `.lantern / .ln-inner / .ln-outer / .ln-panel` | 保留双层结构与两档半径；删除马形 SVG、火焰、流苏与上下盖的纹样，面板改为纯渐变条；外层由静止改为反向旋转，方便看出两层差速 |
| L432–L446 | `color-mix(in srgb|oklab|oklch)` 与 `linear-gradient(to right in …)` | 04 的 `.mix` | 保留三空间对比；去掉 JS 驱动的 `--t` 滑杆，固定 50%，避免引入脚本；两端颜色从朱砂/石青改为 `--accent`/`--warn` |
| L448–L472 | `container: card / inline-size` 与 `@container card (max-width:230px)` 翻转 `writing-mode` | 05 的 `.card-box / .id-card` | 保留 `resize: horizontal` 的拖拽把手与 230px 断点；卡片文案换成中性标签；竖排状态的 `flex-direction` 从 row 改为 column，否则段落会沿垂直方向堆叠并重叠 |
| L474–L496 | `scroll-timeline: --hs inline`、`animation-timeline`、1000px/380px 双层视差、`--hp` 退化 | 06 的 `.hs / .hs-far / .hs-mid / .hs-progress` | 保留时间轴与两档位移；删除原件的 SVG 长卷画面，改为渐变层与竖线；原件的 `--hp` 变量由 JS 写入，这里改为 `@supports not (animation-timeline: scroll())` 的静态退化；`timeline-scope: --hs` 提到 `.hs-wrap`，让进度点也能读到时间轴 |
| L499–L516 | 单元格级 `@container cell (max-height:250px)` 与 205px 两档缩放 | 07 的容器查询 | 保留 250px 档；第二档从 205px 改为 60px，避免 92px 高的格子同时命中两档；缩放的物件从算盘/卡片/走马灯改为格内编号 |
| L560–L590 | 1180px / 900px 的响应式重排 | 页面级 `@media` | 断点改为 1000px / 680px；只保留 12 列到 6 列、再到单列的重排，删除印谱、跋、hero 的规则 |
| L592–L596 | `prefers-reduced-motion` | 页面末尾与 `src/cabinet.css` | 只暂停圆盘与走马灯；算盘与容器查询是状态变化，不随动效偏好关闭 |

## 改动记录

- 2026-11-26 建条目。从原件「壬 式」一节抽出七组纯 CSS 技法，删去印章系统、马形 SVG、火焰与流苏，改写全部文案，固定混色位置，手卷改为无脚本的静态退化。

## 与原始件的差异

- **算盘从 4 杆改为 3 杆。** 原件是千、百、十、个四位；demo 取百、十、个三位，默认读数 221（七组同时展示时三位已经能说明进位与中文读数）。`counter-increment` 的写法与原件一致，只是权重表少一列。
- **走马灯去掉马形与流苏。** 原件的内层每片有一匹马与 `gallop` 动画；demo 用抽象渐变条替代，保留双层 `preserve-3d`、30°/45° 排布与 66px/36px 半径。外层改为反向旋转，原作外层基本静止，这是为了让两层差速在静帧里也能看出来。
- **调色去掉滑杆。** 原件的 `--t` 由 JS 滑杆写入；本条目要求零脚本，因此固定 50%，只对比三个空间的插值结果。要恢复滑杆需要一小段脚本，已超出「纯 CSS」的范围。
- **手卷去掉 SVG 长卷。** 原件用脚本生成一幅长卷 SVG；demo 用径向渐变与重复竖线替代，滚动时间轴、两层位移与进度点保持一致。Firefox 没有 `scroll-timeline`，页面用 `@supports` 给静止位置，不伪造进度。
- **多宝格从 12 格缩为 5 格。** 原件用 12 个具名区域摆放七件展品；demo 只演示布局法本身，保留「跨两列 / 单格 / 整行跨三列」三种区域形状，单元格容器查询仍然逐格生效。
- **配色与字体不再内联。** 原件写死 17 个色值并内联三份 woff2；demo 只写槽位名，颜色由 `tokens/slots.css` 与 `theme-ink-navy.css` 提供，字体走主题的系统栈。
- **新增 `timeline-scope`。** 原件的进度点与滚动容器同属一个 `.c-scroll`，天然能读到 `--hs`；demo 的进度点移到 `.hs-wrap` 下，需要 `timeline-scope: --hs` 才能跨过兄弟层级。
- **修正网格宽度。** demo 最初把 1900px 轨道放进 `place-items:center` 的网格，轨道把网格列撑到 1900px，滚动容器没有滚动范围；改为 `grid-template-columns: minmax(0,1fr)` 与子项 `max-width:100%` 后才出现可滚动区间。
