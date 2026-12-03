# Tutorial 2: Reconstruction from Photos and Video (the AM1 Manipulation Drone)

::: info Source release
The source code is planned for open release on GitHub at the end of 2026. The commands on this page and the bundled examples (`examples/`, `benchmarks/`) are available from then on.
:::

When all you have are **photos, multi-view video, vendor drawings or a mix of vendor assets (URDF / Xacro / `.dae` / `.stl` / multi-solid `.step`)**, and you need a high-fidelity digital twin at true 1:1 scale that supports multi-pose kinematic checks and exports straight to `.blend` and the 3D viewport, use the workbench's **hybrid reconstruction flow**.

This tutorial uses the bundled benchmark **AM1 quadrotor with a 3-DOF Delta parallel manipulator** (`benchmarks/am1_drone/README.md` and `benchmarks/am1_drone/reference_project/`) and covers the seven steps from asset audit through multi-view camera calibration and photo contour overlays to editable deliverables.

```mermaid
flowchart LR
    R1["① swb ingest scale audit"] --> R2["② Hybrid mesh + B-rep"]
    R2 --> R3["③ Record estimates & sources"]
    R3 --> R4["④ Contact sheet for rough view"]
    R4 --> R5["⑤ swb calibrate"]
    R5 --> R6["⑥ Photo contour triptych"]
    R6 -->|"offset / interference"| R2
    R6 -->|"all green"| R7["⑦ GLB / blend delivery"]
```

---

## Step 1: Ingest vendor assets and audit the scale trap (`swb ingest`)

The most damaging mistake in reconstruction is not a poor likeness but **getting the overall size wrong from the start**. In an old AM1 version, the URDF `display.launch` carried a display argument `scale:=0.5`, and the whole drone was built at half size (240 mm).

Whenever you receive an asset directory, URDF/Xacro, COLLADA `.dae`, `.stl` or multi-solid `.step`, **run `swb ingest` first**:

```bash
# Audit a URDF/Xacro directory (detects non-1.0 display scale traps in launch/xacro files)
./swb ingest reference_assets/am1_description/ --json

# Audit a COLLADA .dae, split connected components and read true bounding boxes in mm
./swb ingest reference_assets/drone.dae --scale-mm 1000 --json

# Audit a multi-solid purchased STEP (such as the 67-solid Gripper-A.step)
./swb ingest reference_assets/Gripper-A.step --json
```

**If the input is photos only (no CAD or URDF at all)**:
1. Find a **trustworthy physical reference** first: a datasheet value (for example the stator diameter of an MN5008 motor), a ruler, coin or standard fastener spacing, or a dimension given in the verbatim requirement;
2. If no dimension is known at all, **state the assumed reference explicitly** (for example `assumed motor spacing 210 mm`) and record every dimension scaled from it in `estimates`.

---

## Step 2: Hybrid modeling — reuse vendor meshes, complete with B-rep

The workbench **does not throw away existing vendor `.dae` / `.stl` / multi-solid `.step` files and redraw them as hand-made boxes**. The right approach is a **hybrid assembly of vendor meshes and SimpleCADAPI parametric B-rep**:

- **Carbon plates, arms, motor covers, Delta links and the 62-solid gripper that the vendor already provides**: read them with `soar_workbench.ingest`, split by connected component, apply rigid transforms, and add them to the assembly tree with `reg.add_mesh(..., kind="purchased")`;
- **Parts visible in photos but missing or modified in the vendor assets** (on the real AM1: the raised landing-gear outrigger frame, the yellow airframe-number label on the top plate, the four camera lenses, the compute board and the harness): model them precisely as `SimpleCADAPI 2.3.0` parametric B-rep and register them with `reg.add(...)`.

From the real code in `benchmarks/am1_drone/reference_project/subsystems/airframe.py` and `camera.py`:

```python
import math
import numpy as np
import simplecadapi as scad
from soar_workbench.ingest import transform_mesh

with reg.assembly("airframe", title="碳纤维机架与脚架"):
    # 1) Reuse connected components of the vendor drone.dae (main and lower carbon plates)
    b2 = assets.dae_components(2)
    reg.add_mesh(
        name="main_carbon_plate", material="CFRP-T300",
        mesh=(b2[0]["vertices"], b2[0]["faces"]),
        kind="purchased", finish="matte_carbon", mass_kg=0.052,
        title="机身主碳板", sources=["reference_assets/drone.dae"],
    )

    # 2) Calibrated against photos and video: flip the vendor top plate 180° about Z and raise it to the measured Z = 49.8 mm
    v8, f8 = assets.dae_mesh(8)
    roof_pivot = np.array([-2.94, 0.34, 46.06047], dtype=np.float64)
    v8_rot, f8_rot = transform_mesh(
        v8.astype(np.float64) - roof_pivot, f8,
        rpy=(0.0, 0.0, math.pi), translate=(-2.94, 0.34, top_z),
    )
    reg.add_mesh(
        name="top_carbon_plate", material="CFRP-T300", mesh=(v8_rot, f8_rot),
        kind="purchased", finish="matte_carbon", mass_kg=0.028,
        title="开窗碳纤维顶板",
        # 3) Record estimated/calibrated values with their basis and source; never pass an estimate off as known truth
        estimates=[{
            "name": "顶板上表面Z", "value": round(top_z, 2), "unit": "mm",
            "basis": "4K视频同机位标定", "source": "references/frame_0000.jpg",
        }],
        sources=["reference_assets/drone.dae", "references/photo_02.jpg"],
    )

    # 4) Complete photo-only details with SimpleCADAPI parametric B-rep
    lbl = scad.make_box_rsolid(10.2, 61.0, 0.35, bottom_face_center=(-55.44, 0.34, top_z))
    reg.add(
        name="am1_yellow_label", material="PLA", solid=lbl, kind="purchased",
        mass_kg=0.001, finish="safety_orange", title="机号黄标 AM1",
        sources=["references/photo_05.jpg"],
    )
```

> **Step 3 (provenance of estimates)**: every dimension read off a photo, scaled proportionally or filled in from engineering convention where hidden goes into `reg.add(..., estimates=[...], sources=[...])`. These fields flow into `build/manifest.json`, the properties panel of the 3D viewport and the independent review packet, so engineers can check them one by one.

![The AM1 reconstruction in the 3D workbench: selecting the white camera housing shows its table of estimated values, the source list and the Python source line in the right panel](/images/ui_workbench_am1_reverse.jpg)

---

## Step 4: Rough alignment of the first draft (`swb go --views sheet --like`)

Before precise camera calibration, or with only one oblique photo, **do not try `az/el` angles one by one** (it wastes rounds and context). Lock a rough view with one contact sheet:

```bash
# One 3×3 contact sheet (the first cell is the reference photo, the other 8 are labeled with az/el)
./swb go --views sheet --like references/photo_02.jpg

# After picking the closest azimuth/elevation, compare only at that view from then on
./swb view --az 30 --el 20 --like references/photo_02.jpg
```

---

## Step 5: Pure-NumPy multi-view pinhole calibration with hold-out validation (`swb calibrate`)

For reconstructions that need pixel-level outline alignment (AM1: 4K multi-view video frames plus 7 photos), orthographic side-by-side images carry perspective error. The workbench includes `swb calibrate`, a pure-NumPy pinhole PnP + focal-length calibrator, and guards against over-fitting with **fit points on calibration frames, independent `test` points, and `holdout` validation frames**.

### 5.1 Write the calibration spec `references/calibration_spec.json`

Take real 3D landmarks from **the bounding boxes and manifest of the parts actually built** (never hard-code convenient coordinates). For each photo frame, provide `fit` points (outer frame, footpads) and `test` points that do not take part in the solve (camera lenses, edges of the end-effector electromagnet):

```json
{
  "description": "AM1 4K multi-view video camera calibration spec",
  "landmarks_3d": {
    "FR": [102.48, -125.29, 23.7],
    "BR": [-108.35, -125.29, 23.7],
    "BL": [-108.35, 125.98, 23.7],
    "FL": [102.48, 125.98, 23.7],
    "fFR": [125.8, -153.03, -146.94],
    "lens_0": [108.1041, -30.7958, -17.7143],
    "magnet_front_neg_y": [18.9746, -20.2311, -147.0553]
  },
  "cameras": {
    "frame_0000": {
      "image": "references/frame_0000.jpg",
      "image_size": [1440, 810],
      "focal_prior": 1030.0,
      "focal_bounds": [760.0, 1750.0],
      "fit": { "FR": [113, 231], "BR": [318, 84], "BL": [882, 106], "FL": [969, 265], "fFR": [53, 761], "fFL": [1022, 784], "fBL": [908, 422] },
      "test": { "lens_0": [444, 382], "lens_1": [507, 382], "lens_2": [595, 387], "lens_3": [646, 389], "magnet_front_neg_y": [527, 579], "magnet_front_pos_y": [572, 580] }
    },
    "frame_1890": {
      "image": "references/frame_1890.jpg",
      "image_size": [1440, 810],
      "focal_prior": 1030.0,
      "focal_bounds": [760.0, 1750.0],
      "fit": { "FR": [322, 130], "BL": [584, 60], "FL": [872, 75], "fFR": [292, 661], "fBR": [43, 449], "fBL": [611, 345], "fFL": [952, 455] },
      "test": { "lens_0": [577, 221], "lens_1": [623, 212], "lens_2": [681, 201], "lens_3": [710, 194], "magnet_front_neg_y": [490, 476], "magnet_front_pos_y": [525, 467] }
    }
  }
}
```

### 5.2 Run the calibration and check the hold-out error

```bash
./swb calibrate references/calibration_spec.json --out references/cameras.json --json
```

On the AM1 benchmark (1440×810), the pure-NumPy calibration gives:
- mean reprojection error of independent test points on calibration frames `frame_0000` / `frame_1965`: **`2.49 px`** (target ≤ 3.5 px);
- reprojection error on the **hold-out frame `frame_1890`**: **`6.10 px`** (better than the `6.46 px` of the manual Codex V3).

---

## Step 6: Same-camera perspective rendering and photo contour triptychs (`swb view --camera --overlay`)

With `references/cameras.json`, project the 3D model onto the photos using **exactly the same pinhole intrinsics and extrinsics**, and check the alignment of arms, camera window, raised landing gear and Delta platform by eye, millimeter by millimeter:

```bash
# Output a triptych: original photo | same-camera perspective model | green model contour over the photo
./swb view --camera frame_0000 --overlay references/frame_0000.jpg
./swb view --camera frame_1965 --overlay references/frame_1965.jpg
./swb view --camera frame_1890 --overlay references/frame_1890.jpg
```

![AM1 hold-out frame frame_1890: same-camera perspective contour triptych (reprojection error 6.10 px)](/images/am1_frame1890_holdout.jpg)

![AM1 four-view same-camera photo contour overlays (frame_0000 / 1965 / 1890 / 1350)](/images/am1_multiview_overlay.jpg)

When the overlay shows the camera housing 8 mm too far forward, a 3.7 mm top-plate height error or landing gear that is too short, change the `robot.toml` parameter or the sub-assembly code directly, then iterate `swb go` → `swb view --camera --overlay` until the outlines line up.

---

## Step 7: Tier-0 interference checks, multi-pose loop closure, and native `.blend` / `GLB` delivery

Matching outlines is not enough: the reconstruction must also pass **physical engineering checks** and be **reusable by downstream tools**:

```bash
# 1. Tier-0 deterministic checks (compute board/tray, camera/carbon plate, magnet/moving platform, landing gear/outrigger: 0 interference, 0 floating parts)
./swb go

# 2. Assembly GLB for the interactive 3D viewport (Meshopt compression + 3 LOD levels + feature edges; 0 errors in glTF-Validator)
./swb export glb --json

# 3. Native editable .blend (collections per assembly, PBR materials, all photos packed, 4 same-camera background cameras, script-free Simple drivers)
./swb export blend \
  --rig blend_rig.py \
  --cameras references/cameras.json \
  --json

# 4. Five-panel studio review sheet
./swb render --mode ground --json
```

![Three generations of AM1: old 1:2 half-size boxes vs Codex V3 vs the improved SOAR Workbench hybrid reconstruction](/images/am1_3way_comparison.jpg)

![The finished AM1 manipulation drone: GPU Cycles studio review sheet](/images/am1_review_sheet.jpg)

### AM1 benchmark results

| Item | Old Workbench + dsh | Improved SOAR Workbench |
| :--- | :---: | :---: |
| True 1:1 scale (no `scale=0.5`) | ✗ (built at half size, 240 mm) | **✓ (automatic warning + 1:1 correction)** |
| Real reuse of vendor assets | ✗ (77 hand-made boxes) | **✓ (68 meshes + 60 B-rep + 62-solid gripper)** |
| Reprojection error, calibration frames / hold-out `frame_1890` | n/a | **`2.49 px` / `6.10 px`** |
| Delta loop closure over 17 poses, max joint error | not measured | **`3.52 × 10⁻⁵ mm`** |
| Tier-0 deterministic checks (interference / connectivity) | wrong 1:2 scale | **10/10 green (0 interference, 0 floating)** |
| Native `.blend` (`use_scripts=False` round trip) | dead mesh, 0 drivers | **74 Simple drivers + 11 packed images + 4 cameras** |
| Fully automatic build + check + calibration + export | 65 min to the first version | **`55.8 s` (benchmark script) / `18.6 min` (agent from scratch)** |

---

## Appendix: prompt for a reconstruction task in Codex or DSH

Whether you use **`scripts/swb-codex`** or **`dsh --profile swb` (Mech Architect preset)**, put the photos in `references/` and the vendor assets in `reference_assets/`, then give an instruction such as:

```text
Using the vendor assets in reference_assets/ and the photos in references/, do a 1:1 hybrid 3D reconstruction:
1. First run `swb ingest reference_assets/` to audit the true physical size and rule out any URDF/Xacro display scale trap.
2. Reuse vendor DAE/STL/STEP meshes with `soar_workbench.ingest` + `reg.add_mesh(..., kind="purchased")`; use SimpleCADAPI B-rep only for parts missing from the vendor assets or modified on the real drone. Record every photo-derived value in `estimates` and `sources`.
3. Align roughly with `swb go --views sheet --like references/<main photo>`; with multi-view photos, write `references/calibration_spec.json`, run `swb calibrate`, and verify with `swb view --camera <id> --overlay <photo>` contour overlays (including independent test points).
4. Fix all interference and floating parts so that every Tier-0 check in `swb go` passes, then export `swb export glb`, `swb export blend` and `swb render --mode ground`.
```

> In **DSH mode** you can show the contour triptych produced by `swb_view(camera=..., overlay=...)` inline in the chat, and circle the offset with the **red/green brush** in the 3D viewport on the right so the agent can adjust that parameter precisely.
