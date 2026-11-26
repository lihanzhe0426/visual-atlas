# -*- coding: utf-8 -*-
"""从 registry.json 生成 manifest.json。

分工：元数据手写在 sources/registry.json，字节数与 SHA-256 由本脚本计算。
这样哈希不会因为手抄而出错，而校验却能真的发现问题。

用法：
    python scripts/build_manifest.py            # 生成并自检
    python scripts/build_manifest.py --dry-run  # 只打印，不写文件
"""

import argparse
import datetime
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY = os.path.join(ROOT, "sources", "registry.json")
MANIFEST = os.path.join(ROOT, "sources", "manifest.json")


def sha256(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(chunk), b""):
            h.update(block)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    with open(REGISTRY, encoding="utf-8") as f:
        registry = json.load(f)

    source_root = registry["source_root"]
    records, errors = [], []

    for item in registry["entries"]:
        repo_abs = os.path.join(ROOT, item["repo_path"].replace("/", os.sep))
        orig_abs = os.path.join(source_root, item["original_name"])

        if not os.path.exists(repo_abs):
            errors.append("%s 副本缺失：%s" % (item["id"], item["repo_path"]))
            continue

        repo_bytes, repo_hash = os.path.getsize(repo_abs), sha256(repo_abs)
        orig_bytes = orig_hash = None
        if os.path.exists(orig_abs):
            orig_bytes, orig_hash = os.path.getsize(orig_abs), sha256(orig_abs)
            if (orig_bytes, orig_hash) != (repo_bytes, repo_hash):
                errors.append(
                    "%s 两侧不一致：原件 %s/%s，副本 %s/%s"
                    % (item["id"], orig_bytes, orig_hash[:12], repo_bytes, repo_hash[:12])
                )
        else:
            errors.append("%s 原件不在预期路径：%s（若已移动，需更新 registry）"
                          % (item["id"], orig_abs))

        rec = dict(item)
        rec.update({
            "bytes": orig_bytes if orig_bytes is not None else repo_bytes,
            "sha256": orig_hash if orig_hash is not None else repo_hash,
            "verified_both_sides": orig_hash is not None and orig_hash == repo_hash,
        })
        rec.setdefault("authorization", "unknown")
        records.append(rec)

    manifest = {
        "schema_version": registry["schema_version"],
        "generated_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "generator": "scripts/build_manifest.py",
        "source_root": source_root,
        "count": len(records),
        "total_bytes": sum(r["bytes"] for r in records),
        "originals": records,
    }

    print("条目 %d 份，合计 %.1f MB" % (len(records), manifest["total_bytes"] / 1048576))
    for r in records:
        print("  %s  %-32s %9d B  %s  %s"
              % (r["id"], os.path.basename(r["repo_path"]), r["bytes"],
                 r["sha256"][:16], "两侧一致" if r["verified_both_sides"] else "仅副本"))

    if errors:
        print("\n发现 %d 个问题：" % len(errors))
        for e in errors:
            print("  - " + e)
        return 1

    if args.dry_run:
        print("\n[dry-run] 未写文件")
        return 0

    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("\n已写入 %s" % os.path.relpath(MANIFEST, ROOT).replace(os.sep, "/"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
