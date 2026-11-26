# -*- coding: utf-8 -*-
"""扫 entries/*/meta.json，生成 index.json 与 CATALOG.md。

index.json 是 AI 的入口：扁平清单 + tag 倒排 + pending 占位。
CATALOG.md 是人的浏览页：按用途分组。

用法：
    python scripts/build_index.py
    python scripts/build_index.py --check   # 只校验索引与磁盘是否一致，不写文件
"""

import argparse
import datetime
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENTRIES = os.path.join(ROOT, "entries")
INDEX = os.path.join(ROOT, "index.json")
CATALOG = os.path.join(ROOT, "CATALOG.md")
TOKENS = os.path.join(ROOT, "tokens", "tokens.json")

PENDING = [
    {"slot": "S13", "name": "不可译博物馆 GitHub 仓", "status": "url-unknown",
     "impact": "本地件已归档为 S08，条目 09 可先做"},
    {"slot": "S14", "name": "汇总网站", "status": "url-unknown",
     "impact": "不阻塞既有条目，编号 20 起留位"},
]


def collect():
    rows, problems = [], []
    for name in sorted(os.listdir(ENTRIES)):
        path = os.path.join(ENTRIES, name)
        meta_path = os.path.join(path, "meta.json")
        if not os.path.isdir(path) or name == "_template" or not os.path.exists(meta_path):
            continue
        try:
            with open(meta_path, encoding="utf-8") as f:
                m = json.load(f)
        except Exception as e:
            problems.append("%s: meta.json 解析失败 %s" % (name, e))
            continue

        rows.append({
            "id": name,
            "title": m.get("title", ""),
            "one_liner": m.get("one_liner", ""),
            "kind": m.get("kind"),
            "depth": m.get("depth"),
            "tech": (m.get("tags") or {}).get("technique", []),
            "medium": (m.get("tags") or {}).get("medium", []),
            "use_case": (m.get("tags") or {}).get("use_case", []),
            "perf": (m.get("perf") or {}).get("tier"),
            "contexts": (m.get("perf") or {}).get("webgl_contexts"),
            "ppt": (m.get("ppt_compat") or {}).get("verdict"),
            "integration": (m.get("runtime") or {}).get("integration"),
            "source": (m.get("source") or {}).get("ref"),
            "path": "entries/%s/" % name,
            "demo": "entries/%s/demo/index.html" % name,
        })
    return rows, problems


def build(rows, problems):
    tag_index = {}
    for r in rows:
        for t in r["tech"] + r["use_case"]:
            tag_index.setdefault(t, []).append(r["id"])

    themes = []
    if os.path.exists(TOKENS):
        with open(TOKENS, encoding="utf-8") as f:
            tj = json.load(f)
        for tid, t in tj.get("themes", {}).items():
            themes.append({"id": tid, "file": t["file"], "when": t["when"]})

    return {
        "schema_version": "1.0.0",
        "generated_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "generator": "scripts/build_index.py",
        "repo": {"name": "visual-atlas", "license": "MIT"},
        "canonical": "AGENTS.md",
        "counts": {
            "total": len(rows),
            "deep": sum(1 for r in rows if r["depth"] == "deep"),
            "by_ppt": _count(rows, "ppt"),
        },
        "themes": themes,
        "entries": rows,
        "tag_index": dict(sorted(tag_index.items())),
        "pending": PENDING,
        "problems": problems,
    }


def _count(rows, key):
    out = {}
    for r in rows:
        out[r[key]] = out.get(r[key], 0) + 1
    return out


def render_catalog(rows):
    lines = ["# CATALOG", "",
             "共 %d 条。按用途分组，同一效果只会出现在一个主用途下。" % len(rows), ""]
    groups = {}
    for r in rows:
        key = r["use_case"][0] if r["use_case"] else "未分类"
        groups.setdefault(key, []).append(r)

    for key in sorted(groups):
        lines.append("## %s" % key)
        lines.append("")
        lines.append("| 条目 | 一句话 | 深度 | 进 PPT | 上下文 |")
        lines.append("|---|---|---|---|---|")
        for r in sorted(groups[key], key=lambda x: x["id"]):
            lines.append("| `%s` %s | %s | %s | %s | %s |" % (
                r["id"], r["title"], r["one_liner"],
                r["depth"], r["ppt"], r["contexts"]))
        lines.append("")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    rows, problems = collect()
    index = build(rows, problems)
    catalog = render_catalog(rows)

    if args.check:
        if not os.path.exists(INDEX):
            print("index.json 不存在，先跑不带 --check 的命令")
            return 1
        with open(INDEX, encoding="utf-8") as f:
            old = json.load(f)
        stale = {r["id"] for r in old.get("entries", [])} != {r["id"] for r in rows}
        print("条目数 %d，索引 %d，%s" % (
            len(rows), len(old.get("entries", [])), "已过期" if stale else "一致"))
        if problems:
            for p in problems:
                print("  - " + p)
        return 1 if (stale or problems) else 0

    with open(INDEX, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(CATALOG, "w", encoding="utf-8") as f:
        f.write(catalog)
        f.write("\n")

    print("条目 %d 条（deep %d），tag %d 个" % (
        len(rows), index["counts"]["deep"], len(index["tag_index"])))
    for p in problems:
        print("  - " + p)
    print("已写 index.json 与 CATALOG.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
