# -*- coding: utf-8 -*-
"""PPTX 安全版静态检查。

检查对象是 deck/slides/*.html。规则来自 rules/pptx-safe.md 的五条硬约束。
每条规则都能在 scripts/neg/ 里找到对应的负样本——校验器自己必须被校验。

用法：
    python scripts/check_pptx_safe.py deck/slides --strict
    python scripts/check_pptx_safe.py scripts/neg --expect-fail
"""

import argparse
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

GRADIENT = re.compile(r"(linear|radial|conic)-gradient\s*\(", re.I)
BG_IMAGE = re.compile(r"background-image\s*:", re.I)
CANVAS = re.compile(r"<\s*canvas\b", re.I)
CUSTOM_TAG = re.compile(r"<\s*([a-z][a-z0-9]*-[a-z0-9-]+)\b", re.I)
BODY_SIZE = re.compile(r"width\s*:\s*960pt\s*;", re.I)
BODY_SIZE_H = re.compile(r"height\s*:\s*540pt\s*;", re.I)
STYLE_BLOCK = re.compile(r"<style[^>]*>(.*?)</style>", re.S | re.I)
TEXT_TAG = re.compile(r"<(p|h[1-6])\b([^>]*)>", re.I)
# 选择器末端直接落在段落或标题上，允许带一个 class / id
TEXT_SELECTOR = re.compile(r"(^|[\s>+~,])(p|h[1-6])([.#][\w-]+)?$")
LINK_CSS = re.compile(r'<link\b[^>]*href\s*=\s*["\']([^"\']+\.css)["\']', re.I)
NS_ALLOW = ("http://www.w3.org", "https://www.w3.org")

# 段落与标题上不允许出现的装饰属性
FORBIDDEN_ON_TEXT = ("background", "border", "box-shadow")


def check_file(path):
    errors, warns = [], []
    with open(path, encoding="utf-8", errors="ignore") as f:
        html = f.read()

    name = os.path.basename(path)

    # 规则 1.1 画布尺寸
    # 尺寸可能写在页内 <style>，也可能写在同目录层级的外部 css 里（deck/css/deck.css），
    # 只看页内会漏判——这一点由 scripts/neg 的负样本发现。
    styles = "\n".join(STYLE_BLOCK.findall(html))
    for href in LINK_CSS.findall(html):
        if href.startswith(("http://", "https://", "//")):
            continue
        css_path = os.path.normpath(os.path.join(os.path.dirname(path), href))
        if os.path.exists(css_path):
            with open(css_path, encoding="utf-8", errors="ignore") as f:
                styles += "\n" + f.read()

    if not (BODY_SIZE.search(styles) and BODY_SIZE_H.search(styles)):
        errors.append("画布不是 960pt × 540pt（页内与关联 css 都没找到 width:960pt / height:540pt）")

    # 规则 1.5 渐变
    if GRADIENT.search(html):
        errors.append("出现 CSS 渐变（%s）" % GRADIENT.search(html).group(0).strip())

    # 规则 1.4 背景图
    if BG_IMAGE.search(html):
        errors.append("出现 background-image")

    # 规则 1.5 canvas 与自定义元素
    if CANVAS.search(html):
        errors.append("出现 <canvas>")
    for m in CUSTOM_TAG.finditer(html):
        errors.append("出现自定义元素 <%s>" % m.group(1))

    # 规则 1.3 段落/标题不得自带装饰
    for m in TEXT_TAG.finditer(html):
        attrs = m.group(2)
        inline = re.search(r'style\s*=\s*"([^"]*)"', attrs, re.I)
        if inline:
            for prop in FORBIDDEN_ON_TEXT:
                if re.search(prop + r"\s*:", inline.group(1), re.I):
                    errors.append("<%s> 的 inline style 含 %s" % (m.group(1), prop))

    for block in STYLE_BLOCK.findall(html):
        for rule in block.split("}"):
            if "{" not in rule:
                continue
            selector, body = rule.split("{", 1)
            sel = selector.strip().split("\n")[-1].strip()
            # 只看选择器末端直接落在 p / h1-h6 上的规则
            if TEXT_SELECTOR.search(sel):
                for prop in FORBIDDEN_ON_TEXT:
                    if re.search(prop + r"\s*:", body, re.I):
                        errors.append("样式规则 `%s` 在标题/段落上设置了 %s" % (sel, prop))

    # 规则 1.2 提示：裸 div 里直接放文字（只警告，启发式判定有误差）
    for m in re.finditer(r"<div\b[^>]*>([^<]{2,})</div>", html):
        text = m.group(1).strip()
        if text and not text.startswith("&") and len(text) > 4:
            warns.append("div 内直接文本（可能被转换器跳过）：%s" % text[:24])

    # 外链
    for m in re.finditer(r"(?:src|href)\s*=\s*[\"']([^\"']+)[\"']", html):
        url = m.group(1)
        if url.startswith(("http://", "https://")) and not url.startswith(NS_ALLOW):
            errors.append("外链资源：%s" % url[:60])

    return name, errors, warns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("target")
    ap.add_argument("--strict", action="store_true", help="把警告也算问题")
    ap.add_argument("--expect-fail", action="store_true", help="每个文件都必须报错才通过")
    args = ap.parse_args()

    target = args.target if os.path.isabs(args.target) else os.path.join(ROOT, args.target)
    if not os.path.isdir(target):
        print("目录不存在：%s" % target)
        return 2

    files = sorted(
        os.path.join(target, f) for f in os.listdir(target) if f.endswith(".html")
    )
    if not files:
        print("没有 html 文件")
        return 2

    total_err = 0
    failed_to_fail = []
    for path in files:
        name, errors, warns = check_file(path)
        total_err += len(errors)
        if errors:
            print("FAIL  %s" % name)
            for e in errors:
                print("        - " + e)
        else:
            print("ok    %s" % name)
        for w in warns:
            print("        ~ " + w)

    if args.expect_fail:
        no_error = [os.path.basename(p) for p in files
                    if not check_file(p)[1]]
        if no_error:
            print("\n负样本未报错（校验器失效）：%s" % ", ".join(no_error))
            return 3
        print("\n负样本 %d/%d 全部报错，校验器有效" % (len(files), len(files)))
        return 0

    if args.strict and total_err == 0:
        warn_count = sum(len(check_file(p)[2]) for p in files)
        if warn_count:
            print("\n有 %d 条警告，--strict 下不算通过" % warn_count)
            return 1

    print("\n%d 个文件，%d 处违规" % (len(files), total_err))
    return 0 if total_err == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
