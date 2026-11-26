/* hexsphere.js — 球面六边形网格与合并几何
 *
 * 与 demo/index.html 里的同名函数一致，抽出来便于单独引用。
 * 无依赖，可直接在 WebGL2 / three.js 项目里调用。
 * 上游同名实现见 vendor/cells.ts、vendor/HexGlobe.tsx，差异见 src/README.md。
 */

/* ───────────── 向量 ───────────── */
export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vcross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
export const vlen = (a) => Math.sqrt(vdot(a, a));
export const vunit = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ───────────── 噪声：与 vendor/noise.ts 同一套常数 ───────────── */
export const hash = (n) => Math.abs((Math.sin(n) * 43758.5453123) % 1);

export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash(a + b * 57 + c * 113);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(ix, iy, iz), h(ix + 1, iy, iz), ux), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), ux), uy),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), ux), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), ux), uy),
    uz
  );
}

export function fbm(x, y, z, oct = 3) {
  let v = 0, a = 0.35, f = 1.5;
  for (let i = 0; i < oct; i++) {
    v += (noise3(x * f, y * f, z * f) * 2 - 1) * a;
    a *= 0.5;
    f *= 2;
  }
  return v;
}

/* ───────────── 切平面基：east / north / outward ───────────── */
export function tangentFrame(c) {
  const outward = vunit(c);
  let north = vsub([0, 1, 0], vmul(outward, vdot([0, 1, 0], outward)));
  if (vdot(north, north) < 1e-6) north = [1, 0, 0];
  north = vunit(north);
  const east = vunit(vcross(north, outward));
  return { outward, north, east };
}

/* ───────────── 二十面体细分：V = 10·rows² + 2 ───────────── */
export function icosphere(rows) {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
  ].map(vunit);
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  const verts = [];
  const index = new Map();
  const key = (v) => ((v[0] * 1e5 + 0.5) | 0) + ',' + ((v[1] * 1e5 + 0.5) | 0) + ',' + ((v[2] * 1e5 + 0.5) | 0);
  const put = (v) => {
    const k = key(v);
    let i = index.get(k);
    if (i === undefined) { i = verts.length; verts.push(v); index.set(k, i); }
    return i;
  };

  const tris = [];
  for (const f of faces) {
    const A = raw[f[0]], B = raw[f[1]], C = raw[f[2]];
    const grid = [];
    for (let i = 0; i <= rows; i++) {
      grid[i] = [];
      for (let j = 0; j <= rows - i; j++) {
        const u = i / rows, v = j / rows;
        grid[i][j] = put(vunit([
          A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v,
          A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v,
          A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v
        ]));
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < rows - i; j++) {
        tris.push([grid[i][j], grid[i + 1][j], grid[i][j + 1]]);
        if (i + j < rows - 1) tris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
      }
    }
  }
  return { verts, tris };
}

/* ───────────── 每个顶点一块多边形：五边形或六边形 ───────────── */
export function buildCells(rows) {
  const { verts, tris } = icosphere(rows);
  const centro = tris.map((f) => vunit(vadd(vadd(verts[f[0]], verts[f[1]]), verts[f[2]])));

  const touching = verts.map(() => []);
  tris.forEach((f, fi) => { f.forEach((vi) => touching[vi].push(fi)); });

  const cells = [];
  for (let vi = 0; vi < verts.length; vi++) {
    const faces = touching[vi];
    if (faces.length < 3) continue;

    const c = verts[vi];
    const { north, east } = tangentFrame(c);

    const around = faces.map((fi) => centro[fi]);
    const angle = (p) => {
      const d = vsub(p, c);
      return Math.atan2(vdot(d, north), vdot(d, east));
    };
    around.sort((a, b) => angle(a) - angle(b));

    const poly = around.map((p) => {
      const d = vsub(p, c);
      return [vdot(d, east), vdot(d, north)];
    });

    cells.push({ c, poly, sides: faces.length });
  }
  return cells;
}

/* ───────────── 顶点缓冲：position(3) + normal(3) + type(1) ───────────── */
export const FLOATS = 7;

export function emitter(capacity) {
  let data = new Float32Array(capacity * FLOATS);
  let n = 0;

  return {
    tri(a, b, c, type) {
      if ((n + 3) * FLOATS > data.length) {
        const next = new Float32Array(data.length * 2);
        next.set(data);
        data = next;
      }
      let nor = vcross(vsub(b, a), vsub(c, a));
      const l = vlen(nor);
      if (l < 1e-12) return;
      nor = [nor[0] / l, nor[1] / l, nor[2] / l];

      /* 逐三角形展开顶点，法线是面法线；否则顶面与侧壁会被平均，
       * dot(normal, position) 在交界处落在 0.6–0.8，顶/侧判定闪烁。 */
      const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (vdot(nor, mid) < 0) {
        const t = b; b = c; c = t;
        nor = [-nor[0], -nor[1], -nor[2]];
      }

      const put = (p) => {
        const o = n * FLOATS;
        data[o] = p[0]; data[o + 1] = p[1]; data[o + 2] = p[2];
        data[o + 3] = nor[0]; data[o + 4] = nor[1]; data[o + 5] = nor[2];
        data[o + 6] = type;
        n++;
      };
      put(a); put(b); put(c);
    },
    finish() { return { data: data.subarray(0, n * FLOATS), count: n }; }
  };
}

/* 一块六边形沿径向挤出：顶盖扇形 + 侧壁两圈三角形 */
export function emitHex(emit, c, poly, rBase, rTop, type, shrink = 0.985) {
  const { north, east } = tangentFrame(c);
  const k = poly.length;
  const base = new Array(k);
  const top = new Array(k);

  for (let i = 0; i < k; i++) {
    const off = vadd(vmul(east, poly[i][0] * shrink), vmul(north, poly[i][1] * shrink));
    base[i] = vadd(vmul(c, rBase), off);
    top[i] = vadd(vmul(c, rTop), off);
  }

  const apex = vmul(c, rTop);
  for (let i = 0; i < k; i++) emit.tri(apex, top[i], top[(i + 1) % k], type);
  for (let i = 0; i < k; i++) {
    const j = (i + 1) % k;
    emit.tri(base[i], base[j], top[j], type);
    emit.tri(base[i], top[j], top[i], type);
  }
}

/* ───────────── 合并：海面与陆地进同一个缓冲 ───────────── */
export const SEA_BASE = 0.988, SEA_TOP = 0.994;
export const LAND_BASE = 0.9988;

export function buildPlanetGeometry(rows, oceanThreshold, opts = {}) {
  const seaBase = opts.seaBase ?? SEA_BASE;
  const seaTop = opts.seaTop ?? SEA_TOP;
  const landBase = opts.landBase ?? LAND_BASE;
  const relief = opts.relief ?? 0.128;

  const cells = buildCells(rows);
  const emit = emitter(cells.length * 420);

  for (const cell of cells) {
    const c = cell.c;
    emitHex(emit, c, cell.poly, seaBase, seaTop, 0);

    if (fbm(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1, 3) > oceanThreshold) {
      const h = fbm(c[0] * 5, c[1] * 5, c[2] * 5, 4);
      const altitude = 0.002 + Math.min(1, Math.max(0, (h + 1) * 0.5)) * relief;
      emitHex(emit, c, cell.poly, landBase, 1 + altitude, 1);
    }
  }

  const out = emit.finish();
  return { data: out.data, vertexCount: out.count, cellCount: cells.length };
}
