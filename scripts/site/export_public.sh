#!/usr/bin/env bash
# Copy the public part of this repository (website, showcase, documentation and the
# files that build them) into a checkout of the public GitHub repository. Until the
# source release, that repository holds only this subset.
#
# Usage: scripts/site/export_public.sh <path-to-public-checkout>
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
dest="${1:?usage: export_public.sh <path-to-public-checkout>}"
[ -d "$dest/.git" ] || { echo "error: $dest is not a git checkout" >&2; exit 1; }

python3 "$repo/web/build.py" --check
python3 "$repo/showcase/tools/build_index.py" --check

sync() { mkdir -p "$dest/$1"; rsync -a --delete "${@:2}" "$repo/$1/" "$dest/$1/"; }
sync web
sync showcase --exclude __pycache__
sync assets
sync scripts/site
sync docs/site \
  --exclude node_modules --exclude .vitepress/dist --exclude .vitepress/cache \
  --exclude internal --exclude public/showcase-assets --exclude public/logo.svg --exclude public/favicon.png
mkdir -p "$dest/.github/workflows"
cp "$repo/.github/workflows/deploy-site.yml" "$repo/.github/workflows/showcase.yml" "$dest/.github/workflows/"
cp "$repo/README.md" "$repo/README.zh.md" "$dest/"
cat > "$dest/.gitignore" <<'IGNORE'
node_modules/
__pycache__/
_site/
docs/site/.vitepress/dist/
docs/site/.vitepress/cache/
docs/site/public/showcase-assets/
docs/site/public/logo.svg
docs/site/public/favicon.png
IGNORE

# Nothing private may leave: internal hosts, home directories, chat links, task ids.
if grep -rInE 'xuhao3e8|wuying|\.ts\.net|feishu\.cn|gitlab\.soar-lab|/home/[a-z0-9_]+/|100\.119\.|10\.96\.|krill|SWB-[0-9]+|@(gmail|qq|163|outlook)\.' \
    --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=vendor --exclude=export_public.sh --exclude=build_index.py "$dest"; then
  echo "error: private references found in the export (listed above)" >&2
  exit 1
fi
echo "public subset exported to $dest"
