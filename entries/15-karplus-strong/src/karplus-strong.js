/* karplus-strong — 拨弦合成与阻尼二维波动方程，不含 UI。
 *
 * 弦：一条长度为 N 的环形延迟线，反馈串一个两点平均低通，衰减由 rho 控制。
 * 水：显式差分的阻尼波动方程，c 是归一化波速，稳定条件 c² ≤ 0.5（二维）。
 *
 * 用法：
 *   const v = KarplusString.create({ sampleRate: 48000, freq: 147, damping: 0.9993 });
 *   v.excite(0.34);
 *   const s = v.tick();                 // 每采样点调用一次
 *
 *   const f = WaveField.create({ size: 180, speed: 0.24, damping: 0.99 });
 *   f.poke(0.4, 0.5, 2.8); f.step(); f.step();
 */
(function (root) {
  'use strict';

  /* ── 弦 ── */

  function createString(opt) {
    var sr = opt.sampleRate || 48000;
    var freq = opt.freq || 147;
    var damping = opt.damping === undefined ? 0.9993 : opt.damping;
    var lowpass = opt.lowpass === undefined ? 0.65 : opt.lowpass;

    /* 长度只能取整，所以实际音高是 sr/N，不是请求的 freq */
    var N = Math.max(24, Math.round(sr / freq));
    var buf = new Float32Array(N);
    var ptr = 0;

    var voice = {
      N: N,
      actualFreq: sr / N,
      buf: buf,
      damping: damping,
      lowpass: lowpass,
      reader: 0,

      /* 激励：低通白噪声，减掉一个短延时副本让拨弦点靠近琴桥 */
      excite: function (amp) {
        var lp = 0, i;
        for (i = 0; i < N; i++) {
          lp += ((Math.random() * 2 - 1) - lp) * 0.55;
          buf[i] = lp;
        }
        var pp = Math.max(1, Math.round(N * 0.18)), ex = buf.slice();
        for (i = 0; i < N; i++) buf[i] = ex[i] - 0.85 * ex[(i + pp) % N];
        var mean = 0;
        for (i = 0; i < N; i++) mean += buf[i];
        mean /= N;
        for (i = 0; i < N; i++) buf[i] = (buf[i] - mean) * amp;
        ptr = 0;
      },

      tick: function () {
        var x = buf[ptr];
        var y = buf[(ptr + 1) % N];       // 上一点，构成两点平均
        var s = (x * (1 - lowpass) + 0.5 * (x + y) * lowpass) * damping;
        buf[ptr] = s;
        ptr = (ptr + 1) % N;
        return s;
      },

      peak: function () {
        var m = 0;
        for (var i = 0; i < N; i++) {
          var a = buf[i] < 0 ? -buf[i] : buf[i];
          if (a > m) m = a;
        }
        return m;
      }
    };
    return voice;
  }

  /* ── 混响：程序化脉冲响应 ──
     白噪声过一阶低通，系数随进度变大，尾音自然变暗；
     再乘一个幂衰减与 6ms 的淡入，避免起头一格爆音。 */
  function makeIR(ac, secs, decay) {
    var sr = ac.sampleRate;
    var n = Math.max(1, Math.floor(sr * secs));
    var ir = ac.createBuffer(2, n, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch), lp = 0;
      for (var i = 0; i < n; i++) {
        var t = i / n, k = 0.18 + 0.7 * t;
        lp += ((Math.random() * 2 - 1) - lp) * (1 - k);
        d[i] = lp * Math.pow(1 - t, decay) * Math.min(1, i / (sr * 0.006));
      }
    }
    return ir;
  }

  /* ── 水面 ── */

  function createField(opt) {
    var o = opt || {};
    var R = o.size || 180;
    var speed = o.speed === undefined ? 0.24 : o.speed;
    var damping = o.damping === undefined ? 0.99 : o.damping;

    var u = new Float32Array(R * R);
    var u0 = new Float32Array(R * R);
    var un = new Float32Array(R * R);

    var field = {
      size: R,
      data: u,
      speed: speed,
      damping: damping,

      /* c² 是差分系数。二维的上限是 0.5，超过就会逐帧放大成雪花 */
      step: function () {
        var k = speed * speed;
        for (var y = 1; y < R - 1; y++) {
          for (var x = 1, i = y * R + 1; x < R - 1; x++, i++) {
            un[i] = (2 * u[i] - u0[i] +
              k * (u[i - 1] + u[i + 1] + u[i - R] + u[i + R] - 4 * u[i])) * damping;
          }
        }
        var t = u0; u0 = u; u = un; un = t;
        field.data = u;
      },

      poke: function (fx, fy, amp) {
        var cx = Math.round(fx * (R - 1)), cy = Math.round(fy * (R - 1));
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            var x = cx + dx, y = cy + dy;
            if (x > 0 && y > 0 && x < R - 1 && y < R - 1) {
              u[y * R + x] += amp * Math.exp(-(dx * dx + dy * dy) / 2);
            }
          }
        }
      }
    };
    return field;
  }

  root.KarplusString = createString;
  root.KarplusReverb = { makeIR: makeIR };
  root.WaveField = { create: createField };
})(window);
