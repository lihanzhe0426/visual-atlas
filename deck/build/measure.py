"""measure.py — 把幻灯片量成 JSON。

做法：给每页复制一份，注入 <base href>（保住相对路径）与内联 probe.js，
然后 chrome --dump-dom 把 <pre id="m"> 里的 base64 抓回来。

不用 iframe：file:// 的文档源是 opaque，父页读子文档会被浏览器拦。
不注入 query 参数：副本里直接把主题 link 的 href 改成目标主题。
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SLIDES = os.path.join(ROOT, "deck", "slides")
BUILD = os.path.join(ROOT, "deck", "build")
OUT = os.path.join(BUILD, "out", "measure")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

PT = 0.75  # 1 CSS px = 0.75 pt（960pt 画布 = 1280px 视口）


def slides():
    names = sorted(n for n in os.listdir(SLIDES) if n.endswith(".html"))
    return names


def build_copy(name, theme, tmpdir):
    with open(os.path.join(SLIDES, name), encoding="utf-8") as f:
        html = f.read()
    with open(os.path.join(BUILD, "probe.js"), encoding="utf-8") as f:
        probe = f.read()

    html = re.sub(
        r'href="\.\./\.\./tokens/theme-[a-z-]+\.css"',
        'href="../../tokens/theme-%s.css"' % theme,
        html,
    )
    base = '<base href="%s/">' % ("file:///" + SLIDES.replace("\\", "/"))
    html = html.replace("<head>", "<head>\n" + base, 1)
    html = html.replace("</body>", "<script>%s</script>\n</body>" % probe, 1)

    dst = os.path.join(tmpdir, name.replace(".html", ".measure.html"))
    with open(dst, "w", encoding="utf-8", newline="") as f:
        f.write(html)
    return dst


def dump(path):
    cmd = [
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--window-size=1280,720", "--virtual-time-budget=5000",
        "--run-all-compositor-stages-before-draw",
        "--user-data-dir=" + os.path.join(tempfile.gettempdir(), "va-measure-chrome"),
        "--dump-dom", "file:///" + path.replace("\\", "/"),
    ]
    r = subprocess.run(cmd, capture_output=True, timeout=180)
    return r.stdout.decode("utf-8", "replace")


def parse(dom):
    m = re.search(r'<pre id="m"[^>]*>([^<]*)</pre>', dom)
    if not m:
        return None, "未找到 <pre id=\"m\">（脚本可能没跑完）"
    raw = m.group(1).strip()
    if raw.startswith("ERR "):
        return None, raw
    try:
        data = json.loads(base64.b64decode(raw).decode("utf-8"))
    except Exception as e:  # noqa: BLE001
        return None, "base64 解码失败：%s" % e
    return data, None


def calibrate(data, name):
    """坐标标定：不到这个数就说明视口、缩放或换算错了，后面全是错的。"""
    problems = []
    cv = data.get("canvas", {})
    if abs(cv.get("w", 0) - 1280) > 1 or abs(cv.get("h", 0) - 720) > 1:
        problems.append("画布 %sx%s，应为 1280x720" % (cv.get("w"), cv.get("h")))
    kick = [t for t in data["texts"] if "slide__kicker" in t["cls"]]
    if kick:
        left = kick[0]["rect"]["x"] * PT
        if abs(left - 46.0) > 1.0:
            problems.append(".slide__kicker 左边 %.1fpt，应为 46.0pt" % left)
    return problems


def measure(name, theme, keep=False):
    tmpdir = tempfile.mkdtemp(prefix="va-m-")
    try:
        path = build_copy(name, theme, tmpdir)
        dom = dump(path)
        data, err = parse(dom)
        if err:
            return None, [err]
        probs = calibrate(data, name)
        if probs:
            return None, probs
        data["source"] = name
        data["theme"] = theme
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, name.replace(".html", ".json")), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
        return data, []
    finally:
        if not keep:
            import shutil
            shutil.rmtree(tmpdir, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--theme", default="academic-light")
    ap.add_argument("--only", help="只量某一页，例如 02-claim.html")
    ap.add_argument("--keep", action="store_true")
    args = ap.parse_args()

    targets = [args.only] if args.only else slides()
    bad = 0
    for name in targets:
        data, errs = measure(name, args.theme, args.keep)
        if errs:
            bad += 1
            print("FAIL  %-18s %s" % (name, "; ".join(errs)))
            continue
        print(
            "ok    %-18s 文本 %2d  块 %d  表 %d  图 %d"
            % (name, len(data["texts"]), len(data["rects"]), len(data["tables"]), len(data["images"]))
        )
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
