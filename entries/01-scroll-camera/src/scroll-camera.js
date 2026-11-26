/*
 * scroll-camera.js — 滚动驱动的折线镜头跟随，零依赖。
 *
 * 用法：
 *   import { createScrollCamera } from "./scroll-camera.js";
 *   const cam = createScrollCamera({
 *     stage: document.querySelector("#s2"),   // 高度 = pin 区间，CSS 里给 180vh 到 400vh
 *     svg:   document.querySelector("#graph"), // viewBox 必须与 width/height 一致
 *     width: 1200,
 *     height: 700,
 *     points: [{ name: "立项", value: 12 }, ...], // value 为 0 到 100
 *     config: { pinVh: 300, startScale: 2, endScale: 0.4, ... }
 *   });
 *
 * 需要的 DOM 只到「一个 stage + 一个 svg」为止，内部自己生成网格、路径、圆点与焦点。
 * stage 内部的结构由调用方给：
 *   <section class="stage"><div class="viewport"><svg class="graph"></svg></div></section>
 * .viewport 必须是 position: sticky; top: 0; height: 100vh，且任意祖先不能有 overflow: hidden。
 */

const SVG_NS = "http://www.w3.org/2000/svg";

const EASES = {
  "expo.inOut": (t) => {
    if (t === 0 || t === 1) return t;
    return t < 0.5
      ? Math.pow(2, 20 * t - 10) / 2
      : (2 - Math.pow(2, -20 * t + 10)) / 2;
  },
  "cubic.inOut": (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  linear: (t) => t,
};

const DEFAULTS = {
  pinVh: 300,
  startScale: 2,
  endScale: 0.4,
  ease: "expo.inOut",
  drawUniform: false,
  stagger: 0.06,
  focusRadius: 12,
  paddingX: 150,
  paddingTop: 100,
  paddingBottom: 120,
  pathColor: "#ffb347",
  ruleColor: "rgba(232,228,218,0.2)",
  surfaceColor: "#0b0d0f",
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (t) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};

function catmullRomPath(points) {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function createScrollCamera({ stage, svg, points, width = 1200, height = 700, config = {} }) {
  const cfg = Object.assign({}, DEFAULTS, config);

  const pan = document.createElementNS(SVG_NS, "g");
  const scaleG = document.createElementNS(SVG_NS, "g");
  const gridG = document.createElementNS(SVG_NS, "g");
  const pathEl = document.createElementNS(SVG_NS, "path");
  const dotsG = document.createElementNS(SVG_NS, "g");
  const focalG = document.createElementNS(SVG_NS, "g");
  const ring = document.createElementNS(SVG_NS, "circle");
  const core = document.createElementNS(SVG_NS, "circle");

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  gridG.setAttribute("fill", "none");
  gridG.setAttribute("stroke", cfg.ruleColor);
  pathEl.setAttribute("fill", "none");
  pathEl.setAttribute("stroke", cfg.pathColor);
  pathEl.setAttribute("stroke-linecap", "round");
  pathEl.setAttribute("stroke-linejoin", "round");
  ring.setAttribute("fill", "none");
  ring.setAttribute("stroke", cfg.pathColor);
  core.setAttribute("fill", cfg.pathColor);
  focalG.append(ring, core);
  scaleG.append(gridG, pathEl, dotsG, focalG);
  pan.append(scaleG);
  svg.append(pan);

  document.documentElement.style.setProperty("--pin", cfg.pinVh + "vh");

  const usableW = width - cfg.paddingX * 2;
  const data = points.map((m, i) => ({
    name: m.name,
    value: m.value,
    x: cfg.paddingX + i * (usableW / (points.length - 1)),
    y:
      height -
      cfg.paddingBottom -
      (m.value / 100) * (height - cfg.paddingTop - cfg.paddingBottom),
  }));

  pathEl.setAttribute("d", catmullRomPath(data));

  let grid = "";
  for (let row = 0; row <= 4; row++) {
    const y = cfg.paddingTop + row * ((height - cfg.paddingTop - cfg.paddingBottom) / 4);
    grid += `<line x1="80" y1="${y}" x2="${width - 80}" y2="${y}"></line>`;
  }
  data.forEach((p) => {
    grid += `<line x1="${p.x}" y1="${cfg.paddingTop}" x2="${p.x}" y2="${height - cfg.paddingBottom}" stroke-dasharray="2 8"></line>`;
  });
  gridG.innerHTML = grid;

  const dotEls = [];
  const labelEls = [];
  data.forEach((p, i) => {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.y);
    dot.setAttribute("r", 7);
    dot.setAttribute("fill", cfg.pathColor);
    dot.setAttribute("stroke", cfg.surfaceColor);
    dot.setAttribute("stroke-width", 2);
    dot.style.transformBox = "fill-box";
    dot.style.transformOrigin = "center";
    dot.style.transform = "scale(0)";
    dot.style.transition = "transform .24s cubic-bezier(.2,.8,.2,1)";
    dot.style.transitionDelay = i * cfg.stagger + "s";
    dotsG.append(dot);
    dotEls.push(dot);

    const label = document.createElementNS(SVG_NS, "text");
    label.setAttribute("x", p.x);
    label.setAttribute("y", p.y - 20);
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("fill", cfg.ruleColor);
    label.setAttribute("font-family", "ui-monospace, monospace");
    label.textContent = p.name;
    label.style.opacity = "0";
    label.style.transition = "opacity .3s ease-out";
    label.style.transitionDelay = i * cfg.stagger + "s";
    dotsG.append(label);
    labelEls.push(label);
  });

  const length = pathEl.getTotalLength();
  pathEl.style.strokeDasharray = `${length} ${length}`;
  pathEl.style.strokeDashoffset = length;

  // 按弧长找每个数据点的位置，直接用 i/(n-1) 会和圆点错位
  const fracs = data.map((p) => {
    let best = 0;
    let bestD = Infinity;
    for (let s = 0; s <= 400; s++) {
      const q = pathEl.getPointAtLength((s / 400) * length);
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD) {
        bestD = d2;
        best = s / 400;
      }
    }
    return best;
  });

  const ease = EASES[cfg.ease] || EASES["expo.inOut"];
  const cx = width / 2;
  const cy = height / 2;
  let target = 0;
  let current = 0;
  let ticking = false;
  let rafId = 0;

  function progress() {
    const rect = stage.getBoundingClientRect();
    const span = stage.offsetHeight - window.innerHeight;
    return span <= 0 ? 0 : clamp01(-rect.top / span);
  }

  function render() {
    const p = current;
    const drawT = cfg.drawUniform ? p : ease(p);

    pathEl.style.strokeDashoffset = length * (1 - drawT);

    const focus = pathEl.getPointAtLength(drawT * length);
    focalG.setAttribute("transform", `translate(${focus.x} ${focus.y})`);

    const camT = ease(p);
    const s = cfg.startScale + (cfg.endScale - cfg.startScale) * camT;
    const last = data[data.length - 1];
    const endAx = cx + cfg.endScale * (last.x - cx);
    const endAy = cy + cfg.endScale * (last.y - cy);
    const ax = cx + (endAx - cx) * camT;
    const ay = cy + (endAy - cy) * camT;

    // 反向平移在外层 g，缩放与锚点补偿在内层 g；对 svg 本体做会被 viewBox 裁掉
    pan.setAttribute("transform", `translate(${-focus.x} ${-focus.y})`);
    scaleG.setAttribute(
      "transform",
      `translate(${ax + (1 - s) * focus.x} ${ay + (1 - s) * focus.y}) scale(${s})`
    );

    // 组缩放会同时放大线宽、圆点、字号，按 1/s 反补才能保持屏幕尺寸稳定
    pathEl.style.strokeWidth = 2.2 / s + "px";
    gridG.style.strokeWidth = 1 / s + "px";
    dotEls.forEach((el) => el.setAttribute("r", 7 / s));
    ring.setAttribute("r", cfg.focusRadius / s);
    core.setAttribute("r", 4 / s);
    ring.style.strokeWidth = 1.6 / s + "px";
    labelEls.forEach((el, i) => {
      el.setAttribute("font-size", 13 / s);
      el.setAttribute("y", data[i].y - 20 / s);
    });

    let shown = 0;
    fracs.forEach((f, i) => {
      const on = drawT >= f - 0.002;
      if (on) shown = i;
      dotEls[i].style.transform = on ? "scale(1)" : "scale(0)";
      labelEls[i].style.opacity = on && drawT > f + 0.01 ? "1" : "0";
    });

    svg.style.opacity = (0.22 + 0.78 * smoothstep(p / 0.06)).toFixed(3);
    return { shown, p };
  }

  function tick() {
    const delta = target - current;
    if (Math.abs(delta) < 0.0006) {
      current = target;
      ticking = false;
      render();
      return;
    }
    current += delta * 0.14;
    render();
    rafId = requestAnimationFrame(tick);
  }

  function onScroll() {
    target = progress();
    if (!ticking) {
      ticking = true;
      rafId = requestAnimationFrame(tick);
    }
  }

  let resizeTimer = 0;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      target = current = progress();
      render();
    }, 140);
  }

  target = current = progress();
  render();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);

  return {
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    },
    render,
  };
}
