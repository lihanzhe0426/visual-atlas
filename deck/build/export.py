# -*- coding: utf-8 -*-
"""deck 导出：截图 → PNG / PDF / PPTX。

三条命令共用一条代码路径（先渲染成 1920×1080 的 PNG），理由是：
  · PDF 与 PPTX 的版式必须与浏览器里看到的完全一致，多一套渲染就多一套偏差
  · 屏幕截图不依赖 Chrome 对 iframe 分页的处理，后者在不同版本里表现不稳

代价：PDF 与 PPTX 里的文字是位图，不可编辑。要可编辑文字，走 rules/pptx-safe.md 的
约束重写页面，再交给外部转换器；这条路没有实现，不要在文档里假装有。

用法：
    python deck/build/export.py png
    python deck/build/export.py pdf
    python deck/build/export.py pptx
    python deck/build/export.py all
"""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DECK = os.path.join(ROOT, "deck")
OUT = os.path.join(DECK, "build", "out")

SLIDES = [
    "01-cover", "02-claim", "03-flow", "04-compare",
    "05-chart", "06-quote", "07-table", "08-end",
]

W, H = 1920, 1080
PT_W, PT_H = 960, 540          # 画布的物理尺寸，13.333in × 7.5in
PX_W, PX_H = 1280, 720         # 同尺寸在 CSS 像素下的值（1pt = 4/3 px @96dpi）
# 视口必须是 1280×720，再用 device-scale-factor=2 放大采样，
# 否则 1280px 宽的页面会缩在 1920px 视口的左上角，导出的图右侧留白

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    os.path.expanduser(r"~\AppData\Local\Google\Chrome\Application\chrome.exe"),
]


def find_chrome():
    for p in CHROME_CANDIDATES:
        if os.path.exists(p):
            return p
    found = shutil.which("chrome") or shutil.which("google-chrome")
    if found:
        return found
    raise SystemExit("未找到 Chrome，导出中止")


def file_url(path):
    from urllib.parse import quote
    return "file:///" + quote(path.replace("\\", "/"), safe="/:")


def export_png(theme="academic-light", scale=2):
    chrome = find_chrome()
    os.makedirs(OUT, exist_ok=True)
    tmp_profile = tempfile.mkdtemp(prefix="va-chrome-")
    made = []
    try:
        for name in SLIDES:
            src = os.path.join(DECK, "slides", name + ".html")
            dst = os.path.join(OUT, name + ".png")
            url = file_url(src) + "?theme=" + theme
            cmd = [
                chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                "--force-device-scale-factor=%d" % scale,
                "--user-data-dir=" + tmp_profile,
                "--window-size=%d,%d" % (PX_W, PX_H),
                "--screenshot=" + dst, url,
            ]
            subprocess.run(cmd, capture_output=True, timeout=90)
            if not os.path.exists(dst) or os.path.getsize(dst) < 10000:
                raise SystemExit("截图失败：%s" % name)
            made.append(dst)
            print("  png  %-12s %7d B" % (name, os.path.getsize(dst)))
    finally:
        shutil.rmtree(tmp_profile, ignore_errors=True)
    return made


def export_pdf():
    from PIL import Image
    pngs = [os.path.join(OUT, n + ".png") for n in SLIDES]
    missing = [p for p in pngs if not os.path.exists(p)]
    if missing:
        raise SystemExit("缺少 PNG，先跑 png 子命令")
    dst = os.path.join(OUT, "deck.pdf")
    pages = [Image.open(p).convert("RGB") for p in pngs]
    # Pillow 用 dpi 把像素换算成 pt：page_pt = px / dpi * 72。
    # 要让页面正好 960pt 宽，dpi 必须由实际像素宽反算，不能写死。
    dpi = pages[0].width * 72.0 / PT_W
    pages[0].save(dst, "PDF", resolution=dpi, save_all=True, append_images=pages[1:])
    print("  pdf  %s  %d 页  %d B  (%.0f dpi)" % (dst, len(pages), os.path.getsize(dst), dpi))
    return dst


def export_pptx():
    from pptx import Presentation
    from pptx.util import Inches
    pngs = [os.path.join(OUT, n + ".png") for n in SLIDES]
    missing = [p for p in pngs if not os.path.exists(p)]
    if missing:
        raise SystemExit("缺少 PNG，先跑 png 子命令")

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    for p in pngs:
        slide = prs.slides.add_slide(blank)
        slide.shapes.add_picture(p, 0, 0, width=prs.slide_width, height=prs.slide_height)
    dst = os.path.join(OUT, "deck.pptx")
    prs.save(dst)
    print("  pptx %s  %d 页  %d B" % (dst, len(prs.slides._sldIdLst), os.path.getsize(dst)))
    return dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("target", choices=["png", "pdf", "pptx", "pptx-editable", "all"])
    ap.add_argument("--theme", default="academic-light",
                    choices=["academic-light", "editorial-dark", "ink-navy"])
    args = ap.parse_args()

    print("主题：%s" % args.theme)
    if args.target in ("png", "all"):
        export_png(args.theme)
    if args.target in ("pdf", "all"):
        export_pdf()
    if args.target in ("pptx", "all"):
        export_pptx()
    if args.target == "pptx-editable":
        # 与上面的整页贴图不是同一件事：这条路的文字可编辑，版式按实测坐标冻结。
        # 两条并存，按场合选，不合并。
        import subprocess
        here = os.path.dirname(os.path.abspath(__file__))
        py = sys.executable
        subprocess.run([py, os.path.join(here, "measure.py"), "--theme", args.theme], check=True)
        subprocess.run([py, os.path.join(here, "build_pptx.py"), "--theme", args.theme], check=True)
        subprocess.run([py, os.path.join(here, "verify_pptx.py")], check=True)


if __name__ == "__main__":
    sys.exit(main())
