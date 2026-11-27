# src

两个片元着色器，直接贴进自己的 WebGL2 程序即可，顶点着色器只需把一个全屏四边形传到 `vUv`：

```glsl
#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
```

| 文件 | 内容 | 依赖 |
|---|---|---|
| `sky.frag.glsl` | Rayleigh + Mie 单次散射、相函数、大气质量近似、日面、海面 | 无，纯 HDR 输出 |
| `tonemap.frag.glsl` | clamp / Reinhard / AgX / 伪色 / 剪切掩码五种输出 | 需要一个线性 HDR 采样器 |

用法：先把 `sky` 渲进一张 `RGBA16F` 的 FBO（需要 `EXT_color_buffer_float`），
再按窗口矩形用 `tonemap` 采样它。`uCrop` 控制取样窗口，三个对比窗共用同一张 HDR 纹理，
因此三者的输入完全一致，差别只来自映射曲线。

改参数时的顺序：先定 `uExposure`，再调 `uTurbidity`。曝光太高会让三种映射都贴到 1.0，
比较就失去意义。
