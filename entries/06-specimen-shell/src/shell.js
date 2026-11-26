/* shell.js — 纵向标本册调度器
 *
 * 用法：
 *   const shell = createShell({
 *     factory(key, rec) {
 *       const el = rec.el.querySelector('.stage');
 *       return {
 *         init() {},                    // 可 async；只调一次
 *         frame(t, dt) {},              // 只在可见且就绪时调用
 *         visible(on) {},               // 进出视口
 *         stats() { return { fps: '…' } }, // 可选，喂给 tele()
 *         resize() {}                   // 可选，合并后的重排
 *       };
 *     },
 *     onTelemetry(m) {}               // 每 320ms 一次
 *   });
 *
 * 约定：一个 .plate[data-key] 一块板；.tele[data-for] 可选。
 * 参数：rootMargin 见下面的 NEAR_MARGIN / MID_MARGIN。
 */
(function (global) {
  'use strict';

  const $ = (s, r) => r.querySelector(s);
  const $$ = (s, r) => Array.from(r.querySelectorAll(s));
  const lerp = (a, b, t) => a + (b - a) * t;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const NEAR_MARGIN = '100% 0px';          // 提前一屏初始化
  const MID_MARGIN = '-48% 0px -48% 0px';  // 中线高亮
  const TELE_MS = 320;                     // 遥测采样窗口
  const COST_EMA = 0.1;                    // 单板耗时平滑
  const RESIZE_MS = 150;                   // 重排合并阈值

  function createShell(opts) {
    const root = opts.root || document;
    const Stats = { frames: 0, fps: 60, skip: 0, reflows: 0, lastT: 0, teleT: 0 };
    const Plates = new Map();
    let raf = 0, resizeTimer = 0, disposed = false;

    $$('.plate[data-key]', root).forEach(el => {
      Plates.set(el.dataset.key, {
        key: el.dataset.key, el,
        inst: null, ready: false, failed: false, pending: false,
        visible: false, enabled: true, cost: 0, frames: 0,
        tele: $(`.tele[data-for="${el.dataset.key}"]`, root)
      });
    });

    async function ensure(rec) {
      if (!rec || rec.inst || rec.failed || rec.pending || !opts.factory) return;
      rec.pending = true;
      try {
        rec.inst = await opts.factory(rec.key, rec);
        if (rec.inst && rec.inst.init) await rec.inst.init();
        rec.ready = true;
        rec.el.classList.add('is-ready');
        if (rec.visible && rec.inst && rec.inst.visible) rec.inst.visible(true);
      } catch (err) {
        console.error('[' + rec.key + '] init', err);
        rec.failed = true;
        const st = $('.stage', rec.el) || rec.el;
        const d = document.createElement('div');
        d.className = 'fail';
        d.textContent = '这一板初始化失败，其余板照常。';
        st.appendChild(d);
      } finally {
        rec.pending = false;
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      const raw = (now - Stats.lastT) / 1000;
      Stats.lastT = now;
      if (document.hidden) return;

      const dt = Math.min(Math.max(raw, 1 / 240), 1 / 20);
      Stats.frames++;
      Stats.fps = lerp(Stats.fps, 1 / Math.max(raw, 1 / 240), 0.06);

      let live = 0, skip = 0, cost = 0;
      for (const r of Plates.values()) {
        if (!r.visible || !r.ready || !r.enabled || REDUCED) {
          if (r.ready) skip++;
          continue;
        }
        live++;
        const t0 = performance.now();
        try {
          r.inst.frame(now / 1000, dt);
        } catch (err) {
          console.error('[' + r.key + '] frame', err);
          r.ready = false;
          r.failed = true;
          r.el.classList.add('is-faulted');
          const st = $('.stage', r.el) || r.el;
          const d = document.createElement('div');
          d.className = 'fail';
          d.textContent = '这一板抛错后被隔离，循环没有停。';
          st.appendChild(d);
        }
        r.cost = lerp(r.cost, performance.now() - t0, COST_EMA);
        cost = Math.max(cost, r.cost);
      }
      Stats.skip = skip;

      if (now - Stats.teleT > TELE_MS) {
        Stats.teleT = now;
        const m = { fps: Stats.fps, cost, live, skip, ready: $$('.plate.is-ready', root).length, total: Plates.size };
        if (opts.onTelemetry) opts.onTelemetry(m);
        for (const r of Plates.values()) {
          if (!r.tele) continue;
          const set = (k, v) => { const d = $(`[data-t="${k}"]`, r.tele); if (d) d.textContent = v; };
          set('frames', r.frames);
          set('cost', r.cost.toFixed(2) + 'ms');
          set('state', !r.ready ? (r.failed ? '已隔离' : '待机') : r.visible ? (r.enabled ? '运行' : '暂停') : '离屏');
        }
      }
    }

    const near = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) ensure(Plates.get(e.target.dataset.key));
    }, { rootMargin: NEAR_MARGIN });

    const vis = new IntersectionObserver(es => {
      for (const e of es) {
        const r = Plates.get(e.target.dataset.key);
        if (!r) continue;
        r.visible = e.isIntersecting && e.intersectionRect.height > 2;
        if (r.visible) ensure(r);
        if (r.inst && r.inst.visible) r.inst.visible(r.visible);
      }
    }, { rootMargin: '0px', threshold: [0, 0.01, 0.05] });

    const links = new Map($$('.stems a[href^="#"]', root).map(a => [a.getAttribute('href').slice(1), a]));
    const mid = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) {
        links.forEach(a => a.classList.remove('on'));
        const a = links.get(e.target.id);
        if (a) a.classList.add('on');
      }
    }, { rootMargin: MID_MARGIN });

    for (const r of Plates.values()) { near.observe(r.el); vis.observe(r.el); }
    $$('.plate', root).forEach(p => mid.observe(p));

    function setVh() {
      document.documentElement.style.setProperty('--vh', (innerHeight * 0.01) + 'px');
    }
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        setVh();
        Stats.reflows++;
        for (const r of Plates.values()) if (r.inst && r.inst.resize) r.inst.resize();
      }, RESIZE_MS);
    }
    function onVisibility() {
      if (!document.hidden) Stats.lastT = performance.now();
    }

    setVh();
    addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    Stats.lastT = performance.now();
    raf = requestAnimationFrame(t => { Stats.lastT = t; raf = requestAnimationFrame(loop); });

    return {
      plates: Plates,
      stats: Stats,
      ensure,
      destroy() {
        disposed = true;
        cancelAnimationFrame(raf);
        clearTimeout(resizeTimer);
        removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVisibility);
        near.disconnect(); vis.disconnect(); mid.disconnect();
      },
      get disposed() { return disposed; }
    };
  }

  global.createShell = createShell;
})(window);
