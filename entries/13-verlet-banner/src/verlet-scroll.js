/* verlet-scroll.js — 挂轴布料的纯计算核心
 *
 * 不带 DOM、不带 canvas，只做四件事：建网格与约束、Verlet 积分、卷起时把下端贴到轴上、撕裂。
 * 渲染在 demo 里用 Canvas2D 完成；这个文件可以在 Node 里跑，用来检查约束计数与撕裂后的邻接关系。
 *
 * 用法：
 *   const cloth = createScrollCloth({ cols: 24, rows: 36 });
 *   cloth.setParams({ curl: 0.3 });
 *   cloth.step(1 / 120);
 *   const view = { focal: 1100, cx: 700, cy: 470, cam: 900, yaw: 0.16, pitch: 0.035 };
 *   cloth.project(view);
 *   cloth.tearBySegment(x0, y0, x1, y1);   // 屏幕坐标
 *
 * 取自 sources/originals/rengong-kaiwu.html 的「丙 布」L1852–2396，去掉 WebGL 渲染与卷轴贴图，
 * 保留 Verlet 网格、结构/剪切/弯曲约束、卷起姿态与撕裂邻接。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.createScrollCloth = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function createScrollCloth(opts) {
    opts = opts || {};
    var W = opts.width != null ? opts.width : 300;
    var H = opts.height != null ? opts.height : 560;
    var params = {
      cols: opts.cols || 24,
      rows: opts.rows || 36,
      iterations: opts.iterations != null ? opts.iterations : 6,
      tear: opts.tear != null ? opts.tear : 2.4,
      gravity: opts.gravity != null ? opts.gravity : 900,
      damping: opts.damping != null ? opts.damping : 0.995,
      curl: opts.curl != null ? opts.curl : 0.3,
      wind: opts.wind != null ? opts.wind : 2100
    };
    var R0 = 18, THICK = 1.05, A = THICK / (4 * Math.PI);
    var clock = 0;
    var cloth = null;

    function build() {
      var cols = params.cols, rows = params.rows;
      var N = cols * rows;
      var dx = W / (cols - 1), dy = H / (rows - 1);
      var pos = new Float32Array(N * 3);
      var prev = new Float32Array(N * 3);
      var inv = new Float32Array(N);
      var baseInv = new Float32Array(N);
      var vs = new Float32Array(N * 3);
      var scr = new Float32Array(N * 3);

      var pinStep = Math.max(2, Math.round(cols / 6));
      var i, j;
      for (i = 0; i < cols; i++) baseInv[i] = (i % pinStep === 0 || i === cols - 1) ? 0 : 1;
      for (j = 1; j < rows; j++) {
        for (i = 0; i < cols; i++) baseInv[j * cols + i] = j === rows - 1 ? 0.35 : 1;
      }

      var ca = [], cb = [], ck = [], ct = [];
      function add(a, b, k, type) { ca.push(a); cb.push(b); ck.push(k); ct.push(type); return ca.length - 1; }
      function id(i2, j2) { return j2 * cols + i2; }

      var hE = new Int32Array((cols - 1) * rows);
      var vE = new Int32Array(cols * (rows - 1));
      for (j = 0; j < rows; j++) for (i = 0; i < cols - 1; i++) hE[j * (cols - 1) + i] = add(id(i, j), id(i + 1, j), 1, 0);
      for (j = 0; j < rows - 1; j++) for (i = 0; i < cols; i++) vE[j * cols + i] = add(id(i, j), id(i, j + 1), 1, 0);

      var NC = (cols - 1) * (rows - 1);
      var cellDiag = new Int32Array(NC * 2);
      for (j = 0; j < rows - 1; j++) for (i = 0; i < cols - 1; i++) {
        var c = j * (cols - 1) + i;
        cellDiag[c * 2] = add(id(i, j), id(i + 1, j + 1), 0.55, 1);
        cellDiag[c * 2 + 1] = add(id(i + 1, j), id(i, j + 1), 0.55, 1);
      }

      var NS = ca.length;
      var edgeCells = new Array(NS);
      for (var e = 0; e < NS; e++) edgeCells[e] = [];
      for (j = 0; j < rows - 1; j++) for (i = 0; i < cols - 1; i++) {
        c = j * (cols - 1) + i;
        var edges = [hE[j * (cols - 1) + i], hE[(j + 1) * (cols - 1) + i], vE[j * cols + i], vE[j * cols + i + 1]];
        for (var q = 0; q < edges.length; q++) edgeCells[edges[q]].push(c);
      }
      var edgeBends = new Array(NS);
      for (e = 0; e < NS; e++) edgeBends[e] = [];
      for (j = 0; j < rows; j++) for (i = 0; i < cols - 2; i++) {
        var bh = add(id(i, j), id(i + 2, j), j === rows - 1 ? 1 : 0.18, 2);
        edgeBends[hE[j * (cols - 1) + i]].push(bh);
        edgeBends[hE[j * (cols - 1) + i + 1]].push(bh);
      }
      for (j = 0; j < rows - 2; j++) for (i = 0; i < cols; i++) {
        var bv = add(id(i, j), id(i, j + 2), 0.12, 2);
        edgeBends[vE[j * cols + i]].push(bv);
        edgeBends[vE[(j + 1) * cols + i]].push(bv);
      }
      var rod = add(id(0, rows - 1), id(cols - 1, rows - 1), 1, 3);
      edgeBends[hE[(rows - 1) * (cols - 1)]].push(rod);
      edgeBends[hE[(rows - 1) * (cols - 1) + cols - 2]].push(rod);

      var NCON = ca.length;
      var CA = Int32Array.from(ca), CB = Int32Array.from(cb);
      var CK = Float32Array.from(ck), CT = Uint8Array.from(ct);
      var REST = new Float32Array(NCON);
      for (var ci = 0; ci < NCON; ci++) {
        var a = CA[ci], b = CB[ci];
        REST[ci] = Math.hypot((a % cols - b % cols) * dx, (Math.floor(a / cols) - Math.floor(b / cols)) * dy);
      }

      cloth = {
        cols: cols, rows: rows, N: N, dx: dx, dy: dy, width: W, height: H,
        pos: pos, prev: prev, inv: inv, baseInv: baseInv, vs: vs, scr: scr,
        NC: NC, NCON: NCON, CA: CA, CB: CB, CK: CK, CT: CT, REST: REST,
        hE: hE, vE: vE, cellDiag: cellDiag, edgeCells: edgeCells, edgeBends: edgeBends,
        alive: new Uint8Array(NCON), cellAlive: new Uint8Array(NC),
        id: id
      };
      reset();
      return cloth;
    }

    function reset() {
      var c = cloth, cols = c.cols, rows = c.rows;
      for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
        var k = (j * cols + i) * 3;
        c.pos[k] = -W / 2 + i * c.dx;
        c.pos[k + 1] = H / 2 - j * c.dy;
        c.pos[k + 2] = (Math.random() - 0.5) * 1.5;
      }
      c.prev.set(c.pos);
      c.inv.set(c.baseInv);
      c.alive.fill(1);
      c.cellAlive.fill(1);
      roll();
      c.prev.set(c.pos);
    }

    function roll() {
      var c = cloth;
      var J = (1 - params.curl) * (c.rows - 1);
      var yJ = H / 2 - J * c.dy;
      for (var j = 1; j < c.rows; j++) {
        var free = j <= J;
        for (var i = 0; i < c.cols; i++) {
          var k = c.id(i, j), k3 = k * 3;
          if (free) {
            if (c.inv[k] === 0 && c.baseInv[k] !== 0) c.inv[k] = c.baseInv[k];
            continue;
          }
          c.inv[k] = 0;
          var m = (j - J) * c.dy;
          var th = (R0 - Math.sqrt(Math.max(R0 * R0 - 4 * A * m, 0))) / (2 * A);
          var r = R0 - THICK * th / (2 * Math.PI);
          c.prev[k3] = c.pos[k3];
          c.prev[k3 + 1] = c.pos[k3 + 1];
          c.prev[k3 + 2] = c.pos[k3 + 2];
          c.pos[k3] = -W / 2 + i * c.dx;
          c.pos[k3 + 1] = yJ - r * Math.sin(th);
          c.pos[k3 + 2] = R0 - r * Math.cos(th);
        }
      }
      for (var i2 = 0; i2 < c.cols; i2++) c.inv[i2] = c.baseInv[i2];
    }

    function breakEdge(e) {
      var c = cloth;
      if (!c.alive[e]) return 0;
      c.alive[e] = 0;
      var killed = 1;
      var cells = c.edgeCells[e];
      for (var i = 0; i < cells.length; i++) {
        var cell = cells[i];
        if (!c.cellAlive[cell]) continue;
        c.cellAlive[cell] = 0;
        if (c.alive[c.cellDiag[cell * 2]]) { c.alive[c.cellDiag[cell * 2]] = 0; killed++; }
        if (c.alive[c.cellDiag[cell * 2 + 1]]) { c.alive[c.cellDiag[cell * 2 + 1]] = 0; killed++; }
      }
      var bends = c.edgeBends[e];
      for (var b = 0; b < bends.length; b++) if (c.alive[bends[b]]) { c.alive[bends[b]] = 0; killed++; }
      return killed;
    }

    function step(h) {
      var c = cloth, N = c.N, pos = c.pos, prev = c.prev, inv = c.inv;
      var g = -params.gravity * h * h;
      var damp = params.damping;
      clock += h;
      for (var k = 0; k < N; k++) {
        if (inv[k] === 0) continue;
        var k3 = k * 3;
        var x = pos[k3], y = pos[k3 + 1], z = pos[k3 + 2];
        var vx = (x - prev[k3]) * damp, vy = (y - prev[k3 + 1]) * damp, vz = (z - prev[k3 + 2]) * damp;
        var gust = Math.sin(y * 0.013 + clock * 1.1) * Math.sin(x * 0.085 + clock * 0.6);
        prev[k3] = x; prev[k3 + 1] = y; prev[k3 + 2] = z;
        pos[k3] = x + vx;
        pos[k3 + 1] = Math.max(y + vy + g, -H);
        pos[k3 + 2] = z + vz + gust * params.wind * h * h;
      }

      for (var it = 0; it < params.iterations; it++) {
        for (var ci = 0; ci < c.NCON; ci++) {
          if (!c.alive[ci]) continue;
          var a = c.CA[ci], b = c.CB[ci];
          var wa = inv[a], wb = inv[b], w = wa + wb;
          if (w === 0) continue;
          var a3 = a * 3, b3 = b * 3;
          var ddx = pos[b3] - pos[a3], ddy = pos[b3 + 1] - pos[a3 + 1], ddz = pos[b3 + 2] - pos[a3 + 2];
          var len = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) + 1e-9;
          var rest = c.REST[ci];
          if (c.CT[ci] === 0 && len > rest * params.tear && wa > 0 && wb > 0) {
            breakEdge(ci);
            continue;
          }
          var gain = (wa === 0 || wb === 0) ? 1 : c.CK[ci];
          var s = (len - rest) / (len * w) * gain;
          pos[a3] += ddx * s * wa; pos[a3 + 1] += ddy * s * wa; pos[a3 + 2] += ddz * s * wa;
          pos[b3] -= ddx * s * wb; pos[b3 + 1] -= ddy * s * wb; pos[b3 + 2] -= ddz * s * wb;
        }
      }
    }

    function project(view) {
      var c = cloth;
      var cy = Math.cos(view.yaw || 0), sy = Math.sin(view.yaw || 0);
      var cp = Math.cos(view.pitch || 0), sp = Math.sin(view.pitch || 0);
      var focal = view.focal || 1100, cam = view.cam || 900;
      for (var k = 0; k < c.N; k++) {
        var k3 = k * 3;
        var x = c.pos[k3], y = c.pos[k3 + 1], z = c.pos[k3 + 2];
        var x1 = x * cy + z * sy;
        var z1 = -x * sy + z * cy;
        var y2 = y * cp - z1 * sp;
        var z2 = y * sp + z1 * cp;
        var depth = cam - z2;
        var s = focal / depth;
        c.vs[k3] = x1; c.vs[k3 + 1] = y2; c.vs[k3 + 2] = z2;
        c.scr[k3] = view.cx + x1 * s;
        c.scr[k3 + 1] = view.cy - y2 * s;
        c.scr[k3 + 2] = depth;
      }
    }

    function tearBySegment(ax, ay, bx, by) {
      var c = cloth, killed = 0;
      for (var ci = 0; ci < c.NCON; ci++) {
        if (!c.alive[ci] || c.CT[ci] !== 0) continue;
        var a = c.CA[ci] * 3, b = c.CB[ci] * 3;
        if (segCross(ax, ay, bx, by, c.scr[a], c.scr[a + 1], c.scr[b], c.scr[b + 1])) killed += breakEdge(ci);
      }
      return killed;
    }

    function segCross(ax, ay, bx, by, cx0, cy0, dx0, dy0) {
      var d = (bx - ax) * (dy0 - cy0) - (by - ay) * (dx0 - cx0);
      if (Math.abs(d) < 1e-9) return false;
      var u = ((cx0 - ax) * (dy0 - cy0) - (cy0 - ay) * (dx0 - cx0)) / d;
      var v = ((cx0 - ax) * (by - ay) - (cy0 - ay) * (bx - ax)) / d;
      return u >= 0 && u <= 1 && v >= 0 && v <= 1;
    }

    function counts() {
      var live = 0;
      for (var i = 0; i < cloth.NCON; i++) live += cloth.alive[i];
      var cells = 0;
      for (var c = 0; c < cloth.NC; c++) cells += cloth.cellAlive[c];
      return { points: cloth.N, constraints: live, cells: cells, total: cloth.NCON };
    }

    build();

    return {
      get cloth() { return cloth; },
      params: params,
      setParams: function (p) {
        for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) params[k] = p[k];
        if (p.curl != null) roll();
        if (p.cols != null || p.rows != null) build();
      },
      reset: reset,
      roll: roll,
      step: step,
      project: project,
      breakEdge: breakEdge,
      tearBySegment: tearBySegment,
      counts: counts
    };
  }

  return createScrollCloth;
});
