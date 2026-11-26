# visual-atlas

自己的前端视觉库存。做 PPT 或 HTML 展示时，不必每次重新找效果、重新想版式、重新试配色。

**给 AI 的第一个读取点是 [`AGENTS.md`](AGENTS.md)**，不是这个文件。

## 里面有什么

| 目录 | 内容 |
|---|---|
| `entries/` | 10 个可复用资产。每条含可运行 demo、参数表、已知坑、能否进 PPTX |
| `tokens/` | 三套主题（学术白 / 编辑黑 / 墨青金），色值可溯源，换主题只需换一个 link |
| `deck/` | 16:9 幻灯片骨架，八页覆盖封面到结语，可直接导出 PNG / PDF / PPTX |
| `rules/` | PPTX 导出五条硬约束、版式解剖、反 AI slop 清单、新增条目规范 |
| `sources/` | 十份原始件的归档与解剖报告，含 SHA-256 台账 |
| `scripts/` | 归档校验、条目结构校验、PPTX 安全静态检查、索引生成 |

## 三条取用路径

**要做 PPT。** 先读 `rules/deck-anatomy.md` 与 `rules/pptx-safe.md`，用 `deck/slides/` 的八页起步；
效果只从 `ppt_compat.verdict` 为 `safe` 或 `screenshot` 的条目里选。

**要做网页。** 从 `tokens/` 选主题，按 `tags.use_case` 在 `index.json` 里筛两三个效果。

**只要一段代码。** 取 `integration` 为 `copy-paste` 的条目，读 `src/`。

## 条目清单

见 [`CATALOG.md`](CATALOG.md)，按用途分组。机器索引用 [`index.json`](index.json)。

当前十条：滚动镜头跟随、纸张着色器、六边形星球、XPBD 布料、工业 HUD、
标本册骨架、deck 转场、展陈结构、纯 CSS 展柜、GPU 流体染料。

## 导出

```
python deck/build/export.py all
```

八页、13.333in × 7.5in。PDF 与 PPTX 里的文字是位图，版式保真但不便改字；
要可编辑文字，按 `rules/pptx-safe.md` 重写页面。这个取舍写在 `deck/README.md` 里。

## 约定

- 色值只在 `tokens/` 里定义，页面引用槽位名。
- 条目零外链，双击能开。
- 每个校验脚本配负样本。校验器自己没被校验过，全绿等于没查。

## 出处

十份原始件的来源、作者、日期与 SHA-256 在 `sources/manifest.json`。
素材权利人已逐个授权本仓库使用；台账用于溯源，不是使用门槛。
