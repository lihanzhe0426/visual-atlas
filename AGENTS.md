# AGENTS.md — 本仓库的使用协议

本文件是任何 AI 进入此仓库的第一个读取点。人在 `README.md` 起步。

## 一、这是什么

一个**可调用的前端视觉资产清单**：每个条目是「一种效果或一套版式」，带可运行 demo、
参数表、已知坑，以及能否进 PPT 的判断。

不是 npm 组件库。不保证 `npm install` 能装。多数条目是单文件、零外链、双击可开。

仓库的两条主线：

- 视觉：`tokens/` 定基调，`entries/` 挑效果。
- 展示：`deck/` 是 16:9 幻灯片骨架，`rules/` 是「HTML 版式怎么安全迁到 PPTX」的施工约束。

## 二、读取顺序（固定，不跳步）

```
1. 本文件
2. index.json              —— 只读 entries[] 的 id/title/one_liner/tags/ppt/kind
3. 命中条目的 meta.json     —— 只读 1–3 个，不批量读
4. 该条目的 README.md       —— 需要看参数或变体时
5. 该条目的 src/           —— 仅当 README 明确写「需要看源码」时
```

`CATALOG.md` 与 `CATALOG-by-source.md` 是给人的浏览页，AI 不需要读。
`sources/originals/` 是原始归档（体积大、多为压缩产物），除非任务明确要求溯源，否则不读。

**禁止**：一次性读全库；把 `entries/` 下所有 `meta.json` 拼进上下文；读 `sources/originals/*.html` 全文。

## 三、三条任务路径

### 要做一份 PPT 或课堂汇报

1. 先读 `rules/deck-anatomy.md`（版式与字号表）与 `rules/pptx-safe.md`（导出硬约束）。
2. 以 `deck/slides/` 的八页骨架起步，改内容不改结构。
3. 效果只从 `ppt_compat.verdict` 为 `safe` 或 `screenshot` 的条目里选。
4. 交付前跑 `scripts/check_pptx_safe.py deck/slides --strict`。

### 要做网页或 HTML 展示页

1. 从 `tokens/` 选一套主题（暗色编辑风 / 亮色学术风 / 墨青金），不新增色值。
2. 按 `tags.use_case` 在 `index.json` 里筛效果，通常 2–3 个就够。
3. 版式参考 `entries/06-*`（展陈骨架）或 `deck/slides/`（分页骨架）。

### 只要一段能跑的代码

取 `runtime.integration` 为 `copy-paste` 的条目，读它的 `src/`，把参数按 `params[]` 调。

## 四、字段意味着什么

| 字段 | 用法 |
|---|---|
| `depth: deep` | 有逐段注释、≥5 个可调参数、≥2 个变体。可以放心改。 |
| `depth: baseline` | 只有最小可用实现。取值可以，改结构要自己补。 |
| `integration: copy-paste` | 代码可直接搬进项目。 |
| `integration: needs-rewrite` | 只有模式可用，实现要重写。不要贴原代码。 |
| `integration: concept-only` | 连实现都没有，只有一份说明。 |
| `ppt_compat: safe` | 可直接进 PPTX。 |
| `ppt_compat: screenshot` | 截图/关键帧能进，动效不能。`fallback` 字段写了怎么退。 |
| `ppt_compat: html_only` | 只能在浏览器里讲。不要承诺成 PPT 可交付效果。 |
| `perf.webgl_contexts` | 同时打开的 WebGL 上下文数。超过 4 个要考虑同页共存问题。 |

`when_not_to_use` 与 `pitfalls` 的优先级高于 `when_to_use`。先看这两项再决定用不用。

## 五、硬边界

1. 新色值不入库。要加，先写进 `tokens/README.md` 的「新增色值申请」一节并说明用途。
2. `entries/` 之间不互相 import。共用能力下沉到 `tokens/`。
3. 条目目录结构固定为六件套，缺一件 `scripts/verify_assets.py` 会报错。
4. 产出物末尾标注视觉来源：`视觉来源：visual-atlas/<id>`。
5. 原始归档件不改、不压缩、不重排。要改就复制成新条目。

## 六、新增一个条目

见 `rules/entry-authoring.md`。简版：复制 `entries/_template/`，改 `meta.json`，
写 demo 与 README，跑 `python scripts/verify_assets.py --only <id>`，
最后 `python scripts/build_index.py` 重建索引。
