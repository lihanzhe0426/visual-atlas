# -*- coding: utf-8 -*-
"""条目结构校验。

查什么：
  1. 六件套是否齐全
  2. meta.json 是否能解析、必填字段是否在、枚举值是否合法、技法标签是否在词表内
  3. 深度条目的下限：params ≥ 5、pitfalls ≥ 4、variants ≥ 2
  4. demo 是否零外链
  5. 文案：无 emoji、无黑名单词

用法：
    python scripts/verify_assets.py
    python scripts/verify_assets.py --only 06-specimen-shell
    python scripts/verify_assets.py --json
"""

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENTRIES = os.path.join(ROOT, "entries")

REQUIRED_FILES = ["README.md", "meta.json", "PROVENANCE.md", "demo/index.html", "src", "preview"]

KINDS = {"effect", "layout", "component", "tokens", "pipeline", "doc"}
DEPTHS = {"deep", "baseline"}
INTEGRATIONS = {"copy-paste", "npm", "needs-rewrite", "concept-only"}
VERDICTS = {"safe", "screenshot", "html_only", "n-a"}
TIERS = {"light", "medium", "heavy"}

TECHNIQUES = {
    "scroll-pin", "scroll-timeline", "camera-follow", "stagger", "typewriter", "state-machine",
    "css-has", "css-counter", "css-property", "preserve-3d", "color-mix", "container-query",
    "mask-image", "clip-path", "blend-mode", "fe-turbulence", "fe-displacement", "writing-mode",
    "svg-path-draw", "svg-filter", "dft-outline", "glyph-atlas", "wave-equation",
    "gpu-fluid", "gray-scott", "sdf-raymarch", "verlet-cloth", "xpbd", "particle-system",
    "strange-attractor", "atmosphere-scattering", "procedural-geometry", "merged-geometry",
    "shader-injection", "instanced-mesh", "tone-mapping",
    "post-process", "bloom", "chromatic-aberration", "halftone", "vignette", "film-grain",
    "hud-overlay", "compass", "reticle", "panel-system", "type-scale", "safe-area",
    "degraded-fallback", "intersection-observer", "quality-tiers", "print-pagination",
}

MEDIUMS = {"svg", "css", "canvas2d", "webgl2", "webgpu", "gsap3", "threejs", "dom", "no-dependency"}

BLACKLIST = [
    "赋能", "助力", "一站式", "闭环", "抓手", "深度融合", "全链路", "生态位",
]

# 只放行命名空间 URI，不产生请求
NS_ALLOW = ("http://www.w3.org", "https://www.w3.org")

EMOJI = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F000-\U0001F2FF\u2190-\u21FF\u2B00-\u2BFF]"
)


def check_entry(path, name):
    errs = []
    for f in REQUIRED_FILES:
        if not os.path.exists(os.path.join(path, f)):
            errs.append("缺 %s" % f)

    meta_path = os.path.join(path, "meta.json")
    if not os.path.exists(meta_path):
        return errs
    try:
        with open(meta_path, encoding="utf-8") as fh:
            meta = json.load(fh)
    except Exception as e:
        return errs + ["meta.json 解析失败：%s" % e]

    for key in ["schema_version", "id", "title", "one_liner", "kind", "depth",
                "tags", "when_to_use", "when_not_to_use", "runtime", "perf",
                "source", "params", "pitfalls", "ppt_compat"]:
        if key not in meta:
            errs.append("meta 缺字段 %s" % key)

    if meta.get("id") != name and name != "_template":
        errs.append("id（%s）与目录名（%s）不一致" % (meta.get("id"), name))
    if meta.get("kind") not in KINDS:
        errs.append("kind 非法：%s" % meta.get("kind"))
    if meta.get("depth") not in DEPTHS:
        errs.append("depth 非法：%s" % meta.get("depth"))

    tags = meta.get("tags") or {}
    for t in tags.get("technique", []):
        if t not in TECHNIQUES:
            errs.append("技法标签不在词表：%s" % t)
    for m in tags.get("medium", []):
        if m not in MEDIUMS:
            errs.append("medium 不在词表：%s" % m)

    rt = meta.get("runtime") or {}
    if rt.get("integration") not in INTEGRATIONS:
        errs.append("integration 非法：%s" % rt.get("integration"))

    perf = meta.get("perf") or {}
    if perf.get("tier") not in TIERS:
        errs.append("perf.tier 非法：%s" % perf.get("tier"))
    if "webgl_contexts" not in perf:
        errs.append("perf 缺 webgl_contexts（硬红线，必填）")

    pc = meta.get("ppt_compat") or {}
    if pc.get("verdict") not in VERDICTS:
        errs.append("ppt_compat.verdict 非法：%s" % pc.get("verdict"))
    if pc.get("verdict") in ("screenshot", "html_only") and not pc.get("fallback"):
        errs.append("判为 %s 时必须写 fallback" % pc.get("verdict"))

    if meta.get("depth") == "deep":
        if len(meta.get("params") or []) < 5:
            errs.append("deep 条目 params 少于 5")
        if len(meta.get("pitfalls") or []) < 4:
            errs.append("deep 条目 pitfalls 少于 4")
        if len(meta.get("variants") or []) < 2:
            errs.append("deep 条目 variants 少于 2")
    else:
        if len(meta.get("pitfalls") or []) < 2:
            errs.append("baseline 条目 pitfalls 少于 2")

    if not os.path.exists(os.path.join(path, "PROVENANCE.md")):
        errs.append("缺 PROVENANCE.md")
    else:
        with open(os.path.join(path, "PROVENANCE.md"), encoding="utf-8") as fh:
            if "sources/" not in fh.read() and meta.get("source", {}).get("origin") != "remote":
                errs.append("PROVENANCE.md 未指向 sources/")

    demo = os.path.join(path, "demo", "index.html")
    if os.path.exists(demo):
        with open(demo, encoding="utf-8", errors="ignore") as fh:
            html = fh.read()
        for m in re.finditer(r"https?://[^\"'\s>]+", html):
            url = m.group(0)
            if not url.startswith(NS_ALLOW):
                errs.append("demo 有外链：%s" % url[:60])
        for word in BLACKLIST:
            if word in html:
                errs.append("demo 含黑名单词：%s" % word)
        if EMOJI.search(html):
            errs.append("demo 含 emoji 或箭头符号")

    return errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--provenance", action="store_true", help="兼容写法，PROVENANCE 恒定受检")
    args = ap.parse_args()

    if not os.path.isdir(ENTRIES):
        print("没有 entries/")
        return 2

    names = sorted(
        d for d in os.listdir(ENTRIES)
        if os.path.isdir(os.path.join(ENTRIES, d)) and d != "_template"
    )
    if args.only:
        names = [n for n in names if n == args.only]

    report, total_err = [], 0
    for name in names:
        errs = check_entry(os.path.join(ENTRIES, name), name)
        total_err += len(errs)
        report.append({"id": name, "errors": errs})
        if not args.json:
            if errs:
                print("FAIL  %s" % name)
                for e in errs:
                    print("        - " + e)
            else:
                print("ok    %s" % name)

    if args.json:
        print(json.dumps({"checked": len(names), "errors": total_err, "report": report},
                         ensure_ascii=False, indent=2))
    else:
        print("\n%d 个条目，%d 个问题" % (len(names), total_err))
    return 0 if total_err == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
