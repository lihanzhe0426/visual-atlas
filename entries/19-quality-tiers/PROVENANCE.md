# 出处与改动

## 来源

`S05` `sources/originals/jimao-aaa-v1.html`，画质档位表 `low / medium / high / ultra`，行号与字段见 `sources/audits/S05-jimao-aaa.audit.md`（约 L4191）。

原始取值（逐字抄自原件，未改数值）：

| 档 | scale | msaa | shadow | tex | volSteps | ao | planar | bloom | motionBlur | rain |
|---|---|---|---|---|---|---|---|---|---|---|
| low | 0.55 | 0 | 1024 | 256 | 12 | false | 0 | false | false | 0.35 |
| medium | 0.75 | 2 | 2048 | 512 | 16 | true | 0.5 | true | false | 0.7 |
| high | 1.0 | 4 | 4096 | 1024 | 24 | true | 0.5 | true | true | 1.0 |
| ultra | 1.0 | 4 | 4096 | 2048 | 40 | true | 1.0 | true | true | 1.0 |

## 哪些是重写

`demo/index.html` 全部重写：

- 场景用 Canvas2D 画（阴影、雾、雨丝、泛光都是近似），没有 3D 管线
- 档位表的结构沿用原件的字段，取值作为"参考档"展示；模拟器里的实际表现是按字段语义近似出来的，不是真渲染参数
- 自动选档是本仓库新加的：读 `webgl2/webgl` 上下文、`EXT_color_buffer_float`、`hardwareConcurrency`、`devicePixelRatio` 打分。原件没有这段逻辑

## 与原文的差别

- 原件是 three.js 场景，档位直接影响真实渲染开销；本 demo 是二维近似，代价表里的"相对开销"是按字段权重估的，不是实测毫秒数。
- 原件的 `planar` 是平面反射分辨率倍率，demo 里用一层半透明镜像色块近似。

## 未验证

- 没有在真机上实测各档帧率，代价表的权重是经验值。
- 没有验证 `EXT_color_buffer_float` 在各类移动 GPU 上的实际可用率，自动选档里它只占一分权重。
