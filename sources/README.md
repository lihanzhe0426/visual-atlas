# sources — 原始件归档

## 归档四步（顺序不可变）

1. 复制到 `sources/originals/`，按下方命名表改名
2. 校验：字节数 + SHA-256 两侧比对（`python scripts/build_manifest.py`）
3. 登记：`registry.json` 写元数据，脚本生成 `manifest.json`
4. 才允许处置原件。本库一律**不删原件**，`retained_original` 恒为 `true`

第 1、2 步任一未过，第 3 步不写。校验器本身也要过负样本（`verify_archive.py --neg`）。

## 为什么留台账

不是为了合规，是为了三个月后能回答"这份东西哪来的、改过没有"。
公开仓里这些原件是被收藏的参考实现，不是本人产出。

## 命名对照

| 编号 | 归档名 | 原文件名 | 体积 | 性质 |
|---|---|---|---|---|
| S05 | `jimao-aaa-v1.html` | 几猫国产3A大作_V1.html | 1.4 MB | 单页 3D FPS demo |
| S06 | `rengong-kaiwu.html` | rengong-kaiwu.html | 293 KB | 纵向展陈长页，未压缩 |
| S07 | `the-last-boring-slide.html` | The Last Boring Slide(2).html | 5.0 MB | canvas 幻灯片 deck，混淆 |
| S08 | `untranslatable-museum.html` | 徐子淇 李翰哲 段晓坤 不可译博物馆.html | 1.5 MB | 合作作品 |
| S09 | `bfsu-linear-algebra-sp-v2.html` | 北外热血线代SP_v2.html | 3.5 MB | 自有作品（桌面版） |
| S10 | `bfsu-linear-algebra-sp-mobile.html` | 北外热血线代SP_手机优化版.html | 2.6 MB | 自有作品（移动版） |
| S11 | `meet-china-apec-roadshow.html` | 薛皓文、李心悦、陈欣悦+探见中国…路演幻灯片.html | 1.1 MB | 合作作品 |
| S12 | `marketing-proposal-v1.html` | 营销研究Proposal汇报(1).html | 1.7 MB | 自有作品 |

改名理由：原文件名带括号序号、下划线、中文人名与空格，跨平台路径易出事。
去括号去下划线是 `ARCHIVE-RULES.md` 的既定要求，序号是下载计数不是版本。

## 远程来源编号（无本地原件）

| 编号 | 来源 | 状态 |
|---|---|---|
| S01 | codepen.io/creativeocean/pen/jEVVvOr（Scroll Graph） | 待建条目 01 |
| S02 | github.com/twotwentytwo-studio/codrops-paper | 待建条目 02 |
| S03 | github.com/twotwentytwo-studio/domgl-cloth | 待建条目 04 |
| S04 | github.com/wehwayne2/x-challenge-geo | 待建条目 03 |
| S13 | yokai.jp/zh-CN/shrine | 待建条目 08（Cloudflare 403，取公开信息） |
| S14 | 不可译博物馆 GitHub 仓 | **地址待补** |
| S15 | 汇总网站 | **地址待补** |

## 目录

- `originals/` — 八份原件副本，16.3 MB，单次快照，不做 diff
- `audits/` — 每份的解剖报告：结构、技法、可复用层、风险
- `_pending/` — 待补来源占位
- `manifest.json` — 脚本生成的台账，含逐份 SHA-256
- `registry.json` — 手写元数据，manifest 的来源
