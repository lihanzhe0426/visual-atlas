# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/rengong-kaiwu.html`（293,075 B，3544 行，编号 S06） |
| 取用范围 | 见下表，逐段标注行号与选择器 |
| 改动 | 删去全部展品实现与中文散文，配色改为引用 `tokens/` 槽位，展台改为纯 CSS 占位 |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段 |

## 取用明细

| 原始行号 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| L15–L35 | `:root` 的 17 个设计 token | `demo` 的 `:root` | 不复制色值，只保留 `--nav / --col / --plate-min / --mid-offset` 四个结构参数；颜色改由 `tokens/slots.css` 与 `theme-ink-navy.css` 提供 |
| L62–L92 | `.stems` 左轨导航、项内 `<i>` 标签、`.fps` | `demo` 与 `src/shell.css` | 结构照搬；选中色从 `--gold-hi` 改为 `--accent-hot`，竖线从 `--gold` 改为 `--accent`；`fps` 的字体改为 `--font-mono` |
| L94–L159 | `.plate / .frame / .frame::before / .stage / .leaf / .leaf-head / .leaf-text / .ctrl / .btn / .seg` | `demo` 与 `src/shell.css` | 保留双列网格与双层金线；`100vh` 后追加 `100svh` 的写法改为 `--plate-min` 参数；`rgba(207,174,106,…)` 全部换成 `color-mix(in srgb, var(--accent) …)`；圆角改用 `var(--r)` |
| L160–L187 | `.field / range / .tele` | `demo` 的 `.tele` | 只取遥测的 `dl` 结构与数字字体；range 与文本输入未使用 |
| L189–L199 | 印章与 `stamp` 动画 | 未取用 | 印章属于原件内容，骨架不需要 |
| L202–L223 | hero 与写字动画 | 未取用 | 首屏是独立展品，不属于骨架 |
| L560–L590 | 900px / 1180px 的响应式重排 | `demo` 与 `src/shell.css` 的 `@media (max-width: 920px)` | 阈值从 900 改为 920；保留隐藏左轨、单列画框、竖排改横排三段；删除印章、印谱、hero 的相关规则 |
| L592–L596 | `prefers-reduced-motion` | `demo` 末尾 | 只保留暂停占位动画与取消平滑滚动；原件的 canvas 动画不存在 |
| L1196–L1268 | `Plates / plate() / ensure() / loop() / tele()` | `demo` 的调度段与 `src/shell.js` | 保留记录结构、可见性布尔、逐板耗时 EMA、`document.hidden` 守卫、逐板 `try/catch`；去掉 `fontsReady`、`REDUCED` 的 12 秒唤醒、`Colophon.tick()`、`Stats.shaders`；`plate()` 改为在启动时按 `data-key` 批量登记 |
| L3515–L3538 | `near / vis / mid` 三套 IntersectionObserver | `demo` 与 `src/shell.js` | 观察参数原样保留（`100% 0px`、`threshold [0,.01,.05]`、`-48% 0 0 -48%`）；`mid` 的 `rootMargin` 改为从 `--mid-offset` 拼装；导航映射从 `data-key` 改为 `href` 片段 |

## 改动记录

- 2026-11-26 建条目。从原始件抽出左轨、画框、竖排说明、控件行、调度器与三套观察者，删去九件展品的 WebGL/Canvas 实现、三份内联字体、印章系统、印谱与全部散文；展台换成纯 CSS 渐变，正文换成五段描述骨架本身的虚构小节。

## 与原始件的差异

- **展品层整体删除。** 原件的 `Plates` 里是九个 WebGL2/Canvas2D 工厂；demo 只注册一个 `specimenFactory`，每帧改一个 `--phase` 变量驱动 `conic-gradient` 旋转，用来产生可测的帧耗时。真实项目把工厂换回自己的渲染器即可。
- **内容全部替换。** 五节标题「取样 / 沉淀 / 滤析 / 编目 / 对照」与正文均为新写，不含原件书法、器物、印文与跋。
- **配色引用方式改变。** 原件在 `:root` 写死 17 个色值；demo 只写结构变量，颜色走 `tokens/slots.css` 的槽位与 `theme-ink-navy.css` 的墨青金主题。除 `transparent` 外没有新增色值。
- **字体改为系统栈。** 原件内联 `ZMX / MSZ / Fell` 三个 woff2（约 102 KB），demo 不加载任何字体文件，`--font-display / --font-body / --font-mono` 由主题提供。
- **遥测缩水。** 原件每板还有 `stats()` 返回的着色器计数、粒子数等；demo 只保留帧数、耗时、状态三项，HUD 只显示全局帧率、最大单板耗时、在跑板数、预热数与跳过板数。
- **新增异常注入。** 第三板的复选框会在 `frame()` 内按概率抛错，用来现场验证逐板 `try/catch`。原件没有这个开关，但隔离逻辑取自 L1248–L1251。
- **新增 `--vh` 兜底。** 原件只写 `100svh`；demo 在 `svh` 之前加了一层 `calc(var(--vh,1vh)*100)`，并用 150ms 防抖在 resize 后更新，对应参数表里的重排阈值。
