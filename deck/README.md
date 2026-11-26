# deck — 16:9 幻灯片骨架

## 结构

```
index.html          聚合器：键盘翻页、进度条、主题切换、全屏
slides/01-08.html   八页「PPTX 安全版」，每页一个独立文件
rich/               视觉自由版覆盖页，只在浏览器里讲时用
css/deck.css        版式，只引用 tokens 槽位
css/shell.css       聚合器外壳，固定暗色
js/deck.js          约 150 行，无依赖
build/export.py     截图 → PNG / PDF / PPTX
```

## 怎么用

打开 `index.html`（双击即可，`file://` 可用）。

| 键 | 作用 |
|---|---|
| `→` `↓` `空格` `PageDown` | 下一页 |
| `←` `↑` `PageUp` | 上一页 |
| `Home` `End` | 首页 / 末页 |
| `f` | 全屏 |
| `t` | 换主题（学术白 / 编辑黑 / 墨青金） |

地址栏 `#3` 直达第 3 页，可以直接发给别人。

改内容：只改 `slides/*.html` 的文本，不动结构。四区版式（眉标 / 标题 / 主体 / 页脚）是固定的。

## 导出

```
python deck/build/export.py png     # 2560×1440 PNG，八页
python deck/build/export.py pdf     # 960pt × 540pt，八页
python deck/build/export.py pptx    # 13.333in × 7.5in，八页
python deck/build/export.py all
python deck/build/export.py all --theme editorial-dark
```

三条命令共用一条路径：先渲染 PNG，再拼装。这样 PDF 与 PPTX 的版式必然等于浏览器里看到的版式。
代价是 PDF/PPTX 里的文字是位图，不可编辑——要可编辑文字，按 `rules/pptx-safe.md` 的约束重写页面，
再交给外部转换器。那条路本仓库没有实现，不要对外承诺。

导出的页数、页面尺寸会被脚本打印出来，交付前看一眼：曾经出现过 1280×720pt 的 PDF，
原因是从像素换算 pt 时 dpi 写死。

## 为什么不用 reveal.js / Marp

两者的幻灯片都以「一个容器 + 全局 CSS」组织，与 PPTX 导出的两条硬约束（画布固定 960×540pt、
文字必须包在 `<p>` 或标题标签里）直接冲突。而多文件方案里每页天然是一个独立文档，
这两条约束自动满足，还能让「安全版」与「视觉自由版」并存。

代价：没有插件生态（讲者双屏、自动播放要自己加），跨页共享状态要靠 `postMessage`，
打印要逐页处理。这些都不在近期需求里。

## 八页覆盖的版式

封面 / 主张（一句结论 + 一个大数字）/ 流程（四段）/ 对比（两栏）/ 图表（内联 SVG）/ 引文 / 表格 / 结语。
这八种能覆盖绝大多数课程汇报与路演。缺的是时间线、组织架构图、数据地图，需要时按 `rules/deck-anatomy.md` 新增。

## 页面里的内容是样例

八页填的是「中国货币扩张」的示例内容，作用是让字体与版式的真实观感可见。
拿去用之前把文字换掉；第 5 页的图表数值明确标了「示意」，不要直接讲。
