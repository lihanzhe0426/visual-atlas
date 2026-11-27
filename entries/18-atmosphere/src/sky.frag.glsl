#version 300 es
// 大气单次散射：Rayleigh + Mie，含相函数与光学质量近似。
// 输出是线性 HDR，不做任何映射。由 entries/18-atmosphere 的 demo 抽出。
// 视角：-Z 朝前，k=1.8 是垂直方向的 tan 半角，0.35 把地平线压到画面下方 30% 处。

precision highp float;

in vec2 vUv;
out vec4 oColor;

uniform vec3 uSunDir;      // 单位向量
uniform float uTurbidity;  // 1–12，浑浊度
uniform float uMie;        // Mie 系数倍率，0.1–2.5
uniform float uScatter;    // 整体散射强度
uniform float uAspect;     // 渲染目标宽高比

const float PI = 3.14159265358979;

// 大气质量：平面平行近似 + 地平线弯曲修正。
// 天顶为 1，地平线约 36；直接用 1/max(y,0) 会在地平线处发散。
float airmass(float cosZ) {
  float y = clamp(cosZ, 0.0, 1.0);
  float zen = degrees(acos(max(y, 1e-4)));
  return 1.0 / (y + 0.15 * pow(max(93.885 - zen, 0.01), -1.253));
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec3 d = normalize(vec3(p.x * 1.8, p.y * 1.8 + 0.35, -1.0));

  float h = d.y;
  float mu = dot(d, uSunDir);
  float amV = airmass(max(h, 0.0));
  float amS = airmass(max(uSunDir.y, 0.0));

  // 海平面散射系数。Rayleigh 近似按 1/lambda^4，Mie 与浑浊度成正比。
  vec3 bR = vec3(5.80, 13.50, 33.10) * 1e-3;
  vec3 bMs = vec3(3.5e-3 * uTurbidity * uMie) * vec3(1.0, 0.97, 0.92);

  vec3 Tv = exp(-(bR + bMs) * amV);   // 视线方向透射率
  vec3 Ts = exp(-(bR + bMs) * amS);   // 太阳方向透射率

  // 相函数：Rayleigh 近似各向同性，Mie 用 Henyey-Greenstein（g=0.76，前向强）
  float pR = (3.0 / (16.0 * PI)) * (1.0 + mu * mu);
  float g = 0.76;
  float pM = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));

  vec3 sunE = vec3(1.0, 0.95, 0.88) * 10.0;

  // 归一化用标量。若按逐通道除以 (bR+bMs)，1/lambda^4 的蓝色会被分母抵消，
  // 天空会变成灰白，这是这类简化的常见错误。
  float bAvg = (bR.r + bR.g + bR.b) * 0.3333 + bMs.r;
  vec3 L = sunE * Ts * (bR * pR + bMs * pM * 0.5) / bAvg * (1.0 - Tv) * uScatter;

  // 单次散射之外的粗补：没有这一项，背光半边是全黑
  float day = smoothstep(-0.10, 0.28, uSunDir.y);
  L += vec3(0.022, 0.048, 0.098) * day * uScatter * (0.35 + 0.65 * smoothstep(0.0, 0.55, h));

  // 日面。角半径约 1.5°，亮度足以越过 1.0，用来观察映射的滚降
  L += sunE * Ts * smoothstep(0.99965, 0.99980, mu) * 1.5;

  // 地平线以下：海面取天空色的 10%，再叠一条太阳正下方的反光
  float below = smoothstep(0.02, -0.16, h);
  vec3 sea = L * 0.10 + vec3(0.003, 0.004, 0.006);
  sea += vec3(1.0, 0.62, 0.30) * pow(max(mu, 0.0), 12.0) * 0.25 * exp(h * 9.0);
  L = mix(L, sea, below);

  oColor = vec4(max(L, 0.0), 1.0);
}
