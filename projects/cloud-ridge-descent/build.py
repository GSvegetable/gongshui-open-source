#!/usr/bin/env python3
"""Assemble the single-file build of Cloud Ridge Descent.

The gallery loads the split sources (src/*.js + vendor/three-r149.min.js).
The single-file build inlines everything into one HTML page so the work can
also be opened straight from a phone - no server, no network, no assets.
"""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")
VENDOR = os.path.join(ROOT, "vendor", "three-r149.min.js")

MODULES = [
    "00-core.js",
    "10-shaders-core.js",
    "20-shaders-scene.js",
    "30-shaders-post.js",
    "40-engine.js",
    "45-engine-fx.js",
    "50-hd.js",
    "55-physics.js",
    "60-game.js",
]


def build(three_path=VENDOR, out=None):
    tpl = open(os.path.join(SRC, "index.template.html"), encoding="utf-8").read()
    three = open(three_path, encoding="utf-8").read()
    parts = []
    for m in MODULES:
        parts.append(open(os.path.join(SRC, m), encoding="utf-8").read())
    game = "\n".join(parts)
    game = game.replace("</script", "<\\/script")
    html = tpl.replace("<!--THREE-->", "<script>%s</script>" % three)
    html = html.replace("<!--GAME-->", "<script>%s</script>" % game)
    out = out or os.path.join(DIST, "cloud-ridge.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    return out, len(html)


if __name__ == "__main__":
    out, n = build()
    print("built %s (%.1f KB)" % (out, n / 1024.0))
