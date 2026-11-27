/* probe.js — 在页面副本里测量每个文本块与可见元素的几何，结果写进 <pre id="m"> 的 base64。
 *
 * 为什么不量 iframe：file:// 文档的源是 opaque，父页读 contentDocument 会抛 SecurityError。
 * 这里直接量页面自己，坐标相对视口左上角，也就是画布左上角。
 *
 * 为什么输出 base64：Windows 下 Chrome 的 stdout 按 cp936 解码会崩，纯 ASCII 才稳。
 */
(function () {
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, HEAD: 1, META: 1, LINK: 1, TITLE: 1 };
  var INLINE = { SPAN: 1, STRONG: 1, EM: 1, B: 1, I: 1, SUP: 1, SUB: 1, BR: 1, SMALL: 1, U: 1 };

  function px(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }

  function rgb(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || "");
    if (!m) return { rgb: [0, 0, 0], a: 1 };
    var p = m[1].split(",").map(function (s) { return parseFloat(s); });
    return { rgb: [p[0] | 0, p[1] | 0, p[2] | 0], a: p.length > 3 ? p[3] : 1 };
  }

  function bgOf(el) {
    var cur = el;
    while (cur && cur !== document.documentElement) {
      var c = rgb(getComputedStyle(cur).backgroundColor);
      if (c.a > 0.5) return c.rgb;
      cur = cur.parentElement;
    }
    var b = rgb(getComputedStyle(document.body).backgroundColor);
    return b.a > 0.5 ? b.rgb : [255, 255, 255];
  }

  function flatten(c, base) {
    var o = rgb(c);
    if (o.a >= 0.999) return o.rgb;
    return o.rgb.map(function (v, i) { return Math.round(v * o.a + base[i] * (1 - o.a)); });
  }

  function hex(c) {
    return c.map(function (v) { return ("0" + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join("");
  }

  var OX = 0, OY = 0;  // 画布原点：body.slide 的左上角。坐标一律相对它，与窗口装饰无关。
  function box(r) { return { x: +(r.left - OX).toFixed(2), y: +(r.top - OY).toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; }

  function isBlock(el) {
    var kids = el.children, i;
    for (i = 0; i < kids.length; i++) if (!INLINE[kids[i].tagName]) return false;
    return true;
  }

  function styleOf(el) {
    var s = getComputedStyle(el);
    var fs = px(s.fontSize), lh = px(s.lineHeight) || fs * 1.4;
    return {
      fs: fs,
      lh: lh,
      family: s.fontFamily,
      weight: parseInt(s.fontWeight, 10) || 400,
      italic: s.fontStyle === "italic" || s.fontStyle === "oblique",
      ls: s.letterSpacing === "normal" ? 0 : px(s.letterSpacing),
      transform: s.textTransform,
      align: s.textAlign,
      decoration: s.textDecorationLine || "none"
    };
  }

  function runsOf(el, base) {
    var out = [];
    (function walk(node, style) {
      for (var i = 0; i < node.childNodes.length; i++) {
        var ch = node.childNodes[i];
        if (ch.nodeType === 3) {
          var t = ch.nodeValue;
          if (t && t.trim()) out.push({ text: t.replace(/\s+/g, " "), style: style });
        } else if (ch.nodeType === 1) {
          if (ch.tagName === "BR") { out.push({ br: true }); continue; }
          walk(ch, styleOf(ch));
        }
      }
    })(el, styleOf(el));
    return out;
  }

  function textBox(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    var rects = r.getClientRects(), i;
    if (!rects.length) return null;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < rects.length; i++) {
      var q = rects[i];
      if (q.width < 1 && q.height < 1) continue;
      x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top);
      x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom);
    }
    if (x1 < x0) return null;
    return box({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 });
  }

  var texts = [], rects = [], tables = [], images = [];
  var W = 960, H = 540;

  function collect(el) {
    if (SKIP[el.tagName]) return;
    var s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return;

    if (el.tagName === "TABLE") { tables.push(tableOf(el)); return; }
    if (el.tagName === "svg" || el.tagName === "IMG") { images.push(mediaOf(el)); return; }

    var r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      var bg = rgb(s.backgroundColor);
      if (bg.a > 0.15 && el.tagName !== "HTML" && el.tagName !== "BODY") {
        rects.push({ rect: box(r), fill: hex(flatten(s.backgroundColor, bgOf(el.parentElement || el))), tag: el.tagName, cls: el.className || "" });
      }
      ["Top", "Right", "Bottom", "Left"].forEach(function (side) {
        var w = px(s["border" + side + "Width"]);
        if (w > 0 && s["border" + side + "Style"] !== "none") {
          var col = hex(flatten(s["border" + side + "Color"], bgOf(el)));
          var b = { x: r.left, y: r.top, w: r.width, h: r.height };
          if (side === "Top") b = { x: r.left, y: r.top, w: r.width, h: w };
          if (side === "Bottom") b = { x: r.left, y: r.bottom - w, w: r.width, h: w };
          if (side === "Left") b = { x: r.left, y: r.top, w: w, h: r.height };
          if (side === "Right") b = { x: r.right - w, y: r.top, w: w, h: r.height };
          rects.push({ rect: box({ left: b.x, top: b.y, width: b.w, height: b.h }), fill: col, tag: "BORDER", cls: side });
        }
      });
    }

    var hasOwnText = false, i;
    for (i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && n.nodeValue.trim()) { hasOwnText = true; break; }
    }
    if (hasOwnText && isBlock(el)) {
      var tb = textBox(el);
      if (tb) {
        var base = bgOf(el);
        texts.push({
          tag: el.tagName, cls: String(el.className || ""),
          rect: tb,
          style: styleOf(el),
          color: hex(flatten(s.color, base)),
          runs: runsOf(el, base),
          text: (el.textContent || "").replace(/\s+/g, " ").trim()
        });
        return;
      }
    }
    for (i = 0; i < el.children.length; i++) collect(el.children[i]);
  }

  function mediaOf(el) {
    var r = el.getBoundingClientRect();
    return { tag: el.tagName, rect: box(r), cls: String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || "") };
  }

  function tableOf(el) {
    var rows = [], trs = el.querySelectorAll("tr");
    for (var i = 0; i < trs.length; i++) {
      var cells = [], tds = trs[i].children;
      for (var j = 0; j < tds.length; j++) {
        var td = tds[j], rr = td.getBoundingClientRect(), st = styleOf(td);
        cells.push({
          text: (td.textContent || "").replace(/\s+/g, " ").trim(),
          rect: box(rr), style: st,
          color: hex(flatten(getComputedStyle(td).color, bgOf(td))),
          head: tds[j].tagName === "TH",
          align: getComputedStyle(td).textAlign
        });
      }
      rows.push({ rect: box(trs[i].getBoundingClientRect()), cells: cells });
    }
    return { rect: box(el.getBoundingClientRect()), rows: rows };
  }

  function emit() {
    var br = document.body.getBoundingClientRect();
    var data = { viewport: { w: innerWidth, h: innerHeight }, canvas: { w: +br.width.toFixed(2), h: +br.height.toFixed(2) }, texts: texts, rects: rects, tables: tables, images: images };
    var pre = document.createElement("pre");
    pre.id = "m";
    pre.textContent = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    pre.style.display = "none";
    document.body.appendChild(pre);
  }

  function run() {
    var br = document.body.getBoundingClientRect();
    OX = br.left; OY = br.top;
    try { collect(document.body); } catch (e) {
      var err = document.createElement("pre");
      err.id = "m";
      err.textContent = "ERR " + e.message;
      document.body.appendChild(err);
      return;
    }
    emit();
  }

  if (document.readyState === "complete") run();
  else addEventListener("load", function () { setTimeout(run, 50); });
})();
