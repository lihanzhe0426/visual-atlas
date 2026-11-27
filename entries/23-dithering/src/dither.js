/* dither.js — Canvas2D 抖动核心
 *
 * 三种量化：直接取整、Bayer 有序抖动、Floyd–Steinberg 误差扩散。
 * 全程在线性光空间量化，输出前再编码回 sRGB。
 *
 * 用法：
 *   var src = DitherCore.generateSource('gradient', 320, 340);
 *   DitherCore.draw(canvas, src, {
 *     levels: 4, mode: 'ordered', matrix: 8,
 *     dark: '#14181b', light: '#e8e4da'
 *   });
 *
 * mode: 'none' | 'ordered' | 'floyd'
 * dark / light: 调色板两端的 sRGB 颜色，建议传 tokens 槽位的计算值。
 */
(function (root) {
  'use strict';

  /* ── Bayer 阈值矩阵：按 2 的幂递归，避免手写错位 ───────────────── */
  var cache = { 1: [[0]] };

  function bayer(n) {
    if (cache[n]) return cache[n];
    var half = bayer(n / 2), m = n / 2;
    var out = [];
    for (var y = 0; y < n; y++) out.push(new Array(n));
    for (y = 0; y < m; y++) {
      for (var x = 0; x < m; x++) {
        var v = half[y][x] * 4;
        out[y][x] = v;
        out[y][x + m] = v + 2;
        out[y + m][x] = v + 3;
        out[y + m][x + m] = v + 1;
      }
    }
    cache[n] = out;
    return out;
  }

  /* ── sRGB 传递函数 ──────────────────────────────────────────────── */
  function srgbToLinear01(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function linearToSrgb01(c) {
    c = Math.max(0, Math.min(1, c));
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }

  /* ── 颜色解析：支持 #rgb / #rrggbb / rgb() ──────────────────────── */
  function parseColor(str) {
    str = String(str || '').trim();
    if (str.charAt(0) === '#') {
      var h = str.slice(1);
      if (h.length === 3) {
        h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      }
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    var m = str.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var p = m[1].split(',').map(parseFloat);
      return [p[0], p[1], p[2]];
    }
    return [0, 0, 0];
  }

  /* ── 源图：kind 为 'gradient' 或 'noise'，返回线性光 Float32Array ── */
  function generateSource(kind, w, h) {
    var out = new Float32Array(w * h);
    var cx = w * 0.70, cy = h * 0.32;
    var sx = w * 0.20, sy = h * 0.82;
    var i = 0;

    function hash2(ix, iy, seed) {
      var n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    }
    function vnoise(x, y, seed) {
      var ix = Math.floor(x), iy = Math.floor(y);
      var fx = x - ix, fy = y - iy;
      var ux = fx * fx * (3 - 2 * fx);
      var uy = fy * fy * (3 - 2 * fy);
      var a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
      var c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }
    function fbm(x, y) {
      return 0.55 * vnoise(x, y, 1) + 0.30 * vnoise(x * 2.1, y * 2.1, 2) + 0.15 * vnoise(x * 4.3, y * 4.3, 3);
    }

    for (var y = 0; y < h; y++) {
      var v = y / (h - 1);
      for (var x = 0; x < w; x++, i++) {
        var u = x / (w - 1);
        var g;
        if (kind === 'noise') {
          g = 0.08 + 0.84 * fbm((x / h) * 3.2, (y / h) * 3.2);
          g += 0.20 * Math.exp(-(((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (h * h * 0.055)));
          g -= 0.16 * Math.exp(-(((x - sx) * (x - sx) + (y - sy) * (y - sy)) / (h * h * 0.070)));
        } else {
          g = 0.05 + 0.90 * (0.60 * u + 0.40 * (1 - v));
          g += 0.24 * Math.exp(-(((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (h * h * 0.050)));
          g -= 0.10 * Math.exp(-(((x - sx) * (x - sx) + (y - sy) * (y - sy)) / (h * h * 0.060)));
        }
        var vx = (x - w / 2) / h, vy = (y - h / 2) / h;
        var vig = Math.hypot(vx, vy) * 1.34;
        g *= 1 - 0.26 * Math.min(1, vig * vig);
        g = Math.max(0.015, Math.min(0.985, g));
        out[i] = srgbToLinear01(g);
      }
    }
    return out;
  }

  function palette(levels, dark, light) {
    var d = parseColor(dark).map(function (v) { return srgbToLinear01(v / 255); });
    var l = parseColor(light).map(function (v) { return srgbToLinear01(v / 255); });
    var arr = [];
    for (var k = 0; k < levels; k++) {
      var t = k / (levels - 1);
      arr.push([
        linearToSrgb01(d[0] + (l[0] - d[0]) * t) * 255,
        linearToSrgb01(d[1] + (l[1] - d[1]) * t) * 255,
        linearToSrgb01(d[2] + (l[2] - d[2]) * t) * 255
      ]);
    }
    return arr;
  }

  /* ── 量化 ───────────────────────────────────────────────────────── */
  function render(src, w, h, opts) {
    opts = opts || {};
    var levels = opts.levels || 4;
    var mode = opts.mode || 'none';
    var matrix = opts.matrix || 4;
    var strength = opts.strength == null ? 1 : opts.strength;
    var pal = palette(levels, opts.dark || '#000000', opts.light || '#ffffff');
    var data = new Uint8ClampedArray(w * h * 4);
    var s = levels - 1;

    function put(i, k) {
      if (k < 0) k = 0; else if (k > s) k = s;
      var c = pal[k], p = i * 4;
      data[p] = c[0];
      data[p + 1] = c[1];
      data[p + 2] = c[2];
      data[p + 3] = 255;
    }

    if (mode === 'ordered') {
      var M = bayer(matrix), inv = 1 / (matrix * matrix);
      for (var y = 0; y < h; y++) {
        var row = M[y % matrix];
        for (var x = 0; x < w; x++) {
          var t = (row[x % matrix] + 0.5) * inv;
          put(y * w + x, Math.floor(src[y * w + x] * s + t));
        }
      }
    } else if (mode === 'floyd') {
      var buf = Float32Array.from(src);
      for (y = 0; y < h; y++) {
        var dir = (y & 1) ? -1 : 1;
        var start = dir === 1 ? 0 : w - 1;
        var end = dir === 1 ? w : -1;
        for (x = start; x !== end; x += dir) {
          var i = y * w + x;
          var old = Math.max(0, Math.min(1, buf[i]));
          var k = Math.round(old * s);
          put(i, k);
          var err = (old - k / s) * strength;
          var nx = x + dir;
          if (nx >= 0 && nx < w) buf[i + dir] += err * 7 / 16;
          if (y + 1 < h) {
            if (x - dir >= 0 && x - dir < w) buf[i - dir + w] += err * 3 / 16;
            buf[i + w] += err * 5 / 16;
            if (nx >= 0 && nx < w) buf[i + dir + w] += err * 1 / 16;
          }
        }
      }
    } else {
      for (i = 0; i < w * h; i++) put(i, Math.round(src[i] * s));
    }

    return data;
  }

  function draw(canvas, src, opts) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    var img = ctx.createImageData(w, h);
    img.data.set(render(src, w, h, opts));
    ctx.putImageData(img, 0, 0);
    return img;
  }

  root.DitherCore = {
    bayer: bayer,
    generateSource: generateSource,
    render: render,
    draw: draw,
    srgbToLinear01: srgbToLinear01,
    linearToSrgb01: linearToSrgb01
  };
})(window);
