<p align="center">
  <img src="web/assets/logo.png" width="116" alt="SOAR Workbench logo">
</p>

<h1 align="center">SOAR Workbench</h1>
<h3 align="center">Mechanical design workbench for Coding Agents building large robots and spacecraft</h3>

<p align="center">
  <a href="https://www.soar-lab.org/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/institutions-dark.png">
      <img src="assets/institutions.png" width="440" alt="Nanjing University · SOARLAB@NJU">
    </picture>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Source-coming_late_2026-E8562A?style=flat-square" alt="Source release: late 2026">
  <a href="https://www.soar-lab.org/soar-workbench/"><img src="https://img.shields.io/badge/Website-soar--workbench-0F2F48?style=flat-square" alt="Project website"></a>
  <a href="https://www.soar-lab.org/soar-workbench/docs/en/"><img src="https://img.shields.io/badge/Docs-VitePress-1F8EA3?style=flat-square" alt="Documentation"></a>
  <a href="https://www.soar-lab.org/soar-workbench/#showcase"><img src="https://img.shields.io/badge/Showcase-3D_in_the_browser-1F8EA3?style=flat-square" alt="3D showcase"></a>
  <img src="https://img.shields.io/badge/CAD-parametric_OCCT_%7C_BREP_%7C_STEP-0F2F48?style=flat-square" alt="Parametric OCCT CAD">
  <img src="https://img.shields.io/badge/Agents-Codex_CLI_%7C_Claude_Code-0F2F48?style=flat-square" alt="Codex CLI and Claude Code">
</p>

<p align="center">
  <b>English</b> &nbsp;·&nbsp;
  <a href="README.zh.md">简体中文</a> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/">Website</a> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/docs/en/">Docs</a> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/#showcase">Showcase</a> &nbsp;·&nbsp;
  <a href="#put-your-design-on-the-showcase">Submit your design</a>
</p>

---

> **Coming soon.** The source code will be published in this repository in late 2026. The
> [project website](https://www.soar-lab.org/soar-workbench/), the
> [documentation](https://www.soar-lab.org/soar-workbench/docs/en/) and the showcase are
> already online and are built from this repository. Star or watch it to hear about the release.

**SOAR Workbench** (`swb`) is developed by **SOARLAB at the School of Intelligence Science
and Technology, Nanjing University**. It lets Coding Agents such as Codex CLI and Claude
Code take a written brief to a machine that can be manufactured, assembled and simulated,
with an engineer pointing the way. An Agent that only writes modelling code produces
something that looks right; the workbench adds what makes it right: a design tree on disk,
deterministic checks on every build, FEM, and export for the shop floor and the simulator.

<table>
  <tr>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/en/showcase/apollo-lm.html"><img src="showcase/entries/apollo-lm/cover.jpg" alt="Apollo 11 lunar module LM-5"></a></td>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/en/showcase/biped25.html"><img src="showcase/entries/biped25/cover.jpg" alt="biped25 desktop biped"></a></td>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/en/showcase/wheel-mount-cae.html"><img src="showcase/entries/wheel-mount-cae/cover.jpg" alt="SR-100 reaction-wheel mount"></a></td>
  </tr>
  <tr>
    <td><b>Apollo 11 LM-5 “Eagle”</b><br>1:1 replica, 386 parts, 15,124 kg. One 22.5-minute Agent run took it from 106 to 364 parts.</td>
    <td><b>biped25 desktop biped</b><br>26 cm, 12 bus servos, 299 parts. From a concept image to L4 release for manufacture overnight.</td>
    <td><b>SR-100 reaction-wheel mount</b><br>CAD and FEM in one loop: first mode 20.9 → 128.0 Hz at the mount, 12 g safety factor 0.59 → 3.36.</td>
  </tr>
</table>

Each of these opens as an interactive 3D model on the
[showcase](https://www.soar-lab.org/soar-workbench/#showcase), next to the prompts that
produced it.

## What it does

- **A design tree on disk.** Whole machine → subsystems → sub-assemblies → parts, with one
  file per sub-assembly and one function per part. Every node carries its skeleton frame,
  envelope, mass budget and a maturity level from `L1` (concept layout) to `L4` (release for
  manufacture).
- **Three nested loops.** A minute-scale AIGC concept loop that compares concept images
  with CAD renders from the same camera; a seconds-to-minutes Agent loop per sub-assembly
  (edit the source, build, check, measure); and layered integration rounds for the whole
  machine.
- **Deterministic checks on every build.** `swb go` builds, computes mass and centre of
  mass, and runs 11 checks, among them watertight solids, mass budget, exact OCCT Boolean
  interference, contact connectivity, keep-out zones, envelopes and interfaces, and the
  acceptance criteria of each requirement. The summary is 25 lines or fewer and reports
  what changed since the last build.
- **A 3D workbench in the browser.** Structure tree, section, explode and measure; click a
  part to get its source location; mark a region with a brush; snapshot versions and roll
  back without losing work.
- **CAE.** Built-in static FEM on a coarse and a fine mesh, motion sweeps and a simplified
  vacuum thermal network; anything beyond that is a calculation card in the project, such
  as the tetrahedral FEM for modes, overload, torsion and conduction that the Agent wrote in
  the reaction-wheel case. A result that cannot be trusted is reported as `not_credible`.
- **Export.** Per-part STEP, hidden-line drawings (SVG, 1:1 DXF, PDF), print-oriented STL
  and a hierarchical BOM for the shop; an articulated package and a rigid-body package for
  simulation, self-checked in MuJoCo and ready for Isaac.

## Changing a design

A change does not start by describing the whole machine again.

1. In the 3D viewport, click the part or circle the region.
2. The workbench maps it to one function in the source (`swb where <path>`), and the Agent
   edits that function.
3. `swb go` rebuilds and re-runs the checks.
4. Each iteration is a version snapshot that can be compared and restored.

The [design-change guide](https://www.soar-lab.org/soar-workbench/docs/en/guide/design-changes.html)
walks through it. The
[reaction-wheel mount case](https://www.soar-lab.org/soar-workbench/docs/en/showcase/wheel-mount-cae.html)
shows the same loop with FEM in it, including the round that an independent review Agent
rejected because no end mill could reach a sealed cavity, the three gates that were still
open when the run ended, and the frame flexibility that the analysis exposed.

## A first look at the commands

These work once the source is released.

```bash
swb go                      # build + mass card + deterministic checks, ≤ 25-line summary
swb view                    # off-screen orthographic views, no GPU needed
swb where <tree/path>       # source location, maturity and interfaces of a node
swb fem                     # static FEM with mesh-convergence verdict
swb export shop             # STEP, drawings, STL, BOM
swb export sim --profile all
swb version list            # snapshots; restore with `swb version restore <id>`
```

## Documentation

| | |
| --- | --- |
| [Quickstart](https://www.soar-lab.org/soar-workbench/docs/en/guide/quickstart.html) | The `swb` CLI, the browser workbench and the two ways to drive it |
| [Forward-design tutorial](https://www.soar-lab.org/soar-workbench/docs/en/guide/tutorial-forward-design.html) | From a brief and a concept image through `L1` to `L4` |
| [Reconstruction from photos](https://www.soar-lab.org/soar-workbench/docs/en/guide/tutorial-reverse-reconstruction.html) | Rebuilding an existing drone from calibrated images |
| [Design-change guide](https://www.soar-lab.org/soar-workbench/docs/en/guide/design-changes.html) | Point at a part, change one function, re-check, roll back |
| [CAD-CAE co-optimisation](https://www.soar-lab.org/soar-workbench/docs/en/guide/tutorial-cad-cae-loop.html) | The SR-100 reaction-wheel mount, start to finish |
| [Showcase](https://www.soar-lab.org/soar-workbench/docs/en/showcase/) | Models, key figures and prompts to reproduce each design |

## Put your design on the showcase

The showcase has open slots. Open your `swb` project in a Coding Agent and paste
[`showcase/SUBMIT_PROMPT.en.md`](showcase/SUBMIT_PROMPT.en.md)
([中文](showcase/SUBMIT_PROMPT.zh.md)); it slims the model, collects your prompts and key
figures, runs the validator and opens a pull request. The
[submission guide](https://www.soar-lab.org/soar-workbench/docs/en/showcase/contribute.html)
has the entry format and the review criteria.

## Repository layout

| Path | Content |
| --- | --- |
| `web/` | Landing page: one template and one copy file, rendered to English and Chinese by `web/build.py` |
| `web/viewer/` | The 3D showcase viewer (three.js, vendored in `web/vendor/`) |
| `showcase/` | Showcase entries, the validator and the submission prompt |
| `docs/site/` | VitePress documentation, Chinese and English |
| `scripts/site/assemble.sh` | Assembles landing page, showcase and docs into one static site |

To preview the site locally:

```bash
(cd docs/site && npm ci && SITE_BASE=/soar-workbench/ DOCS_BASE=/soar-workbench/docs/ SWB_DOCS_PUBLIC=1 npm run build)
scripts/site/assemble.sh _site/soar-workbench
python3 -m http.server --directory _site      # open http://127.0.0.1:8000/soar-workbench/
```

## SOARLAB space open-source stack

<p align="center">
  <img src="assets/space-stack-architecture-en.png" alt="Agent-driven space-robot stack" width="920">
</p>

| Pillar | Repository | Focus |
| --- | --- | --- |
| Perception | [NJU-SOARLAB/D2SLAM2.0](https://github.com/NJU-SOARLAB/D2SLAM2.0) | Collaborative SLAM for aerial swarms and powered-descent VIO on ROS 2 |
| Simulation | [NJU-SOARLAB/SOARSpaceLab](https://github.com/NJU-SOARLAB/SOARSpaceLab) | Orbital dynamics, dual-arm manipulation and VR teleoperation for space robots |
| Mechanical design | [NJU-SOARLAB/soar-workbench](https://github.com/NJU-SOARLAB/soar-workbench) | This repository |

## Citation

```bibtex
@software{soarworkbench,
  author       = {Xu, Hao and {SOAR Workbench contributors}},
  title        = {{SOAR Workbench}: A Mechanical Design Workbench for Coding Agents},
  organization = {SOARLAB, School of Intelligence Science and Technology, Nanjing University},
  year         = {2026},
  url          = {https://github.com/NJU-SOARLAB/soar-workbench}
}
```

## Licence

The licence of the source code will be announced with the release. Showcase entries are
published under the Creative Commons licence named in each `entry.json`. The site vendors
three.js under the MIT licence (`web/vendor/three/LICENSE`).

## Contact

[SOARLAB](https://www.soar-lab.org/), School of Intelligence Science and Technology, Nanjing University.
