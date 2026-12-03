In the same SOAR Workbench (`swb`) project, start a second autonomous run with `swb run start --goal "<full text below>"` (original run: GPT-6.2 Astra as both designer and reviewer, 60 minutes, at most 2 rounds, 1 candidate, `--adopt on_pass`). The user had chosen Option A (pure CNC machining) after the first round.

Complete the CNC-machinable redesign and full 3D FEM CAE verification of SR-100's 4 reaction wheel mounting brackets (`subsystems/reaction_wheels.py`), building directly on Round 1 and closing all Reviewer findings under User-approved **Option A (Pure CNC Machinable)**.

### Fast-Start Reference (Reuse Your Own Round 1 Work!)
Inspect and adapt your Round 1 artifacts instead of rewriting the FEM solver from scratch.
The FEM Python environment `uv run --with gmsh --with scipy` (`gmsh 4.15.2`, `scipy 1.18.1`) is already cached locally.

### Mandatory Requirements (Option A — Pure CNC Machinable)
1. **100% Pure CNC-Machinable Geometry (NO Closed/Trapped Internal Cavities)**:
   - Eliminate ALL sealed/closed hollow internal cavities inside monolithic `process="cnc"` parts (Round 1's hollow box trunk `bridge(0) - bridge(4.8)` and hollow strut `diagonal(0) - diagonal(1.8)` cannot be CNC milled).
   - Redesign the carrier trunk and outer diagonal brace using genuinely 3-axis/5-axis CNC-machinable **open-pocket ribbed / I-beam / H-beam / C-channel / U-channel milled cross-sections** (open pockets accessible by endmills from exterior faces), OR a clean **bolted 2-piece CNC assembly** (CNC main coldplate/carrier + bolted separate CNC diagonal strut). Keep structural wall/rib thicknesses machinable and robust (`>= 2.5 mm` where practical).
2. **Reliable Dual-Bolt Side-Rail Clamp + Verified Wrench Access**:
   - Replace Round 1's single bottom M5x10 set-screw hook with a **proper bolted clamp plate / dual-bolt rail saddle (two M5 bolts with clamp plate / jaw)** gripping the 30 mm `structure/main_frame` longitudinal side rail without cutting into existing main frame tubes or interfering with adjacent subsystems.
   - Verify tool/wrench clearance for all mounting & clamp fasteners (no blocked screw heads).
3. **Realistic 3D FEM CAE & Convergence (`calc/fem/wheel_mount.py` + `calc/wheel_mount_cae.py`)**:
   - Read exact reaction wheel mass from `build/manifest.json` (~3.006 kg, not hardcoded 2.995 kg).
   - Keep the real 3D tetrahedral Gmsh + SciPy sparse FEM covering all 4 wheels (X, Y, Z, D) with baseline comparison (`v0022`) AND final redesigned verification:
     - **Modal**: 1st natural frequency `f1 >= 120 Hz` on all 4 wheels (well clear of `0-91.7 Hz` spin band).
     - **12g 3-Axis Launch Overload**: von Mises Safety Factor `SF >= 2.0` on **ALL 4 wheels** (`sigma_vM <= 138 MPa` for AL6061-T6 `sigma_y = 276 MPa`).
     - **0.55 N·m Peak Reaction Torque**: torsional stiffness `k_theta >= 50,000 N·m/rad`, tiny twist, low stress.
     - **20 W Steady-State Thermal Conduction WITH Contact Resistance**: include realistic bolted-joint thermal interface conductance/resistance at wheel-to-carrier AND carrier-to-Y-beam / side-rail interfaces (explicitly documented in the report) and still meet `DeltaT <= 30 K` (`R_th <= 1.5 K/W`) on ALL 4 wheels.
   - **Anchor Diagnostics & Mesh Convergence**:
     - Report per-anchor reaction forces/moments (Y-beam vs side-rail clamp) and perform an explicit **bolt preload / anti-slip safety factor check** (`SF_slip >= 1.5`).
     - Report per-anchor **heat-split percentages** (Y-beam vs side-rail).
     - Run a **mesh-refinement convergence study** on the worst-case wheel (coarse vs fine tet mesh across critical ribs/bosses) proving stress and `f1` convergence and confirming `SF >= 2.0` on the refined mesh.
4. **Final Verification & Zero Stale Hash (CRITICAL)**:
   - Do NOT make any last-second geometry edits without re-running `swb build`, `swb check`, and `swb calc`!
   - The final `build/wheel_mount_cae_report.json` MUST match the exact B-Rep geometry hash of the final build.
   - Hard gates that MUST all PASS:
     - Whole-robot mass `<= 95.0 kg` (target `<= 94.9 kg`);
     - `11/11` static/check gates PASS (`0` interference, `0` floating parts, `30` driven DOFs intact, zero regressions to camera bay / 186-pose FCL sweep / rear radiator / MLI);
     - `5/5` calc cards PASS (`attitude_4wheel`, `orbit_rcs`, `power_budget`, `thermal_budget`, `wheel_mount_cae`).
