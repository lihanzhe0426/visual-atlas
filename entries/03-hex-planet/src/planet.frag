#version 300 es
/* planet.frag — 与 demo/index.html 的 FS 同一份内容
 * 陆地按 (length(position) - 1) / uBand 分四段：沙、草、岩、雪。
 * 侧壁取沙色压暗，顶面取分段色，混合系数就是 vTop。
 */
precision highp float;

in vec3 vPos;
in vec3 vNor;
in float vTop;
in float vType;

uniform vec3 uEye;
uniform float uBand;

out vec4 frag;

void main () {
  vec3 N = normalize(vNor);
  vec3 V = normalize(uEye - vPos);
  vec3 L = normalize(vec3(0.52, 0.68, 0.51));
  float lam = max(dot(N, L), 0.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 col;

  if (vType < 0.5) {
    col = mix(vec3(0.043, 0.106, 0.243), vec3(0.129, 0.451, 0.486), rim);
    col *= 0.55 + 0.70 * lam;
  } else {
    float alt = clamp((length(vPos) - 1.0) / max(uBand, 0.004), 0.0, 1.0);
    float s = alt * 3.0;

    vec3 c0 = vec3(0.596, 0.463, 0.235);
    vec3 c1 = vec3(0.180, 0.463, 0.259);
    vec3 c2 = vec3(0.278, 0.271, 0.259);
    vec3 c3 = vec3(0.945, 0.945, 0.925);

    vec3 up = s < 1.0 ? mix(c0, c1, s)
            : s < 2.0 ? mix(c1, c2, s - 1.0)
            : mix(c2, c3, s - 2.0);

    col = mix(c0 * 0.5, up, vTop);
    col *= 0.45 + 0.80 * lam;
  }

  frag = vec4(col, 1.0);
}
