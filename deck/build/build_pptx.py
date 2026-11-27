"""build_pptx.py — 用 measure 的几何生成可编辑 PPTX。

文字是可编辑的文本框（run 级字号、字距、颜色），表格是原生表格，
图表裁自同主题截图。产出的每一步都写进 manifest，供 verify_pptx.py 逐形状核对。
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Pt
from lxml import etree

import pptx_map as M

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUILD = os.path.join(ROOT, "deck", "build")
MEASURE_DIR = os.path.join(BUILD, "out", "measure")
SHOT_DIR = os.path.join(BUILD, "out", "pptx-shots")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

CANVAS_PX = 1280.0


# ---------- 截图（图表与表格区域要裁自这里） ----------

def shoot(name, theme):
    os.makedirs(SHOT_DIR, exist_ok=True)
    dst = os.path.join(SHOT_DIR, name.replace(".html", ".png"))
    url = "file:///" + os.path.join(ROOT, "deck", "slides", name).replace("\\", "/") + "?theme=" + theme
    cmd = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
           "--window-size=1280,720", "--force-device-scale-factor=2",
           "--user-data-dir=" + os.path.join(os.environ.get("TEMP", "."), "va-pptx-chrome"),
           "--screenshot=" + dst, url]
    subprocess.run(cmd, capture_output=True, timeout=180)
    return dst if os.path.exists(dst) else None


# ---------- 形状 ----------

def add_textbox(slide, item, name):
    r = item["rect"]
    lh_px = item["style"]["lh"] or item["style"]["fs"] * 1.4
    single_line = r["h"] <= lh_px * 1.35
    # 单行块禁止换行：文本框按墨迹宽度给，PowerPoint 字距略宽就会多断一次，
    # 眉标被切成「核心判 / 断」就是这么来的。
    if single_line:
        w = r["w"] + 4
    else:
        # 多行块给 3% 余量，缓解 CJK 避头尾差异导致句号单独成行。
        w = min(r["w"] * 1.03 + 2, 960 - M.pt(r["x"]) - 4)
    box = slide.shapes.add_textbox(Pt(M.pt(r["x"])), Pt(M.pt(r["y"])),
                                   Pt(M.pt(max(w, 12))), Pt(M.pt(max(r["h"], 12))))
    box.name = name
    tf = box.text_frame
    tf.word_wrap = not single_line
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.TOP

    runs = item.get("runs") or [{"text": item.get("text", ""), "style": item["style"]}]
    paras, cur = [], []
    for rn in runs:
        if rn.get("br"):
            paras.append(cur)
            cur = []
        else:
            cur.append(rn)
    paras.append(cur)

    manifest_runs = 0
    run_sizes = []
    first = True
    for group in paras:
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.alignment = getattr(PP_ALIGN, M.align(item["style"].get("align")))
        p.space_before = Pt(0)
        p.space_after = Pt(0)
        mode, val = M.line_spacing(item["style"]["fs"], item["style"]["lh"])
        if mode == "pts":
            p.line_spacing = Pt(val)
        else:
            p.line_spacing = val
        for rn in group:
            st = rn.get("style") or item["style"]
            run = p.add_run()
            run.text = rn["text"]
            f = run.font
            f.size = Pt(M.pt(st["fs"]))
            f.bold = M.bold(st["weight"])
            f.italic = bool(st["italic"])
            f.name = M.latin_font(st["family"])
            f.color.rgb = RGBColor(*M.hex_to_rgb(item["color"]))
            rPr = run._r.get_or_add_rPr()
            rPr.set("spc", str(M.letter_spacing_centipoints(st["ls"])))
            if (st.get("transform") or "").lower() == "uppercase":
                rPr.set("cap", "all")
            ea = etree.SubElement(rPr, qn("a:ea"))
            ea.set("typeface", M.ea_font(st["family"]))
            manifest_runs += 1
            run_sizes.append(round(M.pt(st["fs"]), 3))
    return {"name": name, "rect": r, "runs": manifest_runs, "run_sizes": run_sizes,
            "chars": len(item.get("text", "")), "fs": item["style"]["fs"]}


def add_rect(slide, item, name):
    r = item["rect"]
    shp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Pt(M.pt(r["x"])), Pt(M.pt(r["y"])),
                                 Pt(M.pt(max(r["w"], 0.75))), Pt(M.pt(max(r["h"], 0.75))))
    shp.name = name
    shp.fill.solid()
    shp.fill.fore_color.rgb = RGBColor(*M.hex_to_rgb(item["fill"]))
    shp.line.fill.background()
    shp.shadow.inherit = False
    shp.text_frame.text = ""
    return {"name": name, "rect": r, "fill": item["fill"]}


def add_picture(slide, item, name, shot_path):
    r = item["rect"]
    img = Image.open(shot_path)
    scale = img.width / CANVAS_PX
    box = (int(r["x"] * scale), int(r["y"] * scale),
           int((r["x"] + r["w"]) * scale), int((r["y"] + r["h"]) * scale))
    crop = img.crop(box)
    tmp = os.path.join(SHOT_DIR, name + ".png")
    crop.save(tmp)
    pic = slide.shapes.add_picture(tmp, Pt(M.pt(r["x"])), Pt(M.pt(r["y"])),
                                   Pt(M.pt(r["w"])), Pt(M.pt(r["h"])))
    pic.name = name
    return {"name": name, "rect": r, "px": list(crop.size)}


def _cell_border(cell, color, width_pt, sides=("B",)):
    tcPr = cell._tc.get_or_add_tcPr()
    for side in ("L", "R", "T", "B"):
        for old in tcPr.findall(qn("a:ln" + side)):
            tcPr.remove(old)
    for side in ("L", "R", "T", "B"):
        ln = etree.Element(qn("a:ln" + side))
        if side in sides:
            ln.set("w", str(int(width_pt * 12700)))
            ln.set("cap", "flat")
            ln.set("cmpd", "sng")
            ln.set("algn", "ctr")
            fill = etree.SubElement(ln, qn("a:solidFill"))
            clr = etree.SubElement(fill, qn("a:srgbClr"))
            clr.set("val", color)
            dash = etree.SubElement(ln, qn("a:prstDash"))
            dash.set("val", "solid")
        else:
            etree.SubElement(ln, qn("a:noFill"))
        tcPr.insert(0, ln)


def add_table(slide, item, name):
    rows = item["rows"]
    nrow = len(rows)
    ncol = max(len(r["cells"]) for r in rows)
    r0 = item["rect"]
    shape = slide.shapes.add_table(nrow, ncol, Pt(M.pt(r0["x"])), Pt(M.pt(r0["y"])),
                                   Pt(M.pt(r0["w"])), Pt(M.pt(r0["h"])))
    shape.name = name
    tbl = shape.table
    tbl.first_row = False
    tbl.horz_banding = False

    for i, row in enumerate(rows):
        tbl.rows[i].height = Pt(M.pt(row["rect"]["h"]))
        for j, cell in enumerate(row["cells"]):
            if j < len(rows[0]["cells"]):
                tbl.columns[j].width = Pt(M.pt(rows[0]["cells"][j]["rect"]["w"]))
            c = tbl.cell(i, j)
            c.margin_left = Pt(0)
            c.margin_right = Pt(6)
            c.margin_top = Pt(4)
            c.margin_bottom = Pt(0)
            c.vertical_anchor = MSO_ANCHOR.TOP
            c.fill.background()
            tf = c.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.alignment = getattr(PP_ALIGN, M.align(cell.get("align")))
            run = p.add_run()
            run.text = cell["text"]
            st = cell["style"]
            run.font.size = Pt(M.pt(st["fs"]))
            run.font.bold = bool(cell.get("head")) or M.bold(st["weight"])
            run.font.name = M.latin_font(st["family"])
            run.font.color.rgb = RGBColor(*M.hex_to_rgb(cell["color"]))
            rPr = run._r.get_or_add_rPr()
            rPr.set("spc", str(M.letter_spacing_centipoints(st["ls"])))
            etree.SubElement(rPr, qn("a:ea")).set("typeface", M.ea_font(st["family"]))
            _cell_border(c, "e3e3e4", 0.75, sides=("B",))
    return {"name": name, "rect": r0, "rows": nrow, "cols": ncol,
            "cells": sum(len(r["cells"]) for r in rows)}


# ---------- 主流程 ----------

def build(theme, out_path):
    prs = Presentation()
    prs.slide_width = Pt(960)
    prs.slide_height = Pt(540)
    blank = prs.slide_layouts[6]

    names = sorted(n for n in os.listdir(MEASURE_DIR) if n.endswith(".json"))
    if not names:
        raise SystemExit("没有测量结果，先跑 deck/build/measure.py")

    manifest = {"theme": theme, "slides": [], "totals": {}}
    totals = {"text": 0, "rect": 0, "border": 0, "table": 0, "image": 0, "chars": 0, "runs": 0}

    for fname in names:
        with open(os.path.join(MEASURE_DIR, fname), encoding="utf-8") as f:
            data = json.load(f)
        page = fname.replace(".json", "")
        num = page.split("-")[0]
        slide = prs.slides.add_slide(blank)
        entry = {"page": page, "shapes": []}
        shot = None

        for i, rc in enumerate(data["rects"]):
            if rc["tag"] == "BORDER":
                nm = "b%s-%02d" % (num, i + 1)
                entry["shapes"].append(add_rect(slide, rc, nm))
                totals["border"] += 1
            else:
                nm = "r%s-%02d" % (num, i + 1)
                entry["shapes"].append(add_rect(slide, rc, nm))
                totals["rect"] += 1

        for i, tb in enumerate(data["tables"]):
            nm = "tb%s-%02d" % (num, i + 1)
            entry["shapes"].append(add_table(slide, tb, nm))
            totals["table"] += 1

        for i, im in enumerate(data["images"]):
            shot = shot or shoot(data["source"], theme)
            nm = "im%s-%02d" % (num, i + 1)
            if shot:
                entry["shapes"].append(add_picture(slide, im, nm, shot))
                totals["image"] += 1

        for i, tx in enumerate(data["texts"]):
            nm = "t%s-%02d" % (num, i + 1)
            m = add_textbox(slide, tx, nm)
            entry["shapes"].append(m)
            totals["text"] += 1
            totals["chars"] += m["chars"]
            totals["runs"] += m["runs"]

        manifest["slides"].append(entry)

    manifest["totals"] = totals
    prs.save(out_path)
    with open(os.path.join(BUILD, "out", "deck.manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    return manifest


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--theme", default="academic-light")
    ap.add_argument("--out", default=os.path.join(BUILD, "out", "deck-editable.pptx"))
    args = ap.parse_args()

    m = build(args.theme, args.out)
    t = m["totals"]
    print("已写 %s" % args.out)
    print("文本 %d  色块 %d  线 %d  表 %d  图 %d   字符 %d  run %d"
          % (t["text"], t["rect"], t["border"], t["table"], t["image"], t["chars"], t["runs"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
