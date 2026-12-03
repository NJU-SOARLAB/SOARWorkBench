# Contribute your project

The showcase collects projects built with SOAR Workbench whose prompts let someone else get a similar result. To contribute, open a PR against the GitHub repository `NJU-SOARLAB/soar-workbench` that adds an entry folder under `showcase/entries/`. The landing page and this documentation site read the same data, so a merged entry appears in both.

::: info
The source code is planned to be open-sourced on GitHub at the end of 2026; the commands below will work from then on.
:::

## Steps

1. **Get it working in your own `swb` project.** Every deterministic `swb go` check passes, and the key dimensions and mass fall within the ranges your prompt gives. Keep the prompts you actually gave the Agent, word for word.
2. **Compress the model.** The `build/assembly.glb` exported by the workbench carries several mesh levels and is too large to upload as is. The repository script keeps one solid level and the feature edges:

   ```bash
   npm install --no-save @gltf-transform/cli@4
   node showcase/tools/optimize_glb.mjs build/assembly.glb model.glb --level 1
   ```

   For a large vehicle, `--level 2` drops one more level, and `--only path,path` keeps only selected subassemblies. Part names and assembly paths are preserved; the viewer uses them for part labels.
3. **Create the entry folder** `showcase/entries/<id>/`, with `<id>` in lower-case letters, digits and hyphens. Put `entry.json`, the model, cover, prompts and process images in it, in the format below. Every file in the folder must be referenced by `entry.json`; the validator rejects stray files.
4. **Validate.** From the repository root run:

   ```bash
   python3 showcase/tools/build_index.py
   ```

   It checks fields, file sizes and references, and regenerates `showcase/index.json`. Commit only when it reports no errors.
5. **Open a PR.** Commit the entry folder together with the updated `showcase/index.json`, and say in the PR description what it is and which Agent and model you used.

## Entry fields

The validator `showcase/tools/build_index.py` is the authoritative definition of `entry.json`. The fields:

| Field | Requirement |
| --- | --- |
| `id` | Same as the folder name |
| `title`, `summary` | Bilingual objects `{"zh": …, "en": …}`; summary at most 70 Chinese characters and 40 English words |
| `tags` | Lower-case English tags such as `spacecraft`, `legged-robot`, `cae` |
| `author` | `name` required, `url` optional |
| `date` | `YYYY-MM-DD` |
| `license` | One of `CC-BY-4.0`, `CC-BY-SA-4.0`, `CC0-1.0` |
| `cover` | Cover image file name |
| `models` | At least one `{id, label, file}`; several models (e.g. before and after) can be switched in the viewer |
| `viewer` | Optional initial view `azimuth`, `elevation` (degrees) |
| `stats` | At most 6 `{label, value}` items a reader understands at a glance: part count, mass, size, degrees of freedom, time, key CAE figures |
| `agent` | Optional `harness`, `model`, `wall_time` |
| `prompts` | At least one `{label, file: {zh, en}}`; list multi-round prompts in order |
| `gallery` | Optional process images `{file, caption}` |
| `docs` | Optional path of the matching showcase page in this site |

Prompt files (`prompt*.md`) contain only the prompt text: keep the original words, remove only private information, add one opening sentence saying "use SOAR Workbench to create a project in the current directory and take it to level X", and put subheadings between separate pieces of original text. Provide one Chinese and one English file; the English is a faithful translation. The three entries on this site are working examples.

## Size and licence

- Each model file at most 8 MB, binary glTF 2.0 (`.glb`).
- Cover and process images at most 600 KB each; JPEG with the long side at most 1600 px is recommended.
- Each prompt file at most 64 KB.
- Entry content is published under the Creative Commons licence you choose in `license`. Submit only material you have the right to publish.

## Review criteria

- **Prompts are genuine and reproducible**: they are what was actually given to the Agent, and a maintainer following them gets a similar structure and key figures.
- **No private or internal information**: no internal addresses, local paths, keys or personal contact details, and no references to private files readers cannot get. The validator catches some of this (local paths, private IPs, token-like strings); the rest is checked by hand.
- **The model opens in the viewer**: preview the documentation site locally and confirm the model on the showcase page loads, rotates and shows part labels.
- Unfinished or unverified parts are stated plainly on the showcase page.

## Submission prompt for your Agent

If you would rather not do it by hand, give the following to your coding Agent in the project directory; it compresses the model, builds the entry and runs the validator, and you review the result before opening the PR.

<<< @/../../showcase/SUBMIT_PROMPT.en.md{md}
