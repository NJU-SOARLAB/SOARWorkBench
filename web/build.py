#!/usr/bin/env python3
"""Render the landing page in both languages.

`web/src/page.html` is the single template and `web/src/copy.json` holds every
string as `{"zh": ..., "en": ...}`. This writes `web/index.html` (English) and
`web/zh/index.html` (Chinese); both are committed, so the site deploys without a
build step. Standard library only.

    python3 web/build.py            # rewrite both pages
    python3 web/build.py --check    # fail if the committed pages are stale
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent
PAGES = {
    "en": {
        "out": WEB / "index.html",
        "ctx": {"lang": "en", "short": "en", "root": "./", "docs": "./docs/en/", "self": "",
                "alt_href": "./zh/", "alt_lang": "zh-CN", "alt_label": "中文"},
    },
    "zh": {
        "out": WEB / "zh" / "index.html",
        "ctx": {"lang": "zh-CN", "short": "zh", "root": "../", "docs": "../docs/", "self": "zh/",
                "alt_href": "../", "alt_lang": "en", "alt_label": "English"},
    },
}
TOKEN = re.compile(r"\{\{\s*(@?[\w.]+)\s*\}\}")


def lookup(copy: object, path: str, lang: str) -> str:
    node = copy
    for key in path.split("."):
        node = node[int(key)] if isinstance(node, list) else node[key]
    if not (isinstance(node, dict) and lang in node):
        raise KeyError(f"{path} has no `{lang}` string")
    return node[lang]


def render(lang: str) -> str:
    template = (WEB / "src" / "page.html").read_text(encoding="utf-8")
    copy = json.loads((WEB / "src" / "copy.json").read_text(encoding="utf-8"))
    ctx = PAGES[lang]["ctx"]

    def replace(match: re.Match[str]) -> str:
        key = match.group(1)
        if key.startswith("@"):
            return ctx[key[1:]]
        return html.escape(lookup(copy, key, lang), quote=True)

    return TOKEN.sub(replace, template)


def main() -> int:
    check = "--check" in sys.argv[1:]
    stale = []
    for lang, page in PAGES.items():
        text = render(lang)
        out: Path = page["out"]
        if check:
            if not out.is_file() or out.read_text(encoding="utf-8") != text:
                stale.append(str(out.relative_to(WEB.parent)))
        else:
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(text, encoding="utf-8")
    if stale:
        print("error: stale pages, run python3 web/build.py: " + ", ".join(stale), file=sys.stderr)
        return 1
    print("landing: " + ("up to date" if check else "wrote index.html and zh/index.html"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
