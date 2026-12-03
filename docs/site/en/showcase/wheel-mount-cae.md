# SR-100 reaction wheel mount: CAD-CAE co-optimization

A CAD-CAE co-optimization of the four reaction wheel mounting brackets in the SR-100 space robot. An engineer looked at them in the 3D viewport and said the mount "does nothing for heat transfer", "with beams missing it will easily get shaken", and its "ability to transmit the rotational torque is questionable", and asked for a CAE study to settle it. After two autonomous `swb run` iterations, 3D tetrahedral FEM first confirmed that the baseline mount resonates and yields under launch loads; the round-2 open pure-CNC I-beam design then raised the worst wheel's first natural frequency from 20.9 Hz to 128.0 Hz and its 12 g safety factor from 0.59 to 3.36, cut the 20 W temperature rise from 101.1 K to 21.3 K, and the four mounts weigh only 4 g more than before. Three of the 15 automated gates still fail, so the controller did not merge the result into the main project.

The SR-100 whole-vehicle project files are not part of this open-source release. The prompts below show the goals given to the Agent as they were; to reproduce the case in your own project, replace the part paths and figures with your own structure.

<ShowcaseViewer entry="wheel-mount-cae" />

## Key figures

Worst-wheel basis: the least favourable of the four wheel seats. "Beam-face boundary" means the bracket is fixed at the crossbeam and side-rail mounting faces, without the compliance of the main frame itself.

| Metric | Baseline cantilevered frame | Round 1 closed box | Round 2 pure-CNC I-beam | Threshold |
| --- | ---: | ---: | ---: | --- |
| First natural frequency (beam-face boundary) | 20.93 Hz | 147.89 Hz | 127.98 Hz | ≥ 120 Hz |
| 12 g three-axis safety factor | 0.585 (471.5 MPa) | 1.777 (155.3 MPa) | 3.365 (82.0 MPa) | ≥ 2.0 |
| 0.55 N·m torsional stiffness | 2,068 N·m/rad | 105,748 N·m/rad | 54,180 N·m/rad | ≥ 50,000 |
| 20 W steady temperature rise / resistance | 101.10 K / 5.05 K/W | 16.92 K / 0.85 K/W (no contact resistance) | 21.30 K / 1.07 K/W (with contact resistance) | ≤ 30 K / ≤ 1.5 K/W |
| Vehicle mass / mass of four mounts | 94.892 / 1.959 kg | 94.80 / 1.866 kg | 94.896 / 1.963 kg | ≤ 95.0 / ≤ 2.05 kg |

The round-2 side-rail clamp has an anti-slip safety factor of 1.609 (friction coefficient 0.20, threshold 1.5).

## Prompts

The `--goal` texts of the two `swb run` iterations. The coordinating Agent wrote the round-1 goal from the engineer's words, which are quoted at its start; round 2 was written after the user chose "Option A: pure CNC machinable" and is in its original English. The opening sentence of each gives the run settings.

### Round 1: CAE diagnosis and redesign

<<< @/../../showcase/entries/wheel-mount-cae/prompt-round1.en.md{md}

### Round 2: pure-CNC Option A

<<< @/../../showcase/entries/wheel-mount-cae/prompt-round2.en.md{md}

## Reproduce it

1. Prepare: install `swb` following [Quick Start](/en/guide/quickstart) and open Codex CLI or Claude Code. This case needs an existing whole-vehicle project; find a bracket in it whose stiffness or heat path you doubt.
2. Replace the part paths, mass, speed, torque and heat load in the round-1 prompt with those of your structure, and give it to the Agent, which runs `swb run start --goal ...`. The FEM environment is `uv run --with gmsh --with scipy`.
3. What you should see: `swb run` changes the CAD, writes the FEM script and calc card in an isolated copy, computes the baseline first and then the new design; an independent reviewer Agent reads only the review packet and answers `accept` or `revise`; `swb run report <run_id>` summarizes each round's metrics, check results and patch. If the gates are not all green, the main project stays untouched.
4. How to tell it is close: FEM figures depend on your structure and boundary conditions and will not, and should not, match this page. What should match is the pattern: FEM quantifies the baseline's problems; the new design clears the frequency, safety-factor, torsional-stiffness and temperature thresholds; every deterministic `swb go` check passes (8 baseline checks; the SR-100 project enables 11); bracket mass stays in budget; the CAE report matches the final B-rep hash.
5. Give the round-2 prompt once the manufacturing process has been decided. For further changes see [Making design changes](/en/guide/design-changes).

## Process and result

It started from one close-up in the 3D viewport: four flat 3 kg reaction wheels, each on a hollowed-out thin frame that hung from the shared crossbeam on one side only, by two long thin cantilever plates.

![Starting point: the baseline mount in the workbench 3D viewport](/showcase-assets/entries/wheel-mount-cae/problem.jpg)

Round 1 first recomputed the baseline and quantified all three concerns: a 20.9 Hz first mode, inside the 0–91.7 Hz spin excitation band; 471.5 MPa peak stress at 12 g, above the AL6061-T6 yield strength; a 101.1 K temperature rise. The designer Agent then switched to a solid cold plate with a closed box trunk and an outboard diagonal brace, and the metrics improved by orders of magnitude. The independent reviewer answered `revise`: the box trunk and brace formed closed cavities inside a single CNC part that no cutter can reach; outboard, a single M5 set screw pressed on the side rail; and a last-minute geometry change to lift the Z wheel's safety factor from 1.78 past 2.0 left no time to rerun the CAE, so the hash check failed.

With pure CNC chosen by the user, round 2 turned the trunk and brace into I-sections open from both sides with a single solid shell, clamped the side rail with a 7075-T6 dual-M5 jaw plate, and added contact resistance at three bolted interfaces to the thermal analysis.

![Three stages of one mount: baseline, round-1 closed box, round-2 pure-CNC I-beam](/showcase-assets/entries/wheel-mount-cae/bracket-3-stages.jpg)

![Wheel X stress and temperature fields before and after, same colour scale](/showcase-assets/entries/wheel-mount-cae/fem-fields.jpg)

The audit the Agent built in round 2 marked three gates FAIL as they were, so the `wheel_mount_cae` calc card failed and the controller, under `--adopt on_pass`, did not merge:

![15 gates, joint checks and mesh convergence](/showcase-assets/entries/wheel-mount-cae/gate-summary.jpg)

- Assembly sequence: zero interference when seated, but the sweep of the nine insertion steps found 22 colliding pairs.
- CNC access: cold plate, main beam, forked ribs and brace are still one part, and a Ø3 mm cutter with a Ø16 mm holder collides at the forked-rib roots and the brace foot.
- Mesh convergence: refining from about 150,000 to about 280,000 tetrahedra, frequency and thermal resistance converged, but peak stress on the Y / Z / D wheels changed by 44.4% / 26.8% / 27.6%, above the 10% limit — stress singularities at sharp corners.

One further finding: coupling the bracket to a simplified flexible frame of the two 30×30×2 side rails and the shared crossbeam drops the system's first mode to 53.5–65.6 Hz, back inside the spin band, and torsional stiffness to 19,642–29,443 N·m/rad. The next round is to split the mount into two bolted parts, add machined fillets at rib roots, and bring the upper truss and panels into the coupled model to check the whole-frame frequency.

## Further reading

- [Tutorial 3: Agent-driven CAD-CAE co-optimization](/en/guide/tutorial-cad-cae-loop): the full process, the FEM pipeline and the source of every figure
- [Making design changes](/en/guide/design-changes)
- [Quick Start](/en/guide/quickstart)
