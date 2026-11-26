#version 300 es
/* planet.vert — 与 demo/index.html 的 VS 同一份内容
 * 海面格（aType = 0）沿径向做正弦位移；其余不动。
 * 顶面 / 侧壁用 step(0.7, dot(normal, position)) 区分，和上游片段一致。
 */
precision highp float;

in vec3 aPos;
in vec3 aNor;
in float aType;

uniform mat4 uProj;
uniform mat4 uView;
uniform float uTime;
uniform float uWave;

out vec3 vPos;
out vec3 vNor;
out float vTop;
out float vType;

void main () {
  vec3 p = aPos;

  if (aType < 0.5) {
    float w = sin(p.x * 23.0 + uTime * 1.15) * cos(p.z * 21.0 + uTime * 0.85)
            + 0.55 * sin(p.y * 19.0 - uTime * 0.65);
    p += normalize(aPos) * w * uWave * 0.018;
  }

  vPos = p;
  vNor = aNor;
  vTop = step(0.7, dot(normalize(aNor), normalize(p)));
  vType = aType;

  gl_Position = uProj * uView * vec4(p, 1.0);
}
