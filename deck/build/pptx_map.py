"""pptx_map.py — CSS 计算值到 PPTX 值的换算，纯函数，无 IO。

单独成文件是为了能单测：这里的每条规则都可以拿一对输入输出验证，
不需要启动 PowerPoint，也不需要渲染页面。
"""
from __future__ import annotations

PX_TO_PT = 0.75  # 96 dpi 下 1px = 0.75pt

CJK_HINTS = ("Songti", "SimSun", "SimHei", "Microsoft YaHei", "Noto Serif CJK",
             "Noto Sans CJK", "STSong", "PingFang", "KaiTi", "FangSong", "Source Han")

ALIGN = {
    "left": "LEFT", "start": "LEFT", "right": "RIGHT", "end": "RIGHT",
    "center": "CENTER", "justify": "JUSTIFY",
}


def pt(px_value):
    """像素转磅。"""
    return float(px_value) * PX_TO_PT


def families(font_family):
    """把 CSS 的字体栈拆成有序族名列表，去掉引号与泛型族。"""
    out = []
    for part in (font_family or "").split(","):
        name = part.strip().strip('"').strip("'")
        if not name or name in ("serif", "sans-serif", "monospace", "system-ui", "ui-serif"):
            continue
        out.append(name)
    return out


def latin_font(font_family, fallback="Times New Roman"):
    fams = families(font_family)
    return fams[0] if fams else fallback


def ea_font(font_family, fallback="SimSun"):
    """中文实际命中的族。

    python-pptx 的 font.name 只写 a:latin，中文字符会掉到主题的 ea 字体（默认 DengXian），
    看上去就是「字体变了」。所以必须单独给出 a:ea 的取值。
    """
    for name in families(font_family):
        if any(h.lower() in name.lower() for h in CJK_HINTS):
            return name
    fams = families(font_family)
    return fams[1] if len(fams) > 1 else fallback


def bold(weight):
    w = int(weight or 400)
    return w >= 600


def letter_spacing_centipoints(px_value):
    """letter-spacing: DrawingML 的 a:rPr/@spc，单位 1/100 pt，可为负。"""
    return int(round(pt(px_value) * 100))


def line_spacing(font_size_px, line_height_px):
    """行距换算。返回 ("pts", 值) 或 ("pct", 比率)。

    line-height 与字号之比 >= 1.15 时用精确磅值，排版更接近浏览器；
    低于 1.15（大标题、figure 数字）必须用百分比，否则 PowerPoint 会按
    「行高不得小于字号」把 96pt 的数字顶出文本框。
    """
    fs = float(font_size_px or 0)
    lh = float(line_height_px or 0)
    if fs <= 0 or lh <= 0:
        return ("pct", 1.0)
    ratio = lh / fs
    if ratio >= 1.15:
        return ("pts", pt(lh))
    return ("pct", ratio)


def align(text_align):
    return ALIGN.get((text_align or "left").lower(), "LEFT")


def hex_to_rgb(value):
    v = (value or "000000").lstrip("#")
    return tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))


def clean_text(text):
    """去掉多余空白，保留中文之间的空格不动。"""
    return " ".join((text or "").split())
