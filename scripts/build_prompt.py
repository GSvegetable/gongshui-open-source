#!/usr/bin/env python3
"""Build every copy of a work's AI prompt from one source of truth.

Each work that ships a prompt keeps four files in its folder:

    projects/<slug>/prompt.zh.txt   the prompt text (Chinese) - the source of truth
    projects/<slug>/prompt.en.txt   the prompt text (English)
    projects/<slug>/spec.json       the constants the prompt states
    projects/<slug>/PROMPT.md       the human readable document   (generated)
    projects/<slug>/prompt.js       the machine readable copy      (generated)

The site's copy-prompt button reads one JSON file per work:

    <site>/prompts/<slug>.json                                     (generated)

Everything that is not a .txt is generated here, so no copy can drift apart.

Run from the works repository root:

    python3 scripts/build_prompt.py
    python3 scripts/build_prompt.py --site-repo ../gongshui-pages
"""

import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FENCE = chr(96) * 3

DELIVERY = {
    "single-html": "只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）",
    "vite-project": "输出一个完整的 Vite + React 工程（npm install 之后 npm run build 得到 dist/）",
    "godot-project": "输出一个完整的 Godot 4.x 工程（可在编辑器里直接 F5 运行）",
    "webgl2-single-file": "只输出一个完整的 index.html（WebGL2 + 内联着色器 + 内联 JS）",
    "webgl1-multi-file": "只输出 index.html 加上 js/ 下的六个普通脚本（不用 ES module、不用构建工具）",
}


def normalise(text):
    lines = [line.rstrip() for line in text.splitlines()]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines) + "\n"


def read_prompt(path):
    return normalise(path.read_text(encoding="utf-8"))


def write_prompt_js(slug, zh, en, path):
    body = (
        "/* AI prompt for this work - generated, do not edit by hand.\n"
        " * Source of truth: prompt.zh.txt / prompt.en.txt in this folder.\n"
        " * Rebuild: python3 scripts/build_prompt.py (in the works repository).\n"
        " */\n"
        "window.gongshuiPrompts = window.gongshuiPrompts || {};\n"
        "window.gongshuiPrompts["
        + json.dumps(slug)
        + "] = {\n"
        "  zh: "
        + json.dumps(zh, ensure_ascii=False)
        + ",\n"
        "  en: "
        + json.dumps(en, ensure_ascii=False)
        + "\n};\n"
    )
    path.write_text(body, encoding="utf-8")


def write_site_json(slug, spec, zh, en, path):
    body = (
        "{\n"
        '  "slug": '
        + json.dumps(slug)
        + ",\n"
        '  "title": '
        + json.dumps(spec.get("title", slug), ensure_ascii=False)
        + ",\n"
        '  "delivery": '
        + json.dumps(spec.get("delivery", "single-html"))
        + ",\n"
        '  "zh": '
        + json.dumps(zh, ensure_ascii=False)
        + ",\n"
        '  "en": '
        + json.dumps(en, ensure_ascii=False)
        + "\n}\n"
    )
    path.write_text(body, encoding="utf-8")


def write_prompt_md(spec, zh, en, path):
    slug = spec["slug"]
    title = spec.get("title", slug)
    source_url = "https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/" + slug
    live_url = "https://gsvegetable.github.io/gongshui-open-source/" + slug + "/"
    delivery = spec.get("delivery", "single-html")
    notes = spec.get("notes", "")
    b = chr(96)
    doc = f"""# AI 提示词 · {title}

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<{live_url}>
- 源码：<{source_url}>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。{DELIVERY.get(delivery, "")}

## 中文提示词

{FENCE}text
{zh.rstrip()}
{FENCE}

## English prompt

{FENCE}text
{en.rstrip()}
{FENCE}

## 复刻件会跟原作有哪些差别

{notes}

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：{b}prompt.zh.txt{b} 与 {b}prompt.en.txt{b}（纯文本，可直接复制）。
- 规格清单：{b}spec.json{b}，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：{b}prompt.js{b}（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  {b}prompts/{slug}.json{b}。
- 改完提示词后运行 {b}python3 scripts/build_prompt.py{b} 重新生成，再跑 {b}python3 scripts/check_prompts.py{b} 对账。

## 出处

原作：{title}，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
"""
    path.write_text(doc, encoding="utf-8")


def works_with_prompts():
    out = []
    projects = ROOT / "projects"
    for folder in sorted(projects.iterdir()):
        if not folder.is_dir():
            continue
        spec_path = folder / "spec.json"
        if not spec_path.exists():
            continue
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        out.append((folder, spec))
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--site-repo", default="", help="path to the site repository (gongshui-pages)")
    args = parser.parse_args()

    site_repo = pathlib.Path(args.site_repo).resolve() if args.site_repo else None
    if site_repo:
        (site_repo / "prompts").mkdir(parents=True, exist_ok=True)

    count = 0
    for folder, spec in works_with_prompts():
        slug = spec.get("slug") or folder.name
        zh = read_prompt(folder / "prompt.zh.txt")
        en = read_prompt(folder / "prompt.en.txt")
        write_prompt_js(slug, zh, en, folder / "prompt.js")
        write_prompt_md(spec, zh, en, folder / "PROMPT.md")
        count += 1
        if site_repo:
            write_site_json(slug, spec, zh, en, site_repo / "prompts" / (slug + ".json"))
    print("generated %d works" % count)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
