#version 300 es
// 三种映射并置：clamp / Reinhard / AgX，外加伪色与剪切掩码。
// AgX 的矩阵与对比多项式取自 sources/originals/jimao-aaa-v1.html L4616-4622，
// 只去掉了原件在内部多做的 pow(2.2)（原件随后在 L4711 还会再编码一次）。

precision highp float;

in vec2 vUv;
out vec4 oColor;

uniform sampler2D uHdr;
uniform int uMode;        // 0 clamp / 1 Reinhard / 2 AgX / 3 伪色 / 4 图例 / 5 剪切掩码
uniform float uExposure;
uniform vec4 uCrop;       // xy 偏移，zw 缩放

// 显示空间与 Rec.2020 的互转
const mat3 REC2020_TO_SRGB = mat3(
  vec3(1.6605, -0.1246, -0.0182),
  vec3(-0.5876, 1.1329, -0.1006),
  vec3(-0.0728, -0.0083, 1.1187));
const mat3 SRGB_TO_REC2020 = mat3(
  vec3(0.6274, 0.0691, 0.0164),
  vec3(0.3293, 0.9195, 0.0880),
  vec3(0.0433, 0.0113, 0.8956));

// 六次多项式：在归一化的对数域里把中段拉直、两端压平
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4
       - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}

// 输入线性 sRGB 亮度，输出线性（显示阶段再做 sRGB 编码）
vec3 agx(vec3 color) {
  const mat3 inset = mat3(
    vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
    vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
    vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outset = mat3(
    vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
    vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
    vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float minEv = -12.47393;
  const float maxEv = 4.026069;

  color = max(color, 0.0);
  color = inset * (SRGB_TO_REC2020 * color);                 // 先用宽色域压掉过饱和
  color = clamp((log2(max(color, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = agxContrast(color);                                 // 对数域里压高光
  return clamp(REC2020_TO_SRGB * color, 0.0, 1.0);            // 回到 sRGB 基色
}

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92,
             1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055,
             step(vec3(0.0031308), c));
}

// 伪色：亮度分四档，任一通道过 1.0 直接标成洋红
vec3 falseColor(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (max(max(c.r, c.g), c.b) >= 1.0) return vec3(1.0, 0.02, 0.85);
  if (l < 0.25) return vec3(0.10, 0.12, 0.45);
  if (l < 0.50) return vec3(0.05, 0.45, 0.55);
  if (l < 0.75) return vec3(0.25, 0.70, 0.35);
  return vec3(0.95, 0.85, 0.25);
}

void main() {
  if (uMode == 4) {
    float t = clamp(vUv.x, 0.0, 0.9999);
    int i = int(floor(t * 5.0));
    vec3 c = i == 0 ? vec3(0.10, 0.12, 0.45)
           : i == 1 ? vec3(0.05, 0.45, 0.55)
           : i == 2 ? vec3(0.25, 0.70, 0.35)
           : i == 3 ? vec3(0.95, 0.85, 0.25)
                    : vec3(1.0, 0.02, 0.85);
    c = mix(c, vec3(0.035, 0.04, 0.05), step(fract(t * 5.0), 0.012));
    oColor = vec4(c, 1.0);
    return;
  }

  vec2 uv = uCrop.xy + vUv * uCrop.zw;
  vec3 hdr = texture(uHdr, uv).rgb * uExposure;

  if (uMode == 5) {
    float m = max(max(hdr.r, hdr.g), hdr.b);
    oColor = vec4(vec3(step(1.0, m)), 1.0);
    return;
  }
  if (uMode == 3) {
    oColor = vec4(falseColor(hdr), 1.0);
    return;
  }

  vec3 c;
  if (uMode == 2) c = toSRGB(agx(hdr));
  else if (uMode == 1) c = toSRGB(clamp(hdr / (1.0 + hdr), 0.0, 1.0));
  else c = toSRGB(clamp(hdr, 0.0, 1.0));

  // 8 位下天空渐变容易出现条带，加半个色阶的抖动
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) / 255.0;

  oColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
