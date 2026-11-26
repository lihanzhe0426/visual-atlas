/* fluid.js — GPU 染料模拟的最小核心
 *
 * 从 sources/originals/rengong-kaiwu.html 的「甲 流」（L1311–1625）抽出。
 * 单 WebGL2 上下文；半拉格朗日平流 + Jacobi 压力迭代 + 散度 + 梯度减除，
 * 染料走 MacCormack 校正，速度走涡量补偿。
 *
 * 用法：
 *   var sim = createFluid(canvas, {
 *     sim: 256, iters: 24, dyeDiss: .008, velDiss: .35,
 *     radius: .0016, curl: 8, mac: true,
 *     palette: [[.81,.68,.42], [.77,.23,.17], [.78,.8,.84]]
 *   });
 *   sim.frame(dt); sim.splat(x, y, color); sim.splatVel(x, y, dx, dy); sim.clear();
 *
 * 坐标均为 UV：左下 (0,0)，右上 (1,1)。canvas 需有 CSS 尺寸。
 * 无 EXT_color_buffer_float 时自动走 RGBA8 编码回退，见 README 的降级说明。
 */

function createFluid(canvas, options) {
  'use strict';

  var opt = options || {};
  var gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  if (!gl) throw new Error('WebGL2 unavailable');

  var force8 = !!opt.force8;
  var cbf = gl.getExtension('EXT_color_buffer_float');
  var cbhf = gl.getExtension('EXT_color_buffer_half_float');
  var floatLinear = gl.getExtension('OES_texture_float_linear');

  var H = gl.HALF_FLOAT;
  var RGBA8 = { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
  var F16 = {
    rgba: { internal: gl.RGBA16F, format: gl.RGBA, type: H },
    rg: { internal: gl.RG16F, format: gl.RG, type: H },
    r: { internal: gl.R16F, format: gl.RED, type: H }
  };

  function makeTex(w, h, f, filter) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, f.type, null);
    return t;
  }

  function makeTarget(w, h, f, filter) {
    var tex = makeTex(w, h, f, filter);
    var fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      throw new Error('framebuffer incomplete');
    }
    return {
      tex: tex, fbo: fbo, w: w, h: h, tx: 1 / w, ty: 1 / h,
      bind: function (unit) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        return unit;
      },
      free: function () { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); }
    };
  }

  function probe(f) {
    try {
      var t = makeTarget(4, 4, f, gl.NEAREST);
      t.free();
      return true;
    } catch (e) { return false; }
  }

  var floatOK = !force8 && (cbf || cbhf) && probe(F16.rgba);
  var rgOK = floatOK && probe(F16.rg);
  var rOK = floatOK && probe(F16.r);
  var Q = floatOK ? 0 : 1;
  var F = floatOK
    ? { rgba: F16.rgba, rg: rgOK ? F16.rg : F16.rgba, r: rOK ? F16.r : F16.rgba }
    : { rgba: RGBA8, rg: RGBA8, r: RGBA8 };
  var FILTER = (!floatOK || floatLinear) ? gl.LINEAR : gl.NEAREST;
  var QSCALE = Q ? 0.45 : 1;
  var NEAREST = gl.NEAREST;

  var HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' +
    (Q ? '#define QUANT 1\n' : '') +
    '#define VMAX 1.0\n#define PMAX 0.05\n#define DMAX 0.1\n#define CMAX 0.5\n' +
    'in vec2 vUv;\nout vec4 fragColor;\n' +
    'uniform sampler2D uVel;\nuniform sampler2D uP;\nuniform float uDt;\n' +
    'vec2 decVel(vec2 e){\n#ifdef QUANT\n  return (e * 2.0 - 1.0) * VMAX;\n#else\n  return e;\n#endif\n}\n' +
    'vec2 encVel(vec2 v){\n#ifdef QUANT\n  return clamp(v / VMAX * 0.5 + 0.5, 0.0, 1.0);\n#else\n  return v;\n#endif\n}\n' +
    'float decP(float e){\n#ifdef QUANT\n  return (e * 2.0 - 1.0) * PMAX;\n#else\n  return e;\n#endif\n}\n' +
    'float encP(float p){\n#ifdef QUANT\n  return clamp(p / PMAX * 0.5 + 0.5, 0.0, 1.0);\n#else\n  return p;\n#endif\n}\n' +
    'float decDiv(float e){\n#ifdef QUANT\n  return (e * 2.0 - 1.0) * DMAX;\n#else\n  return e;\n#endif\n}\n' +
    'float encDiv(float d){\n#ifdef QUANT\n  return clamp(d / DMAX * 0.5 + 0.5, 0.0, 1.0);\n#else\n  return d;\n#endif\n}\n' +
    'float decCurl(float e){\n#ifdef QUANT\n  return (e * 2.0 - 1.0) * CMAX;\n#else\n  return e;\n#endif\n}\n' +
    'float encCurl(float c){\n#ifdef QUANT\n  return clamp(c / CMAX * 0.5 + 0.5, 0.0, 1.0);\n#else\n  return c;\n#endif\n}\n' +
    'vec2 velAt(vec2 uv){ return decVel(texture(uVel, clamp(uv, vec2(0.0), vec2(1.0))).xy); }\n' +
    'vec2 back(vec2 uv, float s){ return uv - s * uDt * velAt(uv); }\n' +
    'float presAt(vec2 c){\n  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return 0.0;\n  return decP(texture(uP, c).x);\n}\n';

  var VS = '#version 300 es\nprecision highp float;\nin vec2 aPos;\nout vec2 vUv;\n' +
    'void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }\n';

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s);
      throw new Error('shader: ' + log + '\n' + src.split('\n').map(function (l, i) {
        return String(i + 1).padStart(3) + '  ' + l;
      }).join('\n'));
    }
    return s;
  }

  function program(fsBody) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + fsBody));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('link: ' + gl.getProgramInfoLog(p));
    }
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  var P = {
    splatVel: program(
      'uniform sampler2D uTarget; uniform vec2 uPoint; uniform float uRadius, uAspect; uniform vec2 uDelta;\n' +
      'void main(){ vec2 p = vUv - uPoint; p.x *= uAspect; float g = exp(-dot(p,p)/uRadius);\n' +
      '  vec2 v = decVel(texture(uTarget, vUv).xy) + uDelta * g; fragColor = vec4(encVel(v), 0.0, 1.0); }\n'),
    splatDye: program(
      'uniform sampler2D uTarget; uniform vec2 uPoint; uniform float uRadius, uAspect, uStrength; uniform vec3 uColor;\n' +
      'void main(){ vec2 p = vUv - uPoint; p.x *= uAspect; float g = exp(-dot(p,p)/uRadius);\n' +
      '  float k = clamp(g * uStrength, 0.0, 1.0); vec4 b = texture(uTarget, vUv);\n' +
      '  fragColor = vec4(uColor * k + b.rgb * (1.0 - k), k + b.a * (1.0 - k)); }\n'),
    advectVel: program(
      'uniform sampler2D uSource; uniform float uDiss;\n' +
      'void main(){ vec2 c = clamp(back(vUv, 1.0), vec2(0.0), vec2(1.0));\n' +
      '  vec2 v = decVel(texture(uSource, c).xy) / (1.0 + uDiss * uDt); fragColor = vec4(encVel(v), 0.0, 1.0); }\n'),
    advectDye: program(
      'uniform sampler2D uSource; uniform float uDiss, uSign;\n' +
      'void main(){ vec2 c = clamp(back(vUv, uSign), vec2(0.0), vec2(1.0));\n' +
      '  fragColor = texture(uSource, c) / (1.0 + uDiss * uDt); }\n'),
    mac: program(
      'uniform sampler2D uPhi, uHat, uTil; uniform vec2 uSize; uniform float uDiss;\n' +
      'void main(){ vec2 st = back(vUv, 1.0) * uSize - 0.5; ivec2 i = ivec2(floor(st)); ivec2 hi = ivec2(uSize) - 1;\n' +
      '  vec4 a = texelFetch(uPhi, clamp(i, ivec2(0), hi), 0);\n' +
      '  vec4 b = texelFetch(uPhi, clamp(i + ivec2(1,0), ivec2(0), hi), 0);\n' +
      '  vec4 c = texelFetch(uPhi, clamp(i + ivec2(0,1), ivec2(0), hi), 0);\n' +
      '  vec4 d = texelFetch(uPhi, clamp(i + ivec2(1,1), ivec2(0), hi), 0);\n' +
      '  vec4 r = texture(uHat, vUv) + 0.5 * (texture(uPhi, vUv) - texture(uTil, vUv));\n' +
      '  vec4 lo = min(min(a,b), min(c,d)); vec4 up = max(max(a,b), max(c,d));\n' +
      '  fragColor = clamp(r, lo, up) / (1.0 + uDiss * uDt); }\n'),
    div: program(
      'uniform vec2 uTexel;\n' +
      'void main(){ vec2 L = velAt(vUv - vec2(uTexel.x,0.0)); vec2 R = velAt(vUv + vec2(uTexel.x,0.0));\n' +
      '  vec2 T = velAt(vUv + vec2(0.0,uTexel.y)); vec2 B = velAt(vUv - vec2(0.0,uTexel.y));\n' +
      '  float d = 0.5 * ((R.x - L.x) + (T.y - B.y)); fragColor = vec4(encDiv(d), 0.0, 0.0, 1.0); }\n'),
    curl: program(
      'uniform vec2 uTexel;\n' +
      'void main(){ vec2 L = velAt(vUv - vec2(uTexel.x,0.0)); vec2 R = velAt(vUv + vec2(uTexel.x,0.0));\n' +
      '  vec2 T = velAt(vUv + vec2(0.0,uTexel.y)); vec2 B = velAt(vUv - vec2(0.0,uTexel.y));\n' +
      '  float c = 0.5 * ((R.y - L.y) - (T.x - B.x)); fragColor = vec4(encCurl(c), 0.0, 0.0, 1.0); }\n'),
    vort: program(
      'uniform sampler2D uCurl; uniform vec2 uTexel; uniform float uCurlStrength;\n' +
      'void main(){ float L = decCurl(texture(uCurl, vUv - vec2(uTexel.x,0.0)).x);\n' +
      '  float R = decCurl(texture(uCurl, vUv + vec2(uTexel.x,0.0)).x);\n' +
      '  float T = decCurl(texture(uCurl, vUv + vec2(0.0,uTexel.y)).x);\n' +
      '  float B = decCurl(texture(uCurl, vUv - vec2(0.0,uTexel.y)).x);\n' +
      '  float C = decCurl(texture(uCurl, vUv).x);\n' +
      '  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));\n' +
      '  f /= length(f) + 1e-4; f *= uCurlStrength * C; f.y *= -1.0;\n' +
      '  vec2 v = velAt(vUv) + f * uDt; fragColor = vec4(encVel(v), 0.0, 1.0); }\n'),
    pres: program(
      'uniform sampler2D uDiv; uniform vec2 uTexel;\n' +
      'void main(){ float d = decDiv(texture(uDiv, vUv).x);\n' +
      '  float p = (presAt(vUv - vec2(uTexel.x,0.0)) + presAt(vUv + vec2(uTexel.x,0.0)) +\n' +
      '             presAt(vUv - vec2(0.0,uTexel.y)) + presAt(vUv + vec2(0.0,uTexel.y)) - d) * 0.25;\n' +
      '  fragColor = vec4(encP(p), 0.0, 0.0, 1.0); }\n'),
    keep: program(
      'uniform sampler2D uTex; uniform float uMul;\n' +
      'void main(){ fragColor = vec4(encP(decP(texture(uTex, vUv).x) * uMul), 0.0, 0.0, 1.0); }\n'),
    grad: program(
      'uniform vec2 uTexel;\n' +
      'void main(){ vec2 v = velAt(vUv) - 0.5 * vec2(\n' +
      '  presAt(vUv + vec2(uTexel.x,0.0)) - presAt(vUv - vec2(uTexel.x,0.0)),\n' +
      '  presAt(vUv + vec2(0.0,uTexel.y)) - presAt(vUv - vec2(0.0,uTexel.y)));\n' +
      '  fragColor = vec4(encVel(v), 0.0, 1.0); }\n'),
    show: program(
      'uniform sampler2D uDye; uniform vec3 uBg; uniform vec2 uRes; uniform float uTime;\n' +
      'float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\n' +
      'void main(){ vec4 d = texture(uDye, vUv);\n' +
      '  float a = max(d.a, 1e-4);\n' +
      '  vec3 pig = clamp(d.rgb / a, 0.0, 1.0);\n' +
      '  float cover = smoothstep(0.002, 0.26, a);\n' +
      '  vec3 col = uBg + pig * cover * 1.15;\n' +
      '  vec2 q = vUv - 0.5; col *= 1.0 - 0.5 * dot(q, q);\n' +
      '  col += (h21(vUv * uRes + fract(uTime) * 91.7) - 0.5) * 0.014;\n' +
      '  fragColor = vec4(col, 1.0); }\n')
  };

  var quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  var S = null;
  var params = {
    sim: opt.sim || 256,
    iters: opt.iters || 24,
    dyeDiss: opt.dyeDiss == null ? (Q ? 0.014 : 0.008) : opt.dyeDiss,
    velDiss: opt.velDiss == null ? (Q ? 1.1 : 0.35) : opt.velDiss,
    radius: opt.radius || 0.0016,
    curl: opt.curl == null ? 8 : opt.curl,
    mac: opt.mac !== false
  };
  var palette = opt.palette || [[0.81, 0.68, 0.42], [0.77, 0.23, 0.17], [0.64, 0.66, 0.56]];
  var bg = opt.bg || [0.07, 0.106, 0.224];
  var colorIndex = 0;
  var lastInput = -100;
  var time = 0;
  var passes = 0;

  function grid(size) {
    var a = canvas.width / Math.max(1, canvas.height);
    if (a < 1) a = 1 / a;
    var lo = Math.max(8, Math.round(size));
    var hi = Math.max(8, Math.round(size * a));
    return canvas.width >= canvas.height ? [hi, lo] : [lo, hi];
  }

  function targetPair(w, h, f, filter) {
    var a = makeTarget(w, h, f, filter);
    var b = makeTarget(w, h, f, filter);
    return {
      w: w, h: h, tx: 1 / w, ty: 1 / h,
      get read() { return a; },
      get write() { return b; },
      swap: function () { var t = a; a = b; b = t; },
      free: function () { a.free(); b.free(); }
    };
  }

  function alloc() {
    var g = grid(params.sim);
    var sw = g[0], sh = g[1];
    var dg = grid(params.sim * 2);
    var dw = Math.min(1024, dg[0]), dh = Math.min(1024, dg[1]);
    if (S) {
      S.vel.free(); S.dye.free(); S.pres.free();
      S.div.free(); S.curl.free(); S.hat.free(); S.til.free();
    }
    S = {
      vel: targetPair(sw, sh, F.rg, FILTER),
      dye: targetPair(dw, dh, F.rgba, FILTER),
      pres: targetPair(sw, sh, F.r, NEAREST),
      div: makeTarget(sw, sh, F.r, NEAREST),
      curl: makeTarget(sw, sh, F.r, NEAREST),
      hat: makeTarget(dw, dh, F.rgba, FILTER),
      til: makeTarget(dw, dh, F.rgba, FILTER)
    };
    S.sw = sw; S.sh = sh; S.dw = dw; S.dh = dh;
  }

  function use(prog, texelX, texelY) {
    gl.useProgram(prog.p);
    if (prog.u.uTexel && texelX) gl.uniform2f(prog.u.uTexel, texelX, texelY);
  }

  function draw(target) {
    gl.bindVertexArray(quad);
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.w, target.h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    passes++;
  }

  var aspect = 1;

  function splatDye(x, y, color, radius, strength) {
    if (!S) return;
    var p = P.splatDye;
    use(p);
    gl.uniform1i(p.u.uTarget, S.dye.read.bind(0));
    gl.uniform2f(p.u.uPoint, x, y);
    gl.uniform1f(p.u.uRadius, radius || params.radius);
    gl.uniform1f(p.u.uAspect, aspect);
    gl.uniform1f(p.u.uStrength, strength == null ? 1 : strength);
    gl.uniform3f(p.u.uColor, color[0], color[1], color[2]);
    draw(S.dye.write);
    S.dye.swap();
    lastInput = time;
  }

  function splatVel(x, y, dx, dy, radius) {
    if (!S) return;
    var p = P.splatVel;
    use(p);
    gl.uniform1i(p.u.uTarget, S.vel.read.bind(0));
    gl.uniform2f(p.u.uPoint, x, y);
    gl.uniform1f(p.u.uRadius, radius || params.radius * 2.2);
    gl.uniform1f(p.u.uAspect, aspect);
    gl.uniform2f(p.u.uDelta, dx * QSCALE, dy * QSCALE);
    draw(S.vel.write);
    S.vel.swap();
  }

  function clearAll() {
    if (!S) return;
    // 8 位回退里速度/压力/散度/涡量都以 0.5 为零点，清成 0 会被解码成负值
    var neutral = Q ? 0.5 : 0;
    var encoded = [S.vel.read, S.vel.write, S.pres.read, S.pres.write, S.div, S.curl];
    var i;
    for (i = 0; i < encoded.length; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, encoded[i].fbo);
      gl.clearColor(neutral, neutral, neutral, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    var zero = [S.dye.read, S.dye.write, S.hat, S.til];
    for (i = 0; i < zero.length; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, zero[i].fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function seed() {
    if (!S) return;
    var i, a;
    for (i = 0; i < 8; i++) {
      a = i / 8 * Math.PI * 2 + 0.35;
      splatDye(0.5 + Math.cos(a) * 0.19, 0.5 + Math.sin(a) * 0.3,
        palette[i % 3], 0.0036, 0.72);
    }
    splatDye(0.48, 0.5, palette[0], 0.005, 0.55);
    for (i = 0; i < 10; i++) {
      a = i / 10 * Math.PI * 2;
      splatVel(0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.31,
        -Math.sin(a) * 0.22 * QSCALE, Math.cos(a) * 0.22 * QSCALE, 0.04);
    }
    splatVel(0.5, 0.5, 0.05 * QSCALE, 0.08 * QSCALE, 0.05);
  }

  function step(dt) {
    if (!S) return;
    dt = Math.min(Math.max(dt, 1 / 240), 1 / 30);
    time += dt;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(quad);

    var p;

    // 1. 涡量：curl 场，再沿梯度把涡旋补回速度
    use(P.curl, S.vel.tx, S.vel.ty);
    gl.uniform1i(P.curl.u.uVel, S.vel.read.bind(0));
    gl.uniform1f(P.curl.u.uDt, dt);
    draw(S.curl);

    if (params.curl > 0 && !Q) {
      p = P.vort;
      use(p, S.vel.tx, S.vel.ty);
      gl.uniform1i(p.u.uVel, S.vel.read.bind(0));
      gl.uniform1i(p.u.uCurl, S.curl.bind(1));
      gl.uniform1f(p.u.uCurlStrength, params.curl);
      gl.uniform1f(p.u.uDt, dt);
      draw(S.vel.write);
      S.vel.swap();
    }

    // 2. 散度
    use(P.div, S.vel.tx, S.vel.ty);
    gl.uniform1i(P.div.u.uVel, S.vel.read.bind(0));
    gl.uniform1f(P.div.u.uDt, dt);
    draw(S.div);

    // 3. 压力场：保留上一帧的 0.82，再做 N 次 Jacobi
    p = P.keep;
    use(p);
    gl.uniform1i(p.u.uTex, S.pres.read.bind(0));
    gl.uniform1f(p.u.uMul, 0.82);
    draw(S.pres.write);
    S.pres.swap();

    p = P.pres;
    use(p, S.vel.tx, S.vel.ty);
    gl.uniform1i(p.u.uDiv, S.div.bind(1));
    gl.uniform1f(p.u.uDt, dt);
    for (var i = 0; i < params.iters; i++) {
      gl.uniform1i(p.u.uP, S.pres.read.bind(0));
      draw(S.pres.write);
      S.pres.swap();
    }

    // 4. 减去压力梯度
    use(P.grad, S.vel.tx, S.vel.ty);
    gl.uniform1i(P.grad.u.uVel, S.vel.read.bind(0));
    gl.uniform1i(P.grad.u.uP, S.pres.read.bind(1));
    gl.uniform1f(P.grad.u.uDt, dt);
    draw(S.vel.write);
    S.vel.swap();

    // 5. 速度自平流
    p = P.advectVel;
    use(p);
    gl.uniform1i(p.u.uVel, S.vel.read.bind(0));
    gl.uniform1i(p.u.uSource, S.vel.read.bind(1));
    gl.uniform1f(p.u.uDt, dt);
    gl.uniform1f(p.u.uDiss, params.velDiss);
    draw(S.vel.write);
    S.vel.swap();

    // 6. 染料平流：MacCormack 或普通半拉格朗日
    if (params.mac) {
      p = P.advectDye;
      use(p);
      gl.uniform1i(p.u.uVel, S.vel.read.bind(0));
      gl.uniform1i(p.u.uSource, S.dye.read.bind(1));
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uDiss, 0);
      gl.uniform1f(p.u.uSign, 1);
      draw(S.hat);

      gl.uniform1i(p.u.uSource, S.hat.bind(1));
      gl.uniform1f(p.u.uSign, -1);
      draw(S.til);

      p = P.mac;
      use(p);
      gl.uniform1i(p.u.uVel, S.vel.read.bind(0));
      gl.uniform1i(p.u.uPhi, S.dye.read.bind(1));
      gl.uniform1i(p.u.uHat, S.hat.bind(2));
      gl.uniform1i(p.u.uTil, S.til.bind(3));
      gl.uniform2f(p.u.uSize, S.dw, S.dh);
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uDiss, params.dyeDiss);
      draw(S.dye.write);
      S.dye.swap();
    } else {
      p = P.advectDye;
      use(p);
      gl.uniform1i(p.u.uVel, S.vel.read.bind(0));
      gl.uniform1i(p.u.uSource, S.dye.read.bind(1));
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uDiss, params.dyeDiss);
      gl.uniform1f(p.u.uSign, 1);
      draw(S.dye.write);
      S.dye.swap();
    }
  }

  function render() {
    if (!S) return;
    var p = P.show;
    use(p);
    gl.uniform1i(p.u.uDye, S.dye.read.bind(0));
    gl.uniform3f(p.u.uBg, bg[0], bg[1], bg[2]);
    gl.uniform2f(p.u.uRes, canvas.width, canvas.height);
    gl.uniform1f(p.u.uTime, time);
    draw(null);
  }

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.round((canvas.clientWidth || window.innerWidth) * dpr));
    var h = Math.max(2, Math.round((canvas.clientHeight || window.innerHeight) * dpr));
    var changed = canvas.width !== w || canvas.height !== h;
    if (changed) { canvas.width = w; canvas.height = h; }
    aspect = canvas.width / Math.max(1, canvas.height);
    return changed;
  }

  function init(warm) {
    fit();
    alloc();
    clearAll();
    seed();
    for (var i = 0; i < (warm == null ? 16 : warm); i++) step(1 / 60);
    render();
  }

  function frame(dt) {
    if (fit()) { alloc(); clearAll(); seed(); }
    step(dt);
    render();
  }

  function clearDye() {
    if (!S) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.dye.read.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.dye.write.fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    colorIndex = 0;
    seed();
    for (var i = 0; i < 8; i++) step(1 / 60);
  }

  function setParams(next) {
    var rebuild = next.sim != null && next.sim !== params.sim;
    if (next.sim != null) params.sim = next.sim;
    if (next.iters != null) params.iters = next.iters;
    if (next.dyeDiss != null) params.dyeDiss = next.dyeDiss;
    if (next.velDiss != null) params.velDiss = next.velDiss;
    if (next.radius != null) params.radius = next.radius;
    if (next.curl != null) params.curl = next.curl;
    if (next.mac != null) params.mac = next.mac;
    if (rebuild) { alloc(); clearAll(); seed(); for (var i = 0; i < 26; i++) step(1 / 60); }
  }

  init();

  return {
    frame: frame,
    step: step,
    render: render,
    splat: splatDye,
    splatVel: splatVel,
    clear: clearDye,
    setParams: setParams,
    nextColor: function () {
      colorIndex = (colorIndex + 1) % palette.length;
      return palette[colorIndex];
    },
    color: function () { return palette[colorIndex]; },
    idle: function () {
      if (time - lastInput < 6) return;
      var x = 0.24 + Math.random() * 0.52;
      var y = 0.28 + Math.random() * 0.44;
      var c = palette[Math.floor(Math.random() * palette.length)];
      splatDye(x, y, c, params.radius * 1.5, 0.8);
      var a = Math.random() * Math.PI * 2;
      splatVel(x, y, Math.cos(a) * 0.4, Math.sin(a) * 0.4, params.radius * 9);
      for (var i = 0; i < 3; i++) step(1 / 60);
      render();
    },
    stats: function () {
      return {
        mode: floatOK ? 'float16' : 'rgba8',
        filter: (floatOK && !floatLinear) ? 'nearest' : 'linear',
        grid: (S ? S.sw : 0) + ' x ' + (S ? S.sh : 0),
        dye: (S ? S.dw : 0) + ' x ' + (S ? S.dh : 0),
        iters: params.iters,
        passes: passes
      };
    },
    destroy: function () {
      if (S) {
        S.vel.free(); S.dye.free(); S.pres.free();
        S.div.free(); S.curl.free(); S.hat.free(); S.til.free();
      }
      gl.getExtension('WEBGL_lose_context') && gl.getExtension('WEBGL_lose_context').loseContext();
    }
  };
}

if (typeof window !== 'undefined') window.createFluid = createFluid;
