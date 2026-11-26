#version 300 es
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform int uMode;
uniform float uAmp;
uniform float uFreq;
uniform float uLight;
uniform float uDepth;
uniform float uRadius;
uniform float uLens;
uniform float uPaper;

out vec4 fragColor;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return v;
}

float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec3 paperBase(vec2 uv) {
  float fiber = fbm(vec2(uv.x * 140.0, uv.y * 70.0) * uPaper + 3.7);
  float weave = fbm(vec2(uv.x * 620.0, uv.y * 310.0) * uPaper + 9.1);
  float grain = hash21(floor(uv * uRes * 0.62 * uPaper) + 0.5);
  vec3 col = vec3(0.906, 0.890, 0.847);
  col *= 0.93 + 0.10 * fiber;
  col *= 0.97 + 0.05 * weave;
  col += (grain - 0.5) * 0.035;
  return clamp(col, 0.0, 1.0);
}

float pageInk(vec2 uv) {
  float d = 1e6;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float y = 0.20 + fi * 0.082;
    float len = 0.16 + 0.42 * hash21(vec2(fi, 3.1));
    d = min(d, sdBox(uv - vec2(0.10 + len * 0.5, y), vec2(len * 0.5, 0.0085)));
  }

  vec2 cp = uv - vec2(0.745, 0.305);
  cp.x *= uRes.x / max(uRes.y, 1.0);
  d = min(d, abs(length(cp) - 0.105) - 0.0058);

  vec2 rp = uv - vec2(0.735, 0.735);
  rp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * rp;
  d = min(d, sdBox(rp, vec2(0.145, 0.0046)));

  return smoothstep(0.004, 0.0, d);
}

vec3 page(vec2 uv) {
  uv = clamp(uv, 0.0, 1.0);
  vec3 col = paperBase(uv);
  float ink = pageInk(uv);
  col = mix(col, vec3(0.078, 0.094, 0.106), ink * 0.92);

  float tick = sdBox(uv - vec2(0.855, 0.735), vec2(0.028, 0.0055));
  col = mix(col, vec3(1.0, 0.702, 0.278), smoothstep(0.003, 0.0, tick) * 0.9);
  return col;
}

vec3 warpMode(vec2 uv) {
  vec2 p = uv * uFreq * 2.4;
  float n1 = fbm(p + vec2(uTime * 0.05, 0.0));
  float n2 = fbm(p * 1.9 - vec2(0.0, uTime * 0.04));

  vec2 q = uv + (vec2(n1, n2) - 0.5) * uAmp * 0.60;
  q.x += sin((q.y * 9.0 + n2 * 2.2) * 3.14159) * uAmp * 0.16;
  q += (vec2(fbm(q * 7.0 + 4.3), fbm(q * 7.0 + 11.7)) - 0.5) * uAmp * 0.10;

  vec3 col = page(q);
  float shade = fbm(q * 5.0 + 21.0);
  col *= 0.88 + 0.22 * shade;
  return col;
}

vec3 reliefMode(vec2 uv) {
  float scale = uFreq * 16.0;
  float e = 0.008;

  float h = fbm(uv * scale) + 0.22 * fbm(uv * scale * 3.0);
  float hx = fbm((uv + vec2(e, 0.0)) * scale) + 0.22 * fbm((uv + vec2(e, 0.0)) * scale * 3.0);
  float hy = fbm((uv + vec2(0.0, e)) * scale) + 0.22 * fbm((uv + vec2(0.0, e)) * scale * 3.0);

  vec3 n = normalize(vec3((h - hx) * uDepth * 16.0, (h - hy) * uDepth * 16.0, 1.0));
  vec3 L = normalize(vec3(cos(uLight), sin(uLight), 0.72));

  float diff = clamp(dot(n, L), 0.0, 1.0);
  float spec = pow(clamp(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 30.0) * 0.12;

  vec3 col = page(uv);
  col *= 0.86 + 0.28 * diff;
  col += spec;
  return col;
}

vec3 lensMode(vec2 uv) {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 d = (uv - 0.5) * vec2(aspect, 1.0);
  float r = length(d);
  float rn = r / uRadius;

  if (rn >= 1.0) { return page(uv); }

  float t = 1.0 - rn * rn;
  float m = 1.0 + uLens * t * 0.9;
  vec2 base = d / max(m, 1e-3);
  vec2 dir = d / max(r, 1e-4);
  float disp = 0.0016 * uLens * t;

  vec2 suv = 0.5 + base / vec2(aspect, 1.0);
  vec2 skew = vec2(aspect, 1.0);

  float rr = page(clamp(suv + dir * disp / skew, 0.0, 1.0)).r;
  float gg = page(clamp(suv, 0.0, 1.0)).g;
  float bb = page(clamp(suv - dir * disp / skew, 0.0, 1.0)).b;
  vec3 col = vec3(rr, gg, bb);

  float rim = smoothstep(0.93, 0.995, rn) * (1.0 - smoothstep(1.0, 1.04, rn));
  col = mix(col, vec3(1.0, 0.702, 0.278), rim * 0.55 * clamp(uLens, 0.0, 1.0));
  col *= 1.0 + 0.05 * t;
  return col;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;

  vec3 col;
  if (uMode == 0) { col = warpMode(uv); }
  else if (uMode == 1) { col = reliefMode(uv); }
  else { col = lensMode(uv); }

  vec2 v = uv - 0.5;
  col *= 1.0 - 0.16 * dot(v, v) * 1.8;

  float g = hash21(uv * uRes * 0.9 + 7.7);
  col += (g - 0.5) * 0.018;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
