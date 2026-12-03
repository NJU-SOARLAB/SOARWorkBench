Use SOAR Workbench (`swb`) to build the L1 concept and layout skeleton in the current biped25 project. First come the common rules that apply to every task, then the L1 task brief.

# Common rules

### Tools
- Use `swb -C . go` for feedback (≤ 25-line summary); to look at the model use `swb -C . view ...` and read the PNG; do not write hand-made render scripts and do not run `swb render` (Blender is run centrally by the organizer).
- Prefix every heavy command with `timeout <seconds>` (build ≤ 600 s, sweep ≤ 900 s).

### Do not
- Write only the files the task brief allows. Do not modify workbench source code, `contract.lock.json`, `ledger/`, `requirements.md` or `references/`; do not sign anything as human; do not run `contract approve/init`, `requirement accept` or `locks baseline`.
- No git commit. Do not read or print any auth/.env credential file.
- Purchased parts (servos, battery, controller board, camera, adapter board, buck converter) get only an accurate outer envelope and mounting interfaces (mounting holes, horn flange holes, output shaft position), at most 6 solids per purchased part, no internal detail.
- Fabricated parts do not set `mass_kg`; materials use `ENGINEERING_MATERIALS` grades (for printed parts use the PETG or PLA grade; first run `grep -n "PETG\|PLA" .../soar_workbench/materials.py` to find the actual names).

### Architecture conventions (top-level skeleton + design tree, mandatory)
- Coordinates: X forward, Y left, Z up, in mm; the origin is on the ground at the midpoint between the feet in the zero standing pose.
- **Each of the 12 servo joints is a joint between a parent and a child node in the skeleton**: `skeleton/joints.py` defines for every joint its parent link, child link, origin offset relative to the parent joint frame, axis direction, zero position and limits (deg). Every moving segment (link) is a node of the design tree.
- Parts are modelled in **the local frame of the link they belong to** (origin = the axis of that link's driving joint); whole-robot placement is done only by `robot.py` using skeleton forward kinematics (a relative coordinate chain). **Do not** use constraints or hand calculation inside a subassembly file to pose moving parts and output a static shape; inside one file only fix parts of the same rigid body relative to each other.
- One subassembly per file (`subsystems/<subsystem>/assembly.py`), one function per part, parameters passed explicitly. Subassemblies relate to each other only through the interfaces in `skeleton/interfaces.py` or purchased parts with interface definitions in `purchased/`; never import another subassembly's geometry.
- Subassembly functions return `list[PartSpec]` (`skeleton/spec.py`: name, link, solid (link-local), material, kind, process, finish, mass_kg, assembly_unit, fastens, estimates, sources, color/finish, etc.), which `robot.py` transforms and passes to `reg.add`. In the swb design tree each link is one `reg.assembly` level under its subsystem (paths like `leg_l/thigh_l/<part>`), so that joints can find their child parts by path.
- Write only the left leg (`subsystems/leg/assembly.py`); `robot.py` generates the right leg by mirroring about the XZ plane; the right-leg roll axes are mirrored (−X) so that "positive angle = outward" holds on both sides; pitch axes are +Y on both sides.
- The appearance reference shell (`skeleton/appearance.py`, may span subsystems, used to compare against the concept image, excluded from interference/out-of-bounds checks) and the per-link allocation envelopes (`skeleton/envelopes.py`, simple boxes/cylinders acting as skeleton constraints and envelope proxies for neighbouring subassemblies) are two different things and are maintained separately.
- Estimated values and assumed dimensions are always registered on the part with `estimates=[...]`, not only in comments; uncertain purchased-part parameters are marked "to be confirmed".

# Task brief L1: concept and layout skeleton (biped25)

First read the common rules above, then look at `concepts/vision.png` (the chosen appearance direction B).

Time limit: **50 minutes**. Stop when time is up even if unfinished, and write in `docs/astra_reports/L1.md` how far you got.

### Object
Small servo-driven biped robot, overall height about 250 mm (acceptance range 240–262). 12 Feetech STS3215 bus servos:
- 5 per leg: hip roll, hip pitch, knee pitch, ankle pitch, ankle roll (**no hip yaw**).
- 2 for head and neck: yaw, pitch.
- 3D-printed structural parts (PETG, registered with `reg.register_engineering_material("PETG", 1270, finish=...)`; colours defined with `reg.define_finish` as `print_dark_grey` ≈ (0.16, 0.17, 0.19) and `print_blue` ≈ (0.10, 0.30, 0.85)). Battery and controller board inside the torso, a pair of small cameras in the head (wide box head).

### Layout given by the organizer (target values, may be adjusted within ±5 mm with a stated reason)
Links and joints (left leg; right leg mirrored; sign convention per the common rules):
| Joint | Parent link → child link | Axis | Origin (relative to parent joint, zero pose) | Target limits deg |
|---|---|---|---|---|
| hip_roll_l | torso → hip_l | +X | relative to robot (0, +33, 168) | −20 … +35 (positive = outward) |
| hip_pitch_l | hip_l → thigh_l | +Y | (0, 0, −24) | −90 … +30 (negative = leg raised forward) |
| knee_l | thigh_l → shank_l | +Y | (0, 0, −52) | 0 … +120 |
| ankle_pitch_l | shank_l → ankle_l | +Y | (0, 0, −52) | −60 … +60 |
| ankle_roll_l | ankle_l → foot_l | +X | (0, 0, −23) | −30 … +30 |
| Sole | foot_l | — | ground is 17 mm below the ankle-roll axis | — |
| neck_yaw | torso → neck | +Z | relative to robot (0, 0, 215), horn face on the torso top | −90 … +90 |
| neck_pitch | neck → head | +Y | (0, 0, +17) | −35 … +40 |
From the table: ankle roll 17, ankle pitch 40, knee 92, hip pitch 144, hip roll 168 (mm above ground).

Servo placement (which servo body belongs to which link — this is the core of the layout; follow it):
- Hip-roll servo: body mounted vertically in the lower torso (link torso), output shaft along X, horn facing forward or backward, most of the body inside the torso;
- Hip-pitch servo: body on hip_l (on the U-bracket driven by the hip-roll horn), output shaft along Y;
- Knee servo: body on thigh_l, vertical, output shaft at the knee;
- Ankle-pitch servo: body on shank_l, vertical, output shaft at the ankle;
- Ankle-roll servo: body on ankle_l (ankle cross block) or foot_l, pick one, axis along X;
- Neck-yaw servo: body inside the top of the torso, output upward; neck-pitch servo: body on neck (the bracket on the yaw horn);
- Battery: 2S LiFePO4 18650 two-cell pack (6.4 V nominal, 7.3 V full, within the 4–7.4 V operating range of the 7.4 V STS3215 version; envelope 38×20×68 mm, about 90 g, model to be confirmed), placed between the two hip-roll servos and below the neck-yaw servo;
- Controller: Raspberry Pi Zero 2 W (65×30 mm board, 4×M2.5 holes at 58×23 mm, about 11 g; envelope height 12 mm including headers) + bus-servo adapter board (envelope 45×30×15, about 10 g, model to be confirmed) + 5 V buck module (envelope 25×18×8, about 5 g);
- Camera: synchronized stereo USB camera module (baseline about 60 mm, envelope 80×24×22, lenses Ø14×6 protruding, about 30 g, model to be confirmed), mounted in the head box;
- Torso: about 100 (Y) × 75 (X) × 52 (Z), underside at about z = 163. Foot: about 90×55, 4 mm base plate.
The target left-right hip spacing in Y is 66 mm; if servos and brackets with wall thickness do not fit, it may grow to ≤ 76 with a stated reason.

### Files to produce (write only these)
```
robot.py                     top level: read the skeleton, place each link's PartSpecs by forward kinematics; env var BIPED25_POSE=<pose name> selects the pose (default zero); BIPED25_VARIANT=appearance builds only the appearance reference shell
robot.toml                   subsystems torso, leg_l, leg_r, head_neck (remove base): per-subsystem zero-pose envelope box in robot coordinates, mass_budget_kg, interface entries; [budgets] mass_kg=1.40; base_groups points to the torso structure; [kinematics] joints generated from the skeleton by tools/sync_kinematics.py (name/type/axis/origin_mm/child_parts = path wildcards of the child link and its descendants)
skeleton/spec.py             PartSpec dataclass
skeleton/joints.py           joint tree, relative coordinate chain, limits, forward kinematics (numpy 4×4), pose table POSES: zero, squat (hip −60/knee +120/ankle −60), step_l (left hip −45/left knee +70/left ankle −25), lean_l (lateral shift with both hip rolls +15/both ankle rolls −15), look (neck yaw +90 and pitch +40)
skeleton/envelopes.py        per-link allocation envelopes (link-local) and mass budgets
skeleton/interfaces.py       IF_HIP_L / IF_HIP_R (torso↔leg: 4×M3 hole pattern between the hip-roll servo bracket and the torso base plate), IF_NECK (torso↔head/neck: 4×M3 hole pattern of the neck-yaw servo bracket); generic servo interfaces reference purchased/sts3215.py
skeleton/appearance.py       appearance reference shell (the large forms of concept B: box head, chamfered torso shell, open leg frames, feet), simple solids are fine
purchased/sts3215.py         STS3215 envelope: body (45.23×24.73×32, vertical edges chamfered at the output end), upper and lower bosses, simplified cylinder for the 25T output spline, lower shaft boss Ø6; main horn Ø20×4.5 and idler horn Ø20×3.1 as separate parts; interface data: output shaft position, main/idler horn 4×M3 PCD14 hole positions, body mounting holes (where the drawing gives only the screw size and not the position, scale off the drawing, register as estimates and mark "to be confirmed"). Local frame: origin at the intersection of the output axis and the body top face, +Z is the output direction, +X points toward the output end. Mass 55 g (including horns); horn parts 0.003 kg, body 0.049 kg
purchased/battery.py, purchased/electronics.py, purchased/camera.py   envelopes and mounting holes of the purchased parts above
subsystems/leg/assembly.py   left leg: at L1 only the purchased parts (5 servos and horns) + a structural allocation envelope placeholder per link (kind="envelope", mass = budget)
subsystems/torso/assembly.py torso: same as above (including the two hip-roll servos? — no, the hip-roll servos belong to the leg file and attach to the torso through IF_HIP)
subsystems/head_neck/assembly.py head/neck: the two neck servos, camera, and envelope placeholders for head shell and brackets
tools/sync_kinematics.py     generate robot.toml [kinematics] from the skeleton
tools/sweep.py               full-range joint self-collision check (see below)
tools/summary.py             read build/manifest.json: total mass, centre of mass (zero pose), overall height, whether the CoM projection lies inside the two-foot support polygon and the margin to its edge, per-subsystem mass vs budget, per-link mass
checks/L1/                   evidence for this level (json + png)
docs/astra_reports/L1.md     your work report (what was done, measured numbers, problems, list of estimates, time spent)
```
Note: the hip-roll servo body belongs to link torso but is written in the leg file (it is fixed to the torso through IF_HIP), with PartSpec.link = "torso"; likewise the neck-yaw servo is written in the head_neck file with link = "torso".

### tools/sweep.py requirements
- Import the skeleton and each subassembly's `parts()` functions directly to get link-local geometry (do not read build outputs), and place it with skeleton forward kinematics.
- Check pairs of parts on different links (not within the same link). Pairs allowed to touch (horn ↔ driven bracket at a joint, coaxial idler horn ↔ bracket) are listed in `tools/sweep_allow.toml`, each with a reason, as few as possible; an envelope placeholder and a servo may be listed only where they must mate by design.
- Sampling: each joint alone from lower to upper limit in steps ≤ 5° (other joints at zero); adjacent joint pairs (hip pitch × knee, knee × ankle pitch, hip roll × ankle roll, neck yaw × neck pitch) on a 10° grid; plus every pose in POSES; also check between the two legs (in lean_l and step_l).
- Criterion: overlap volume > 1 mm³ counts as a collision. A bounding-box/bounding-sphere prefilter followed by exact OCP computation (`BRepAlgoAPI_Common` volume or `BRepExtrema_DistShapeShape`) is fine.
- Output `checks/<level>/sweep.json` (per joint: declared limits, measured collision-free range, first collision angle and colliding part pair) and a one-line-per-joint summary; a full run ≤ 15 minutes (command-line arguments `--level L1 --step 5`).
- State the conclusion clearly: whether each joint is collision-free over its declared range; where not, give the actual reachable range.

### L1 acceptance criteria (give measured numbers for all)
1. `swb -C . go` builds: valid geometry, no interference in the zero pose (zero outside the allow-list), connectivity passes (leg parts connect to the torso through horn contact). Record budget/envelope verdicts caused by the unapproved contract as they are; do not work around them.
2. Overall height 240–262 mm; total mass ≤ 1.40 kg (including placeholders); zero-pose CoM inside the two-foot support polygon, fore-aft offset from the foot centre ≤ 10 mm.
3. `tools/sweep.py --level L1` completes: the 12 joints are collision-free within their target limits, or the measured reachable ranges and reasons are given. Minimum leg requirements: hip roll ±20, hip pitch −80…+25, knee 0…110, ankle pitch ±45, ankle roll ±25; neck yaw ±90, neck pitch ±30; squat pose collision-free. If the minimum is not reached, change the layout (servo orientation, offsets, bracket envelopes), not only the limits.
4. Comparison images: run `swb -C . view --sheet --like concepts/vision.png` once to choose a view, then produce 1 comparison image at the chosen view; also produce 1 comparison image of the `BIPED25_VARIANT=appearance` shell at the same view. Save the images in `checks/L1/`.
5. The mirrored right leg is symmetric with the left; the 12 joints generated by `python tools/sync_kinematics.py` go into robot.toml.

When finished, write the report in `docs/astra_reports/L1.md` (in Chinese, conclusion first then evidence, measurements kept separate from inferences).
