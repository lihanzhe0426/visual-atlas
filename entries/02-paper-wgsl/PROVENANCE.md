# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程来源，无本地原件。编号 `S02`，登记在 `sources/README.md` 的「远程来源编号」表 |
| 仓库 | https://github.com/twotwentytwo-studio/codrops-paper |
| 取用日期 | 2026-11-26 |
| 取用方式 | `curl` 经 socks5 代理 `127.0.0.1:10090` 下载 raw.githubusercontent.com 三个文件，均返回 HTTP 200；环境变量代理 `127.0.0.1:53119` 当次为 502，未使用 |
| 授权 | 权利人已授权本仓库使用，用户确认；编号 `S02` 见 `sources/README.md` |

**上游文件确实取到了**，不是凭文章描述重写。原文完整放在 `src/vendor/`，未改一个字符：

| 文件 | 字节 | SHA-256 |
|---|---|---|
| `src/vendor/paper.ts` | 3957 | `93bd22c8339c83f12c950f0f145975499c700724269996320aa440cd45ae6dd5` |
| `src/vendor/paperPost.ts` | 5174 | `b3a358dde4a6c91cd4c8759aba6be6160498e4e68c9385ac1a8c16b76dc15fb5` |
| `src/vendor/lens.ts` | 2706 | `d66fe5c22a4e93622de2ab3ec3ee8f5bcca0c5136672fe64134dd4afa2385a2e` |

上游注释写明这三个着色器移植自 `@paper-design/shaders` 0.0.80（Apache-2.0），并做了 WGSL 重写与裁剪。本条目沿用同一来源说明。

## 改动记录

- 2026-11-26 建条目。取到三个 WGSL 文件，原文入 `src/vendor/`；另写 GLSL ES 3.00 版本放进 demo 与 `src/paper-fragment.glsl`，因为 demo 不能引 domgl 与构建链。

## 与原始件的差异

demo 不是把 WGSL 当字符串运行，而是按同样的数学重写成 GLSL ES 3.00。对应关系：

| 上游 | 本条目 | 差异 |
|---|---|---|
| `paper.ts` 的 `paperWarpField` | `warpMode()` | 保留 valueNoise 扰动 UV 与旋涡项；去掉 `hand` 指针吸引与条纹形状，改成整页 UV 扰动 |
| `paper.ts` 的 `paperSheet`（`crumpled`、`sheetFolds`） | `paperBase()` / `reliefMode()` | 保留多层噪声叠纤维；把折叠与揉皱简化为 fbm 高度场加有限差分求法线 |
| `paperPost.ts` 的 `fs` | `reliefMode()` | 保留「法线乘方向光、亮度偏移」的结构；去掉 dye 纹理遮罩、滚动偏移与页面采样，改为全屏纸面 |
| `lens.ts` 的 `shade` | `lensMode()` | 保留径向缩放、边缘衰减、色散扇；17 次采样减到 3 次通道偏移，指针位置改为画面中心 |
| `hash21`（WGSL，三次 fract 点积） | `hash21`（GLSL，sin 点积） | 写法不同，低精度下都可能出现带状重复，见 `pitfalls[]` |
| `@lama/domgl` 的 `Post` / `MaterialDef` | 一个全屏三角形与 10 个 uniform | 没有材质系统、没有流体底图、没有滚动同步 |

所以 `runtime.integration` 判 `needs-rewrite`：上游是 WGSL + domgl 架构，本条目是 GLSL + 原生 WebGL2，模式可借用，代码不能直接粘贴。

上游 `src/vendor/` 三个文件仅作对照与溯源，demo 运行不加载它们。`src/paper-fragment.glsl` 与 `demo/index.html` 里的 `#fs` 内容一致，改动时两处要同步。
