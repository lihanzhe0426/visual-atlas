# 出处与改动

## 来源

| 部分 | 来源 | 位置 |
|---|---|---|
| 字形图集（离屏 canvas 渲染字符、按 UV 取回） | `S07` `sources/originals/the-last-boring-slide.html` | 行号见 `sources/audits/S07-boring-slide.audit.md` 的字形图集条（约 L4334–4342） |
| 竖排乌丝栏 | `S06` `sources/originals/rengong-kaiwu.html` | 见 `sources/audits/S06-rengong-kaiwu.audit.md`（约 L119–135） |
| `@property --p` + `mask-image` 写字动画 | 同上 | 同上（约 L208–223） |

行号取自仓库内的解剖报告，未逐行回查原文；引用时以报告为准。

## 哪些是重写

`demo/index.html` 全部重写，没有复制原件的代码：

- 图集构建用 `measureText` 量宽、`fillText` 逐格绘制，逻辑与原件同构但代码不同
- UV 取字、格线绘制、坐标标注都是新写
- 竖排写字用 `@property --p` + `mask-image: linear-gradient(to bottom, ...)`，写法取自 S06，参数与布局重新设计

## 与原件不同的地方

- 原件的图集服务于 WebGL 里的 3D 四边形；本 demo 用 Canvas2D 与 DOM 演示同一套概念，没有 3D 场景。
- 原件不做第二张图集；本 demo 加了下拉框演示"超过最大宽度就换图集"的判定，但只演示判定与提示，没有真做多图集查表。
- 字体只用系统衬线，未内嵌字体文件。

## 未验证

- 未在 Safari 上验证 `@property` 与 `writing-mode` 的组合表现（Safari 16.4 起支持 `@property`，更早版本会退化成瞬跳）。
- 未测量图集在高分屏下的实际清晰度，只按 `devicePixelRatio` 做了尺寸换算。
