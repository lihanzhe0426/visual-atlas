# 可编辑 PPTX 的映射与损失

`python deck/build/export.py pptx-editable` 出一条**文字可编辑**的 PPTX。
与 `pptx`（整页贴图）是两条路，不互相替代：

| | `pptx` | `pptx-editable` |
|---|---|---|
| 版式保真 | 100%，与 PDF 逐像素一致 | 约 95%，按实测坐标冻结 |
| 文字 | 位图，改不了 | 真 run，可改字、改字号、改颜色 |
| 表格 | 位图 | 原生表格，可加行改单元格 |
| 图表 | 位图 | 位图（裁自 2× 截图，约 192 dpi） |
| 适合 | 直接放映、发给别人看 | 需要在 PowerPoint 里继续改 |

## 怎么做到的

测量与生成分开，因为两边的错误长得不一样。

1. **`probe.js`** 注入页面副本，用 `Range.getClientRects()` 取每个文本块的墨迹盒，
   `getComputedStyle` 取字号、行高、字距、颜色，沿父链合成半透明色。
   坐标相对 `body.slide` 左上角，与窗口装饰无关。
2. **`measure.py`** 复制页面、注入 `<base href>` 保住相对路径、把主题 link 换成目标主题，
   再 `chrome --dump-dom` 把 `<pre id="m">` 里的 base64 取回。
   输出走 base64 的原因很实际：Windows 下 Chrome 的 stdout 按 cp936 解码会崩。
3. **`build_pptx.py`** 按几何放形状，`pptx_map.py` 负责换算（纯函数，可单测）。
4. **`verify_pptx.py`** 对着 `manifest.json` 逐形状核对，不一致就非零退出。

不用 iframe 测量：`file://` 文档的源是 opaque，父页读 `contentDocument` 会抛 SecurityError。

## CSS 到 PPTX 的映射

| CSS | PPTX 落点 | 说明 |
|---|---|---|
| `font-size: 42.67px` | `Pt(32)` | 1px = 0.75pt |
| `font-family` 栈 | `a:latin` + `a:ea` | **必须两个都写**。只写 latin 时中文回落 DengXian，看上去就是字体变了 |
| `letter-spacing: 1.92px` | `a:rPr/@spc = 144` | 原生支持，单位 1/100pt，负值合法 |
| `font-weight: 600` | `bold = True` | 阈值 600；500 也算粗，记为近似 |
| `line-height: 53.33px` | `spcPts`（≥1.15 倍）或 `spcPct`（<1.15 倍） | 96pt 的数字配 1.0 行高时，精确磅值会顶出文本框，必须用百分比 |
| `text-transform: uppercase` | `@cap="all"` | 原生支持 |
| `background-color` | 矩形填充 + 无边框 + 去阴影 | 用于结论条 |
| `border-*-width: 1px` | 0.75pt 矩形 | 不用 connector，矩形更可控 |
| `text-align` | `PP_ALIGN` | 直接对应 |
| 块级 `margin` | 不使用 | 一块一个文本框，绝对定位后 margin 无意义 |

每个文本框统一设置：`word_wrap` 视情况、`auto_size=NONE`、四边 margin 归零、`vertical_anchor=TOP`、
段前段后为 0。少设一个，PowerPoint 的默认内边距就会把文字推歪。

**单行块禁用换行**：文本框宽度按墨迹给，PowerPoint 字距略宽就会多断一次，眉标会被切成
「核心判 / 断」。多行块给 3% 余量，缓解 CJK 避头尾差异导致句号单独成行。

## 已知的损失

| 元素 | 处理 | 损失 |
|---|---|---|
| 内联 SVG 图表 | 裁自 2× 截图贴回 | 图内文字不可编辑，放大到 200% 会软 |
| 表格 | 原生表格 | `vertical-align` 无对应，改 TOP 加内边距补偿；行高可能被 PowerPoint 撑高几 pt |
| `.verdict` 结论条 | 矩形 + 独立文本框 | 无损，因为源页面本来就是底色在 div、文字在 p |
| 渐变、`mask-image`、`clip-path`、`filter` | 直接拒绝，不降级 | `deck/rich/` 那版视觉自由页面进不了这条路 |

## 一条硬边界

**文字可编辑 ≠ 版式等值。** 交付物的准确描述是「文字层可编辑、版式按浏览器实测坐标冻结」。
任何人把一段话改长，下压或溢出都会发生——这与手工排的 PPT 行为一致，但不能当模板反复填内容。

CJK 断行规则两边实现不同（避头尾、标点悬挂），换行位置无法完全一致，只能靠留余量收敛。
所以验收除了结构断言，还要用 PowerPoint 渲染出来人看。

## 验收

```
python deck/build/export.py pptx-editable      # 量 → 生成 → 自检，一条命令
python deck/build/verify_pptx.py               # 单独跑自检
```

`verify_pptx.py` 断言：页面 960×540pt、8 页；文本框数量与 manifest 相等；
每个 run 的字号差 ≤0.5pt、文本逐字相等；形状不越出画布；`ppt/media/` 只有一个文件；
幻灯片 XML 里能搜到标题原文；可编辑字符不少于 800。

最后两条是独立证据：不信任 python-pptx 的自述，直接解包看文件。

人看的部分：`export.py pptx-editable` 之后用 PowerPoint 打开，与 `out/*.png` 并排比。
结构全绿但换行漂移是可能的，这一档省不掉。
