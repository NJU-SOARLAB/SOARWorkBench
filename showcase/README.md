# Showcase

Designs built with SOAR Workbench, shown as interactive 3D models on the
[project site](https://www.soar-lab.org/soar-workbench/#showcase) and in the
[documentation](https://www.soar-lab.org/soar-workbench/docs/en/showcase/). Each entry
ships the prompts that produced it, so a reader can try to reproduce the design.

| Path | Purpose |
| --- | --- |
| `entries/<id>/` | One design: `entry.json`, `model.glb`, `cover.jpg`, prompt files, optional gallery images |
| `index.json` | Generated from the entries; the site reads only this file |
| `order.json` | Featured order and the number of open slots shown on the site |
| `tools/build_index.py` | Validates every entry and rewrites `index.json` |
| `tools/optimize_glb.mjs` | Slims a workbench `build/assembly.glb` for the web |
| `SUBMIT_PROMPT.en.md`, `SUBMIT_PROMPT.zh.md` | A prompt that lets a Coding Agent prepare and submit an entry |

## Add your design

The short way: open your swb project in a Coding Agent and paste
[`SUBMIT_PROMPT.en.md`](SUBMIT_PROMPT.en.md) ([中文](SUBMIT_PROMPT.zh.md)). The
[submission guide](https://www.soar-lab.org/soar-workbench/docs/en/showcase/contribute.html)
describes the same steps for doing it by hand, with the entry format and the review
criteria.

```bash
npm install --no-save @gltf-transform/cli@4
node showcase/tools/optimize_glb.mjs path/to/build/assembly.glb showcase/entries/<id>/model.glb --level 1
python3 showcase/tools/build_index.py
```

Entry content is published under the Creative Commons licence named in its
`entry.json`.
