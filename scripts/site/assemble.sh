#!/usr/bin/env bash
# Assemble the public site into one directory:
#
#   <out>/            landing page (web/)
#   <out>/showcase/   showcase index, entries and submission prompts
#   <out>/docs/       VitePress build, when docs/site/.vitepress/dist exists
#
# Usage: scripts/site/assemble.sh [out-dir]     (default: _site)
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
out="${1:-$repo/_site}"

python3 "$repo/web/build.py" --check
python3 "$repo/showcase/tools/build_index.py" --check

rm -rf "$out"
mkdir -p "$out/showcase"
cp -r "$repo/web/." "$out/"
rm -rf "$out/src" "$out/build.py" "$out/_test"
cp -r "$repo/showcase/entries" "$out/showcase/entries"
cp "$repo/showcase/index.json" "$repo"/showcase/SUBMIT_PROMPT.*.md "$out/showcase/"
if [ -d "$repo/docs/site/.vitepress/dist" ]; then
  cp -r "$repo/docs/site/.vitepress/dist" "$out/docs"
fi
touch "$out/.nojekyll"
echo "site assembled in $out"
