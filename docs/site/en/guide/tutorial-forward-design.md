# Tutorial 1: Forward Design (from Concept to a High-Fidelity Spacecraft and Simulation Export)

::: info Source release
The source code is planned for open release on GitHub at the end of 2026. The commands on this page and the bundled examples (`examples/`, `benchmarks/`) are available from then on.
:::

This tutorial uses two real projects — the entry-level **SR-100 flat direct-drive reaction wheel (`examples/pilot_wheel`)** and the spacecraft-scale **Apollo 11 LM-5 lunar module (`apollo_lm`, 364 parts / 14 PBR materials / 15,123.65 kg)** — to walk step by step through a complete **forward mechanical design loop** with SOAR Workbench.

```mermaid
flowchart LR
    S1["① Project & hard-constraint contract"] --> S2["② AIGC concept target"]
    S2 --> S3["③ Layered parametric modeling"]
    S3 --> S4["④ swb go Tier-0 checks"]
    S4 --> S5["⑤ Same-angle visual comparison"]
    S5 -->|"not there yet"| S3
    S5 -->|"both pass"| S6["⑥ Render & dual export"]
```

---

## Step 1: Create the project, register hard constraints and initialize the contract

Forward design never starts by "just writing code for a box". It starts by writing down a **machine-checkable engineering contract and requirement ledger**.

### 1.1 Initialize the project skeleton (any directory)

After the global install (`bash scripts/install.sh`), a project can be created anywhere. The command registers and activates the project and **reuses or starts a 3D web workbench in the background**:

```bash
# Option A: create and initialize a new directory
swb project new ~/designs/my_lander \
  --id my_lander \
  --name "Lunar lander flight-model design"

# Option B: initialize inside an empty directory (also what an agent does after you open Codex)
mkdir -p ~/designs/my_lander && cd ~/designs/my_lander
swb init --id my_lander --name "Lunar lander flight-model design"
```

The command creates the standard layout:

```text
my_lander/
├── robot.toml           # budgets, locked purchased parts, envelopes/interfaces, keep-outs, CAE, joints, check tolerances
├── robot.py             # top-level assembly entry build(reg, config)
├── subsystems/          # modeling code split as "one file per sub-assembly, one function per part"
├── calc/                # engineering calculation cards (*.py)
├── concepts/            # AIGC brief brief.md, candidates and the picked target vision.png
├── ledger/              # verbatim requirements and decisions (requirements.jsonl, maintained by the CLI)
├── reference_assets/    # vendor STEP files and references (read-only, protected)
└── contract.lock.json   # snapshot of human-approved constraints (agents must not edit it)
```

### 1.2 The human registers hard targets and the contract

Only a human (`SWB_ACTOR=human`) can register a `constraint` and initialize or approve the design contract. With `examples/pilot_wheel`:

```bash
# Register hard constraints with machine-checkable criteria
SWB_ACTOR=human ./swb -C examples/pilot_wheel requirement add \
  "动量轮整机质量不超过 2.85 kg，轴向高度不超过 63 mm" \
  --kind constraint \
  --target reaction_wheel \
  --criterion "manifest.total_mass_kg <= 2.85" \
  --criterion "manifest.bbox.z <= 63 mm"

# Initialize the contract lock (from now on an agent that wants a larger budget must use swb contract propose and wait for approval)
SWB_ACTOR=human ./swb -C examples/pilot_wheel contract init --reason "freeze first-round targets"
```

### 1.3 Configure `robot.toml` (budgets, interfaces, keep-outs and joints)

`examples/pilot_wheel/robot.toml` shows a typical forward-design contract:

```toml
[robot]
id = "sr100"
name = "SR-100 扁平直驱动量轮先导模块"
stage = 4
base_groups = ["reaction_wheel/stator_assy/base_housing"]

[budgets]
mass_kg = 2.85
power_w = 95.0

[locks]
# Locked purchased parts: never scaled, true 1:1 shape and interfaces
parts = [
  "reaction_wheel/stator_assy/mn5008_motor",
  "reaction_wheel/bearing_set/bearing_6808",
]

[checks]
interference_tol_mm3 = 1.0
contact_gap_mm = 0.6

# Interfaces are defined once; base holes and M5 bolt layout both reference them
[interfaces.rw_mount]
kind = "bolt_pattern"
parent = "reaction_wheel"
sides = ["reaction_wheel", "spacecraft"]
tolerance_mm = 0.2
[interfaces.rw_mount.pattern]
holes_mm = [[-81.0, -81.0], [-81.0, 81.0], [81.0, -81.0], [81.0, 81.0]]
hole_d_mm = 5.5
spec = "4xM5 ISO4762, 162x162 mm"

# Wrench-access keep-out: nothing may block the four corner mounting screws
[[keepouts]]
name = "wrench_access_corner_1"
kind = "cylinder"
origin_mm = [81.0, 81.0, 12.0]
axis = [0.0, 0.0, 1.0]
radius_mm = 5.5
length_mm = 90.0
exempt_parts = ["reaction_wheel/fasteners/m5_mount_bolts*"]

# Joints (Isaac / MuJoCo exports generate both the articulated version and the rigid LoD)
[[kinematics.joints]]
name = "reaction_wheel_spin_joint"
type = "revolute"
origin_mm = [0.0, 0.0, 20.0]
axis = [0.0, 0.0, 1.0]
damping = 0.00015
max_torque_nm = 0.55
max_speed_rpm = 5500.0
child_parts = ["reaction_wheel/rotor_assy/*", "reaction_wheel/fasteners/m3_rotor_bolts*"]
```

---

## Step 2: AIGC concept exploration and locking the visual target

> **Why this step matters**
> In the Apollo 11 LM-5 runs, without the AIGC visual loop the model stayed at bare boxes and flat patches (a 106-part L1 model) even with mass and all engineering checks green. With `swb concept gen → pick → compare`, the same agent took the model to **359–364 parts with 14 PBR materials** in 22–29 minutes, keeping mass within ±0.36 kg and the MuJoCo inertia error `< 1.1e-7 kg·m²`.

### 2.1 Write the concept brief `concepts/brief.md`

Describe proportions, core components, surface layering, colors and materials, and the viewing angle in a few plain lines:

```markdown
# Apollo 11 LM-5 Eagle high-fidelity appearance brief
- Scale: ~7.0 m tall, ~9.4 m across the four legs; octahedral ascent-stage cabin over an octagonal descent stage
- Ascent stage: faceted cabin with slanted brows, deeply recessed triangular windows, front hatch, top docking tunnel and ring,
  four-quadrant truss RCS thrusters with black angled plume deflectors, top-mounted dual parabolic radar/high-gain antennas with tripod feeds
- Descent stage: segmented, wrinkled gold/copper Kapton MLI blankets, black-and-gold thermal contrast, recessed equipment bays,
  grated EVA porch with curved handrails and a 9-rung ladder, four stepped telescopic landing legs with Ø940 mm footpads, lunar contact probes
- Material and style: hard, realistic aerospace engineering look, no text or watermarks, front-right 45° / 20° elevation, seamless studio backdrop
```

### 2.2 Generate candidates in several directions and lock `concepts/vision.png`

```bash
# Generate 3 distinct candidates from the brief (add --ref for reference images)
./swb concept gen -n 3 --ref reference_assets/nasa_5961.jpg

# List candidates and paths (concepts/candidates/c001.png, c002.png, ...)
./swb concept list

# To refine, annotate one candidate and generate another round from it
SWB_ACTOR=human ./swb concept note c001 "窗框再深凹一点，下降级金箔分块更明显"
./swb concept gen -n 2 --from c001

# Lock the final visual target (copied to concepts/vision.png and logged in the ledger)
SWB_ACTOR=human ./swb concept pick c001 --reason "best balance of stage proportions, window depth and foil layering"
```

![The Apollo 11 LM-5 concept target generated with swb concept gen and locked](/images/apollo_vision.jpg)

The **图库** (*Gallery*) button in the workbench top bar offers the same workflow as forms: generate concepts, pick the target, compare at the same angle and render in Cycles:

![The workbench Gallery and visual workflow: AIGC imagination from the current view, generation from scratch, concept ↔ model comparison and studio rendering](/images/ui_workbench_gallery_aigc.jpg)

> **Pitfall: `swb concept gen` vs `swb concept explore`**
> - **`swb concept gen [--ref ...]`**: for starting from scratch, or for a large high-fidelity upgrade of the whole exterior.
> - **`swb concept explore --node <sub-system>`**: for **locally exploring housings or brackets** around precise purchased parts (motors, bearings, standard sensors). It builds a protection mask that paints `kind="purchased"` parts and `[locks].parts` white, and pastes the old model's pixels back into the protected area after generation.
> - **Caution**: if your old model marked the *housing itself* as `kind="purchased"` to lump mass for balancing (as the early L1 lunar module did), `explore` with paste-back puts the old boxes back into the new concept! Use `swb concept gen --ref ...` instead, or add `--no-paste` to `explore`.

---

## Step 3: Layered parametric modeling (L1 skeleton → L3 high-fidelity assembly)

The workbench follows **"one file per sub-assembly, one function per part"** and a **mass discipline for three kinds of parts**:

| Part kind `kind` | Used for | Mass rule | What is checked |
| :--- | :--- | :--- | :--- |
| `fabricated` (default) | Made-in-house structures, housings, brackets, flywheels | **Never pass `mass_kg` by hand**; mass = geometric volume × material density | Must be a single connected watertight solid; material from the standard library (`AL6061-T6 / AL7075-T6 / TC4 / SUS304 / BRASS-H62 / CFRP-T700 / PEEK / PLA / KAPTON-MLI`) |
| `purchased` | Bought-in motors, bearings, thrusters, standard payloads | `scale = 1.0`; per-unit `mass_kg` from the datasheet | Keep the true outline and mounting interfaces; can be locked in `[locks].parts` |
| `standard` | Screws, pins, washers and other standard fasteners | Computed from material or given per unit | Must declare `fastens=("partA", "partB")` to join the connectivity graph and exempt slight thread overlap |

### 3.1 Top-level entry and sub-assemblies (real code from `examples/pilot_wheel`)

The top-level `robot.py` only dispatches assemblies:

```python
from soar_workbench import PartRegistry, RobotConfig
from subsystems.reaction_wheel import assembly as reaction_wheel

def build(reg: PartRegistry, config: RobotConfig | None = None) -> str:
    reg.include(reaction_wheel, title="扁平直驱动量轮", description="SR-100 pilot reaction wheel")
    return "SR-100 flat nested-bearing MN5008 reaction wheel"
```

The sub-assembly `subsystems/reaction_wheel/rotor_assy.py` does the B-rep modeling and registers PBR finishes:

```python
import simplecadapi as scad
from soar_workbench import PartRegistry
from .geom import ring

TITLE = "转子组件"

def flywheel_rotor(reg: PartRegistry) -> None:
    rotor_raw = scad.union_rsolid(
        ring(26.0, 31.5, 17.5, z0=7.5),    # hub sleeve, fits the 6808 bearing outer race
        ring(30.5, 77.0, 3.6, z0=14.2),    # lightened web
        ring(76.2, 85.5, 29.0, z0=8.5),    # inertia rim, OD 171 mm
        ring(29.8, 32.6, 26.0, z0=25.0),   # drive post (clears the MN5008 outer rotor)
    )
    web_holes = scad.radial_pattern_rsolidlist(
        scad.make_cylinder_rsolid(13.5, 12.0, bottom_face_center=(53.5, 0.0, 10.0)),
        (0.0, 0.0, 0.0), (0.0, 0.0, 1.0), 6, 360.0,
    )
    pillar_win = scad.make_box_rsolid(12.0, 80.0, 16.0, bottom_face_center=(0.0, 0.0, 29.0))
    rotor = scad.cut_rsolid(
        rotor_raw, *web_holes,
        *[scad.rotate_shape(pillar_win, a, (0.0, 0.0, 1.0)) for a in (0.0, 60.0, 120.0)],
    )
    reg.add(
        name="flywheel_rotor", title="黄铜飞轮", material="BRASS-H62",
        solid=rotor, kind="fabricated", process="lathe", roughness="Ra 1.6",
        finish="brass_rotor",
    )
```

For multi-instance fasteners, pass a `list[Solid]` as `solid` and read the shared hole pattern from `ctx.interface("rw_mount")` instead of scattering hard-coded coordinates:

```python
def m5_mount_bolts(reg: PartRegistry, holes_mm) -> None:
    m5 = [scad.make_cylinder_rsolid(4.2, 4.5, bottom_face_center=(x, y, z + 6.5)) for x, y, z in holes_mm]
    reg.add(
        name="m5_mount_bolts", material="SUS304", solid=m5, kind="standard",
        finish="steel", assembly_unit="ISO4762-M5x16", fastens=("base_housing",),
    )

def build(reg: PartRegistry, ctx) -> None:
    mount = ctx.interface("rw_mount")
    m3_rotor_bolts(reg)
    m5_mount_bolts(reg, mount["holes_mm"])
```

Once modeled, the 3D viewport shows all 19 part definitions and instances in the tree on the left, and the right side sums the total mass (`2.995 kg / budget 3.200 kg`) and each part's share:

![The SR-100 flat direct-drive reaction wheel in the 3D viewport: assembly tree on the left, PBR solids and envelopes in the middle, mass breakdown on the right](/images/ui_workbench_sr100.jpg)

---

## Step 4: The single-command engineering loop (`swb go`) and visual refinement

After each sub-assembly, run the single command `swb go`:

```bash
# Build B-rep/STEP/STL/GLB + run calc cards + all Tier-0 checks + summarize the change since the last build
./swb go

# Build only one sub-assembly to iterate faster
./swb go --node reaction_wheel/rotor_assy
```

`swb go` prints compact feedback of at most 25 lines:
- **Mass and budget**: total mass, share per sub-assembly, margin against the contract budget;
- **Exact boolean interference**: when two parts overlap by more than `interference_tol_mm3`, the overlap volume and a **suggested direction and distance to separate them**;
- **Connectivity (no floating parts)**: a traversal from `base_groups` along physical contact and the `fastens` graph; any isolated part is reported with its nearest-neighbor distance;
- **Keep-outs / envelopes / requirement criteria / locked parts**: actual value against threshold, item by item.

### Same-angle visual iteration (at least 2 rounds)

Once all engineering checks are green, run `swb concept compare` to place the picked `concepts/vision.png` and the current CAD model side by side at the same angle, then use `swb view --sheet` to check all 9 directions for back-side gaps or missing detail:

```bash
# Concept target and current CAD side by side at the same angle (output in concepts/compare/)
./swb concept compare

# 3×3 off-screen shaded contact sheet (no Blender, no GPU, a few seconds)
./swb view --sheet
```

In the Apollo 11 LM-5 case, two rounds of `swb concept compare` let the agent refine **wrinkled, segmented 3D Kapton gold and copper MLI, deeply recessed triangular window frames, the docking-tunnel transition ring, four RCS plume deflectors, the dual parabolic antennas with tripod feeds and the 9-rung grated ladder**, while rebalancing internal ballast to hold the NASA wet mass (`15,123.65 kg`):

![Apollo 11 LM-5 same-angle comparison: concept target c001 vs the 364-part parametric CAD](/images/apollo_compare.jpg)

![Three-way comparison with and without the AIGC loop: original L1 model (106 parts) vs codex-cli-slim (364 parts) vs dsh-astra-slim (359 parts)](/images/apollo_3way_showdown.jpg)

---

## Step 5: Studio rendering, CAE checks, and manufacturing / simulation exports

When appearance and Tier-0 checks pass, run the delivery chain:

```bash
# 1. GPU Cycles studio render (hero image, three views, and a five-panel review sheet with the concept target)
./swb render --mode space     # hard deep-space lighting for spacecraft; use --mode ground for ground robots

# 2. Structural load FEM + motion sweep + thermal network (missing parameters are reported as not_credible, never a fake pass)
./swb fem --json

# 3. Shop package (per-part STEP + OCCT hidden-line three-view SVG / 1:1 DXF / PDF + STL in 6 orientations + tree BOM)
./swb export shop --json

# 4. Two-version simulation package (full articulated + rigid LoD) with an automatic MuJoCo 4.0 dynamic-equivalence check
./swb export isaac --json

# 5. Check that all delivered evidence matches the latest sources (not stale)
./swb evidence --json
```

![Apollo 11 LM-5 final GPU Cycles five-panel studio review sheet](/images/apollo_review_sheet.jpg)

![Apollo 11 LM-5 (364 parts) in the interactive 3D viewport: GLB-accelerated rendering, contract v2 approved and the 15,123.6 kg budget bar](/images/ui_workbench_3d_apollo.jpg)

> **Apollo 11 LM-5 forward rebuild, final results (`codex-cli-slim`)**:
> - Parts `106 → 364`, PBR finishes `7 → 14`, end-to-end time `22.5 min`;
> - Wet mass `15,123.65 kg` (`-0.36 kg` from the NASA baseline); all Tier-0 deterministic checks green (`10/10`; 0 interference, 0 floating parts);
> - MuJoCo full + rigid LoD self-check PASS, maximum inertia tensor deviation `1.08 × 10⁻⁷ kg·m²`.

---

## Step 6: Driving the agent in the Codex and DSH modes

### In Codex (`swb-codex`, started from any directory; good for end-to-end high-fidelity builds)

Run `codex` (or the lean launcher `swb-codex`) in a new or existing project directory — the globally installed `soar-workbench` skill takes effect, and `swb` starts or reuses the 3D web workbench on init and build. Give a clear, staged prompt:

```text
Complete the L3 high-fidelity forward design and delivery of this robot, in these stages:
1. Concept: read concepts/brief.md and robot.toml, run `swb concept gen -n 3`, show me the candidates and wait for my pick (or: you may review them yourself and lock the best with `swb concept pick <id>`).
2. Modeling: write SimpleCADAPI parametric code, one file per sub-assembly, no bare boxes; run `swb go` after each sub-assembly until all Tier-0 checks pass (0 interference, 0 floating parts, mass within budget).
3. Visual refinement: at least 2 rounds of `swb concept compare` and `swb view --sheet`, filling in detail and PBR finishes.
4. Delivery: run `swb render --mode space` (or ground), `swb export isaac` / `swb export shop`, and summarize `swb evidence` and the check metrics.
```

### In `dsh-astra-slim` (good for reviewing in the 3D viewport while chatting)

1. In `dsh --profile swb`, choose the **Mech Architect** preset;
2. Have the agent run `swb_concept(action="gen")` — the images **appear inline in the chat and in the Concept tab of the top bar**, and you lock one from the UI;
3. While modeling, every time the agent edits a `.py` source the harness triggers `swb go` and feeds the ≤25-line summary back to the model, with no need to ask for builds;
4. Rotate and section the model in the 3D viewport on the right; for any part you do not like, **right-click → 附到下一条消息** (*Attach to next message*) and type "widen this bracket by 4 mm and add R2 fillets" — the agent goes to the exact source line, edits it and rechecks. The whole flow is described in [Making Design Changes](./design-changes.md).

![DSH integrated web mode: the Mech Architect preset with the SOAR Workbench 3D viewport mounted on the right](/images/ui_dsh_integrated.jpg)
