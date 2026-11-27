/* ==========================================================================
   16-post-grade / src/post-grade.js
   把 13 个后期参数写成 CSS 变量。零依赖，约 2 KB。
   用法：

     var g = PostGrade.mount(document.querySelector(".pg"));
     g.set("grain", 0.22);
     g.reset();
     g.raw(true);        // 一键看原图

   CSS 侧需要 src/post-grade.css 与三个 feColorMatrix 通道滤镜
  （id 为 pg-ch-r / pg-ch-g / pg-ch-b，见 demo 末尾的隐藏 SVG）。
   ========================================================================== */

(function (root) {
  "use strict";

  var DEFAULTS = {
    bloom: 0.42, grain: 0.14, ca: 0.16, hal: 0.34, vig: 0.30,
    tone: 1, sat: 1.06, con: 1.04, fade: 0.05, fadeC: 0,
    lift: 0.05, gain: 1, exp: 1.02
  };

  /* uTone 没有 CSS 等价物：0 关闭、1 AgX 近似、2 ACES 近似 */
  var TONE = [
    { con: 1.00, sat: 1.00 },
    { con: 1.04, sat: 0.96 },
    { con: 1.12, sat: 0.86 }
  ];

  function clone(base, cls, parent) {
    var n = base.cloneNode(true);
    n.removeAttribute("id");
    n.className = "pg-clone " + cls;
    n.setAttribute("aria-hidden", "true");
    parent.appendChild(n);
    return n;
  }

  function mount(el) {
    var base = el.querySelector(".pg-art");
    var grade = el.querySelector(".pg-grade");
    if (!base || !grade) throw new Error("PostGrade: 缺 .pg-art 或 .pg-grade");

    clone(base, "bloom");
    clone(base, "halo");

    var ca = document.createElement("div");
    ca.className = "pg-ca";
    ca.setAttribute("aria-hidden", "true");
    grade.appendChild(ca);
    clone(base, "ch-r", ca);
    clone(base, "ch-g", ca);
    clone(base, "ch-b", ca);

    var state = {};
    Object.keys(DEFAULTS).forEach(function (k) { state[k] = DEFAULTS[k]; });

    function set(key, value) {
      if (!(key in DEFAULTS)) return;
      state[key] = value;

      if (key === "tone") {
        var t = TONE[Math.max(0, Math.min(2, Math.round(value)))];
        el.style.setProperty("--tone-con", t.con);
        el.style.setProperty("--tone-sat", t.sat);
      }
      if (key === "ca") {
        el.style.setProperty("--ca-on", Math.min(1, value * 12).toFixed(3));
      }
      el.style.setProperty("--" + key, value);
    }

    function all(next) {
      Object.keys(next || state).forEach(function (k) { set(k, next[k]); });
    }

    all(state);

    return {
      el: el,
      state: state,
      set: set,
      all: all,
      reset: function () { all(DEFAULTS); },
      raw: function (on) { el.classList.toggle("pg-raw", !!on); }
    };
  }

  root.PostGrade = { mount: mount, DEFAULTS: DEFAULTS };
})(window);
