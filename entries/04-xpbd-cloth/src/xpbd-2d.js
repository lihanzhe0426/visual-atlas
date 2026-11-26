/* xpbd-2d.js — 二维 XPBD 薄片
 *
 * 与 demo/index.html 的求解代码同源，抽出来便于单独引用。
 * 上游：vendor/sim.ts 的 Cloth 类（三维、带剪切与弯曲约束、钉一个圆盘）。
 * 这里只保留结构约束与钉住顶边，全部用二维数组，无依赖。
 */

const NX = 25;
const NY = 33;
const SUBSTEP = 1 / 180;

export class Cloth {
  constructor(opts = {}) {
    this.nx = opts.nx ?? NX;
    this.ny = opts.ny ?? NY;
    this.n = this.nx * this.ny;

    this.spacing = opts.spacing ?? 22;
    this.compliance = opts.compliance ?? 1e-5;
    this.gravity = opts.gravity ?? 1200;
    this.damping = opts.damping ?? 1.4;
    this.wind = opts.wind ?? 620;
    this.iterations = opts.iterations ?? 5;
    this.pinRatio = opts.pinRatio ?? 0.34;

    this.width = (this.nx - 1) * this.spacing;
    this.height = (this.ny - 1) * this.spacing;

    const n = this.n;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.px = new Float64Array(n);
    this.py = new Float64Array(n);
    this.vx = new Float64Array(n);
    this.vy = new Float64Array(n);
    this.inv = new Float32Array(n);
    this.pin = new Uint8Array(n);
    this.home = new Float64Array(n * 2);

    this.acc = 0;
    this.time = 0;
    this.held = -1;
    this.heldX = 0;
    this.heldY = 0;

    this.build();
    this.reset(true);
  }

  build() {
    const { nx, ny, spacing } = this;

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        this.home[k * 2] = i * spacing;
        this.home[k * 2 + 1] = j * spacing;
      }
    }

    /* 只有结构约束：横竖两条。剪切与弯曲在上游是 soft 值，本条目未实现 */
    const a = [], b = [], rest = [];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (i + 1 < nx) { a.push(k); b.push(k + 1); rest.push(spacing); }
        if (j + 1 < ny) { a.push(k); b.push(k + nx); rest.push(spacing); }
      }
    }

    this.a = new Uint32Array(a);
    this.b = new Uint32Array(b);
    this.rest = new Float32Array(rest);
    this.lambda = new Float32Array(rest.length);

    this.applyPins();
  }

  /* 钉住顶边中间的一段：span 是顶边宽度的比例，居中取 */
  applyPins() {
    const { nx, n, inv, pin, x, y, home } = this;
    const span = (nx - 1) * this.pinRatio;
    const lo = (nx - 1) / 2 - span / 2;
    const hi = (nx - 1) / 2 + span / 2;

    for (let k = 0; k < n; k++) pin[k] = 0;
    for (let i = 0; i < nx; i++) {
      if (i + 0.5 >= lo && i - 0.5 <= hi) pin[i] = 1;
    }
    for (let k = 0; k < n; k++) {
      inv[k] = pin[k] ? 0 : 1;
      if (pin[k]) {
        x[k] = home[k * 2];
        y[k] = home[k * 2 + 1];
        this.vx[k] = 0;
        this.vy[k] = 0;
      }
    }
  }

  /* crumple 为真时先给一层正弦褶，落下后由约束自己松开 */
  reset(crumple = true) {
    const { nx, ny, spacing, x, y, px, py, vx, vy, home } = this;

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const gx = home[k * 2];
        const gy = home[k * 2 + 1];
        const ox = crumple ? Math.sin(j * 0.55 + i * 0.28) * spacing * 0.75 : 0;
        const oy = crumple ? Math.cos(i * 0.42 - j * 0.2) * spacing * 0.22 : 0;

        x[k] = gx + ox;
        y[k] = gy + oy;
        px[k] = x[k];
        py[k] = y[k];
        vx[k] = 0;
        vy[k] = 0;
      }
    }

    this.applyPins();
    this.acc = 0;
    this.time = 0;
  }

  grab(k, wx, wy) {
    this.held = k;
    this.heldX = wx;
    this.heldY = wy;
    this.inv[k] = 0;
  }

  move(wx, wy) {
    this.heldX = wx;
    this.heldY = wy;
  }

  release() {
    if (this.held < 0) return;
    this.inv[this.held] = this.pin[this.held] ? 0 : 1;
    this.held = -1;
  }

  /* 按固定子步长推进，避免帧率变化改变 effective stiffness */
  step(dt) {
    this.acc += dt;
    let guard = 0;
    while (this.acc >= SUBSTEP && guard++ < 6) {
      this.time += SUBSTEP;
      this.substep(SUBSTEP);
      this.acc -= SUBSTEP;
    }
  }

  substep(h) {
    const { n, x, y, px, py, vx, vy, inv, a, b, rest, lambda } = this;

    if (this.held >= 0) {
      x[this.held] = this.heldX;
      y[this.held] = this.heldY;
      inv[this.held] = 0;
    }

    const damp = Math.exp(-this.damping * h);
    const gust = this.wind * (0.55 + 0.45 * Math.sin(this.time * 1.9));

    for (let k = 0; k < n; k++) {
      if (!inv[k]) continue;

      let ax = 0;
      let ay = this.gravity;

      if (gust) {
        const phase = this.time * 2.4 + y[k] * 0.02;
        ax += gust * (0.75 + 0.35 * Math.sin(phase));
        ay += gust * 0.08 * Math.cos(phase * 0.7);
      }

      vx[k] = (vx[k] + ax * h) * damp;
      vy[k] = (vy[k] + ay * h) * damp;
      x[k] += vx[k] * h;
      y[k] += vy[k] * h;
    }

    /* XPBD：α̃ = α / h²，λ 每子步清零，按约束累积 */
    const alpha = this.compliance / (h * h);
    const count = a.length;

    for (let c = 0; c < count; c++) lambda[c] = 0;

    /* 奇偶迭代反向遍历：单向顺序求解会让布料整体朝扫描方向偏斜 */
    for (let it = 0; it < this.iterations; it++) {
      const back = (it & 1) === 1;
      for (let q = 0; q < count; q++) {
        const c = back ? count - 1 - q : q;
        const i0 = a[c];
        const i1 = b[c];
        const w0 = inv[i0];
        const w1 = inv[i1];
        const wsum = w0 + w1;
        if (wsum === 0) continue;

        const dx = x[i1] - x[i0];
        const dy = y[i1] - y[i0];
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 1e-9) continue;

        const C = len - rest[c];
        const dl = (-C - alpha * lambda[c]) / (wsum + alpha);
        lambda[c] += dl;

        const nx = (dx / len) * dl;
        const ny = (dy / len) * dl;

        x[i0] -= nx * w0;
        y[i0] -= ny * w0;
        x[i1] += nx * w1;
        y[i1] += ny * w1;
      }
    }

    for (let k = 0; k < n; k++) {
      if (!inv[k]) {
        vx[k] = 0; vy[k] = 0;
        px[k] = x[k]; py[k] = y[k];
        continue;
      }
      vx[k] = (x[k] - px[k]) / h;
      vy[k] = (y[k] - py[k]) / h;
      px[k] = x[k];
      py[k] = y[k];
    }
  }

  /* 找最近的粒子，供指针抓取 */
  nearest(wx, wy, radius) {
    let best = -1;
    let bd = Infinity;
    for (let k = 0; k < this.n; k++) {
      const dx = this.x[k] - wx;
      const dy = this.y[k] - wy;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = k; }
    }
    return bd <= radius * radius ? best : -1;
  }

  /* 当前拉伸比，画线着色用 */
  strain(k, k1) {
    const dx = this.x[k1] - this.x[k];
    const dy = this.y[k1] - this.y[k];
    return Math.sqrt(dx * dx + dy * dy) / this.spacing;
  }
}
