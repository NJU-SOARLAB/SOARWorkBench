---
layout: home

hero:
  name: SOAR Workbench
  text: An agent-oriented workbench for end-to-end mechanical design
  tagline: People state requirements and point at problems in the 3D viewport; agents edit parametric source code and run deterministic checks. One design tree carries the work from AIGC concept images to manufacturing packages and simulation models. Source code is planned for open release at the end of 2026.
  actions:
    - theme: brand
      text: Quick Start
      link: /en/guide/quickstart
    - theme: alt
      text: Showcase
      link: /en/showcase/
    - theme: alt
      text: Making Design Changes
      link: /en/guide/design-changes
    - theme: alt
      text: CAD-CAE Case Study
      link: /en/guide/tutorial-cad-cae-loop
    - theme: alt
      text: GitHub
      link: https://github.com/NJU-SOARLAB/soar-workbench

features:
  - title: AIGC image loop and studio comparison
    details: Settle configuration and layout cheaply on images first, mask purchased parts so they keep their shape, and keep the model aligned with the visual target through same-angle off-screen views (swb view --like) and Blender Cycles review sheets (swb render).
  - title: Own layered design tree, swappable modeling backend
    details: The core is a design tree that is not tied to any modeling library (four maturity levels L1–L4, nested parent-relative skeleton frames). Modeling stays single-track and parametric, with Build123D or SimpleCADAPI as interchangeable backends bridged through OCP shapes and STEP/BREP.
  - title: Human in the loop — point at it, get it changed
    details: Pick parts in the 3D viewport, section, measure, and mark what to change and what to protect with red and green brushes. Tree paths and source line numbers travel with your comment to the agent; hard targets go into the requirement ledger, and relaxing a constraint needs human approval.
  - title: Deterministic checks, manufacturing and simulation exports
    details: OCP-based Tier-0 checks (interference, connectivity, keep-outs, budgets, requirement criteria, locked parts and more) stay the same whichever modeling backend is used. One command exports a shop package (STEP, hidden-line drawings, STL, BOM) and a two-version simulation package (full articulated and rigid).
---
