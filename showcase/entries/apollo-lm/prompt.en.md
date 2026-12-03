Use SOAR Workbench (`swb`) to create a new project `apollo_lm` in the current directory. Register the four requirements below as human-issued hard constraints, generate concept images with `swb concept gen` and lock a visual target first, then model the design tree level by level until the vehicle reaches L3 high-fidelity appearance and every `swb go` check passes.

## 1. Two-stage configuration and mass

Replicate the Apollo 11 Lunar Module LM-5 (Eagle): two stages, ascent stage plus descent stage, at 1:1 true size and mass. Total wet mass about 15,100 kg; descent stage dry mass about 2,030 kg, propellant about 8,250 kg (A-50/N2O4); ascent stage dry mass about 2,150–2,450 kg (including the crew cabin, astronauts not modelled), propellant about 2,350 kg; RCS propellant about 290 kg. Register a source for every value (Apollo 11 Press Kit, LM News Reference, Apollo Operations Handbook / Mission Report); values without a source are marked as engineering estimates with a range.

## 2. Overall dimensions

Overall dimensions: height with landing gear deployed about 7.0 m, outer edges of diagonally opposite footpads about 9.4 m; octagonal descent-stage body about 4.2 m wide and 1.65 m high; four primary landing struts with shock attenuation (crushable honeycomb) and footpads about 0.94 m in diameter, with lunar-surface contact probes about 1.7 m long under three of the footpads; ascent-stage crew cabin, forward hatch and docking port (on top, for later docking with the command module).

## 3. Propulsion

Propulsion: descent engine DPS with about 45.0 kN maximum thrust, continuously throttleable over about 10%–60% plus full thrust, specific impulse about 305–311 s, two-axis gimbal about ±6°; ascent engine APS with about 15.6 kN fixed thrust, specific impulse about 310 s, no gimbal; RCS with 16 thrusters of about 445 N in 4 quads (one per quadrant) mounted on the ascent stage, specific impulse about 290 s, still used by the ascent stage after staging. No reaction wheels (LM attitude control uses the RCS and DPS gimbal trim).

## 4. Simulation readiness

Simulation readiness: export both a full-physics version and a rigid-body version; the ascent and descent stages are two separable bodies joined by a finite-strength connection (interstage lock) so that staging and ascent-stage lift-off are possible later; the landing legs and footpads need collision bodies (for lunar-surface contact later); propellant tanks are grouped by propellant and stage (descent, ascent, RCS) with tank parameters describing how the centre of mass and inertia change as propellant is consumed; adapt the vehicle as an operable spacecraft for the simulation platform (system definition, electrical and thermal models, environment bindings, operating configuration, scenario) so that it can start in a low lunar orbit scenario and fly a landing mission.
