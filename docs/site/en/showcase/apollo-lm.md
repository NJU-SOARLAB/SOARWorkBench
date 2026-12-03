# Apollo 11 Lunar Module LM-5 “Eagle”

A 1:1 replica of the Apollo 11 Lunar Module built from public NASA data, with the ascent and descent stages modelled separately and the landing gear deployed. The current model has 386 parametric parts and a wet mass of 15,123.8 kg; it stands 7.0 m above the footpad plane with the gear deployed, and the outer edges of diagonally opposite footpads are 9.4 m apart (8.7 m overall height including the three lunar-surface contact probes). The appearance is at L3 high fidelity, with surface treatments taken from the concept-image loop, and the two-axis descent engine gimbal and the cylinders and pistons of the four landing struts already move as mechanisms in the workbench. The requirement to integrate the vehicle into the simulation platform and fly a landing has not been verified.

<ShowcaseViewer entry="apollo-lm" />

## Key figures

| Item | Model | Historical / required | Notes |
| --- | ---: | ---: | --- |
| Parts | 386 (382 definitions) | — | Build of 2026-11-24; 364 parts when the high-fidelity pass finished |
| Wet mass | 15,123.8 kg | 15,103.4 kg | Historical value from Mission Report Table A-I; the 0.13% gap comes from combining preflight dry masses with postflight measured propellant loads |
| Descent / ascent stage wet mass | 10,280.9 / 4,842.7 kg | 10,281.6 / 4,842.6 kg | Stage reconciliation of the 364-part build; dry masses from Press Kit p.103 |
| Height above pad plane / pad span | 7.000 / 9.400 m | 6.985 / 9.449 m | Press Kit p.96; the requirement gives about 7.0 m and about 9.4 m |
| Propulsion | DPS 45 kN, ±6° two-axis; APS 15.6 kN; RCS 16 × 445 N | As required | The simulation package uses the rounded required values; DPS throttles 10%–60% or full |

## Prompt

These are the four human hard constraints registered in the requirements ledger, word for word; the opening sentence states where to start in a new directory and which level to reach. Copy the whole block into Codex CLI or Claude Code.

<<< @/../../showcase/entries/apollo-lm/prompt.en.md{md}

## Reproduce it

1. Prepare: install `swb` following [Quick Start](/en/guide/quickstart), open Codex CLI or Claude Code, then create and enter an empty directory.
2. Paste the prompt above. The Agent runs `swb init`, writes the four requirements into `ledger/`, and generates two or three candidate concept images with `swb concept gen`. Pick one as the visual target (`swb concept pick`), or let the Agent pick.
3. What you should see: the concept images in the workbench Gallery; after every subassembly, a `swb go` summary of at most 25 lines (mass and budget, interference, connectivity, requirement criteria); in the workbench 3D viewport, the octagonal descent stage, four landing legs, the ascent-stage cabin and docking tunnel, then, round by round, creased thermal blankets, recessed triangular windows, RCS plume deflectors and antennas.
4. How to tell it is close: model output is not deterministic, so part counts and details will differ from this page. Judge by three things: every deterministic `swb go` check passes (8 baseline checks, more once the project declares mechanism connections, interfaces and so on); wet mass within 15,050–15,200 kg, with descent and ascent stages near 10,281 kg and 4,843 kg; height about 7.0 m and pad span about 9.4 m. Compare against the first four rows of the key-figures table.
5. Keep going: select parts in the 3D viewport and annotate them, or tell the Agent what to change; see [Making design changes](/en/guide/design-changes).

## Process and result

The first version worked only on mass and dimensions. The Agent delivered a 106-part model: all 10 checks passed, wet mass 15,124.0 kg, and the full and rigid MuJoCo versions agreed in mass properties, but it looked like bare boxes with flat triangular windows. The prompt at the time asked to "prefer simple, correct geometry", and the project maturity was set to L1.

The second pass started with `swb concept gen` producing candidates from two Apollo 11 flight photographs; the chosen concept image became the visual target, and the Agent rebuilt the faceted ascent cabin, recessed triangular windows, docking tunnel, four RCS quads, the creased Kapton blanket panels on the descent stage and the nine-step ladder against it. GPT-6.2 Astra through Codex CLI took the model from 106 to 364 parts with 14 surface finishes in 22.5 minutes, at 15,123.65 kg wet mass with 10/10 checks. Another Agent route given the same task reached 359 parts with nearly the same mass.

![Concept target generated and locked with swb concept gen](/showcase-assets/entries/apollo-lm/concept.jpg)

![Concept target and parametric CAD at the same view](/showcase-assets/entries/apollo-lm/concept-vs-cad.jpg)

![The 106-part model without the concept loop next to two Agent routes with it](/showcase-assets/entries/apollo-lm/aigc-loop-comparison.jpg)

![Cycles studio review sheet](/showcase-assets/entries/apollo-lm/review-sheet.jpg)

Mechanisms came next: the four primary struts were split into fixed cylinders and moving pistons, with footpads and probes following the pistons (the 120 mm stroke is a kinematic demonstration value), and the two ±6° descent engine gimbal axes were bound to serial revolute joints with two closed-loop actuator linkages. After this step the model has 386 parts.

Still open:

- Requirement 4 (simulation readiness) is marked "cannot verify". The native export maps only the two gimbal axes; the other moving parts, interstage release and honeycomb contact have not been integrated in the simulation platform, and there is no record of a landing run.
- On the 386-part build, the `connections` check reports two connections whose gimbal fasteners cannot be found; the other 10 checks pass. The 364-part build passed all 10.
- The honeycomb load curve is not calibrated; exact tank stations, RCS cant angles and plumbing, interstage fitting strength and load-dependent strut stroke remain engineering estimates.
- None of the four requirements has a machine-checkable criterion; the checks list them as "no criterion", and a person verifies them against the sources.

## Further reading

- [Tutorial 1: Forward design (reaction wheel and lunar module)](/en/guide/tutorial-forward-design)
- [Making design changes](/en/guide/design-changes)
- [Quick Start](/en/guide/quickstart)
