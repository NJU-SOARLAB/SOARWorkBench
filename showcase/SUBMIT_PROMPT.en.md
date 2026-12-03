Please submit this SOAR Workbench (swb) project to the showcase at https://www.soar-lab.org/soar-workbench/ . The showcase is built from the showcase/ directory of the repository NJU-SOARLAB/soar-workbench, and a submission is a pull request. Follow the steps below and take every number from real files and command output, never from memory.

## 0. Check the preconditions
- The current directory is a swb project (it has robot.toml). Run `swb go` and confirm the checks pass and that build/assembly.glb and build/manifest.json exist. If a check fails, stop and tell me which one; do not submit a design with failing checks.
- Confirm that git, gh (signed in), node 18 or newer and python3 are available.

## 1. Prepare the repository
- Run `gh repo fork NJU-SOARLAB/soar-workbench --clone` somewhere outside the project directory and create the branch `showcase/<id>`.
- Read `showcase/README.md` and `showcase/tools/build_index.py` first. The script is the authoritative definition of an entry: fields, size limits, allowed licences. Then look at an existing entry such as `showcase/entries/biped25/`.
- Agree the entry id with me (lower-case letters, digits and hyphens, for example `hexapod-crawler`) and the title in English and Chinese.

## 2. Create the entry files (all in showcase/entries/<id>/)
- **Model**: in the repository root run `npm install --no-save @gltf-transform/cli@4`, then `node showcase/tools/optimize_glb.mjs <project>/build/assembly.glb showcase/entries/<id>/model.glb --level 1`. The result must be 8 MB or smaller; use `--level 2` if it is not. Add `--only <assembly path>` to show a single sub-assembly.
- **Cover**: `cover.jpg`, 4:3, about 1280 pixels wide, 600 KB or smaller. Prefer the hero view from `swb render`; without a GPU use an off-screen view from `swb view`.
- **Prompts**: this is the part that matters most, because readers will try to reproduce the design from it. From `requirements.md`, `ledger/requirements.jsonl` and our conversation, collect what I actually asked for and arrange it as a prompt that can be pasted straight into a Coding Agent. Keep my wording. Remove only private or internal details; do not polish it and do not add targets I never stated. Show me the result, and after I confirm write `prompt.en.md` and `prompt.zh.md` (one is the original, the other a faithful translation). If the work took several rounds of prompting, write one file per round and list them in order.
- **Gallery (optional)**: two to four images such as the concept image, a concept-versus-CAD comparison from the same camera, or the review sheet. JPEG, 600 KB or smaller each.
- **entry.json**: fill it in as the validator requires. `stats` holds at most six items; part count, mass and dimensions come from `build/manifest.json`, wall time from the real run records. `agent` names the Agent tool and the model. Confirm `license` with me (CC-BY-4.0 by default). `author` is the name and link I want credited.

## 3. Privacy check
Before committing, check the entry directory for local paths (/home/…, /Users/…), internal addresses and host names, keys or tokens, and other people's personal data. Images must be clean as well: crop address bars and path bars out of screenshots. I must have the right to publish the model and the images.

## 4. Validate
- Run `python3 showcase/tools/build_index.py` until it reports no errors. It rewrites `showcase/index.json`; commit that file too.
- Confirm that the validator reads a part count and a triangle count from `model.glb`.

## 5. Documentation page (optional, recommended)
Following `docs/site/en/showcase/biped25.md`, write `docs/site/en/showcase/<id>.md` and the Chinese page `docs/site/showcase/<id>.md`: what it is, key figures, the prompts, steps to reproduce, process and results, known shortcomings. If you write them, add `"docs": "showcase/<id>"` to entry.json.

## 6. Open the pull request
- Commit only `showcase/entries/<id>/`, `showcase/index.json` and, if written, the two documentation pages.
- Show me the pull-request title (`showcase: <English title>`) and body before pushing. The body has a one-sentence description, the cover image, the key figures, the Agent and model used, the licence, and three self-checks: the prompts are my real words, nothing private is included, the validator passes.
- After I confirm, push and run `gh pr create --repo NJU-SOARLAB/soar-workbench`, then give me the pull-request link.
