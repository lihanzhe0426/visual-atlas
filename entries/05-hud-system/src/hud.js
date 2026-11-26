/* hud.js — 罗盘刻度带生成、逐字标题复位、受击弧触发
 *
 * 与 hud.css 配套。原件把 HUD 的 DOM 全部由 JS 生成（L6114 起），
 * 这里只保留与视觉有关的三段，去掉输入、玩法与 3D 投影。
 */

/* 1. 刻度带。每度 6px，0..360 共 2161px；centerDeg 决定哪一度对准准心。 */
export function buildTape(tapeEl, { centerDeg = 42, pxPerDeg = 6 } = {}) {
  const frag = document.createDocumentFragment();

  for (let deg = 0; deg <= 360; deg += 2) {
    const tick = document.createElement("i");
    tick.style.left = deg * pxPerDeg + "px";
    tick.className = deg % 30 === 0 ? "mj" : deg % 10 === 0 ? "md" : "mn";
    frag.appendChild(tick);
  }

  for (let deg = 0; deg <= 360; deg += 30) {
    if (deg % 90 === 0) continue;
    const num = document.createElement("b");
    num.className = "num";
    num.style.left = deg * pxPerDeg + "px";
    num.textContent = String(deg).padStart(3, "0");
    frag.appendChild(num);
  }

  for (const [i, dir] of ["N", "E", "S", "W"].entries()) {
    const card = document.createElement("b");
    card.className = "card";
    card.style.left = i * 90 * pxPerDeg + "px";
    card.textContent = dir;
    frag.appendChild(card);
  }

  tapeEl.replaceChildren(frag);
  tapeEl.style.transform = `translateX(${-centerDeg * pxPerDeg}px)`;
}

/* 2. 逐字标题。clip-path 的填充模式是 both，动画结束必须复位，
 *    否则 inset(0 -2% 0 0) 会一直裁掉标题右侧的内容。 */
export function armClipReveal(titleEl, containerEl) {
  titleEl.addEventListener("animationend", () => {
    titleEl.style.clipPath = "none";
    containerEl.classList.remove("is-revealing");
  });

  return function replay() {
    titleEl.style.clipPath = "inset(0 100% 0 0)";
    containerEl.classList.remove("is-revealing");
    void containerEl.offsetWidth;
    containerEl.classList.add("is-revealing");
  };
}

/* 3. 受击弧。只暴露一个 play()，调用方可以是按钮、计时器或游戏事件；
 *    这个文件不绑定键盘，避免把演示变成可操作的射击界面。 */
export function mountArc(arcEl) {
  arcEl.addEventListener("animationend", () => arcEl.classList.remove("is-hit"));
  return function play() {
    arcEl.classList.remove("is-hit");
    void arcEl.offsetWidth;
    arcEl.classList.add("is-hit");
  };
}
