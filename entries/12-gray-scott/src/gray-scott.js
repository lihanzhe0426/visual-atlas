/* gray-scott.js — GPU 反应扩散的最小核心
 *
 * 用法：
 *   const sim = createGrayScott(canvas, { size: 512, f: 0.03, k: 0.062 });
 *   sim.splash(u, v, radius);       // 注入扰动，uv 是模拟坐标
 *   frame(dt) { sim.step(6); sim.render(); }
 *
 * 不处理 UI、指针与动画循环，只负责格式探测、双缓冲与两个 pass。
 * 取自 sources/originals/rengong-kaiwu.html 的「己 斑」L2908–3054，重写为可复用对象。
 */
(function (global) {
  'use strict';

  var VS = [
    '#version 300 es',
    'in vec2 aPos; out vec2 vUv;',
    'void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'
  ].join('\n');

  var STEP = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv; out vec4 o;',
    'uniform sampler2D uS;',
    'uniform vec2 uTexel;',
    'uniform vec2 uFK;',
    'uniform float uDu;',
    'uniform float uDv;',
    'uniform float uDt;',
    'uniform vec4 uBrush;',
    'uniform float uDither;',
    'vec2 S(vec2 uv){ return texture(uS, uv).xy; }',
    'void main(){',
    '  vec2 s = S(vUv);',
    '  vec2 lap = 0.2 * (S(vUv + vec2(0.0, uTexel.y)) + S(vUv - vec2(0.0, uTexel.y)) + S(vUv + vec2(uTexel.x, 0.0)) + S(vUv - vec2(uTexel.x, 0.0)))',
    '           + 0.05 * (S(vUv + uTexel) + S(vUv - uTexel) + S(vUv + vec2(uTexel.x, -uTexel.y)) + S(vUv + vec2(-uTexel.x, uTexel.y))) - s;',
    '  float a = s.x;',
    '  float b = s.y;',
    '  float abb = a * b * b;',
    '  a += (uDu * lap.x - abb + uFK.x * (1.0 - a)) * uDt;',
    '  b += (uDv * lap.y + abb - (uFK.y + uFK.x) * b) * uDt;',
    '  if (uBrush.w > 0.0) {',
    '    vec2 d = vUv - uBrush.xy;',
    '    if (dot(d, d) < uBrush.z * uBrush.z) { b = max(b, 0.55); a = min(a, 0.45); }',
    '  }',
    '  if (uDither > 0.0) {',
    '    float n1 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);',
    '    float n2 = fract(sin(dot(gl_FragCoord.xy + 17.0, vec2(39.3467, 11.135))) * 24634.6345);',
    '    a += (n1 - 0.5) * uDither;',
    '    b += (n2 - 0.5) * uDither;',
    '  }',
    '  o = vec4(clamp(a, 0.0, 1.0), clamp(b, 0.0, 1.0), 0.0, 1.0);',
    '}'
  ].join('\n');

  var SHOW = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv; out vec4 o;',
    'uniform sampler2D uS;',
    'uniform vec2 uTexel;',
    'uniform vec2 uRes;',
    'uniform vec2 uLight;',
    'uniform float uAspect;',
    'float h21(vec2 p){',
    '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
    '  p3 += dot(p3, p3.yzx + 33.33);',
    '  return fract((p3.x + p3.y) * p3.z);',
    '}',
    'float vn(vec2 p){',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    'vec2 cover(vec2 uv, float ar){',
    '  vec2 p = uv - 0.5;',
    '  if (ar > 1.0) p.y /= ar; else p.x *= ar;',
    '  return p + 0.5;',
    '}',
    'float B(vec2 c){ return smoothstep(0.06, 0.36, texture(uS, c).y); }',
    'void main(){',
    '  vec2 uv = cover(vUv, uAspect);',
    '  vec2 luv = cover(uLight, uAspect);',
    '  vec2 px = vUv * uRes;',
    '  float m = B(uv);',
    '  vec2 g = vec2(B(uv + vec2(uTexel.x, 0.0)) - B(uv - vec2(uTexel.x, 0.0)), B(uv + vec2(0.0, uTexel.y)) - B(uv - vec2(0.0, uTexel.y)));',
    '  vec3 n = normalize(vec3(-g * 2.6, 1.0));',
    '  vec3 L = normalize(vec3((luv - uv) * vec2(1.25, 1.25), 0.55));',
    '  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));',
    '  float diff = max(dot(n, L), 0.0);',
    '  float spec = pow(max(dot(n, H), 0.0), 30.0);',
    '  float paper = vn(px * 0.006) * 0.55 + vn(px * 0.02) * 0.3 + vn(px * 0.08) * 0.15;',
    '  vec3 ground = mix(vec3(0.071, 0.106, 0.224), vec3(0.149, 0.220, 0.439), paper);',
    '  ground *= 0.82 + 0.32 * diff;',
    '  float grain = vn(px * 0.45) * 0.5 + vn(px * 1.3) * 0.5;',
    '  vec3 gold = vec3(0.812, 0.682, 0.416) * (0.5 + 0.75 * diff) * (0.9 + 0.2 * grain)',
    '            + vec3(0.941, 0.863, 0.643) * (spec * 0.95 + pow(max(dot(n, H), 0.0), 6.0) * 0.12);',
    '  vec3 col = mix(ground, gold, m);',
    '  vec2 q = abs(vUv - 0.5) * 2.0;',
    '  col *= 1.0 - 0.22 * pow(max(q.x, q.y), 3.0);',
    '  col += (h21(px) - 0.5) * 0.02;',
    '  o = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  }
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program');
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  function createGrayScott(canvas, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('WebGL2 unavailable');

    var floatOK = false;
    try { floatOK = !!gl.getExtension('EXT_color_buffer_float'); } catch (e) { floatOK = false; }

    var progStep = program(gl, VS, STEP);
    var progShow = program(gl, VS, SHOW);

    var quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    function makeTarget(w, h, f) {
      var tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, f.type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return {
        tex: tex, fbo: fbo, w: w, h: h,
        free: function () { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); }
      };
    }

    function pickFormat() {
      var list = floatOK
        ? [{ internal: gl.RG16F, format: gl.RG, type: gl.FLOAT, ch: 2, name: 'RG16F', dither: 0 }]
        : [{ internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, ch: 4, name: 'RGBA8', dither: 0.45 / 255 }];
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        var probe = makeTarget(4, 4, f);
        gl.bindFramebuffer(gl.FRAMEBUFFER, probe.fbo);
        var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        probe.free();
        if (ok) return f;
      }
      return { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, ch: 4, name: 'RGBA8', dither: 0.45 / 255 };
    }

    var fmt = pickFormat();
    var state = {
      f: opts.f != null ? opts.f : 0.030,
      k: opts.k != null ? opts.k : 0.062,
      dt: opts.dt != null ? opts.dt : 1,
      du: opts.du != null ? opts.du : 1,
      dv: opts.dv != null ? opts.dv : 0.5,
      size: opts.size || 512
    };
    var brush = [0, 0, 0, 0];
    var light = [0.5, 0.55];
    var pair = null;

    function seed() {
      var w = pair.read.w, h = pair.read.h, ch = fmt.ch;
      var scale = ch === 2 ? 1 : 255;
      var data = ch === 2 ? new Float32Array(w * h * ch) : new Uint8Array(w * h * ch);
      for (var i = 0; i < w * h; i++) {
        data[i * ch] = scale;
        data[i * ch + 1] = 0;
      }
      var dots = Math.round(w * h / 1000) + 10;
      for (var d = 0; d < dots; d++) {
        var cx = Math.random() * w, cy = Math.random() * h;
        var r = Math.max(2, Math.round(Math.min(w, h) * (0.008 + Math.random() * 0.01)));
        for (var y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, Math.ceil(cy + r)); y++) {
          for (var x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, Math.ceil(cx + r)); x++) {
            var dx = x - cx, dy = y - cy;
            if (dx * dx + dy * dy > r * r) continue;
            var k = (y * w + x) * ch;
            data[k] = scale * 0.5;
            data[k + 1] = scale * (0.25 + Math.random() * 0.03);
          }
        }
      }
      [pair.read.tex, pair.write.tex].forEach(function (tex) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internal, w, h, 0, fmt.format, fmt.type, data);
      });
    }

    function alloc(size) {
      if (pair && pair.read.w === size) return;
      if (pair) { pair.read.free(); pair.write.free(); }
      pair = { read: makeTarget(size, size, fmt), write: makeTarget(size, size, fmt) };
      state.size = size;
      seed();
    }

    function step(n) {
      gl.bindVertexArray(quad);
      gl.useProgram(progStep.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, pair.write.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.uniform2f(progStep.u.uTexel, 1 / pair.read.w, 1 / pair.read.h);
      gl.uniform2f(progStep.u.uFK, state.f, state.k);
      gl.uniform1f(progStep.u.uDu, state.du);
      gl.uniform1f(progStep.u.uDv, state.dv);
      gl.uniform1f(progStep.u.uDt, state.dt);
      gl.uniform1f(progStep.u.uDither, fmt.dither);
      gl.uniform4f(progStep.u.uBrush, brush[0], brush[1], brush[2], brush[3]);
      gl.viewport(0, 0, pair.read.w, pair.read.h);
      for (var i = 0; i < n; i++) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
        gl.uniform1i(progStep.u.uS, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair.write.fbo);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        var t = pair.read; pair.read = pair.write; pair.write = t;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    function render() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(progShow.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(progShow.u.uS, 0);
      gl.uniform2f(progShow.u.uTexel, 1 / pair.read.w, 1 / pair.read.h);
      gl.uniform2f(progShow.u.uRes, canvas.width, canvas.height);
      gl.uniform2f(progShow.u.uLight, light[0], light[1]);
      gl.uniform1f(progShow.u.uAspect, canvas.width / canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    alloc(state.size);

    return {
      gl: gl,
      format: fmt.name,
      params: state,
      resize: function (size) { alloc(size); },
      seed: seed,
      splash: function (u, v, radius) { brush[0] = u; brush[1] = v; brush[2] = radius; brush[3] = 1; },
      clearSplash: function () { brush[3] = 0; },
      setLight: function (u, v) { light[0] = u; light[1] = v; },
      step: step,
      render: render,
      prewarm: function (n) { var b = brush[3]; brush[3] = 0; step(n); brush[3] = b; },
      dispose: function () {
        if (pair) { pair.read.free(); pair.write.free(); pair = null; }
        gl.deleteVertexArray(quad);
        gl.deleteBuffer(buf);
        gl.deleteProgram(progStep.p);
        gl.deleteProgram(progShow.p);
      }
    };
  }

  global.createGrayScott = createGrayScott;
})(window);
