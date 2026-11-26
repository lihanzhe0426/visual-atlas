# 出处

| 项 | 值 |
|---|---|
| 原始件 | 远程来源，无本地原件。编号 `S04`，登记在 `sources/README.md` 的「远程来源编号」表 |
| 仓库 | https://github.com/wehwayne2/x-challenge-geo |
| 仓库自述 | README 只有一句「A Three.js project inspired by Blender Geometry Nodes」。名字里的 geo 指几何节点，与地理数据无关 |
| 取用日期 | 2026-11-26 |
| 取用方式 | `curl -sSL --proxy socks5h://127.0.0.1:10090` 下载 raw.githubusercontent.com 的 4 个文件，均返回 HTTP 200；环境变量代理 `127.0.0.1:53119` 当次未使用 |
| 授权 | 权利人已授权本仓库使用，用户确认；编号 `S04` 见 `sources/README.md` |

**上游文件确实取到了**，不是照描述重写。四个文件原样放在 `src/vendor/`，未改一个字符：

| 文件 | 字节 | SHA-256 |
|---|---|---|
| `src/vendor/cells.ts` | 2052 | `50ae1aa557875f39c72dea4c0bc282d6e00075eb6eb6a98b58b320166c19c4a7` |
| `src/vendor/noise.ts` | 808 | `45029d3752dca0a70782e8a5d5f445038752ec5d3bbeccd346cd9f6a5b46e745` |
| `src/vendor/biome.ts` | 391 | `fce70ef1fe83a06ea2d23444cfd3e9345e770d8f16294280d6a3dbde1914f709` |
| `src/vendor/HexGlobe.tsx` | 7149 | `b52820c4aa0e26e6ad5093d154163fcd0b159073c4d8d0678633dbf19b975ff4` |

## 改动记录

- 2026-11-26 建条目。取到 `cells.ts`、`noise.ts`、`biome.ts`、`HexGlobe.tsx` 原文入 `src/vendor/`；另按同样的几何与噪声重写了一份手写 WebGL2 版本，放进 `demo/index.html` 与 `src/hexsphere.js`、`src/planet.vert`、`src/planet.frag`。

## 与原始件的差异

demo 不是把 React 组件搬过来跑，而是把四个手法拆出来重新实现。逐项对应：

| 上游 | 本条目 | 差异 |
|---|---|---|
| `cells.ts` 的 `buildCells` + `tangentFrame` | `src/hexsphere.js` 同名函数 | 逻辑一致：二十面体按行细分、顶点收集所属面重心、切平面角度排序。去掉了 `THREE.Vector3`，改用三元数组；去掉了 `Matrix4.makeBasis` 与四元数，直接用 `east`/`north` 做二维偏移后乘径向半径 |
| `HexGlobe.tsx` 的 `ExtrudeGeometry` + `mergeGeometries` | `emitHex` + `emitter` 直接写三角形 | 少了 Shape 三角化与 bevel，构建期更短；合并方式从「先建几何再合并」变成「一开始就写进同一个 Float32Array」 |
| `seaMat.onBeforeCompile` 注入 `begin_vertex` | `planet.vert` 里的同一条正弦 | 数学相同，从 three 的 chunk 替换变成独立着色器，不再依赖 three 内部字符串 |
| `terrainMat.onBeforeCompile` 的 `step(0.7, dot(normalize(normal), normalize(position)))` | `planet.vert` 的 `vTop` | 表达式照搬。上游侧壁与顶面共用顶点，法线被平均；本条目顶点按三角形展开，判定更干净 |
| 四段配色（棕、绿、黑、白） | `planet.frag` 的 `c0`–`c3` | 色值重取（沙、草、岩、雪），分段逻辑相同：`alt * 3` 后分三段 `mix` |
| 云层：每 hex 一个 mesh 切 `visible` | 未实现 | 云层每格一个 mesh，draw call 从 1 变成格子数，与本条目的核心主张相反。只在 `variants[]` 里记录做法 |
| `useDragRotation` 钩子 | 手写指针拖拽与滚轮 | 行为相同：水平拖改变方位角，垂直拖改变俯仰角并夹在 ±1.35 rad |

所以 `runtime.integration` 判 `needs-rewrite`：几何与噪声是纯 JS 可以拿走，但着色器与缓冲布局要按目标渲染器重写，上游用的是 three.js 的材质注入。

`src/vendor/` 的四个文件仅作对照与溯源，demo 运行不加载它们。
