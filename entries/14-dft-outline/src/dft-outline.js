/* dft-outline — 字形轮廓的傅里叶逼近核心，不含 UI。
 *
 * 用法：
 *   const loops = DftOutline.trace(maskData, w, h);       // 1 位掩膜取闭合轮廓
 *   const model = DftOutline.build(loops, { points: 1024, smooth: 0.35 });
 *   model.loops[0].terms                                // 按振幅降序的频次
 *   DftOutline.reconstruct(loop, 12)                    // 由前 12 个频次还原点串
 *
 * 坐标沿用 1000 格，与 demo 一致；换坐标系只需在 trace 之后整体缩放。
 */
(function (root) {
  'use strict';

  /* 行进方块：每个格子按四角是否在掩膜内输出 0–2 条边，
     再按端点坐标把边串成闭环。洞会作为反向环单独返回。 */
  function trace(data, W, H, alphaMin) {
    var lim = alphaMin || 120;
    function inside(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return 0;
      return data[(y * W + x) * 4 + 3] > lim ? 1 : 0;
    }
    var segs = [];
    for (var y = -1; y < H; y++) {
      for (var x = -1; x < W; x++) {
        var tl = inside(x, y), tr = inside(x + 1, y),
            br = inside(x + 1, y + 1), bl = inside(x, y + 1);
        var idx = (tl << 3) | (tr << 2) | (br << 1) | bl;
        if (idx === 0 || idx === 15) continue;
        var T = [x + 0.5, y], R = [x + 1, y + 0.5],
            B = [x + 0.5, y + 1], L = [x, y + 0.5];
        switch (idx) {
          case 1: segs.push([L, B]); break;
          case 2: segs.push([B, R]); break;
          case 3: segs.push([L, R]); break;
          case 4: segs.push([T, R]); break;
          case 5: segs.push([T, L], [B, R]); break;
          case 6: segs.push([T, B]); break;
          case 7: segs.push([T, L]); break;
          case 8: segs.push([T, L]); break;
          case 9: segs.push([T, B]); break;
          case 10: segs.push([T, R], [L, B]); break;
          case 11: segs.push([T, R]); break;
          case 12: segs.push([L, R]); break;
          case 13: segs.push([B, R]); break;
          case 14: segs.push([L, B]); break;
        }
      }
    }

    function key(p) { return Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); }
    var adj = new Map();
    segs.forEach(function (s, i) {
      s.forEach(function (p) {
        var k = key(p), a = adj.get(k);
        if (!a) { a = []; adj.set(k, a); }
        a.push(i);
      });
    });

    var used = new Uint8Array(segs.length), loops = [];
    for (var i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      var pts = [segs[i][0].slice(), segs[i][1].slice()], cur = segs[i][1];
      for (var guard = 0; guard <= segs.length + 4; guard++) {
        var cand = adj.get(key(cur)) || [], nxt = -1;
        for (var j = 0; j < cand.length; j++) {
          if (!used[cand[j]]) { nxt = cand[j]; break; }
        }
        if (nxt < 0) break;
        used[nxt] = 1;
        var s2 = segs[nxt];
        var other = key(s2[0]) === key(cur) ? s2[1] : s2[0];
        if (key(other) === key(pts[0])) break;
        pts.push(other.slice());
        cur = other;
      }
      if (pts.length > 10) loops.push(pts);
    }
    return loops;
  }

  function area(pts) {
    var a = 0;
    for (var i = 0, n = pts.length; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function perimeter(pts) {
    var s = 0;
    for (var i = 0, n = pts.length; i < n; i++) {
      var q = pts[(i + 1) % n];
      s += Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]);
    }
    return s;
  }

  /* 等弧长重采样。闭合轮廓必须按周长均分，按点序号均分会把点堆在转折处。 */
  function resample(pts, n) {
    var closed = pts.concat([pts[0]]), cum = [0], total = 0;
    for (var i = 1; i < closed.length; i++) {
      total += Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1]);
      cum.push(total);
    }
    var xs = new Float64Array(n), ys = new Float64Array(n), seg = 1;
    for (var k = 0; k < n; k++) {
      var target = total * k / n;
      while (seg < cum.length - 1 && cum[seg] < target) seg++;
      var a = closed[seg - 1], b = closed[seg];
      var f = Math.min(1, Math.max(0, (target - cum[seg - 1]) / (cum[seg] - cum[seg - 1] || 1)));
      xs[k] = a[0] + (b[0] - a[0]) * f;
      ys[k] = a[1] + (b[1] - a[1]) * f;
    }
    return { xs: xs, ys: ys, n: n };
  }

  function smooth(xs, ys, win) {
    if (win < 3) return;
    var n = xs.length, half = win >> 1;
    var ox = new Float64Array(n), oy = new Float64Array(n);
    for (var i = 0; i < n; i++) {
      var sx = 0, sy = 0;
      for (var j = -half; j <= half; j++) {
        var k = (i + j + n) % n;
        sx += xs[k]; sy += ys[k];
      }
      ox[i] = sx / win; oy[i] = sy / win;
    }
    xs.set(ox); ys.set(oy);
  }

  /* x 与 y 各自做实数 DFT，保留 k 与 n-k 两侧的能量。
     只留 k ≥ 0 的复数谱会让闭合曲线退化成几个椭圆。 */
  function analyse(loop) {
    var n = loop.n, xs = loop.xs, ys = loop.ys;
    var cosT = new Float64Array(n), sinT = new Float64Array(n);
    for (var i = 0; i < n; i++) {
      cosT[i] = Math.cos(2 * Math.PI * i / n);
      sinT[i] = Math.sin(2 * Math.PI * i / n);
    }
    var x0 = 0, y0 = 0;
    for (var q = 0; q < n; q++) { x0 += xs[q]; y0 += ys[q]; }
    loop.x0 = x0 / n;
    loop.y0 = y0 / n;

    var terms = [];
    for (var k = 1; k <= n >> 1; k++) {
      var ax = 0, bx = 0, ay = 0, by = 0;
      for (var t = 0; t < n; t++) {
        var idx = (k * t) % n, c = cosT[idx], s = sinT[idx];
        ax += xs[t] * c; bx += xs[t] * s;
        ay += ys[t] * c; by += ys[t] * s;
      }
      ax *= 2 / n; bx *= 2 / n; ay *= 2 / n; by *= 2 / n;
      terms.push({ f: k, ax: ax, bx: bx, ay: ay, by: by,
        amp: Math.hypot(ax, bx, ay, by) });
    }
    terms.sort(function (a, b) { return b.amp - a.amp; });
    loop.terms = terms;
    loop.cos = cosT;
    loop.sin = sinT;
    return loop;
  }

  function reconstruct(loop, K) {
    var n = loop.n, T = Math.min(K, loop.terms.length);
    var xs = new Float64Array(n), ys = new Float64Array(n);
    for (var t = 0; t < n; t++) {
      var x = loop.x0, y = loop.y0;
      for (var j = 0; j < T; j++) {
        var tm = loop.terms[j], idx = (tm.f * t) % n;
        var c = loop.cos[idx], s = loop.sin[idx];
        x += tm.ax * c + tm.bx * s;
        y += tm.ay * c + tm.by * s;
      }
      xs[t] = x; ys[t] = y;
    }
    return { xs: xs, ys: ys, n: n, kept: T };
  }

  /* 一批轮廓：按周长分配采样点数，每环至少 minPoints，再逐个分析。 */
  function build(loops, opt) {
    var o = opt || {};
    var total = o.points || 1024;
    var minPoints = o.minPoints || 80;
    var win = o.smooth === undefined ? 5 : o.smooth;
    var valid = loops.filter(function (p) { return Math.abs(area(p)) >= 12; });
    var perims = valid.map(perimeter);
    var sum = perims.reduce(function (a, b) { return a + b; }, 0) || 1;

    var out = valid.map(function (pts, i) {
      var n = Math.max(minPoints, Math.round(total * perims[i] / sum));
      var r = resample(pts, n);
      for (var pass = 0; pass < 2; pass++) smooth(r.xs, r.ys, win);
      return analyse({ n: n, xs: r.xs, ys: r.ys });
    });
    return { loops: out };
  }

  /* 重建误差：等距点上的均方根位移。K 增大不一定单调下降，
     高频项里有一部分是掩膜锯齿，属于噪声。 */
  function rms(model, K) {
    var sum = 0, cnt = 0;
    model.loops.forEach(function (loop) {
      var r = reconstruct(loop, K);
      for (var i = 0; i < loop.n; i++) {
        var dx = r.xs[i] - loop.xs[i], dy = r.ys[i] - loop.ys[i];
        sum += dx * dx + dy * dy;
        cnt++;
      }
    });
    return Math.sqrt(sum / Math.max(1, cnt));
  }

  root.DftOutline = {
    trace: trace,
    area: area,
    perimeter: perimeter,
    resample: resample,
    smooth: smooth,
    analyse: analyse,
    reconstruct: reconstruct,
    build: build,
    rms: rms
  };
})(window);
