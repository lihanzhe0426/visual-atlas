# -*- coding: utf-8 -*-
"""归档校验：副本与原件双向比对（字节数 + SHA-256）。

这个脚本本身也要被校验，所以带 --neg：
它会用一份故意改坏的副本跑一遍，若没报错，说明校验器失效。

用法：
    python scripts/verify_archive.py              # 校验全部
    python scripts/verify_archive.py --neg        # 先过负样本，再校验
    python scripts/verify_archive.py --id S06     # 只查一份
"""

import argparse
import hashlib
import json
import os
import shutil
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "sources", "manifest.json")


def sha256(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(chunk), b""):
            h.update(block)
    return h.hexdigest()


def check(rec, copy_abs, orig_abs):
    """返回问题列表，空列表表示通过。"""
    problems = []
    for label, path in (("副本", copy_abs), ("原件", orig_abs)):
        if not os.path.exists(path):
            problems.append("%s缺失：%s" % (label, path))
    if problems:
        return problems

    cb, ob = os.path.getsize(copy_abs), os.path.getsize(orig_abs)
    if cb != rec["bytes"]:
        problems.append("副本字节数 %d 与台账 %d 不符" % (cb, rec["bytes"]))
    if ob != rec["bytes"]:
        problems.append("原件字节数 %d 与台账 %d 不符" % (ob, rec["bytes"]))

    ch, oh = sha256(copy_abs), sha256(orig_abs)
    if ch != rec["sha256"]:
        problems.append("副本 SHA-256 与台账不符")
    if oh != rec["sha256"]:
        problems.append("原件 SHA-256 与台账不符")
    if ch != oh:
        problems.append("两侧 SHA-256 不一致（副本已损坏或被改动）")
    return problems


def check_companions(rec):
    """校验台账里登记的关联文件（companions）是否在仓库内且字节一致。"""
    problems = []
    base = os.path.dirname(os.path.join(ROOT, rec["repo_path"].replace("/", os.sep)))
    for c in rec.get("companions", []):
        p = os.path.join(base, c["name"])
        if not os.path.exists(p):
            problems.append("关联文件缺失：%s" % p)
            continue
        if os.path.getsize(p) != c["bytes"]:
            problems.append("关联文件 %s 字节数不符" % c["name"])
        elif sha256(p) != c["sha256"]:
            problems.append("关联文件 %s SHA-256 不符" % c["name"])
    return problems


def check_remote(rec, copy_abs):
    """远程来源没有本地原件可比，只验仓库侧副本与关联文件。

    这类条目的 source_root 在网址上，双向校验无从谈起；把它单独分出来，
    而不是放宽 check() 的判据——否则本地原件真的丢了也会被同一段代码放过。
    """
    problems = []
    if not os.path.exists(copy_abs):
        return ["副本缺失：%s" % copy_abs]
    if os.path.getsize(copy_abs) != rec["bytes"]:
        problems.append("副本字节数 %d 与台账 %d 不符" % (os.path.getsize(copy_abs), rec["bytes"]))
    elif sha256(copy_abs) != rec["sha256"]:
        problems.append("副本 SHA-256 与台账不符")
    problems.extend(check_companions(rec))
    return problems


def run_negative_sample():
    """把一个字节改坏，校验器必须报错。返回 True 表示校验器有效。"""
    with open(MANIFEST, encoding="utf-8") as f:
        manifest = json.load(f)
    rec = manifest["originals"][0]
    src = os.path.join(ROOT, rec["repo_path"].replace("/", os.sep))

    tmpdir = tempfile.mkdtemp(prefix="va-neg-")
    try:
        bad = os.path.join(tmpdir, "tampered.html")
        shutil.copyfile(src, bad)
        with open(bad, "r+b") as f:
            pos = min(1024, os.path.getsize(bad) - 1)
            f.seek(pos)
            original = f.read(1)
            f.seek(pos)
            f.write(bytes([original[0] ^ 0xFF]))
        problems = check(rec, bad, src)
        return len(problems) > 0
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--neg", action="store_true", help="先跑负样本")
    ap.add_argument("--id", help="只校验指定编号")
    ap.add_argument("--both-sides", action="store_true", help="兼容写法，默认即双向")
    args = ap.parse_args()

    if not os.path.exists(MANIFEST):
        print("未找到 %s，先跑 scripts/build_manifest.py" % MANIFEST)
        return 2

    with open(MANIFEST, encoding="utf-8") as f:
        manifest = json.load(f)

    if args.neg:
        ok = run_negative_sample()
        print("[负样本] 改坏一个字节后校验器%s" % ("正确报错，校验有效" if ok else "未报错，校验器失效"))
        if not ok:
            return 3

    targets = [r for r in manifest["originals"] if not args.id or r["id"] == args.id]
    if not targets:
        print("没有匹配的条目")
        return 2

    failures = 0
    for rec in targets:
        copy_abs = os.path.join(ROOT, rec["repo_path"].replace("/", os.sep))
        is_remote = str(rec.get("origin", "")).startswith("http")
        if is_remote:
            problems = check_remote(rec, copy_abs)
            note = "（远程来源，仅验仓库侧）"
        else:
            orig_abs = os.path.join(manifest["source_root"], rec["original_name"])
            problems = check(rec, copy_abs, orig_abs)
            problems.extend(check_companions(rec))
            note = ""
        if problems:
            failures += 1
            print("FAIL  %s  %s" % (rec["id"], rec["title"]))
            for p in problems:
                print("        - " + p)
        else:
            print("ok    %s  %-34s %d B%s" % (rec["id"], os.path.basename(rec["repo_path"]), rec["bytes"], note))

    print("\n%d/%d 通过" % (len(targets) - failures, len(targets)))
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
