Review of the first L1 version. Rework L1 in the same biped25 project accordingly.

# L1 rework notes

The organizer's review of L1 version 1: the check numbers all pass, but **the layout is mechanically unacceptable; it stays at L1 for rework**. The problems and requirements follow. Rearrange the skeleton and envelopes accordingly, then rerun every L1 acceptance item and overwrite checks/L1/ and docs/astra_reports/L1.md (add a section to the report, "What changed in version 2 and why"). Time limit 45 minutes.

Problems:
1. The legs zigzag: the hip-pitch, knee and ankle-pitch servo bodies are staggered along Y with only thin rods between links. The whole robot is 191 mm wide and the feet centres sit at ±64, much wider than the hip spacing. Such a leg is loaded as a cantilever with large torsion, and it does not match concept B (two straight leg columns with the servos in line along the leg).
2. The hip-pitch servo hangs on a single-arm bracket outboard of hip roll: a cantilever.
3. Ankle: the ankle-roll servo sits at the back of the foot, reached by a long blue bracket that detours around; the foot is set far behind the ankle axis.

Requirements (new layout):
- **Leg line alignment**: in each leg the hip-pitch, knee and ankle-pitch servo bodies all lie on one leg line (centred on the leg line in Y, left/right deviation ≤ 3 mm); feet centres at Y = ±(hip spacing/2) ± 3; the widest point of the robot ≤ 150 mm; hip spacing back to 66–72.
- **Hip**: the hip-roll servo body is mounted vertically inside the torso, output shaft along X; the two arms of the hip U-bracket straddle the roll servo front and back (main horn + idler horn, double support), and the bottom of the U-bracket carries the hip-pitch servo **lying horizontally with its length along X** (output shaft along Y); the hip-pitch axis is directly below the hip-roll axis (X deviation ≤ 5).
- **Thigh/shank**: the knee servo body stands vertically in the thigh with its output at the lower end; the ankle-pitch servo body stands vertically in the shank with its output at the lower end; thigh and shank use left and right side plates (main-horn side + idler-horn side) forming a U-shaped double-support frame, not a single rod.
- **Knee limit**: with the in-line layout, deep knee flexion makes the top of the shank servo hit the knee servo; this is a normal geometric constraint. Change the knee target limit to 0…+105 (minimum requirement 0…+100) and change the squat pose to hip −50 / knee +100 / ankle −50; do not stagger servos again to buy more knee flexion. The shank length L2 may be adjusted to 52–56 for more clearance.
- **Ankle**: the ankle cross block (ankle link) is double-supported by the ankle-pitch main/idler horns; the ankle-roll servo body is **fixed to the foot, centred below the ankle** (may lie horizontally with its length along Y, output shaft along X), and the other pair of arms of the ankle cross block connects to the ankle-roll main/idler horns. Foot centre and ankle-pitch axis within 8 mm in X. No long detour brackets.
- **lean_l pose** becomes a true lateral shift: hip_roll_l +12, hip_roll_r −12, ankle_roll_l −12, ankle_roll_r +12 (both feet on the ground, body shifted to the left); also add a straddle pose (hip_roll +20 and ankle_roll −20 on both sides).
- Overall height target 250 (range 240–262; do not push to the upper limit again).
- Appearance: the two legs read as two "open-frame columns", the torso is a chamfered box slightly wider than the hips, the head is a wide box, close to the proportions of concept B.
Everything else (file scope, architecture conventions, sweep tool, interface rules) is unchanged. Keep the sweep allow-list as empty as possible; any new entry must state its reason.
