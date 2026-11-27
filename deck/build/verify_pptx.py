"""verify_pptx.py — 对 manifest 逐形状断言，不通过就非零退出。

不信任 python-pptx 的自述：除了读形状属性，还解压 pptx 检查 media 数量与 XML 里的字面文本，
两条路互为独立证据。
"""
from __future__ import annotations

import json
import os
import sys
import zipfile

from pptx import Presentation
from pptx.util import Emu

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUILD = os.path.join(ROOT, "deck", "build")
PPTX = os.path.join(BUILD, "out", "deck-editable.pptx")
MANIFEST = os.path.join(BUILD, "out", "deck.manifest.json")

EMU_PT = 12700
TARGET_W, TARGET_H = 960, 540
TOL_PT = 0.5


def pt(v):
    return v / EMU_PT


def main():
    if not os.path.exists(PPTX):
        print("未找到 %s" % PPTX)
        return 2
    with open(MANIFEST, encoding="utf-8") as f:
        man = json.load(f)

    prs = Presentation(PPTX)
    errs = []

    if prs.slide_width != TARGET_W * EMU_PT or prs.slide_height != TARGET_H * EMU_PT:
        errs.append("页面尺寸 %d×%d EMU，应为 %d×%d"
                    % (prs.slide_width, prs.slide_height, TARGET_W * EMU_PT, TARGET_H * EMU_PT))
    if len(prs.slides) != len(man["slides"]):
        errs.append("页数 %d，manifest 记 %d" % (len(prs.slides), len(man["slides"])))

    total_text = total_chars = 0
    for slide, page in zip(prs.slides, man["slides"]):
        shapes = {s.name: s for s in slide.shapes}
        expect = [s for s in page["shapes"]
                  if s["name"].startswith("t") and not s["name"].startswith("tb")]
        for want in expect:
            name = want["name"]
            if name not in shapes:
                errs.append("%s 缺文本框 %s" % (page["page"], name))
                continue
            shp = shapes[name]
            if not shp.has_text_frame:
                errs.append("%s 的 %s 没有文本框" % (page["page"], name))
                continue
            runs = [r for p in shp.text_frame.paragraphs for r in p.runs]
            if len(runs) != want["runs"]:
                errs.append("%s 的 %s run 数 %d，应为 %d"
                            % (page["page"], name, len(runs), want["runs"]))
            sizes = want.get("run_sizes") or [want["fs"] * 0.75] * len(runs)
            for r, want_pt in zip(runs, sizes):
                if r.font.size is None:
                    errs.append("%s 的 %s 有 run 缺字号" % (page["page"], name))
                else:
                    got = pt(r.font.size)
                    if abs(got - want_pt) > TOL_PT:
                        errs.append("%s 的 %s 字号 %.2fpt，应为 %.2fpt"
                                    % (page["page"], name, got, want_pt))
            l, t = pt(shp.left), pt(shp.top)
            r_, b = l + pt(shp.width), t + pt(shp.height)
            if l < -TOL_PT or t < -TOL_PT or r_ > TARGET_W + TOL_PT or b > TARGET_H + TOL_PT:
                errs.append("%s 的 %s 越出画布 (%.1f,%.1f)-(%.1f,%.1f)"
                            % (page["page"], name, l, t, r_, b))
            total_text += 1
            total_chars += len("".join(r.text for r in runs))

    # 独立证据：解压看媒体文件与 XML 字面量
    with zipfile.ZipFile(PPTX) as z:
        media = [n for n in z.namelist() if n.startswith("ppt/media/")]
        if len(media) != 1:
            errs.append("ppt/media 里 %d 个文件，应只有图表那一张" % len(media))
        xml_all = "".join(z.read(n).decode("utf-8")
                          for n in z.namelist() if n.startswith("ppt/slides/slide"))
        if "扩张本身不是问题" not in xml_all:
            errs.append("幻灯片 XML 里找不到标题原文，文字可能不是文本而是图形")
        t_nodes = sum(z.read(n).decode("utf-8").count("<a:t>")
                      for n in z.namelist() if n.startswith("ppt/slides/slide"))
        if t_nodes < 60:
            errs.append("<a:t> 节点只有 %d 个，文字没有真正落到 XML" % t_nodes)

    if total_chars < 800:
        errs.append("可编辑字符只有 %d，少于 800" % total_chars)

    print("页数 %d  文本框 %d  可编辑字符 %d  media %d"
          % (len(prs.slides), total_text, total_chars, len(media) if 'media' in dir() else -1))
    if errs:
        print("\n%d 个问题：" % len(errs))
        for e in errs[:25]:
            print("  - " + e)
        return 1
    print("结构断言全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
