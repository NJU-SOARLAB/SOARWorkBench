#!/usr/bin/env python3
"""Validate showcase entries and write the aggregated `showcase/index.json`.

The landing page and the documentation site both read `showcase/index.json`; it is
generated from `showcase/entries/<id>/entry.json` and committed, so the static site
needs no build step. Standard library only.

    python3 showcase/tools/build_index.py            # validate + rewrite index.json
    python3 showcase/tools/build_index.py --check    # validate, fail if index.json is stale
"""
from __future__ import annotations

import argparse
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENTRIES = ROOT / "entries"
INDEX = ROOT / "index.json"
ORDER = ROOT / "order.json"

ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_MODEL_BYTES = 8 * 1024 * 1024
MAX_IMAGE_BYTES = 600 * 1024
MAX_STATS = 6
LICENSES = {"CC-BY-4.0", "CC-BY-SA-4.0", "CC0-1.0"}
# Strings that must never reach the public site: private hosts, home paths, tokens.
PRIVATE_RE = re.compile(
    r"/home/[a-z0-9_]+/|/Users/[A-Za-z0-9_]+/|\.ts\.net|feishu\.cn|"
    r"\b(?:10|100)\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|sk-[A-Za-z0-9]{20,}|gh[pous]_[A-Za-z0-9]{20,}"
)


class Problems(list):
    def add(self, entry: str, message: str) -> None:
        self.append(f"{entry}: {message}")


def bilingual(value: object) -> bool:
    return (
        isinstance(value, dict)
        and set(value) == {"zh", "en"}
        and all(isinstance(v, str) and v.strip() for v in value.values())
    )


def glb_summary(path: Path) -> dict:
    with path.open("rb") as handle:
        magic, version, _length = struct.unpack("<4sII", handle.read(12))
        if magic != b"glTF" or version != 2:
            raise ValueError("not a binary glTF 2.0 file")
        chunk_len, chunk_type = struct.unpack("<I4s", handle.read(8))
        if chunk_type != b"JSON":
            raise ValueError("first GLB chunk is not JSON")
        gltf = json.loads(handle.read(chunk_len))
    accessors = gltf.get("accessors", [])
    triangles = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if prim.get("mode", 4) == 4 and "indices" in prim:
                triangles += accessors[prim["indices"]]["count"] // 3
    parts = sum(1 for node in gltf.get("nodes", []) if "mesh" in node)
    return {
        "triangles": triangles,
        "parts": parts,
        "extensions": sorted(gltf.get("extensionsRequired", [])),
        "up_axis": "z" if (gltf.get("asset", {}).get("extras", {}).get("coordinate_system") == "z_up_mm") else "y",
    }


def check_file(problems: Problems, entry_id: str, folder: Path, name: object, *, limit: int, what: str) -> Path | None:
    if not isinstance(name, str) or not name or "/" in name or name.startswith("."):
        problems.add(entry_id, f"{what}: file name must be a plain name inside the entry folder, got {name!r}")
        return None
    path = folder / name
    if not path.is_file():
        problems.add(entry_id, f"{what}: missing file {name}")
        return None
    size = path.stat().st_size
    if size > limit:
        problems.add(entry_id, f"{what}: {name} is {size / 1e6:.2f} MB, limit is {limit / 1e6:.2f} MB")
    return path


def load_entry(folder: Path, problems: Problems) -> dict | None:
    entry_id = folder.name
    meta_path = folder / "entry.json"
    if not meta_path.is_file():
        problems.add(entry_id, "missing entry.json")
        return None
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        problems.add(entry_id, f"entry.json is not valid JSON: {exc}")
        return None

    if not ID_RE.match(entry_id):
        problems.add(entry_id, "folder name must be lower-case kebab-case")
    if meta.get("id") != entry_id:
        problems.add(entry_id, f"`id` must equal the folder name, got {meta.get('id')!r}")
    for key in ("title", "summary"):
        if not bilingual(meta.get(key)):
            problems.add(entry_id, f"`{key}` must be an object with non-empty `zh` and `en`")
    agent = meta.get("agent", {})
    if not isinstance(agent, dict) or any(
        not (isinstance(agent[key], str) or bilingual(agent[key])) for key in agent
    ):
        problems.add(entry_id, "`agent` values must be strings or objects with `zh` and `en`")
    author = meta.get("author")
    if not (isinstance(author, dict) and isinstance(author.get("name"), str) and author["name"].strip()):
        problems.add(entry_id, "`author.name` is required")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(meta.get("date", ""))):
        problems.add(entry_id, "`date` must be YYYY-MM-DD")
    if meta.get("license") not in LICENSES:
        problems.add(entry_id, f"`license` must be one of {sorted(LICENSES)}")

    check_file(problems, entry_id, folder, meta.get("cover"), limit=MAX_IMAGE_BYTES, what="cover")

    models = meta.get("models")
    if not (isinstance(models, list) and models):
        problems.add(entry_id, "`models` must list at least one model")
        models = []
    model_ids = set()
    for model in models:
        if not (isinstance(model, dict) and ID_RE.match(str(model.get("id", ""))) and bilingual(model.get("label"))):
            problems.add(entry_id, "each model needs a kebab-case `id` and a bilingual `label`")
            continue
        if model["id"] in model_ids:
            problems.add(entry_id, f"duplicate model id {model['id']}")
        model_ids.add(model["id"])
        path = check_file(problems, entry_id, folder, model.get("file"), limit=MAX_MODEL_BYTES, what=f"model {model['id']}")
        if path is not None:
            try:
                model["glb"] = glb_summary(path)
                model["bytes"] = path.stat().st_size
            except (ValueError, struct.error, KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
                problems.add(entry_id, f"model {model['id']}: {exc}")

    stats = meta.get("stats", [])
    if not isinstance(stats, list) or len(stats) > MAX_STATS:
        problems.add(entry_id, f"`stats` must be a list of at most {MAX_STATS} items")
        stats = []
    for stat in stats:
        if not (isinstance(stat, dict) and bilingual(stat.get("label")) and isinstance(stat.get("value"), str)):
            problems.add(entry_id, "each stat needs a bilingual `label` and a string `value`")

    prompts = meta.get("prompts")
    if not (isinstance(prompts, list) and prompts):
        problems.add(entry_id, "`prompts` must list at least one prompt: the showcase exists to be reproduced")
        prompts = []
    for prompt in prompts:
        files = prompt.get("file") if isinstance(prompt, dict) else None
        if not (isinstance(prompt, dict) and bilingual(prompt.get("label")) and isinstance(files, dict) and set(files) == {"zh", "en"}):
            problems.add(entry_id, "each prompt needs a bilingual `label` and `file: {zh, en}`")
            continue
        prompt["text"] = {}
        for lang, name in files.items():
            path = check_file(problems, entry_id, folder, name, limit=64 * 1024, what=f"prompt ({lang})")
            if path is not None:
                prompt["text"][lang] = path.read_text(encoding="utf-8").strip()

    if "docs" in meta and meta["docs"] != f"showcase/{entry_id}":
        problems.add(entry_id, f"`docs` must be \"showcase/{entry_id}\" when present")
    view = meta.get("viewer", {})
    numbers = {"azimuth", "elevation", "zoom"}
    paths = {"focus", "dim"}
    if not isinstance(view, dict) or set(view) - numbers - paths:
        problems.add(entry_id, f"`viewer` may only hold {sorted(numbers | paths)}")
    else:
        for key in numbers & set(view):
            if isinstance(view[key], bool) or not isinstance(view[key], (int, float)):
                problems.add(entry_id, f"`viewer.{key}` must be a number")
        for key in paths & set(view):
            if not (isinstance(view[key], list) and all(isinstance(item, str) for item in view[key])):
                problems.add(entry_id, f"`viewer.{key}` must be a list of assembly paths")

    for image in meta.get("gallery", []):
        if not (isinstance(image, dict) and bilingual(image.get("caption"))):
            problems.add(entry_id, "each gallery image needs a bilingual `caption`")
            continue
        check_file(problems, entry_id, folder, image.get("file"), limit=MAX_IMAGE_BYTES, what="gallery image")

    listed = {"entry.json", meta.get("cover")}
    listed |= {m.get("file") for m in models if isinstance(m, dict)}
    listed |= {name for p in prompts if isinstance(p, dict) for name in (p.get("file") or {}).values()}
    listed |= {g.get("file") for g in meta.get("gallery", []) if isinstance(g, dict)}
    for path in sorted(folder.iterdir()):
        if path.name not in listed:
            problems.add(entry_id, f"{path.name} is not referenced by entry.json; remove it or list it")
        elif path.suffix in {".json", ".md"} and PRIVATE_RE.search(path.read_text(encoding="utf-8")):
            problems.add(entry_id, f"{path.name} contains a private host, home path or token-like string")
    return meta


def build() -> tuple[dict, Problems]:
    problems = Problems()
    entries = {}
    for folder in sorted(p for p in ENTRIES.iterdir() if p.is_dir()):
        meta = load_entry(folder, problems)
        if meta is not None:
            entries[folder.name] = meta
    order = json.loads(ORDER.read_text(encoding="utf-8")) if ORDER.is_file() else {}
    featured = [i for i in order.get("featured", []) if i in entries]
    for missing in sorted(set(order.get("featured", [])) - set(entries)):
        problems.add("order.json", f"featured entry {missing!r} does not exist")
    rest = sorted((i for i in entries if i not in featured), key=lambda i: (entries[i].get("date", ""), i), reverse=True)
    index = {
        "schema": 1,
        "open_slots": int(order.get("open_slots", 3)),
        "entries": [entries[i] for i in featured + rest],
    }
    return index, problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="fail if showcase/index.json is out of date")
    args = parser.parse_args()
    index, problems = build()
    if problems:
        print("\n".join(f"error: {p}" for p in problems), file=sys.stderr)
        return 1
    text = json.dumps(index, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        if not INDEX.is_file() or INDEX.read_text(encoding="utf-8") != text:
            print("error: showcase/index.json is stale; run python3 showcase/tools/build_index.py", file=sys.stderr)
            return 1
    else:
        INDEX.write_text(text, encoding="utf-8")
    print(f"showcase: {len(index['entries'])} entries, {index['open_slots']} open slots")
    return 0


if __name__ == "__main__":
    sys.exit(main())
