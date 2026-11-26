# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程来源，无本地原件。编号 `S03`，登记在 `sources/README.md` 的「远程来源编号」表 |
| 仓库 | https://github.com/twotwentytwo-studio/domgl-cloth |
| 取用日期 | 2026-11-26 |
| 取用方式 | `curl -sSL --proxy socks5h://127.0.0.1:10090` 下载 raw.githubusercontent.com 的 3 个文件，均返回 HTTP 200；环境变量代理 `127.0.0.1:53119` 当次未使用 |
| 授权 | 权利人已授权本仓库使用，用户确认；编号 `S03` 见 `sources/README.md` |

**上游文件确实取到了**，三个文件原样放在 `src/vendor/`，未改一个字符：

| 文件 | 字节 | SHA-256 |
|---|---|---|
| `src/vendor/sim.ts` | 26816 | `81f6d3aeda5af770a1a80083ad4b1cf65d212dbb4693baf496c75df41bb67a4c` |
| `src/vendor/layer.ts` | 57077 | `a17e1d131894eea0478cf51f694a62cd5ec6df5099692fb4edb8dd767ca8d100` |
| `src/vendor/scroll.client.ts` | 748 | `47d56151df516234796f64daf34a55a14dc3e2e926cf4dfd261b58d48e72388f` |

`layer.ts` 的头部是 `import type { DomGl, Post } from '@lama/domgl'`。这个包是私有的 WebGPU 渲染层，不在 npm 上，也不随仓库分发。因此**上游的渲染代码没能取到，本条目也不复用它的渲染层**：`layer.ts` 只作为「布料怎么与页面耦合」的参考阅读，demo 一行都没有照搬。

## 改动记录

- 2026-11-26 建条目。取到 `sim.ts`、`layer.ts`、`scroll.client.ts` 原文入 `src/vendor/`；另写了一份二维 Canvas2D 的 XPBD 重实现，放进 `demo/index.html` 与 `src/xpbd-2d.js`。

## 与原始件的差异

本条目只提取两个模式，其余全部重写。

| 上游 | 本条目 | 差异 |
|---|---|---|
| `sim.ts` 的 `Cloth` 类：`pos` / `prev` / `vel` 三个 Float32Array，长度 count×3 | `src/xpbd-2d.js` 的 `x`、`y` 两个 Float64Array | 维度从三降到二。求解公式相同：`Δλ = (-C - α̃λ) / (w0 + w1 + α̃)` |
| 约束含结构（rest 长度）、剪切（`SHEAR = 5e-7`）、弯曲（`BEND = 2.5e-5`） | 只保留横竖结构约束 | demo 要看清柔度本身；缺剪切约束的后果写进了 `pitfalls[]` |
| `pinX` / `pinY` + `crown = 1.5`，钉住以海报框中心为圆心、1.5 格为半径的圆盘 | 钉住顶边中央一段，比例由 `pinRatio` 控制 | 二维投影里圆盘钉法会把布面中心挡住，改成顶边一段；「钉在画框上」的耦合关系保留 |
| 25×33、钉在中心 | 25×33、钉在顶边 | 网格规模对齐，钉法不同，见上一行 |
| `step()` 里做自适应子步：`FINE = [6, 4, 3]` 按耗时降档 | 固定子步 1/180 秒，每帧最多 6 步 | 二维开销低，固定步长也让柔度的量纲稳定 |
| `layer.ts`：WebGPU 计算 + 渲染，双三次插值把 25×33 的粒子插成连续布面 | 未实现 | 依赖专有 `@lama/domgl`；本条目用线段直连粒子，不插值 |
| `scroll.client.ts`：`@alpacka/scroll` 虚拟滚动，把 `deltaY` 发给 GPU 层 | 未实现 | 依赖两个第三方包；「不写 DOM、直接算 box」的耦合思路记在 `variants[]` 之外，未做演示 |
| `drill()` / `trial()` / `rehearse()`：启动时跑一段基准，按预算挑子步数 | 未实现 | 与本条目的目标无关 |

**这是二维近似，不是原件的一条龙管线**：原件是 WebGPU 上的三维布料，粒子位置上传到 storage buffer，由计算着色器插值、由片段着色器采样海报纹理。本条目把同一套 XPBD 约束放在 CPU 上的二维平面里，用 Canvas2D 画线，没有纹理贴图、没有体积、没有与 DOM 海报的解耦。

`src/vendor/` 三个文件仅作对照与溯源，demo 运行不加载它们。
