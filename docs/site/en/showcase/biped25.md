# biped25 desktop servo biped

biped25 is a 3D-printed biped about 26 cm tall: 5 degrees of freedom per leg and 2 in the head and neck, 12 Feetech STS3215 bus servos in total, a 2S battery and a Raspberry Pi Zero 2 W in the torso, and a wide box-shaped stereo head. The user gave the requirements and chose a concept image in the small hours; by that morning the design had reached L4 release for manufacture at the geometric level: the accepted build has 299 parts, 1.135 kg mass, 259.9 mm overall height, zero interference in the zero pose, and all 12 joints sweep their soft limits without self-collision. Per-part STEP, print STL, BOM and a 299-step assembly sequence are exported. Contract approval, checking the servo hole positions against a physical part, and printed-part strength are still open; see the end of the page.

<ShowcaseViewer entry="biped25" />

## Key figures

| Item | Value | Basis |
| --- | ---: | --- |
| Parts | 299: 28 fabricated part definitions, 44 purchased instances, 227 standard parts | Accepted build; all B-reps valid, all connected |
| Mass | 1.135 kg (budget 1.40): torso 0.209, each leg 0.366, head/neck 0.193 kg | CAD values; printed parts counted as solid PETG at 1270 kg/m³, real prints with infill are lighter |
| Height / envelope | 259.9 mm (acceptance range 240–262); 109.0 × 132.9 × 259.9 mm | Accepted build |
| Zero-pose centre of mass | Inside the two-foot support polygon, 42.1 mm from the nearest edge | Accepted build |
| Joint self-collision sweep | 12/12 collision-free over the soft limits; 7 named poses with 0 collisions | 5° single-axis sweep, 1 mm³ overlap criterion |

After acceptance, a short brim integrated with the camera hood was added to the head: the latest build is 271.8 mm tall and 1.151 kg with the same part count, and the matching proposal to enlarge the head/neck envelope has not been approved. All figures in the table are from the accepted build.

## Prompts

The project was driven by four prompts. Prompt 1 is the user's own words (requirements and delivery); the other three are task briefs the organizer gave the modelling Agent: the L1 layout skeleton, the rework notes after L1 version 1 was rejected, and the level-by-level L2–L4 briefs. In the original run the organizer split each level into torso, leg and head/neck and ran one Agent session per subsystem in parallel; prompt 4 is rewritten to run them one after another in a single session, keeping the original time limits.

### 1 Requirements and appearance

<<< @/../../showcase/entries/biped25/prompt-1-brief.en.md{md}

### 2 L1 layout skeleton

<<< @/../../showcase/entries/biped25/prompt-2-l1.en.md{md}

### 3 L1 rework notes

<<< @/../../showcase/entries/biped25/prompt-3-l1-rework.en.md{md}

### 4 L2–L4 level by level

<<< @/../../showcase/entries/biped25/prompt-4-l2-l4.en.md{md}

## Reproduce it

1. Prepare: install `swb` following [Quick Start](/en/guide/quickstart), open Codex CLI or Claude Code, then create and enter an empty directory.
2. Paste prompt 1. The Agent creates the project and generates several appearance candidates; pick the exposed-engineering one (dark grey with blue, open leg frames, wide box head) as `concepts/vision.png`. Every brief from prompt 2 on refers to that file.
3. Paste prompts 2, 3 and 4 in order, each after the previous one finishes. Prompt 3 is the review of L1 version 1; if your first L1 already has in-line legs and is no wider than 150 mm, you can give the Agent only its new limits and poses.
4. What you should see: L1 is a skeleton of purchased servos plus envelope placeholders, and `tools/sweep.py` reports a collision-free range per joint; from L2 the placeholders become cut-out side plates, U-brackets and a grilled torso shell; L3 adds hard stops, cable slots, the assembly sequence and print orientation; at L4 every connection lands on a specific hole and screw, and the standard-part count in the `swb go` summary climbs past two hundred. The 3D viewport can show the robot in joint poses.
5. How to tell it is close: model output is not deterministic, so part counts and details will differ. Judge by these: every deterministic `swb go` check passes (8 in this project) with zero interference in the zero pose; overall height within 240–262 mm and total mass no more than 1.40 kg; zero-pose centre of mass inside the support polygon; the sweep shows all 12 joints collision-free over their soft limits. Compare against the last four rows of the key-figures table.
6. Keep going: select parts in the 3D viewport and annotate them, or tell the Agent what to change; see [Making design changes](/en/guide/design-changes).

## Process and result

The user gave the requirements in the small hours and chose direction B out of four concept images as the visual target; an organizing Agent (Claude) wrote the level-by-level briefs, dispatched them and ran integration and acceptance. All modelling and assembly was done by GPT-6.2 Astra: 16 runs totalling 404.8 minutes, three subsystems in parallel, about 4 hours of elapsed time.

![Chosen appearance direction B: exposed engineering style](/showcase-assets/entries/biped25/concept-b.jpg)

L1 version 1 passed every check and was still rejected by the organizer: the three pitch servos were staggered sideways so the legs zigzagged and the robot was 191 mm wide; the hip-pitch servo hung on a single-arm cantilever bracket; the ankle-roll servo was reached through a long bracket detouring behind the foot. Version 2 put the servos in line along each leg and brought the width down to 128 mm, at the cost of reducing the knee limit from 0…120° to 0…105°.

![L1 version 1: all checks passed, but the zigzag legs and 191 mm width got it rejected](/showcase-assets/entries/biped25/l1-rejected.jpg)

The first L2 torso had only 2.5 × 3.5 mm free-standing posts and was sent back to become a closed load-bearing box. At the first L3 merge, torso and leg had both built the hip hard stop and interfered by 196.6 mm³; it was assigned to the leg. The head moved up to clear the torso, briefly raising the height to 270.9 mm, then came back down to 259.9 mm. After the L4 merge the hip bracket screws interfered with the torso by 6.6 / 1.9 mm³, and one M3×6 neck screw fell 6 mm short of its torso insert; with that screw changed to M3×16, all 299 parts passed 8/8 with zero interference.

![Concept B and the final L4 build at the same view](/showcase-assets/entries/biped25/concept-vs-l4.jpg)

![Nine-view contact sheet of the L4 build](/showcase-assets/entries/biped25/review-sheet-l4.jpg)

The L4 release holds only in the CAD-geometry sense. Open items:

- The contract is not approved: the new budgets, envelopes and joints are still pending changes, so the workbench's 8/8 was judged against the old contract from initialization; the organizer's scripts checked the new budget and envelopes separately.
- The STS3215 body mounting-hole positions and the output-shaft-to-face distance (10.1 mm) were scaled off the drawing; every screw into a servo case is marked "check against the physical part".
- Printed-part strength and stiffness were neither calculated nor tested (the user chose to skip torque checks, and no FEA was done); some brackets weigh only 3–7 g, so the first print needs a load test.
- Exact models and mounting holes of the battery, bus adapter board, buck converter and stereo camera are to be confirmed.
- The 10° grid of adjacent joint pairs has failing combinations (for example hip +30° with knee 105° makes two servo cases collide) that gait planning must avoid; no gait or torque simulation was run, and the URDF was only verified as a fixed-base interface.
- The appearance departs from the concept: the torso is flatter and wider, the neck short and the legs proportionally long, a trade-off between the height limit and in-line servos.

## Further reading

- [Tutorial 1: Forward design](/en/guide/tutorial-forward-design)
- [Making design changes](/en/guide/design-changes)
- [Quick Start](/en/guide/quickstart)
