/* deck.js — 聚合器：单 iframe 换 src，不预加载全部页面
 *
 * 为什么不用预加载所有 iframe：每页都有独立的 CSS 作用域与字体上下文，
 * 八页同时活着会让内存与首屏都变慢，而本地文件切换只需几十毫秒。
 */

(function () {
  var SLIDES = [
    { file: "slides/01-cover.html", name: "封面" },
    { file: "slides/02-claim.html", name: "主张" },
    { file: "slides/03-flow.html", name: "流程" },
    { file: "slides/04-compare.html", name: "对比" },
    { file: "slides/05-chart.html", name: "图表" },
    { file: "slides/06-quote.html", name: "引文" },
    { file: "slides/07-table.html", name: "表格" },
    { file: "slides/08-end.html", name: "结语" }
  ];

  var THEMES = ["academic-light", "editorial-dark", "ink-navy"];
  var BASE_W = 1280;
  var BASE_H = 720;

  var holder = document.querySelector(".frame-holder");
  var frame = document.querySelector(".frame-holder iframe");
  var count = document.querySelector(".bar__count");
  var title = document.querySelector(".bar__title");
  var fill = document.querySelector(".progress__fill");
  var themeBtn = document.querySelector(".bar__theme");

  var index = 0;
  var theme = localStorage.getItem("va-theme") || THEMES[0];

  function fit() {
    var scale = Math.min(
      (window.innerWidth - 48) / BASE_W,
      (window.innerHeight - 34 - 48) / BASE_H
    );
    scale = Math.max(scale, 0.1);
    holder.style.width = BASE_W * scale + "px";
    holder.style.height = BASE_H * scale + "px";
    frame.style.transform = "scale(" + scale + ")";
  }

  function render() {
    var slide = SLIDES[index];
    frame.src = slide.file + "?theme=" + theme;
    count.textContent = pad(index + 1) + " / " + pad(SLIDES.length);
    title.textContent = slide.name;
    fill.style.width = ((index + 1) / SLIDES.length) * 100 + "%";
    themeBtn.textContent = theme;
    if (location.hash !== "#" + (index + 1)) {
      history.replaceState(null, "", "#" + (index + 1));
    }
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function go(n) {
    index = Math.max(0, Math.min(SLIDES.length - 1, n));
    render();
  }

  document.addEventListener("keydown", function (e) {
    var k = e.key;
    if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "PageDown" || k === "Enter") {
      e.preventDefault();
      go(index + 1);
    } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") {
      e.preventDefault();
      go(index - 1);
    } else if (k === "Home") {
      e.preventDefault();
      go(0);
    } else if (k === "End") {
      e.preventDefault();
      go(SLIDES.length - 1);
    } else if (k === "f" || k === "F") {
      toggleFullscreen();
    } else if (k === "t" || k === "T") {
      cycleTheme();
    }
  });

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }

  function cycleTheme() {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    localStorage.setItem("va-theme", theme);
    render();
  }

  themeBtn.addEventListener("click", cycleTheme);
  document.querySelector(".bar__prev").addEventListener("click", function () {
    go(index - 1);
  });
  document.querySelector(".bar__next").addEventListener("click", function () {
    go(index + 1);
  });
  document.querySelector(".bar__full").addEventListener("click", toggleFullscreen);

  window.addEventListener("resize", fit);
  window.addEventListener("hashchange", function () {
    var n = parseInt(location.hash.replace("#", ""), 10);
    if (!isNaN(n)) {
      index = Math.max(0, Math.min(SLIDES.length - 1, n - 1));
      render();
    }
  });

  var start = parseInt(location.hash.replace("#", ""), 10);
  if (!isNaN(start)) index = Math.max(0, Math.min(SLIDES.length - 1, start - 1));

  fit();
  render();
})();
