# S05 几猫国产3A大作 V1 — 解剖报告

归档件：`sources/originals/jimao-aaa-v1.html`｜1,425,707 B｜SHA-256 `9e55b5200b088ada…`

## 一句话

单页实时 3D 第一人称 demo（港区关卡，三处中继 + 撤离）。**价值不在 3D，在 HUD**：
一套完整工业风界面设计系统，24 个 token，几乎不依赖 WebGL，可整段搬去做数据看板或演示覆盖层。

## 依赖与自包含

- 零外链、零 base64。three.js **r180** 内嵌（L360，134,401 字符，`M2="180"`）。
- 字体不内嵌：`--f-display:'PingFang SC','Microsoft YaHei','Noto Sans CJK SC'`（L16–18），
  依赖系统中文字体，跨机有差异（Windows 无 PingFang）。
- 几何/贴图/音效全部程序化生成，无 GLTF。离线可开，需 WebGL2。

## 结构

- `body{overflow:hidden}`（L25），`#app{position:fixed;inset:0}`（L26），`<canvas id="view">`（L351）+ `#ui` + `#boot`。
- 无分页。四个全屏 modal 屏靠 `[data-screen]` 属性切换（L207–209）：`title`(L6114) / `paused`(L6134) /
  `dead`(L6146) / `complete`(L6153)，另有右侧滑入面板 `.panel`（设置/操作/介绍，L6166）。
- 输入：pointer lock（失败退化为按住拖动）、触屏虚拟摇杆（L168–193）、手柄 `navigator.getGamepads`。
- 启动：`#boot` 进度条 + `#fatal` 错误浮层（L32–39）。

## 技法

### 3D 层（three.js r180 + 自写 GLSL）

- 天空：`// SALTLINE_SKY` 大气散射风格（L4207）
- 色调映射：`// ---- AgX (Filament/Blender fit) ----`（L4615）
- 材质：涂装损伤/锈蚀模型 `// ---- shared paint damage model ----`（L4801–4806，`chip/stain/run`）、
  双三次贴图采样（L5484）、雨滴涟漪（L5494）
- 反射：`CubeCamera` ×3、`WebGLRenderTarget` ×7、平面反射
- 后期：bloom、motionBlur、MSAA(0/2/4)
- 画质档位表（L4191）：`low/medium/high/ultra`，字段 `scale,msaa,shadow,tex,volSteps,ao,planar,bloom,motionBlur,rain`

### CSS 层

- `mask-image: linear-gradient(90deg, transparent, #000 16%, #000 84%, transparent)` —— 罗盘刻度带两端渐隐（L48–49）
- SVG path 受击方向弧：`.h-arc path{fill:none;stroke:var(--alarm);stroke-width:4}`（L99–103）
- `@keyframes` ×4：`objflash`(L76)、`warn`（字距 .5em→.24em，L82）、`blink`(L139)、
  `locin`（`clip-path: inset(0 100% 0 0)` → `inset(0 -2% 0 0)`，`steps(28,end)`，L305–306）
- 半透明板 `--plate: rgba(11,13,15,.6)` + 文字投影 `text-shadow: 0 0 2px …, 0 1px 5px …`
- 全站 `border-radius:0`，硬直角；面板用纯色 `--plate-solid` + 1px 描边 + 顶部 3px `--signal` 色条（L250）
- 遮罩式标题幕：`linear-gradient(90deg, rgba(6,8,10,.82) 0%, …0 72%)`（L201）

未使用：`mix-blend-mode`、`backdrop-filter`、`conic-gradient`、`animation-timeline`、`@property`。

## 设计 token（24 个，L11–23）— 本批最完整的一套

```
--ink:#0b0d0f   --ink-2:#14181b
--bone:#e8e4da  --bone-dim:rgba(232,228,218,.64)  --bone-faint:rgba(232,228,218,.24)
--signal:#ffb347  --signal-hot:#ffc977  --rust:#d2622a
--steel:#8d9aa3  --alarm:#ff5a40
--line:rgba(232,228,218,.2)
--plate:rgba(11,13,15,.6)  --plate-solid:rgba(11,13,15,.9)
--f-display / --f-label / --f-mono
--sat/--sab/--sal/--sar（安全区）  --gl/--gr（侧沟 .max(16px, safe-area)）
--shadow:0 0 2px rgba(0,0,0,.75), 0 1px 5px rgba(0,0,0,.55)
```

字号：HUD 小字 11–13px 全大写 + `letter-spacing:.26em`；正文 15–16px；
标题 `clamp(40px,9vw,96px)`（boot）、`clamp(56px,11vw,148px)`（`.m-word`）；弹药 76px；评分 46px。
语气主要靠 900 字重 + 0.08–0.3em 字距，不靠颜色。
间距以 `clamp()` 与 `vh` 为主，1px 分割线分隔列表项。

## 可复用分层

| 颗粒度 | 内容 | 判断 |
|---|---|---|
| UI 套件 | HUD（罗盘/目标追踪/准星/命中标记/受击弧/交互提示/血量/弹药/世界标记）+ 菜单屏 + 设置面板 + slider/seg/toggle 控件 | **可整段抽，几乎不依赖 3D** |
| 引擎 | 渲染管线、画质档位、程序化材质、输入抽象 `tP()`（L6210）、音频 | 与玩法耦合，需裁剪 |
| 关卡 | 港区几何、AI、中继、电台台词、评级 | 强绑定，不取 |

## 风险

- 压缩混淆单 bundle（最大行 L399 238 KB、L5453 180 KB、L5939 141 KB），无 sourcemap
- 遗留调试代码：`#fatal` 浮层 + 把 GPU/buffer/quality/fps/stats/errors 打到屏幕的诊断函数（L6203–6209）
- `--f-mono` 字体栈把中文字体放在 `ui-monospace` 之前，等宽实际不生效（L18）——抽 HUD 时要修
- 3D 层无 `prefers-reduced-motion` 降级，只有 CSS 层把动画压到 0.01ms（L333–337）

## 待抽取的条目

05 HUD 设计系统（deep）、18 大气天空、19 画质档位。
