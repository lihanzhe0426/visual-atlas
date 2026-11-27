# 出处与改动

## 来源

| 项 | 值 |
|---|---|
| 页面 | `https://yokai.jp/zh-CN/shrine`（妖怪神社，在线参拜） |
| 编号 | `S13` |
| 抓取日期 | 2026-11-27 |
| 授权 | 用户声明已取得权利人使用许可 |
| 抓取方式 | `curl -sSL` 带桌面 UA，VPN 出口（该站点有 Cloudflare 防护，无 UA 会被拦） |

抓取件已入库，与 `sources/manifest.json` 的 S13 条目一一对应：

| 文件 | 字节 | SHA-256 |
|---|---|---|
| `sources/originals/yokai/shrine.html` | 88265 | `7ed010483c6a501b076101b0e7f023b4734a3371eb73b574013d8824b10b3993` |
| `sources/originals/yokai/tour-engine.js` | 800752 | `256d4db7450a38c2488bdfeca021b49b949f2504fc834dfb6680090af058b275` |
| `sources/originals/yokai/shrine.css` | 87161 | `602a0fc43896012bc999597b14d376bf744836d120582892d877fe80c1394394` |
| `sources/originals/yokai/poster-night-1920.webp` | 324422 | `d08b1c72b16f05c06d2c80e697eb9511dfb8036528910181f401cd04a6cb08ee` |

## 取证方法与结果

用 `grep -o ... | sort | uniq -c` 对上述文件做计数，不是目测：

| 查询 | 命中 |
|---|---|
| `getContext("2d")` | 13 |
| `createElement("canvas")` | 15 |
| `.webp` | 315 |
| `prefers-reduced-motion` | 10 |
| `<noscript>` | 1（内含 `/zh-CN/shrine-legacy` 与绘马只读页两个链接） |
| `three` / `WebGLRenderer` / `webgl` | 0 |
| `deviceMemory` / `hardwareConcurrency` | 0 |

DOM 覆盖层的证据：`shrine.html` 里存在 `sb-caption`、`sb-ema-page-label`、`sb-ema-like-label`、`sb-settings-row-label` 等 class，文字与交互控件都在 DOM，不画在 canvas 里。

流程步骤的证据：`净手`、`摇铃`、`参拜`、`求签`、`绘马`、`赛钱`、`鸟居` 在 HTML 与 `tour-engine.js` 中均出现。

## 哪些是推断

- 「序列帧播放器」这个定性是推断。证据是 315 处 `.webp` 与零 WebGL，但没有逐帧核对播放逻辑（`tour-engine.js` 800 KB，未反混淆）。也可能用少量大图做视差位移而非真序列帧。
- 「prefers-reduced-motion 被处理 10 次」只说明该字符串出现 10 次，未逐处确认各自作用。

## 哪些没验证

- 未在真机上验证它在低端设备的实际帧率。
- 未访问 `/zh-CN/shrine-legacy` 本身，只确认链接存在。
- 未验证 `noscript` 内容是否对所有爬虫可见。

## 本条目自己写的部分

`demo/index.html` 全为新写，不包含原件代码。两版渲染、四步状态机、粒子与视差都是重写。

**一处主动补充**：demo 的判定依据是 `canvas.getContext("webgl2")` 是否为 null，原件没有这个探测。demo 页面底部已注明「原站不做能力探测，只做失败回退」，避免把补充当成原件行为引用。
