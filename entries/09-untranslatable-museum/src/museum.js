/* museum.js — 站台状态机 + 金粉字 + 卷轴详情
 *
 * 与 museum.css 配套。只处理行为，不写死文案与色值：
 * 文案由 demo 的 MUSEUM_DATA 提供，颜色从 tokens 的语义槽位读取。
 */

(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function token(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ───────────── 金粉字 ───────────── */

  function createGold(canvas, options) {
    var opt = options || {};
    var ctx = canvas.getContext('2d');
    var sampler = document.createElement('canvas');
    var sctx = sampler.getContext('2d', { willReadFrequently: true });
    var font = token('--font-display', 'serif');
    var colorA = token('--accent', '#cfae6a');
    var colorB = token('--accent-hot', '#f0dca4');
    var W = 0, H = 0, dpr = 1;
    var points = [];
    var text = '';
    var raf = 0, last = 0;
    var pointer = { x: -9999, y: -9999, on: false };
    var spring = clamp(opt.spring || 0.095, 0.03, 0.24);
    var started = false;
    var count = clamp(opt.count || 4200, 600, 9000);

    function ensurePoints() {
      while (points.length < count) {
        points.push({
          x: W * (0.2 + Math.random() * 0.6),
          y: H * (0.3 + Math.random() * 0.5),
          vx: 0, vy: 0,
          tx: W * 0.5, ty: H * 0.5,
          ph: Math.random() * Math.PI * 2,
          sz: 0.7 + Math.random() * 1.5,
          kind: Math.random() < 0.28 ? 1 : 0,
          on: false
        });
      }
      if (points.length > count) points.length = count;
    }

    function layout() {
      var cw = Math.max(2, canvas.clientWidth);
      var ch = Math.max(2, canvas.clientHeight);
      var d = Math.min(window.devicePixelRatio || 1, 2);
      var bw = Math.round(cw * d);
      var bh = Math.round(ch * d);
      if (canvas.width !== bw || canvas.height !== bh) {
        var sx = W ? cw / W : 1;
        var sy = H ? ch / H : 1;
        canvas.width = bw;
        canvas.height = bh;
        ctx.setTransform(d, 0, 0, d, 0, 0);
        for (var i = 0; i < points.length; i++) {
          points[i].x *= sx;
          points[i].y *= sy;
          points[i].tx *= sx;
          points[i].ty *= sy;
        }
      }
      W = cw; H = ch; dpr = d;
    }

    function sample(str) {
      var sw = Math.max(2, Math.round(W * dpr));
      var sh = Math.max(2, Math.round(H * dpr));
      sampler.width = sw;
      sampler.height = sh;
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, W, H);
      sctx.fillStyle = '#fff';
      sctx.textAlign = 'left';
      sctx.textBaseline = 'middle';
      var size = H * 0.7;
      var maxW = W * 0.97;
      sctx.font = '500 ' + size + 'px ' + font;
      var w = sctx.measureText(str).width;
      if (w > maxW && w > 0) {
        size *= maxW / w;
        sctx.font = '500 ' + size + 'px ' + font;
        w = sctx.measureText(str).width;
      }
      sctx.fillText(str, (W - w) / 2, H * 0.55);
      var data = sctx.getImageData(0, 0, sw, sh).data;
      var step = Math.max(1, Math.round(dpr));
      var out = [];
      for (var y = 0; y < sh; y += step) {
        for (var x = 0; x < sw; x += step) {
          if (data[(y * sw + x) * 4 + 3] > 112) out.push(x / dpr, y / dpr);
        }
      }
      return out;
    }

    function retarget(str, snap) {
      text = str;
      if (!W || !H) layout();
      ensurePoints();
      var pts = sample(str);
      var n = pts.length / 2;
      if (n < 8) return;
      // 随机抽取目标点，避免按行列取样时丢掉细笔画
      var idx = [];
      for (var i = 0; i < n; i++) idx.push(i);
      var active = Math.min(points.length, n);
      for (var k = 0; k < active; k++) {
        var j = k + Math.floor(Math.random() * (n - k));
        var tmp = idx[k]; idx[k] = idx[j]; idx[j] = tmp;
      }
      var snapNow = !started || !!snap;
      var targets = [];
      for (var m = 0; m < active; m++) {
        targets.push([pts[idx[m] * 2], pts[idx[m] * 2 + 1]]);
      }
      targets.sort(function (a, b) { return a[0] - b[0]; });
      var order = points.map(function (_, z) { return z; })
        .sort(function (a, b) { return points[a].x - points[b].x; });
      for (var q = 0; q < order.length; q++) {
        var p = points[order[q]];
        if (q < active) {
          var t = targets[q];
          p.tx = t[0] + (Math.random() - 0.5) * 1.4;
          p.ty = t[1] + (Math.random() - 0.5) * 1.4;
          p.on = true;
          if (snapNow) { p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0; }
        } else {
          p.on = false;
        }
      }
      started = true;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!last) last = now;
      var dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!W || !H) layout();
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) {
        layout();
        if (text) retarget(text);
      }
      var t = now * 0.001;
      var i, p;

      for (i = 0; i < points.length; i++) {
        p = points[i];
        if (!p.on) continue;
        var drift = REDUCED ? 0 : Math.sin(t * 0.9 + p.ph) * 1.2;
        if (REDUCED) {
          p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0;
          continue;
        }
        p.vx += (p.tx + drift - p.x) * spring;
        p.vy += (p.ty + drift * 0.6 - p.y) * spring;
        if (pointer.on) {
          var dx = p.x - pointer.x, dy = p.y - pointer.y;
          var d2 = dx * dx + dy * dy;
          var r = 74;
          if (d2 < r * r && d2 > 0.5) {
            var d = Math.sqrt(d2);
            var f = (1 - d / r) * 15;
            p.vx += (dx / d) * f * dt * 60;
            p.vy += (dy / d) * f * dt * 60;
          }
        }
        p.vx *= 0.855;
        p.vy *= 0.855;
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
      }

      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = colorA;
      for (i = 0; i < points.length; i++) {
        p = points[i];
        if (p.on && p.kind === 0) ctx.fillRect(p.x, p.y, p.sz, p.sz);
      }
      ctx.fillStyle = colorB;
      for (i = 0; i < points.length; i++) {
        p = points[i];
        if (p.on && p.kind === 1) ctx.fillRect(p.x, p.y, p.sz * 1.05, p.sz * 1.05);
      }
      ctx.globalAlpha = 1;
    }

    function move(e) {
      var r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = true;
    }

    function leave() { pointer.on = false; pointer.x = -9999; pointer.y = -9999; }

    function burst(e) {
      if (e) {
        var box = canvas.getBoundingClientRect();
        pointer.x = e.clientX - box.left;
        pointer.y = e.clientY - box.top;
        pointer.on = true;
      }
      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        if (!p.on) continue;
        var dx = p.x - pointer.x, dy = p.y - pointer.y;
        var d = Math.sqrt(dx * dx + dy * dy) + 0.5;
        if (d < 170) {
          var f = (1 - d / 170) * 260;
          p.vx += (dx / d) * f * (0.5 + Math.random());
          p.vy += (dy / d) * f * (0.5 + Math.random());
        }
      }
    }

    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', burst);
    canvas.addEventListener('pointerleave', leave);

    layout();
    ensurePoints();
    raf = requestAnimationFrame(frame);

    return {
      set: retarget,
      resize: function () {
        layout();
        if (text) retarget(text, true);
      },
      destroy: function () {
        cancelAnimationFrame(raf);
        canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerdown', burst);
        canvas.removeEventListener('pointerleave', leave);
      }
    };
  }

  /* ───────────── 浮尘 ───────────── */

  function createDust(canvas) {
    var ctx = canvas.getContext('2d');
    var color = token('--accent', '#cfae6a');
    var W = 0, H = 0, dpr = 1, raf = 0, last = 0;
    var motes = [];
    var pointer = { x: 0, y: 0 };

    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(2, canvas.clientWidth);
      H = Math.max(2, canvas.clientHeight);
      canvas.width = Math.round(W * d);
      canvas.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      dpr = d;
    }

    function seed() {
      motes.length = 0;
      var n = W < 700 ? 38 : 84;
      for (var i = 0; i < n; i++) {
        motes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.5 + Math.random() * 1.3,
          vx: (Math.random() - 0.5) * 4,
          vy: -3 - Math.random() * 9,
          a: 0.04 + Math.random() * 0.22,
          ph: Math.random() * 6.28
        });
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) {
        resize();
        seed();
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      var px = (pointer.x / Math.max(1, W) - 0.5) * 12;
      var py = (pointer.y / Math.max(1, H) - 0.5) * 8;
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        if (!REDUCED) {
          m.x += (m.vx + Math.sin(now * 0.0004 + m.ph) * 3) * dt + px * dt * 0.14;
          m.y += m.vy * dt + py * dt * 0.14;
        }
        if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
        if (m.x < -10) m.x = W + 10;
        if (m.x > W + 10) m.x = -10;
        ctx.globalAlpha = m.a;
        ctx.fillRect(m.x, m.y, m.r, m.r);
      }
      ctx.globalAlpha = 1;
    }

    window.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    }, { passive: true });

    resize();
    seed();
    raf = requestAnimationFrame(frame);

    return { destroy: function () { cancelAnimationFrame(raf); } };
  }

  /* ───────────── 站台控制 ───────────── */

  function createMuseum(config) {
    var root = document.getElementById(config.root || 'museum');
    var stations = config.stations;
    var crafts = config.crafts;
    var byId = {};
    stations.forEach(function (s) { byId[s.id] = s; });

    var placard = root.querySelector('.placard');
    var glyphHold = root.querySelector('.glyph');
    var goldCanvas = root.querySelector('.gold');
    var titleEl = root.querySelector('#p-title');
    var idxEl = root.querySelector('#p-idx');
    var enEl = root.querySelector('#p-en');
    var subEl = root.querySelector('#p-sub');
    var chipsEl = root.querySelector('#p-chips');
    var ctaEl = root.querySelector('#p-cta');
    var plateEl = root.querySelector('.plate');
    var stemsEl = root.querySelector('.stems');
    var stopsEl = root.querySelector('.stops');
    var scenes = root.querySelectorAll('.hall .scene');
    var shelfEl = root.querySelector('#shelf');
    var leaf = root.querySelector('#leaf');
    var leafBody = root.querySelector('#leaf-body');
    var scrim = root.querySelector('#scrim');
    var hall = root.querySelector('.hall');

    function fitHall() {
      if (!hall) return;
      if (window.innerWidth < 700) {
        hall.setAttribute('viewBox', '380 60 760 700');
      } else {
        hall.setAttribute('viewBox', '0 0 1200 800');
      }
      hall.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    }

    var gold = createGold(goldCanvas, { count: config.particles || 3200, spring: config.spring || 0.095 });
    var dust = createDust(root.querySelector('.dust'));

    var current = null;
    var leafIndex = -1;
    var lastFocus = null;

    function stationTab(s) { return s.stem + ' · ' + s.label; }

    function buildNav() {
      var stems = '', stops = '';
      stations.forEach(function (s, i) {
        stems += '<button type="button" data-go="' + s.id + '"><i></i><b>' + s.stem +
          '</b><span>' + s.label + '</span></button>';
        stops += '<button type="button" data-go="' + s.id + '"><i></i><b>' + s.stem +
          '</b><span>' + s.label + '</span></button>';
      });
      stemsEl.innerHTML = stems;
      stopsEl.innerHTML = stops;
    }

    function markNav() {
      var btns = root.querySelectorAll('[data-go]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('on', btns[i].getAttribute('data-go') === current);
      }
    }

    function setScene(id) {
      for (var i = 0; i < scenes.length; i++) {
        scenes[i].classList.toggle('on', scenes[i].getAttribute('data-scene') === id);
      }
    }

    function renderPlacard(s, animate) {
      placard.classList.toggle('is-entry', s.id === 'entry');
      placard.classList.toggle('vertical', !!s.vertical);
      idxEl.textContent = stationTab(s);
      titleEl.textContent = s.title;
      titleEl.classList.toggle('sr', s.id === 'entry');
      enEl.textContent = s.en;
      subEl.textContent = s.sub;
      plateEl.textContent = '图版 ' + s.code + ' / ' + stations.length;

      chipsEl.innerHTML = '';
      (s.chips || []).forEach(function (c) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = c.label;
        b.addEventListener('click', function () { openCraft(c.craft); });
        li.appendChild(b);
        chipsEl.appendChild(li);
      });

      if (s.cta) {
        ctaEl.hidden = false;
        ctaEl.firstChild.nodeValue = s.cta;
      } else {
        ctaEl.hidden = true;
      }

      placard.classList.remove('swap');
      if (animate) {
        void placard.offsetWidth;
        placard.classList.add('swap');
      }
    }

    function go(id, remember) {
      var s = byId[id] || stations[0];
      if (current === s.id) return;
      if (!leaf.hidden) closeLeaf();
      var first = current === null;
      current = s.id;
      root.setAttribute('data-station', s.id);
      root.classList.toggle('is-wall', s.id === 'catalogue');
      setScene(s.scene);
      renderPlacard(s, !first);
      markNav();
      if (s.id === 'catalogue') closeLeaf(true);
      window.requestAnimationFrame(function () {
        gold.set(s.id === 'entry' ? s.title : s.glyph);
      });
      if (remember !== false) {
        try { history.replaceState(null, '', '#' + s.id); } catch (e) {}
      }
    }

    function buildShelf() {
      var html = '';
      crafts.forEach(function (c, i) {
        html += '<button type="button" class="scroll-card" data-craft="' + c.id + '" aria-label="打开 ' + c.word + ' 的展品页">' +
          '<span class="rod"></span>' +
          '<span class="silk"><span class="num">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<span class="tag">馆藏器物</span>' +
          '<span class="word">' + c.word + '</span>' +
          '<span class="rom">' + c.rom + '</span>' +
          '<span class="gloss">' + c.gloss + '</span></span>' +
          '<span class="rod"></span></button>';
      });
      shelfEl.innerHTML = html;
      var cards = shelfEl.querySelectorAll('[data-craft]');
      for (var i = 0; i < cards.length; i++) {
        cards[i].addEventListener('click', function () {
          openCraft(this.getAttribute('data-craft'));
        });
      }
    }

    function craftIndex(id) {
      for (var i = 0; i < crafts.length; i++) if (crafts[i].id === id) return i;
      return -1;
    }

    function openCraft(id) {
      var i = craftIndex(id);
      if (i < 0) return;
      leafIndex = i;
      paintLeaf();
      lastFocus = document.activeElement;
      scrim.hidden = false;
      leaf.hidden = false;
      void leaf.offsetWidth;
      scrim.classList.add('on');
      leaf.classList.add('on');
      var close = leaf.querySelector('.close');
      if (close) close.focus({ preventScroll: true });
    }

    function paintLeaf() {
      var c = crafts[leafIndex];
      var st = byId[c.station] || byId.entry;
      var ticks = '';
      for (var k = 0; k < 5; k++) ticks += '<i class="' + (k < c.alive ? 'fill' : '') + '"></i>';
      var steps = '';
      c.steps.forEach(function (s, j) {
        steps += '<li><b>' + String(j + 1).padStart(2, '0') + '</b><span>' + s + '</span></li>';
      });
      leafBody.innerHTML =
        '<button type="button" class="close" aria-label="关闭展品页">×</button>' +
        '<p class="eyebrow">图录 · ' + st.label + ' / 第 ' + (leafIndex + 1) + ' 件</p>' +
        '<h2>' + c.word + '</h2>' +
        '<p class="rom">' + c.rom + '</p>' +
        '<p class="gloss">' + c.gloss + '</p>' +
        '<hr>' +
        '<p class="note">' + c.note + '</p>' +
        '<ol class="steps">' + steps + '</ol>' +
        '<div class="meter"><span class="meter-label">存续</span><span class="meter-ticks">' + ticks + '</span></div>' +
        '<div class="pager"><button type="button" data-step="-1"' + (leafIndex === 0 ? ' disabled' : '') + '>上一件</button>' +
        '<span>' + (leafIndex + 1) + ' / ' + crafts.length + '</span>' +
        '<button type="button" data-step="1"' + (leafIndex === crafts.length - 1 ? ' disabled' : '') + '>下一件</button></div>';
      leafBody.scrollTop = 0;
      leafBody.querySelector('.close').addEventListener('click', function () { closeLeaf(); });
      var pager = leafBody.querySelectorAll('[data-step]');
      for (var j = 0; j < pager.length; j++) {
        pager[j].addEventListener('click', function () {
          var d = Number(this.getAttribute('data-step'));
          var n = clamp(leafIndex + d, 0, crafts.length - 1);
          if (n !== leafIndex) { leafIndex = n; paintLeaf(); }
        });
      }
    }

    function closeLeaf(instant) {
      if (leaf.hidden) return;
      leaf.classList.remove('on');
      scrim.classList.remove('on');
      if (instant || REDUCED) {
        leaf.hidden = true;
        scrim.hidden = true;
      } else {
        window.setTimeout(function () {
          if (!leaf.classList.contains('on')) { leaf.hidden = true; scrim.hidden = true; }
        }, 520);
      }
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }

    /* 事件 */
    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (t) { go(t.getAttribute('data-go')); return; }
      if (e.target.closest('.cta')) {
        var s = byId[current];
        if (s.ctaCraft) openCraft(s.ctaCraft);
        else if (s.id === 'entry') go('fire');
      }
    });

    scrim.addEventListener('click', function () { closeLeaf(); });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !leaf.hidden) { closeLeaf(); return; }
      if (e.key === 'Tab' && !leaf.hidden) {
        var f = leaf.querySelectorAll('button:not([disabled])');
        if (!f.length) return;
        var first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
        return;
      }
      if (leaf.hidden && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var i = 0;
        for (var k = 0; k < stations.length; k++) if (stations[k].id === current) i = k;
        var n = clamp(i + (e.key === 'ArrowRight' ? 1 : -1), 0, stations.length - 1);
        go(stations[n].id);
      }
    });

    window.addEventListener('hashchange', function () {
      var id = location.hash.replace('#', '');
      if (byId[id]) go(id, false);
    });

    fitHall();
    window.addEventListener('resize', fitHall);
    buildNav();
    buildShelf();
    var start = location.hash.replace('#', '');
    go(byId[start] ? start : stations[0].id, false);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        var s = byId[current];
        if (s) gold.set(s.id === 'entry' ? s.title : s.glyph, true);
      }).catch(function () {});
    }

    return {
      go: go,
      open: openCraft,
      destroy: function () { gold.destroy(); dust.destroy(); }
    };
  }

  window.createMuseum = createMuseum;
}());
