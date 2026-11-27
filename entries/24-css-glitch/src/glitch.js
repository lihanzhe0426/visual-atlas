/* glitch.js — 切片故障的最小控制器
 *
 * 只做三件事：按切片数量生成条带、把随机位移写进 CSS 变量、按触发方式开关定时器。
 * 视觉全部由 glitch.css 承担。
 *
 * 用法：
 *   var g = GlitchTitle.mount(document.querySelector('.glitch-title'), {
 *     stage: document.querySelector('.glitch-stage'),
 *     slices: 14, amp: 10, ca: 6, cycle: 4, trigger: 'always'
 *   });
 *   g.set({ slices: 20, ca: 4 });
 *   g.off(true);   // 静态对照
 *   g.destroy();
 *
 * 注意：prefers-reduced-motion 命中时会清掉定时器并把位移归零；
 * 仅靠 CSS 的 animation: none 停不掉这里的 setInterval。
 */
(function (root) {
  'use strict';

  function mount(title, options) {
    var opts = options || {};
    var stage = opts.stage || title.closest('.glitch-stage') || title.parentNode;
    var base = title.querySelector('.glitch-title__base');
    var text = (base ? base.textContent : title.textContent) || '';

    var slicesBox = title.querySelector('.glitch-title__slices');
    if (!slicesBox) {
      slicesBox = document.createElement('span');
      slicesBox.className = 'glitch-title__slices';
      title.appendChild(slicesBox);
    }

    var state = {
      slices: opts.slices == null ? 14 : opts.slices,
      amp: opts.amp == null ? 10 : opts.amp,
      ca: opts.ca == null ? 6 : opts.ca,
      cycle: opts.cycle == null ? 4 : opts.cycle,
      trigger: opts.trigger || 'always',
      off: !!opts.off
    };

    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reduced = mq.matches;
    var gen = 0;
    var timers = [];

    function paused() {
      return state.off || reduced;
    }

    function clearTimers() {
      for (var i = 0; i < timers.length; i++) {
        clearTimeout(timers[i]);
        clearInterval(timers[i]);
      }
      timers = [];
      gen++;
    }

    function cutsFor(k) {
      var edges = [0];
      for (var i = 1; i < k; i++) {
        edges.push(i / k * 100 + (Math.random() - 0.5) * (42 / k));
      }
      edges.push(100);
      edges.sort(function (a, b) { return a - b; });
      return edges;
    }

    function buildSlices() {
      var edges = cutsFor(state.slices);
      slicesBox.innerHTML = '';
      for (var i = 0; i < state.slices; i++) {
        var s = document.createElement('span');
        s.className = 'glitch-title__slice' + (i % 6 === 2 ? ' is-band' : '');
        s.style.setProperty('--top', edges[i].toFixed(2) + '%');
        s.style.setProperty('--bot', (100 - edges[i + 1]).toFixed(2) + '%');
        s.style.setProperty('--delay', (-Math.random() * state.cycle).toFixed(2) + 's');
        s.style.setProperty('--dx', '0px');
        s.style.setProperty('--dy', '0px');
        var t = document.createElement('span');
        t.textContent = text;
        s.appendChild(t);
        slicesBox.appendChild(s);
      }
    }

    function randomize(scale) {
      var nodes = slicesBox.children;
      for (var i = 0; i < nodes.length; i++) {
        var dx = (Math.random() * 2 - 1) * state.amp * scale;
        var dy = (Math.random() * 2 - 1) * state.amp * 0.10 * scale;
        if (i % 4 === 1) dx *= 1.3;
        nodes[i].style.setProperty('--dx', dx.toFixed(1) + 'px');
        nodes[i].style.setProperty('--dy', dy.toFixed(1) + 'px');
      }
    }

    function resetOffsets() {
      var nodes = slicesBox.children;
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].style.setProperty('--dx', '0px');
        nodes[i].style.setProperty('--dy', '0px');
      }
    }

    function applyVars() {
      title.style.setProperty('--ca', state.ca + 'px');
      title.style.setProperty('--cycle', state.cycle + 's');
      title.style.setProperty('--ghost', String(Math.min(1, state.ca / 8)));
      stage.setAttribute('data-trigger', state.trigger);
      title.classList.toggle('is-off', state.off);
    }

    function restart() {
      clearTimers();
      var my = gen;
      if (paused()) return;

      if (state.trigger === 'always') {
        timers.push(setInterval(function () {
          if (my !== gen) return;
          randomize(1);
        }, Math.max(130, state.cycle * 1000 / 6)));
        return;
      }

      if (state.trigger === 'random') {
        var loop = function () {
          if (my !== gen) return;
          stage.classList.add('is-burst');
          randomize(1.25);
          var n = 0;
          var iv = setInterval(function () {
            if (my !== gen) { clearInterval(iv); return; }
            randomize(0.9);
            if (++n >= 3) {
              clearInterval(iv);
              stage.classList.remove('is-burst');
            }
          }, 70);
          timers.push(iv);
          timers.push(setTimeout(loop, Math.max(1100, state.cycle * 1000)));
        };
        timers.push(setTimeout(loop, Math.max(600, state.cycle * 420)));
      }
    }

    function onEnter() {
      if (state.trigger !== 'hover' || paused()) return;
      stage.classList.add('is-hover');
      randomize(1);
      clearTimers();
      var my = gen;
      timers.push(setInterval(function () {
        if (my !== gen) return;
        randomize(1);
      }, Math.max(160, state.cycle * 1000 / 6)));
    }

    function onLeave() {
      stage.classList.remove('is-hover');
      if (state.trigger === 'hover') {
        resetOffsets();
        clearTimers();
      }
    }

    function onMotionChange() {
      reduced = mq.matches;
      if (reduced) {
        resetOffsets();
        stage.classList.remove('is-burst', 'is-hover');
        clearTimers();
      } else if (!state.off) {
        if (state.trigger === 'always') randomize(1);
        restart();
      }
    }

    var api = {
      set: function (next) {
        if (!next) return api;
        var prevTrigger = state.trigger;
        Object.keys(next).forEach(function (k) {
          if (Object.prototype.hasOwnProperty.call(state, k)) state[k] = next[k];
        });
        applyVars();
        if (next.slices != null) {
          buildSlices();
          if (!paused() && state.trigger === 'always') randomize(1);
        }
        if (next.trigger != null && next.trigger !== prevTrigger) {
          stage.classList.remove('is-burst', 'is-hover');
          if (state.trigger === 'always') randomize(1);
          else resetOffsets();
        }
        restart();
        return api;
      },
      off: function (flag) {
        state.off = flag == null ? !state.off : !!flag;
        applyVars();
        if (state.off) {
          stage.classList.remove('is-burst', 'is-hover');
          clearTimers();
        } else {
          if (state.trigger === 'always') randomize(1);
          restart();
        }
        return api;
      },
      state: function () {
        return {
          slices: state.slices, amp: state.amp, ca: state.ca,
          cycle: state.cycle, trigger: state.trigger, off: state.off
        };
      },
      destroy: function () {
        clearTimers();
        stage.removeEventListener('pointerenter', onEnter);
        stage.removeEventListener('pointerleave', onLeave);
        if (mq.removeEventListener) mq.removeEventListener('change', onMotionChange);
        else if (mq.removeListener) mq.removeListener(onMotionChange);
      }
    };

    stage.addEventListener('pointerenter', onEnter);
    stage.addEventListener('pointerleave', onLeave);
    if (mq.addEventListener) mq.addEventListener('change', onMotionChange);
    else if (mq.addListener) mq.addListener(onMotionChange);

    buildSlices();
    applyVars();
    if (paused()) {
      resetOffsets();
    } else if (state.trigger === 'always') {
      randomize(1);
    }
    restart();
    return api;
  }

  root.GlitchTitle = { mount: mount };
})(window);
