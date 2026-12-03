In the same biped25 project, advance L2 → L3 → L4 in order; at each level run the task brief below for the three subsystems torso, leg and head_neck one after another (in the original run the organizer opened one Agent session per subsystem, working in parallel in separate working copies, and integrated and re-verified at the end of each level). `<subsystem>` in the briefs means the current subsystem.

# Task brief L2: key subsystems (biped25) — subsystems: torso, leg, head_neck, one after another

First read the common rules, the L1 task brief (to understand the skeleton), `docs/astra_reports/L1.md`, the `checks/L1/` summary, and the skeleton `skeleton/*.py` and `purchased/*.py`.

You work in a **separate working copy** (the current directory), in parallel with the other subsystems. **You may only write**: files under `subsystems/<subsystem>/`, `docs/astra_reports/L2_<subsystem>.md`, and `checks/L2/<subsystem>/`.
The skeleton (`skeleton/`), `purchased/`, `robot.py`, `robot.toml`, `tools/` and the other subsystems are **read-only**. If the skeleton really needs to change (joint offsets, interface hole positions, envelopes), do not change it yourself; write a "skeleton change proposal" in the report (what to change, why, the effect on neighbouring subsystems), and the organizer handles it centrally.
Time limit: **leg 50 / torso 45 / head_neck 40 minutes**. Stop when time is up and write the report.

### Goal of this level (method document levels 3–4)
Replace the structural allocation envelope placeholders of each link in this subsystem with real printed structural parts (the purchased parts were built at L1; reuse them): settle the key mechanical scheme, mounting method, connections and motion space, forming a design that can be reviewed as a whole. **Do not drill every screw hole at this level** (build only the main locating/load-bearing hole patterns; fasteners wait for L4), and no chamfer/fillet detail.

Appearance: direction B exposed-engineering style — servos and printed brackets mostly visible, open frames (side plates with cut-outs), mainly dark grey (`print_dark_grey`) with blue (`print_blue`) accents on the U-brackets/servo brackets. Compare against `concepts/vision.png`.

### Subsystem requirements
#### torso

Torso (`subsystems/torso/assembly.py`, everything on link torso). Structure:
- **Base plate / pelvis plate** (dark grey, load-bearing ≥ 4 mm): two 4×M3 mounting hole patterns `IF_HIP_L` and `IF_HIP_R` on the underside (referenced from the skeleton interfaces, not changed); it is the root of whole-robot connectivity (`base_groups` should point to it). The legs' hip-roll servo brackets attach here from below (or per the L1 layout).
- **Left and right side frames / posts** (dark grey): connect base plate and top plate to form the torso load frame; leave space for the legs' hip-roll servo bodies reaching into the torso (per the leg envelope proxies).
- **Top plate** (dark grey): with the `IF_NECK` 4×M3 hole pattern and an opening for the neck-yaw servo body.
- **Battery tray**: holds the 2S 18650 battery pack, with hook-and-loop strap slots (the battery and strap are visible at the front of the waist in the concept image); better if the battery can slide out sideways or from below without disassembling the torso.
- **Electronics mounting**: standoffs/holders for the Pi Zero 2 W (4×M2.5, 58×23), the servo bus adapter board and the 5 V buck module; the concept image shows the controller board exposed on the right side, so a side window showing the controller may be kept.
- **Cover panels** (dark grey, wall 2–2.5): front and rear panels with ventilation grilles (the slanted/horizontal grilles on the front of the concept image), a chamfered box form; openings for the power switch and charging port (the switch/port purchased parts may be envelopes only).
- Wiring: the servo bus leaves the torso in three branches (left leg, right leg, head/neck); at L2 only the cable hole/slot positions need to be left.
Torso structural part mass target ≤ 150 g.

#### leg

Left leg (`subsystems/leg/assembly.py`; the right leg is mirrored by robot.py, do not write it separately). Structure per link:
- **Hip-roll servo bracket** on torso (blue): wraps the hip-roll servo body and is fixed to the torso base plate with the 4×M3 hole pattern of `IF_HIP_L` (only reference the interface coordinates, do not change them).
- hip_l **hip U-bracket** (blue): its two arms connect to the hip-roll main horn and idler horn respectively; its bottom (or side) carries the hip-pitch servo body.
- thigh_l **thigh frame** (dark grey): left and right side plates with cut-outs + connecting cross members; the upper ends connect to the hip-pitch main/idler horns on each side, the lower end clamps the knee servo body (the body bracket may be blue). Open frame; the cut-out windows are the main appearance feature of direction B.
- shank_l **shank frame** (dark grey): same pattern; the upper end connects to the knee main/idler horns, the lower end clamps the ankle-pitch servo body.
- ankle_l **ankle cross bracket** (blue): U-shape connecting to the ankle-pitch main/idler horns, and carries the ankle-roll servo body (or per the L1 layout).
- foot_l **foot** (dark grey): about 90×55 base plate (≥ 4 mm) with a perimeter skirt and stiffening ribs and side windows (see the chamfered foot in the concept image); a U-bracket on the foot (blue) connects to the ankle-roll main/idler horns. Recesses for anti-slip pads at the four corners of the sole (the pads are purchased parts; at L2 only the recesses).
The load path must be explainable: ground reaction → foot → ankle-roll double support → ankle cross → ankle-pitch double support → shank side plates → knee double support → thigh side plates → hip-pitch double support → hip U-bracket → hip-roll double support → bracket → torso base plate.
Single-leg structural (printed) part mass target ≤ 140 g.

#### head_neck

Head and neck (`subsystems/head_neck/assembly.py`). Structure:
- **Neck-yaw servo bracket** on link torso (blue): wraps the neck-yaw servo body and is fixed to the torso top plate with the `IF_NECK` 4×M3 hole pattern (interface reference only).
- link neck **neck bracket** (blue): mounted on the yaw main horn (the yaw servo's idler boss faces down inside the torso, so no double support is needed, but use all 4×M3 of the main horn flange); carries the neck-pitch servo body.
- link head **head U-yoke** (blue or dark grey): its two arms connect to the neck-pitch main/idler horns; it carries the head shell on top.
- link head **head shell** (dark grey): a wide chamfered box, about 85–95 wide × 30–36 high × 38–45 deep following the concept image; two lens windows in the front panel (matching the lens positions of the stereo camera envelope); ventilation ribs on the sides; a cable opening at the rear/bottom; the camera module held by 2–4 standoffs or slots (per the mounting holes of the camera envelope).
- The head shell may split into front and rear halves or a shell + front panel to ease camera installation; at L2 only the main body and the split are needed, no fastener holes.
- Field of view: nothing of the robot's own structure may obstruct the ±35° horizontal view cone in front of the two lenses (check the head shell front edge in the zero pose); give the check method and result in the report.
Head/neck structural part mass target ≤ 60 g.

### General structural rules
- Double support at every joint: horn side + idler horn (lower shaft boss Ø6) side; the two arms of a U-bracket connect to the main horn (4×M3 PCD14) and the idler horn respectively.
- Printed parts: minimum wall 2.5 mm, load-bearing plates ≥ 3.5 mm; servo bracket cavities leave 0.3 mm clearance per side around the servo envelope (so bracket and servo never interfere); the servo is held by a clamping bracket or by its body mounting holes (state which and why in the report).
- One function per part, parts modelled in their link's local frame with the correct PartSpec.link; part names in lower-case English with underscores.
- Parts stay inside the link's allocation envelope in `skeleton/envelopes.py`; if they exceed it, put it in a skeleton change proposal.

### Acceptance (measured numbers for all; evidence in `checks/L2/<subsystem>/`)
1. `swb -C . go` passes: valid geometry, no interference in the zero pose (allowed contact limited to horn mating faces already listed in `tools/sweep_allow.toml` or newly proposed in the report with a reason), connectivity passes.
2. `$HOME/.local/share/uv/tools/simplecadapi/bin/python tools/sweep.py --level L2 --step 5` completes, and the joints of this subsystem remain collision-free over the ranges reached at L1 (any new allowed pairs must be listed in the report). If the tool needs other arguments, see `tools/sweep.py --help`.
3. `python tools/summary.py`: this subsystem's mass ≤ budget, and the whole-robot CoM is still inside the support polygon.
4. Two images: 1 comparison with the concept image at the same view (`swb -C . view --like concepts/vision.png --az <chosen at L1> --el <chosen at L1>`), and 1 local view of this subsystem (`--node`).
5. Report `docs/astra_reports/L2_<subsystem>.md`: scheme description (load path, mounting method, support form of each joint), part list, measured numbers, estimates, skeleton change proposals, open issues, time spent.


# Task brief L3: mechanism and manufacturing process (biped25) — subsystems: torso, leg, head_neck, one after another

First read the common rules, `docs/astra_reports/L2_<subsystem>.md`, and `docs/astra_reports/L2_integration.md` (if present). Work in a separate working copy.
**You may only write**: `subsystems/<subsystem>/`, `docs/astra_reports/L3_<subsystem>.md`, `checks/L3/<subsystem>/`. The skeleton, purchased, robot.py, robot.toml, tools and other subsystems are read-only; if they need to change, write a "skeleton/tool change proposal".
Time limit: **leg 40 / torso 35 / head_neck 30 minutes**. The L2 structure may only move forward: you may reshape, add features and split parts, but must not turn built parts back into placeholders or delete them without stating what replaces them.

### Goals of this level (method document levels 5–6)
1. **Mechanical stops**: make a hard-stop feature (block/step) on the brackets of every joint; the hard stop is 3–5° beyond each soft limit in `skeleton/joints.py`, and the sweep must not collide early at the hard stop; give each joint's hard-stop angle in the report.
2. **Cable routing**: the servo bus (3-wire 5264 cable, harness counted as Ø4 mm) leaves the torso in three branches daisy-chained to each servo. Make cable holes/slots/tie holes on every link; across joints the cable passes near the joint axis (≤ 15 mm from the axis) with an arc of slack; list every route segment in a table in the report (start, features passed, joint crossed, slack). Cables need not be modelled as solids.
3. **Assembly and maintenance sequence**: write the assembly sequence of this subsystem (step by step, including which tool is used from which direction at each step), and check the screwdriver access for horn screws and bracket screws: a Ø7 cylinder extending 40 mm along the screw axis must contain no other part of this subsystem (compute it with OCP and put the result in the report; script output may go in `checks/L3/<subsystem>/`).
4. **Process**: every fabricated part gets `process="fdm"` and material PETG, with print orientation, whether supports are needed, and suggested infill and wall count; each part must fit a 256×256×256 build volume; faces overhanging more than 45° are either reshaped (chamfer/brace) or noted in the report as needing support. Internal fillets/chamfers on printed parts may be added at this level (only those meaningful for load or printing).
5. **Tolerance and fit strategy**: servo cavity 0.3 mm per side, horn spigot fit 0.15 mm, and the M3 threaded connection method (M3×5×4 heat-set brass insert or self-tapping) is decided at this level, with **locating** for the matching hole diameters reserved on the parts (hole positions decided here; fasteners matched one by one at L4).
6. **Thermal**: at least 50% of each servo body's surface exposed (open frame); a ventilation path for the electronics boards inside the torso (torso only).

### Acceptance (measured numbers; evidence in `checks/L3/<subsystem>/`)
1. `swb -C . go` passes (valid, no interference in the zero pose, connected).
2. `tools/sweep.py --level L3 --step 5`: the joints of this subsystem are collision-free within the soft limits, and the hard stops act 3–5° beyond the soft limits (report each joint's first collision angle and whether the colliding pair is the stop block).
3. Screwdriver-access results, print orientation results (size, orientation and support need per part), and the change in this subsystem's structural mass relative to L2.
4. One local image of this subsystem + one section or exploded view (whatever `swb view` supports).
5. Report `docs/astra_reports/L3_<subsystem>.md`.


# Task brief L4: release for manufacture (biped25) — subsystems: torso, leg, head_neck, one after another

First read the common rules, `docs/astra_reports/L3_<subsystem>.md`, and `docs/astra_reports/L3_integration.md` (if present). Work in a separate working copy.
**You may only write**: `subsystems/<subsystem>/`, `docs/astra_reports/L4_<subsystem>.md`, `checks/L4/<subsystem>/`. Everything else is read-only. Time limit: **leg 35 / torso 30 / head_neck 30 minutes**. Results may only move forward.

### Goals of this level (method document levels 7–8)
1. **Every hole, every fastener**: every connection lands on a specific hole and fastener:
   - Horn → bracket: 4×M3 on each of the main and idler horns (the horn carries M3 threads); Ø3.2 through holes in the bracket + countersink/counterbore; screw length = bracket plate thickness + 2.0–2.5 mm of effective horn thread, never bottoming on the servo body;
   - Servo body → bracket: use the body mounting holes in `purchased/sts3215.py` (use the to-be-confirmed hole positions as they are and mark them "to be checked against the physical part" in the report), or the clamping screws of a clamping bracket;
   - Printed part ↔ printed part, printed part ↔ interface plate: M3 or M2 + heat-set brass insert (per the method chosen at L3), insert holes per the manufacturer's recommended diameter (M3×5×4: Ø4.0, 5.5 deep; M2×3×3.5: Ø3.2, 4 deep);
   - Purchased electronics: Pi Zero M2.5 standoffs; adapter board/buck board/camera per their own hole positions.
   Fasteners are built as standard-part solids (simplified cylinder head + shank, **no threads**), with `kind="standard"`, codes like `assembly_unit="ISO4762-M3x8"`, `fastens=(names of the joined parts, ...)`, multiple instances registered as a list; brass inserts are standard parts too.
2. **Process detail**: internal fillets ≥ 1 mm on load-bearing printed parts (in the printing sense), 0.4 chamfers at hole entries; counterbore depths keep screw heads from protruding above the surface.
3. **Manufacturing checks**: every fastener hole coaxial with its mating hole (deviation ≤ 0.1 mm); screws do not interfere with other parts (the `swb go` interference check covers standard parts); screw lengths within stock sizes (M2: 4/5/6/8/10, M3: 5/6/8/10/12/16/20).
4. No new moving parts; joint limits, cable routing and assembly sequence keep the L3 conclusions, updated only where new holes change them.

### Acceptance (evidence in `checks/L4/<subsystem>/`)
1. `swb -C . go` passes (valid, no interference in the zero pose — fasteners included — connected).
2. `tools/sweep.py --level L4 --step 5`: the joints of this subsystem are collision-free within the soft limits.
3. Fastener list table (code, size, quantity, joined parts, length check) in the report.
4. Report `docs/astra_reports/L4_<subsystem>.md`: hole/fastener strategy, list, check numbers, items to check against physical parts, time spent.
