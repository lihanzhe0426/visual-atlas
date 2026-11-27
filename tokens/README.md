# tokens — 主题层

## 怎么用

```html
<link rel="stylesheet" href="../../tokens/slots.css">
<link rel="stylesheet" href="../../tokens/theme-academic-light.css">
```

消费方只写槽位名：`color: var(--ink)`、`background: var(--surface)`、`border-top: 1px solid var(--rule)`。
不写 `var(--t-*)`，不写十六进制。`scripts/check_tokens.py` 会拦。

切换主题＝换第二个 `<link>`。这是全部机制，没有构建步骤。

## 为什么只有三套

三份参考实现各有一套成品配色，硬凑成一套会两边都不像。分三套的代价只是多一个文件，
收益是每套都能保持它原本的语气。三套之外不再新增：新色值要先在本文件末尾写申请。

## 槽位与出处

| 槽位 | editorial-dark | academic-light | ink-navy |
|---|---|---|---|
| `--surface` | `#0b0d0f`　S05 `--ink` | `#ffffff`　S07 `--bg` | `#1b2850`　S06 `--ground` |
| `--surface-sunken` | 同 surface（深色不设第三层） | `#f3f5f7`　既有浅底 | `#121b39`　S06 `--ground-deep` |
| `--surface-raised` | `#14181b`　S05 `--ink-2` | `#ffffff` + 1px 描边 | `#263870`　S06 `--ground-hi` |
| `--ink` | `#e8e4da`　S05 `--bone` | `#14161c`　S07 `--ink` | `#e3dacb`　S06 `--text` |
| `--ink-muted` | `rgba(232,228,218,.64)`　S05 `--bone-dim` | `#6b7280`　既有次要灰 | `#9da6bd`　S06 `--dim` |
| `--ink-faint` | `rgba(232,228,218,.24)`　S05 `--bone-faint` | `#9aa1ad` 由 muted 提亮 | `#c7ccd6`　S06 `--silver` |
| `--rule` | `rgba(232,228,218,.2)`　S05 `--line` | `rgba(20,22,28,.12)` 由 ink 取透明度 | `rgba(207,174,106,.26)`　S06 `--rule` |
| `--accent` | `#ffb347`　S05 `--signal` | `#1f4e79`　既有主色**降级** | `#cfae6a`　S06 `--gold` |
| `--accent-hot` | `#ffc977`　S05 `--signal-hot` | `#263870`　S06 `--ground-hi` | `#f0dca4`　S06 `--gold-hi` |
| `--on-accent` | `#0b0d0f`　S05 底色 | `#ffffff` | `#121b39`　S06 `--ground-deep` |
| `--warn` | `#ff5a40`　S05 `--alarm` | `#a93226`　图表预设红 | `#c53a2c`　S06 `--cinnabar` |
| `--ok` | `#d2622a`　S05 `--rust` | `#1e7b4f`　图表预设绿 | `#a3a98f`　S07 场景色板 |
| `--focus` | `#2b5cff`　S07 `--sel` | 同左 | 同左 |
| `--track-caps` | `0.26em`　S05 | `0.12em`　既有规范 | `0.2em`　S06 竖排节奏 |

`--focus` 是全库唯一的蓝，只用于键盘焦点环。别拿它当强调色。

## 三处取舍的理由

**`#1F4E79` 降级不删。** 它在六张已成图里是事实标准，换掉要重做图；但整页拿它当底像行政公文。
所以它只做学术风的 `--accent`，承担结构色与结论条底色。

**六色下沉为图表预设。** `presets/chart-macro.json` 的六色不进主题，因为橙既是强调又是对比、
红既是负面又是强调，同时承担语义槽位会自相矛盾。但图表要跨文档一致，所以单独封。

**深色主题不设第三层。** `--surface-sunken` 等于 `--surface`。在已经是 `#0b0d0f` 的页面上再加暗层，
只能靠纯黑，对比不出来还会丢边界。深色页面用 1px `--rule` 分隔，不用第三层底色。

## 字号与间距

字号阶固定在 `slots.css`，因为 PPTX 只认 pt，且 `rules/deck-anatomy.md` 的表格要能直接对上：
`--fs-display 56 / --fs-title 32 / --fs-lead 22 / --fs-body 17 / --fs-label 12 / --fs-foot 10`。

间距四档：`--sp-1 6pt / --sp-2 12pt / --sp-3 24pt / --sp-4 40pt`。需要第五档，说明版式该拆页。

## 实测对比度（2026-11-27）

三套主题各出八页 PNG 后逐页人看，另按 WCAG 公式算正文与底色的对比：

| 主题 | 组合 | 比值 |
|---|---|---|
| 学术白 | `--ink` / `--surface` | 16.1 |
| 编辑黑 | `--ink` / `--surface` | 16.1 |
| 编辑黑 | `--ink-muted` / `--surface` | 5.73 |
| 墨青金 | `--ink` / `--surface` | 13.6 |
| 墨青金 | `--ink-muted` / `--surface` | 6.69 |

结论条（`--on-accent` 配 `--accent` 底色）在两套深色主题下都是深字配浅金，肉眼可读，
不需要改槽位。原先担心「深底深字」是把 `--on-accent` 当成了正文色，实际它只压在强调色上。

一处保留：墨青金的 `--ink-muted` 在便宜投影仪上会偏灰蓝，正文层级里它只用于注释与来源，
不影响主句。这条不改，改了就破坏「宣纸与泥金」的层次。

## 新增色值申请

三套主题之外要用新色，先在此处写一条：用在哪个主题、哪个槽位、为什么现有值不够、
失效场景是什么。没有这一条就进代码，`check_tokens.py` 报警。
