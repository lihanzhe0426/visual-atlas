# 出处

| 项 | 值 |
|---|---|
| 原始件 | `sources/originals/rengong-kaiwu.html`（293,075 B，3,544 行，编号 S06） |
| 取用范围 | 「甲 流」整节 L1311–1625；GL 工具在 L1003–1105 |
| 改动 | 去掉四通道颜料、金属高光、解析滴源与梳笔；补 RGBA8 回退与参数面板；速度单位改为 UV/s |
| 授权 | 见 `sources/manifest.json` 的 `authorization` 字段 |

## 取用明细

| 原始行号 | 内容 | 在条目里的位置 | 改动 |
|---|---|---|---|
| L1319–L1323 | `CFG`：SIM 128 / DYE 900 / ITER 24 / VEL_DISS 0.6 / DYE_DISS 0.01 / PRESSURE_KEEP 0.9 / CURL 6 / Q 0.0125 | `src/fluid.js` 的 `params` | 默认改为 SIM 256 / DYE 2× / ITER 24 / VEL_DISS 0.35 / DYE_DISS 0.008 / KEEP 0.82 / CURL 8；`Q / SRC_R / INK_R / COMB_*` 未取用 |
| L1325–L1328 | 顶点着色器预计算 `vL/vR/vT/vB`，`BOUND/Pr` 边界取 0 | `HEAD` 与 `presAt` | 改成只传 `vUv`，各 pass 用 `uTexel` 现算邻居；边界函数保持「越界返回 0」 |
| L1330–L1336 | 高斯点源速度 `srcVel` + `back()`（含滴源项） | `back()` | 保留回溯式；删掉 `srcVel` 与 `uS[4]`，速度只来自 splat |
| L1339–L1344 | `mul / splat / advect`：加色 splat、`/(1+diss*dt)` 平流 | `splatDye / splatVel / advectDye` | splat 从加色改为「按 k 做 over 混合」，避免三色相加发白；平流保持 `/(1+diss*dt)` |
| L1345–L1352 | MacCormack：`hat`、`til`、`0.5*(phi-til)` 校正、四邻域 clamp | `mac` program | 结构照搬；`texelFetch` 与 `ivec2` clamp 保留，染料通道改为 RGBA 三色 + alpha |
| L1353–L1364 | `div / curl / vort / pres / grad` | 同名 program | 公式与 pass 顺序保留；压力清场从直接乘 0.9 改为 `keep` pass，先解码再乘 0.82 再编码 |
| L1365–L1401 | `show`：四颜料混合 + 金属金高光 + 噪点地面 + 闪片 + 暗角 | `show` program | 只留「按密度归一化 + 暗角 + 细噪点」；删掉金通道、`uLight`、闪片、纸纹地面 |
| L1411–L1427 | `alloc()`：`vel/dye` 双缓冲，`hat/til/div/curl/pres`，resize 时复制旧画 | `alloc()` / `targetPair()` | 保留双缓冲与目标清单；不做 resize 时搬运旧染料，窗口变化后重新播种 |
| L1500–L1509 | `splat()` 高斯注入 | `splatDye / splatVel` | 拆成染料与速度两个 program；高斯核 `exp(-dot(p,p)/radius)` 保留 |
| L1516–L1566 | `step()`：curl → vort → div → 压力保留 → Jacobi → 梯度 → 速度平流 → 染料 MacCormack | `step()` | pass 顺序逐条保留；删掉 `drops / combs / manual` 的脚本与梳笔，注入改由外部调用；新增 8 位编码分支 |
| L1568–L1576 | `render()` 全屏显示 | `render()` | 保留全屏 quad；uniform 从光源/时间/分辨率减为背景色/分辨率/时间 |
| L1617–L1622 | `prewarm()` 480 步 | `init()` | 减到 16 步，首帧是种子环而不是成品画 |
| L1003–L1105 | `GL` 命名空间：ctx/prog/quad/tex/target/pair/formats/draw | `createFluid` 内部同名函数 | 重写为最小实现；格式探测从「失败抛错」改为「4×4 探针 + RGBA8 回退」 |

## 改动记录

- 2026-11-26 建条目。从「甲 流」抽出稳定流体的 pass 骨架与 MacCormack/涡量补偿，删去四通道颜料与金属显示，补 8 位回退、参数面板与单文件 demo。

## 与原始件的差异

- **没有省略 MacCormack，也没有省略涡量补偿。** 两者都在浮点路径里实现；8 位回退下涡量关闭，这一点在 README 与 `meta.json` 里写明。
- **省略了四通道颜料与金属高光。** 原件用白/朱/靛/金四路染料，金色按 `uLight` 做漫反射与高光；本条目只有三路 RGB，显示时 `pig = dye.rgb / dye.a`，没有随光源变化的金粉。
- **省略了解析滴源与梳笔。** 原件的 `srcVel` 在自由空间里给出精确无旋的速度场，`comb()` 划出长笔触；这里只保留指针注入与一组环形种子。因此开场的构图不如原件可控，涡丝也更碎。
- **染料分辨率降低。** 原件 900 对 128（约七倍），本条目 2× 模拟网格。**结果是细丝衰减比原件快**：大网格上 2 到 3 个像素宽的丝会先被平流抹平。
- **预热从 480 步降到 16 步。** 原件进入视口时已经是一幅画；这里首帧是种子环，需要几秒才进入稳定涡旋。
- **速度单位改为 UV/s。** 原件存 texel/s 并在 `back()` 里乘 `simTexel`；这里直接存 UV/s，公式少一次缩放，观感等价。
- **新增 8 位回退。** 原件只走 `RGBA16F/RG16F/R16F`，缺失时插提示卡；本条目在缺失时切 `RGBA8`，速度/压力/散度/涡量用 0.5 为零点的定点编码，并关闭涡量、减半注入速度。代价是压力投影变弱、色带更明显，但不黑屏。
- **新增首帧前注入的修复。** 原件的 splat 只在 `step()` 之后调用，VAO 已绑定；本条目在 `init()` 里先播种，因此把 `bindVertexArray(quad)` 放进 `draw()`，否则种子为空。这是实现时真实踩到的坑，已写进 `pitfalls[]`。
- **新增清屏零点。** 8 位回退的编码场必须以 0.5 清零；沿用浮点的 0 会把零解码成负值，第一帧染料被甩出屏幕。这也是实测踩到的，已写进 `pitfalls[]`。
