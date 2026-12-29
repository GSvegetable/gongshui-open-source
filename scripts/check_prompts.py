#!/usr/bin/env python3
"""Check that every work's AI prompt still describes that work.

Three rules, all of them objective:

1. The constants listed in spec.json must appear, verbatim, in both the Chinese
   and the English prompt. A prompt that states a number the spec does not
   know about is a prompt that drifted from the work.
2. A prompt must not contain a link, and must not wrap itself in a code fence.
   The whole point is that the AI rebuilds the work from the text alone.
3. Every number the spec states must be traceable to the work's source. Numbers
   that cannot be found are reported (not fatal) so a human can look at them.

A work whose spec.json carries "promptMax" raises the 12000-character cap to that
number: a multi-file work has more surfaces to describe than a single page.

Run from the works repository root:

    python3 scripts/check_prompts.py
"""

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROJECTS = ROOT / "projects"

FENCE = chr(96) * 3
MIN_ZH = 900
MIN_EN = 900
MAX = 12000  # default cap; a work may raise it with spec.json "promptMax"

problems = []
warnings = []
checked = 0


def source_text(folder, spec):
    names = spec.get("sources") or []
    chunks = []
    for name in names:
        path = folder / name
        if path.is_file():
            chunks.append(path.read_text(encoding="utf-8", errors="ignore"))
        elif path.is_dir():
            for child in sorted(path.rglob("*")):
                if child.is_file() and child.suffix in (".js", ".html", ".css", ".ts", ".json", ".py"):
                    chunks.append(child.read_text(encoding="utf-8", errors="ignore"))
    return "\n".join(chunks)


def numeric_tokens(value):
    return re.findall(r"\d+(?:\.\d+)?", value)


for folder in sorted(PROJECTS.iterdir()):
    if not folder.is_dir():
        continue
    spec_path = folder / "spec.json"
    if not spec_path.exists():
        continue
    checked += 1
    slug = folder.name
    spec = json.loads(spec_path.read_text(encoding="utf-8"))

    if spec.get("slug") != slug:
        problems.append(slug + ": spec.json slug is " + repr(spec.get("slug")))

    missing = [name for name in ("prompt.zh.txt", "prompt.en.txt") if not (folder / name).exists()]
    if missing:
        problems.append(slug + ": missing " + ", ".join(missing))
        continue

    zh = (folder / "prompt.zh.txt").read_text(encoding="utf-8")
    en = (folder / "prompt.en.txt").read_text(encoding="utf-8")

    if len(zh) < MIN_ZH:
        problems.append(slug + ": Chinese prompt is only " + str(len(zh)) + " characters, too thin to rebuild a work")
    if len(en) < MIN_EN:
        problems.append(slug + ": English prompt is only " + str(len(en)) + " characters, too thin to rebuild a work")
    limit = int(spec.get("promptMax") or MAX)
    if len(zh) > limit or len(en) > limit:
        problems.append(slug + ": a prompt is longer than " + str(limit) + " characters")
    if zh == en:
        problems.append(slug + ": the English prompt is a copy of the Chinese one")

    for text, language in ((zh, "zh"), (en, "en")):
        for marker in ("http://", "https://", "www."):
            if marker in text:
                problems.append(slug + ": the " + language + " prompt contains a link (" + marker + ")")
        if FENCE in text:
            problems.append(slug + ": the " + language + " prompt contains a code fence, which breaks the copy-paste")

    constants = spec.get("constants") or {}
    if not constants:
        problems.append(slug + ": spec.json lists no constants")

    source = source_text(folder, spec)
    for label, value in constants.items():
        if value not in zh:
            problems.append(slug + ": the Chinese prompt does not state " + label + " (" + value + ")")
        if value not in en:
            problems.append(slug + ": the English prompt does not state " + label + " (" + value + ")")
        if not source:
            continue
        for token in numeric_tokens(value):
            if token in source:
                continue
            try:
                number = float(token)
            except ValueError:
                continue
            if ("%.1f" % number) in source or ("%g" % number) in source:
                continue
            # the source may write 0.6 as .6
            if token.startswith("0.") and (token[1:] in source):
                continue
            if number == int(number) and ("%d" % number) in source:
                continue
            if (number * 100) == int(number * 100) and ("%g" % (number / 100)) in source:
                continue
            warnings.append(slug + ": " + label + " = " + value + " (" + token + ") not found verbatim in the source")

    if not spec.get("notes"):
        warnings.append(slug + ": spec.json has no notes describing how the copy differs from the work")

print("checked %d works" % checked)
if warnings:
    print("")
    print("-- numbers to look at (%d) --" % len(warnings))
    for line in warnings:
        print("  " + line)
if problems:
    print("")
    print("-- problems (%d) --" % len(problems))
    for line in problems:
        print("  " + line)
    sys.exit(1)
print("")
print("all prompts agree with their spec")
