# Tutorial 3: Agent-Driven CAD-CAE Co-Optimization (SR-100 Reaction-Wheel Mount)

This tutorial is based on the real engineering record of optimizing the **SR-100 space robot prototype (926–938 parts / ~94.9 kg / 30 DOF)**. It is written for mechanical engineers and agent developers using SOAR Workbench, and shows the full working method: **an engineer's intuition spots a problem → several agents divide the work → parametric CAD and 3D tetrahedral FEM in one loop → an independent blind review sends it back → 15 automated gates report what is still open**.

::: info About the project files
The SR-100 robot project is not part of this release. The commands on this page are kept as examples of the working method; all numbers and images come from the actual run records. A publicly viewable entry for this case is in [Showcase: Wheel Mount CAD-CAE Optimization](../showcase/wheel-mount-cae.md).
:::

> **Current state of the work**: two autonomous `swb run` runs have been completed (`20261127-030332-881d` and `20261127-035817-fbe1`). With beam-face boundary conditions, the first natural frequency of the four wheel mounts rose about **6×**, the 12g launch-load safety factor went from **0.59 (yield failure)** to **3.36–6.07**, torsional stiffness rose **14×–26×**, and the 20 W steady-state temperature rise dropped **79%**. At the same time the 15 automated gates found **3 blocking issues still open** (stress mesh convergence >10% on wheels Y/Z/D, cutter-holder access interference in deep pockets of the one-piece part, and assembly-path collisions in a 9-operation assembly sequence) and a new finding on **main-frame compliance**. The controller therefore held back adoption under `--adopt on_pass`, and the main project stays at `v0022-433bf963`, waiting for the next round with a split CNC design.

---

## 1. Why one-way CAD is not enough: the agent-driven CAD-CAE loop

In complex spacecraft and robot structures, static Tier-0 geometry checks (no penetration, no floating parts, mass within budget) are far from sufficient: a bracket that looks "fully closed with zero interference" can fail under a 12g launch load, high-frequency rotor micro-vibration and 20 W of vacuum heat conduction.

SOAR Workbench chains **the engineer's judgment**, **a coordinating agent**, **an execution agent for parametric CAD + 3D FEM (Codex)** and **an independent blind reviewer with no design context** into a deterministic loop:

```mermaid
flowchart LR
    H["① Engineer reviews in the viewport\nraises structural / thermal / stiffness concerns"] --> C["② Coordinating agent splits the task\nlocks process preferences and hard gates"]
    C --> D["③ Design agent (Codex)\nedits parametric CAD + runs 3D FEM"]
    D --> G["④ Controller builds and checks independently\nB-Rep hashes + 11 checks + 5 calc cards"]
    G --> R["⑤ Independent blind reviewer\nreads the review packet only + process/assembly critique"]
    R -->|"revise / gates not all passed"| D
    R -->|"accept and 15/15 gates green"| A["⑥ on_pass adoption\nwith pre_adopt / adopt snapshots"]
```

The architecture rests on three invariants:

1. **Single source of truth bound to B-Rep hashes**: the FEM solver reads the exact OCCT `.brep` solids exported to `build/` by each parametric build, and the measured mass and inertia from `build/manifest.json`. Once a line of CAD code changes the B-Rep SHA-256 digest, the old CAE report is invalid — no "changed the model, forgot to rerun".
2. **Isolated blind review (no author justification)**: the independent reviewer reads only the incremental patch, calc card data, multi-view shaded images and the check list in `review_packet/`, without the designer's self-defense, and looks for hidden engineering defects such as closed internal cavities, idealized boundary conditions, insufficient tool access and conflicting assembly order.
3. **Honest gates and non-destructive isolation**: every trial happens in the isolated copy `runs/<run_id>/candidates/A/work/`; only when the hard gates, all calc cards and the independent review pass together does `--adopt on_pass` write back to the main project, with two pinned snapshots `pre_adopt` and `adopt`.

---

## 2. The starting point: three engineering concerns found in the 3D viewport

The optimization did not start from a long simulation specification but from a screenshot the engineer took while rotating and zooming into the four-wheel reaction-wheel bay in the middle of SR-100 in the SOAR Workbench 3D viewport.

![SR-100 initial reaction-wheel mount, screenshot from the 3D viewport review](/images/cad_cae_01_problem_origin.jpg)

The close-up shows that in the baseline (`v0022-433bf963`, build `1aa3c72b`) each of the four flat direct-drive reaction wheels (measured `3.006 kg` each, rated `5500 rpm`, i.e. a rotor excitation band of `0–91.7 Hz`) sits in a heavily lightened thin rectangular frame, hung from the shared central crossbeam `structure/y_crossbeam_shared` by two long, thin cantilever plates on one side only. The engineer pointed out three serious risks on the spot and asked for real CAE to settle them:

1. **Blocked heat path**: the area under the wheel center is almost entirely cut away, so the 20 W of motor and driver dissipation must pass through the narrow frame and then squeeze through two thin cantilever strips to the beam — no effective cold plate and no dual conduction path in vacuum;
2. **Cantilever without an outer support, prone to resonance**: there is no outer secondary support; the heavy wheel hangs at the end of thin strips, so the first mode is likely to fall right into the `0–91.7 Hz` wheel-speed excitation band;
3. **Questionable stiffness for reaction torque**: the `0.55 N·m` peak attitude-control torque returns to the main frame through thin cantilevers with too much torsional compliance, which can reduce attitude-control bandwidth and couple with micro-vibration.

---

## 3. Starting the agent optimization: the dispatch command and the 3D FEM pipeline

### 3.1 Time-boxed autonomous iteration (`swb run start`)

The coordinating agent does not touch a single line of CAD or FEM code. It wraps the engineer's words and hard gates into a goal and calls `swb run start` to drive **Codex (`gpt-6.2-astra / high`)** through the "design + 3D FEM + independent blind review" loop:

```bash
cd robots/sr100_whole   # robot project directory (not public)
swb run start \
  --goal "$GOAL" \
  --minutes 60 \
  --rounds 2 \
  --candidates 1 \
  --finalize-reserve-pct 15 \
  --designer codex --model-designer gpt-6.2-astra --effort-designer high \
  --reviewer codex --model-reviewer gpt-6.2-astra --effort-reviewer high \
  --adopt on_pass \
  --mechanism off
```

> Options, the event stream and resuming are described in [The autonomous iteration engine (`swb run`, Chinese)](/guide/engine); the built-in templated CAE and two-version simulation export are in [CAE analysis and simulation export (Chinese)](/guide/cae-and-sim).

### 3.2 3D tetrahedral FEM built directly on the exact B-Rep

For the coupled boundary conditions of the four inclined wheel mounts, the execution agent wrote a reproducible 3D tetrahedral FEM solver and engineering calc cards inside the project, bound to the B-Rep hashes (using a pre-cached `uv run --offline --with gmsh==4.15.2 --with scipy==1.18.1`):

- **Solver core**: `calc/fem/wheel_mount.py` (469 lines) meshes the exact `.brep` into first-order Gmsh tetrahedra (AL6061-T6: $E = 68.9\text{ GPa}$, $\nu = 0.33$, $\rho = 2700\text{ kg/m}^3$, $\sigma_y = 276\text{ MPa}$, $k = 167\text{ W/(m}\cdot\text{K)}$), reads the exact wheel mass (`3.0059 kg`), center of mass and inertia tensor from `build/manifest.json`, and solves in one pass:
  1. **Modal analysis**: sparse generalized eigenvalue solve for the first natural frequency $f_1$ (gate $\ge 120\text{ Hz}$);
  2. **12g three-axis launch load**: independent 12g inertial loads along X / Y / Z, envelope von Mises stress and safety factor $SF = \sigma_y / \sigma_{\text{vM,max}}$ (gate $SF \ge 2.0$);
  3. **0.55 N·m reaction-torque torsion**: torsional stiffness about the spin axis $k_\theta = T / \Delta\theta$ (gate $\ge 50{,}000\text{ N}\cdot\text{m/rad}$) and torsional stress;
  4. **20 W steady-state vacuum conduction**: the wheel housing and mount meshes are non-matching; three contact conductances (housing/cold plate, mount/crossbeam, mount/longeron at `3000 / 3500 / 2500 W/(m²·K)`) are assembled with three-point Gauss integration, giving the maximum temperature rise $\Delta T$ (gate $\le 30\text{ K}$), thermal resistance $R_{\text{th}}$ (gate $\le 1.5\text{ K/W}$) and the heat split between crossbeam and longeron;
  5. **Reaction balance and static condensation of a flexible frame**: force balance error `< 1e-3 N` and moment balance `< 1e-4 N·m` are enforced; shear and unloading forces at each support and the slip safety factor $SF_{\text{slip}}$ (gate $\ge 1.5$) are reported; a 12-DOF static condensation of the two `30×30×2` longerons and the shared crossbeam additionally screens the sensitivity to main-frame compliance.
- **Process and assembly audit**: `calc/fem/wheel_mount_audit.py` (179 lines) with six joint strength checks (7075-T6 lower clamp bending, internal thread shear, A4-80 bolt proof load, square-tube web bearing, …), an access check for a Ø3 mm end mill (32 mm stick-out + Ø16 mm holder), and an FCL BVH swept-solid collision check over a 9-operation assembly sequence.
- **Hash-checked calc card**: `calc/wheel_mount_cae.py` (384 lines) verifies 40 B-Rep SHA-256 digests part by part, compares the `v0022` baseline with the current build, and judges convergence over mesh refinement (150k → 280k tetrahedra).

---

## 4. Three design stages: from "a thin frame that breaks and overheats" to "pure-CNC dual-path I-beams"

The two `swb run` runs show the full engineering trajectory: CAE drives a change of configuration → the blind review catches a manufacturing trap → the design is rebuilt under process constraints.

![Wheel X mount, three design stages at the same angle](/images/cad_cae_02_bracket_3stage.png)

### Stage 0: baseline diagnosis (`v0022-433bf963`) — 3D FEM confirms the engineer's intuition

Recomputing the original mount with the same 3D tetrahedral FEM quantified all three concerns:

- **Resonance**: the first natural frequency of wheels X / Y is only **`20.93 / 21.07 Hz`** (Z / D only `34.6 Hz`), inside the `0–91.7 Hz` rotor band;
- **Yield at launch**: under 12g the peak stress on wheels X / Y reaches **`425.5 / 471.5 MPa`** (above the AL6061-T6 yield strength of `276 MPa`), safety factor **`SF = 0.65 / 0.59 < 1.0`**;
- **Blocked heat path and very low torsional stiffness**: 20 W steady-state rise **`101.1 K`** (thermal resistance `5.05 K/W`); torsional stiffness under `0.55 N·m` only **`2,068 N·m/rad`**.

### Stage 1: Codex's first topology change (`20261127-030332-881d`) and the blind review's rejection

In the first round Codex addressed the common root cause of the structural and thermal problems: it removed the hollow thin frame and one-sided cantilevers and introduced **a Ø90 mm solid cold plate, crossed hat-section ribs, a closed box-section conduction spine and an outer braced U-rail hook**, sharing load and heat between the shared crossbeam and the main-frame longerons. The metrics jumped by an order of magnitude (worst-case $f_1: 20.9 \to 147.9\text{ Hz}$, $k_\theta: 2.1 \to 105.7\text{ kN}\cdot\text{m/rad}$, $\Delta T: 101.1 \to 16.9\text{ K}$), and the robot became 90 g lighter.

But **the independent blind reviewer (`rounds/1/A/review.json`) returned `revise`**, naming three hard defects:

1. **Closed internal cavities that cannot be CNC-machined**: the box spine (4.8 mm wall) and the outer brace (1.8 mm wall) formed fully closed cavities inside a single `process="cnc"` part, unreachable by any cutter;
2. **Idealized boundary and fastening**: the outer side relied on a single M5×10 set screw pressing on the longeron from below, with no check of wrench clearance, slip resistance or interface contact resistance;
3. **Stale hash from a last-minute change**: to lift the Z wheel's 12g safety factor from `1.78` above `2.0`, the rib-end transition was changed near the deadline without rerunning CAE, which failed the hash check.

### Stage 2: rebuilt after the engineer chose pure CNC (`20261127-035817-fbe1`, build `d3cfe4cc`)

After the engineer confirmed **option A (fully CNC-machinable)**, Codex rebuilt the design systematically in the second run (`subsystems/reaction_wheels.py`, 228 lines):

- **Open I-sections without closed cavities**: the spine and outer brace became open I-sections with real corner-relief radii (`_i_section()`, machinable from both sides), with a central round cold plate on the back, crossed diagonal T-ribs and forked ribs running straight to the crossbeam; every wheel seat is a single shell (`shells = 1`);
- **A reliable 7075-T6 two-bolt longeron toe clamp**: the set-screw rail hook was replaced by a seat on top of the longeron with a 12 mm **7075-T6 lower clamp plate held by two M5 bolts (`rail_jaw`)** below, forming a high-leverage clamp with two inner heel blocks (lever ratio `0.445`, `3200 N` preload per bolt, `2848 N` clamping force at the toe); all 40 bolts pass the wrench-access check with a low-profile ratchet including its drive head;
- **Real contact resistance and refined recomputation of all four wheels**: with the three bolted contact conductances included, the maximum temperature rise stays at **`19.94–21.30 K`** (the crossbeam carries ~79–80% of the heat, the longeron ~20–21%), and the robot mass stays at **`94.8962 kg ≤ 95.0 kg`** (only **3.9 g** more than the `94.8923 kg` of `v0022`).

![The four-wheel assembly and the Wheel X clamp before and after, at the same angle](/images/cad_cae_03_assembly_before_after.png)

---

## 5. 3D finite-element fields and multi-load-case comparison

The figure below was computed and plotted with `calc/fem/wheel_mount.py` on the exact Wheel X `.brep`: the left column is the `v0022` baseline mount, the right column the `d3cfe4cc` pure-CNC open I-beam mount, with identical color scales per row. The **425.5 MPa red yield band** at the roots of the two thin cantilevers and the **101.1 K bright-yellow hot zone** over the whole baseline frame become uniformly low stress (`56.1 MPa`) and low temperature rise (`21.2 K`) on the optimized dual-path I-beam mount.

![Wheel X mount: 3D tetrahedral FEM stress and temperature-rise fields, before and after](/images/cad_cae_04_fem_3d_fields.png)

### Key metrics for all four wheels

| Metric (worst wheel) | Baseline cantilever (`v0022`) | Codex R1 closed box beam | Codex R2 pure CNC (`d3cfe4cc`) | Gate / status |
| :--- | :---: | :---: | :---: | :--- |
| **First natural frequency $f_1$ (beam-face boundary)** | `20.93 Hz` (X) | `147.89 Hz` (D) | **`127.98 Hz`** (Z/D) | `≥ 120 Hz` · **PASS** |
| **12g three-axis load safety factor $SF$** | `0.585` (Y, `471.5 MPa`) | `1.777` (Z, `155.3 MPa`) | **`3.365`** (Y, `82.0 MPa`) | `≥ 2.0` · **PASS** |
| **0.55 N·m torsional stiffness $k_\theta$** | `2,068 N·m/rad` (X) | `105,748 N·m/rad` (X) | **`54,180 N·m/rad`** (Y) | `≥ 50,000` · **PASS** |
| **20 W steady-state rise / thermal resistance** | `101.10 K / 5.05 K/W` | `16.92 K / 0.85 K/W` (no contact resistance) | **`21.30 K / 1.07 K/W`** (with contact resistance) | `≤ 30 K / ≤ 1.5` · **PASS** |
| **Minimum slip factor of the longeron clamp $SF_{\text{slip}}$** | no outer support | not checked | **`1.609`** (Y, $\mu=0.20$) | `≥ 1.5` · **PASS** |
| **Robot nominal mass / mass of 4 mounts** | `94.892 kg / 1.959 kg` | `94.80 kg / 1.866 kg` | **`94.896 kg / 1.963 kg`** | `≤ 95.0 / ≤ 2.05 kg` · **PASS** |

- **Data sources**: baseline and R2 per-wheel details from `runs/20261127-035817-fbe1/candidates/A/work/build/calcs.json` (build `d3cfe4cc369ba248`, solid digest `1a250f7d...`); R1 details from `runs/20261127-030332-881d/candidates/A/work/build/wheel_mount_cae_report.json`. All 11/11 static checks of the robot (including a 186-pose FCL sweep of head folding and the 30 actuated DOF) show no regression.

![SR-100 four-wheel mount: quantitative evolution of the agent-driven CAD-CAE optimization](/images/cad_cae_05_metrics_evolution.png)

---

## 6. What the trust layer is for: why the 15 gates held back "good-looking numbers"

Looking only at `127.98 Hz`, `SF 3.36`, `21.30 K` and 11/11 static checks in the table, the pure-CNC design might seem ready to be declared done. Under the workbench's trust layer and the independent blind review, however, Codex built a strict audit in the second round (`calc/fem/wheel_mount_audit.py`) that **reported 3 engineering blockers as still open and marked `wheel_mount_cae` as `FAIL`**, which made `--adopt on_pass` hold back the adoption:

![SOAR Workbench trust layer: 15 automated gates, joint checks and mesh convergence](/images/cad_cae_06_audit_gate_summary.png)

### Three real blockers and one system-level finding

1. **[Blocker 1] Solid-path collisions in the assembly sequence (`装配次序: false`, *assembly order*)**: static placement has 0 interference and all 40 bolts have ratchet swing room once in place, but the FCL sweep of the 9 actual insertion operations found 22 colliding pairs — the Z/D crossbeam clamps and bolts hit the opposite Y/X wheel seats during insertion, and when the shared crossbeam with its 4 integral seats is lowered into the main frame from the open top, all 4 seats hit the frame.
2. **[Blocker 2] Local cutter-holder interference on the one-piece part (`代表铣削面: false`, *representative milled faces*)**: the closed cavities are gone (`shells = 1`), but the cold plate, I-section spine, forked ribs and outer brace are still one piece, and the Ø3 mm end mill (32 mm stick-out + Ø16 mm holder) access check finds holder interference at the forked-rib roots and at the foot of the outer brace.
3. **[Blocker 3] Peak stress not converged on 3 wheel seats because of sharp corners (`收敛: false`, *converged*)**: refining from ~150k to ~284k tetrahedra, the natural frequencies (`< 2.7%`) and thermal resistance (`< 0.5%`) have converged, but the 12g peak stress on wheels Y / Z / D changes by **`44.4% / 26.8% / 27.6%`** between successive meshes (above the `10%` convergence limit) — a typical stress singularity at sharp internal corners.
4. **[System-level finding] Main-frame compliance becomes the next bottleneck**: coupling the mounts to a simplified flexible frame of the two `30×30×2` longerons and the shared crossbeam (four corners fixed; upper truss and panel stiffness not yet included), the system's first natural frequency drops from `128 Hz` with beam-face boundaries to **`53.51–65.61 Hz`** (back inside the `0–91.7 Hz` wheel-speed band), and torsional stiffness drops to **`19,642–29,443 N·m/rad`**. The blind review also noted that the bolt material table should be unified from `SUS304` to `A4-80`, and that the robot's nominal mass margin is only `104 g`.

---

## 7. How to reproduce, and what the next round should close

### 7.1 Reproducing the checks, renders and FEM reports

The SR-100 robot project is not part of this release, so the commands below cannot be run as they are. They show the general way to review an autonomous run on any project: read the run reports, then render off-screen and recompute calc cards inside the candidate working copy, without touching the main project. Images, numbers and a description of the case itself are in [Showcase: Wheel Mount CAD-CAE Optimization](../showcase/wheel-mount-cae.md).

```bash
# 1. Full reports and patches of both autonomous runs (the main workspace v0022-433bf963 is untouched)
cd robots/sr100_whole
swb run report 20261127-030332-881d
swb run report 20261127-035817-fbe1

# 2. Off-screen render of one wheel mount close-up (or the four-wheel assembly) in the candidate workspace
swb -C runs/20261127-035817-fbe1/candidates/A/work \
  view --node reaction_wheels/wheel_X/beam_carrier --az 145 --el 22 --size 1000

# 3. Recompute all 5 engineering calc cards (3D tetrahedral FEM, joint checks, tool path and assembly sweeps)
swb -C runs/20261127-035817-fbe1/candidates/A/work calc --json
```

### 7.2 Next iteration toward final release

The 3 blockers and the frame finding reported by these two runs make the next Codex round clear:

- **Split the mount into pure-CNC parts**: divide the one-piece seat spanning both beams into **2 bolted CNC parts** (cold plate/crossbeam main seat + a separately removable outer brace), and change the insertion direction of the Z/D crossbeam clamps, removing both the **cutter-holder interference** and the **9-operation assembly-path collisions** at the source;
- **Fillet the rib roots to remove the singularities**: add real milling fillets at the rib roots and boss transitions where stress peaks, bring the peak-stress change between refined meshes below **`≤ 10%`** on all four wheels, and register the fastener material as `A4-80` in `tree.json`;
- **Verify with the real frame and reinforce if needed**: include the existing `structure/upper_truss` and the panel supports in the coupled model to check the installed natural frequency; if it still falls in `0–91.7 Hz`, reinforce the shared crossbeam `structure/y_crossbeam_shared` or add braces until the combined mount-and-frame frequency clears the rotor excitation band.

---

## 8. Key sources and evidence (paths inside the project)

All of these files live in the robot project directory (not part of this release). They are listed to show which reviewable artifacts one CAD-CAE co-optimization leaves behind:

- Parametric mount model (optimized candidate): `runs/20261127-035817-fbe1/candidates/A/work/subsystems/reaction_wheels.py`
- 3D tetrahedral FEM solver: `runs/20261127-035817-fbe1/candidates/A/work/calc/fem/wheel_mount.py`
- Joint / tool-path / assembly-sweep audit: `runs/20261127-035817-fbe1/candidates/A/work/calc/fem/wheel_mount_audit.py`
- Hash-bound CAE calc card: `runs/20261127-035817-fbe1/candidates/A/work/calc/wheel_mount_cae.py`
- Both autonomous runs and blind reviews: `runs/20261127-030332-881d/` and `runs/20261127-035817-fbe1/`
