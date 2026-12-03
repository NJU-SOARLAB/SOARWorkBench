# Making Design Changes (Human in the Loop)

This page walks through one complete design change: you find the spot to change in the 3D viewport and hand your comment to the agent together with the part path, source location and a screenshot; the agent edits the parametric source and runs `swb go`; you read how the check results changed, then review with a same-angle before/after comparison and version snapshots, and roll back non-destructively if needed. It is written for engineers who already have a project that builds and want an agent to make local changes.

::: info Source release
The source code is planned for open release on GitHub at the end of 2026. The commands on this page work from then on.
:::

## What you will learn

- Locate parts through the assembly tree and the 3D viewport, and use section, explode, measure and translucency to see how they relate;
- Hand comments to the agent in three ways — attach a picked part to the chat, mark regions with the red and green brushes, or just talk — and know which comments belong in the requirement ledger and which relaxations need human approval;
- Read the summary `swb go` prints after each agent edit: mass and size changes, the scope of the change, new and resolved issues;
- Compare before and after at the same angle with `swb view --compare` / `swb render --compare`, and save and restore snapshots with `swb version`.

## Before you start {#prerequisites}

- `swb` and the CAD runtime are installed as in the [Quick Start](./quickstart.md), and you can open the 3D workbench (the URL printed by `swb ui`);
- You have a project that builds. If not, use the bundled reaction-wheel pilot fixture: `swb -C examples/pilot_wheel go`;
- One of the two agent routes:
  - **dsh route**: the web UI of `dsh --profile swb`, with chat on the left and the same 3D viewport on the right; picks can be attached to the chat directly;
  - **Codex / Claude Code route**: the agent runs in a terminal and the standalone 3D workbench in a browser. With the `swb hook` hooks installed (`bash scripts/install.sh` registers them), brush annotations are passed to the agent with your next message.

## The interface at a glance

![Standalone 3D workbench: assembly tree on the left, 3D viewport and toolbar in the middle, inspector on the right, run and version panels at the bottom (Apollo 11 LM-5, 364 parts)](/images/ui_workbench_3d_apollo.jpg)

The UI labels are in Chinese; the English in parentheses below is a translation.

| Area | Where | Role in a design change |
| :--- | :--- | :--- |
| Assembly tree | Left | Robot → assemblies → part definitions → instances; the status dots (green/yellow/red) show which node a problem sits on |
| Viewport toolbar | Top edge of the 3D viewport | Select, measure, red brush, green brush, explode, section, part translucency, coloring, envelopes and interfaces, mechanism constraints, CAE overlay |
| Standard views | Bottom right of the viewport | Front, back, left, right, top, bottom, isometric, fit — used to return to the same angle for before/after comparison |
| Inspector | Right | Properties (with source snippet and line number), checks (failures first), requirements (current ledger view), evidence (freshness) |
| Versions / runs | Bottom panel | Version snapshots, diffs, 3D history preview and restore; timelines and adoption of autonomous runs |

The full description of every panel is in [The 3D workbench UI (Chinese)](/guide/ui).

## Steps {#steps}

### Step 1: Locate the part in the 3D viewport

1. **Pick from the tree or the viewport.** Clicking a tree node highlights all its instances in 3D; clicking a part in 3D expands and scrolls the tree to it. Hold `Ctrl`/`Cmd` to add to the selection, or `Shift` in the tree to select a range. The search box filters by Chinese name, id or material.
2. **See inside.** When a housing is in the way there are three options:
   - **Section** (剖切): cut along X/Y/Z, with adjustable position and flip;
   - **Explode** (爆炸): separate parts by assembly level (mutually exclusive with motion drag);
   - **Translucency** (半透明): select a part and press `T`, or right-click → 半透明显示 (*show translucent*); or right-click → 将其余零件设为半透明 (*make the rest translucent*) to keep only the parts you care about solid. Opacity is adjustable from 5% to 85%, and by default you can click through translucent housings to pick inner parts.
3. **Measure.** Use the measure tool (测距) to read the distance between two points — a gap, a hole spacing, an overhang — before deciding how much to change.
4. **Read properties and checks.** The **属性** (*Properties*) tab shows the part's kind, material, process, mass and its source, center of mass, bounding box and a source snippet that can be opened in the file at the right line. The **检查** (*Checks*) tab lists failures first; clicking an involved node selects it in both the tree and 3D.

![With a part selected, the properties panel shows material, mass, provenance of estimated dimensions and the Python source line (AM1 drone reconstruction project)](/images/ui_workbench_am1_reverse.jpg)

**Expected result**: you can state which part to change (tree path), its current value and the target, for example "increase the outer diameter of `reaction_wheel/rotor_assy/flywheel_rotor` from 171 mm to 173 mm".

### Step 2: Hand the comment to the agent

There are three ways, and they can be combined.

**A: Attach a picked part to the chat (dsh route).** Right-click a 3D part or tree node → **附到下一条消息** (*Attach to next message*). With your next message the agent receives one snapshot: the tree path, the source file and line from `swb where`, the click point in 3D (mm, robot frame) and a viewport screenshot. It is attached only once. The standalone web page has no chat, so the item is not shown there; on the Codex / Claude Code route, right-click → 复制节点路径 (*copy node path*) and paste it into the terminal chat, or run `swb hook inbox --push <tree-path> --note "comment"` to queue the selection for your next prompt.

With a tree path the agent runs `swb where` itself; you can do the same in a terminal:

```bash
swb where reaction_wheel/rotor_assy/flywheel_rotor
```

The first line gives the path, type, title and maturity level; the second line is `源码 <file>:<line> <function>()` (*source*); then come material, mass, size, bounding box, the owning sub-assembly and interfaces, and finally a source snippet centered on the target line.

**B: Red and green brush annotations.** The **red brush** (红笔) circles the region to change, the **green brush** (绿笔) marks parts that must not be touched. Write the request in the note box and click **记为需求** (*Record as requirement*). The workbench then:

- saves a clean screenshot and one with the strokes under the project's `annotations/`;
- records the parts swept by the red brush (with the 3D bounding box of the red region, in mm) and the parts protected by the green brush;
- adds a requirement to the ledger, signed by the human, with origin `annotation`; it appears immediately in the **需求** (*Requirements*) tab.

On the Codex / Claude Code route, the prompt hook of `swb hook` passes unread brush annotations and their screenshot paths to the agent with your next message; on the dsh route the agent reads them from the ledger as well.

**C: Just talk.** State the goal and the constraints in the chat, for example:

```text
Increase the flywheel_rotor outer diameter by 2 mm and keep all checks passing; do not move the base mounting holes.
```

**Which comments go into the requirement ledger.** A one-off local change can simply be said in the chat. Hard targets that must hold from now on and can be checked by machine are registered by a human as constraints with criteria, and every later check evaluates them one by one:

```bash
SWB_ACTOR=human swb requirement add \
  "动量轮整机质量不超过 2.85 kg，轴向高度不超过 63 mm" \
  --kind constraint --target reaction_wheel \
  --criterion "manifest.total_mass_kg <= 2.85" \
  --criterion "manifest.bbox.z <= 63 mm"
```

(The verbatim text — here "the reaction wheel shall not exceed 2.85 kg or 63 mm axial height" — can be in any language.) Only a human can register a `constraint`; an agent that wants a new constraint can only use `swb requirement propose`, and reports results with `swb requirement note`. If the change needs a larger budget, envelope or keep-out, the agent edits `robot.toml` and runs `swb contract propose --reason …`; the **合同** (*Contract*) badge in the top bar then blinks and lists each item as "approved → proposed" with the direction (relaxed/tightened). **Until a human approves, every check is still judged against the approved values.** Approve or reject in the top-bar Contract dialog with a reason, or with `swb --actor human contract approve|reject`. Details are in [Verbatim records, constraints, acceptance criteria and the tree (Chinese)](/guide/constraints-and-tree).

![dsh route: the Mech Architect chat on the left, the companion 3D viewport on the right; right-click a part to attach it to the next message](/images/ui_dsh_integrated.jpg)

**Expected result**: the agent restates the source location it will edit (file and function), and the ledger shows the matching requirement or proposal.

### Step 3: The agent edits the parametric source and runs `swb go`

Project sources follow "one file per sub-assembly, one function per part" (for example `flywheel_rotor(reg)` in `subsystems/reaction_wheel/rotor_assy.py`), so the line from `swb where` is the place to edit, and the change usually stays within one sub-assembly.

After editing, the agent runs one feedback command:

```bash
swb go                                   # build → calc cards → all Tier-0 checks → compare with the last build
swb go --node reaction_wheel/rotor_assy  # build and check only this sub-assembly, the rest from cache
```

On the dsh route the agent does not have to remember this: after each batch of edits the plugin runs `swb go` automatically (with `--node` when only one sub-assembly is touched) and appends the summary to the tool result; before the turn ends, a verification gate asks the agent to keep going if new failures appeared in this turn. See [The agent loop inside dsh (Chinese)](/guide/dsh-loop).

The `swb go` summary is at most about 25 lines (printed in Chinese). The lines to watch:

| Line | Meaning |
| :--- | :--- |
| `构建 ✓ <build_id>（N 件/M 种…）` with mass and size | This build and its change against the previous one (*build ✓, N parts / M kinds*) |
| `改动：几何变 a、新增 b、删除 c（…）` | Which parts the change actually affected (*changed / added / removed*); a part that should not have moved shows up here at once |
| `检查 x/y 通过` | Tier-0 checks passed (*checks x/y passed*). The current code has 11: solid validity, mass budget, interference, connectivity, keep-outs, sub-system envelopes, requirement criteria, locked parts, interfaces, progress regression, and mechanism connection declarations |
| `✖ [新] <check>：…` | One line per failure, with the nodes involved and a fix hint (for interference, the overlap volume and a suggested move); `[新]` (*new*) marks a problem that appeared in this build |
| `✓ 已解决：…` | Problems that disappeared since the previous build (*resolved*) |

The full result is written to `build/go.json`. In the 3D workbench, the viewport refreshes after each build and the Checks tab updates.

**Expected result**: no failure marked `[新]`, the values you care about (outer diameter, mass) change as intended, and no green-brush part appears in the change list.

### Step 4: Review — same-angle comparison and rollback

1. **Save a snapshot before the change.** Before you (or the agent) start, save a milestone:

   ```bash
   swb version save -m "before flywheel diameter change"
   swb version list          # versions V1, V2… and whether the workspace has unsaved changes
   ```

   The **版本** (*Versions*) panel at the bottom does the same with one click and can pin (★) a version; the `V<seq>` badge in the top bar shows `• 未保存` (*unsaved*) when there are unsaved changes.

2. **Compare at the same angle.** Off-screen shading (no Blender or GPU needed) puts two versions side by side at the same angle and scale:

   ```bash
   swb version save -m "diameter +2 mm"
   swb view --compare before=V1 --compare after=V2 --dir iso
   swb view --compare before=V1 --compare after=V2 --az 30 --el 20 --node reaction_wheel/rotor_assy
   ```

   For a studio look, switch to Blender Cycles: `swb render --compare before=V1 --compare after=V2`. To check only the current model, `swb view --sheet` renders a 3×3 sheet of nine directions, which helps catch problems on the back side.

3. **Read the diff.** `swb version diff V1 V2` (without the second argument it compares against the workspace) lists added, removed and changed sources, metrics and parts. In the Versions panel any version can be previewed in 3D without rebuilding or touching the workspace.

4. **Roll back if you are not satisfied.** Restoring never deletes history:

   ```bash
   swb version restore V1 --dry-run   # which files would be written/removed, how metrics would change
   swb version restore V1 -m "back to before"
   ```

   Unsaved changes are first saved automatically as a `pre_restore` snapshot, and the restored state is appended as a new version `V+1` and rebuilt. The restore button in the Versions panel runs the same flow: it shows the dry-run file list first and executes after you confirm.

**Expected result**: the comparison clearly shows the changed area with everything else unchanged, and `swb version list` holds both the before and after versions.

## Going further

- **Several candidates in parallel.** For open-ended requests ("lighter bracket, same natural frequency"), hand the job to the autonomous engine `swb run start`: it edits isolated candidate copies over several rounds, has them reviewed independently, and leaves the adoption decision to you. `pre_adopt` / `adopt` snapshots are saved automatically, and the UI offers 撤销采纳… (*undo adoption*). See [The autonomous iteration engine (Chinese)](/guide/engine).
- **Return to the whole robot regularly.** `--node` checks only that node and uses caches or envelope proxies for the rest; after finishing a sub-assembly, run `swb go` without `--node` at least once.
- **Change shapes on images first.** For styling comments ("flatter housing"), right-click a node → 外形探索（生图） (*shape exploration, image generation*) or run `swb concept explore --node <tree-path>` to get concept images before touching CAD. See [The AIGC image loop (Chinese)](/guide/concept-loop).
- **Mechanism-related changes.** Before changing joints or links, turn on the mechanism constraint overlay in the toolbar and try the range of motion with motion drag in 3D; see [Assembly constraints, kinematics and simulation export (Chinese)](/guide/kinematics-and-constraints).

![Mechanism constraint overlay with X-ray: movable rigid bodies, joint axes and the mechanism slider panel (coaxial twin-rotor swashplate)](/images/ui_v8_swashplate_xray_motion.jpg)

## Troubleshooting {#troubleshooting}

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| No 附到下一条消息 (*Attach to next message*) in the context menu | You are in the standalone web page (`swb serve`), which has no chat | Use 复制节点路径 (*copy node path*) and paste it into the terminal chat, or `swb hook inbox --push <tree-path>` |
| Brush annotations never reach the agent | The `swb hook` hooks are not installed for Codex / Claude Code | Check with `swb hook status`; if not registered, rerun `bash scripts/install.sh` |
| The Contract badge blinks and checks do not follow `robot.toml` | The agent changed a contract value that is not yet approved | Review the proposal in the top-bar Contract dialog and approve or reject it; judging against the approved values until then is intended |
| `swb go` warns that sources outside the scope changed (范围外的源码也改了) | `--node` was used but the agent also edited another sub-assembly | Run a whole-robot `swb go` without `--node` and check whether the change scope makes sense |
| `swb view --compare` says it needs at least 2 states/versions/poses | Only one `--compare` was given | Give one `--compare label=version` per state, at least two |
| The viewport does not change after a restore | `--no-build` restored the sources only | Run `swb go`, or restore without `--no-build` |

## Background and related pages

- [The 3D workbench UI (Chinese)](/guide/ui): every panel, the toolbar and the bottom panels;
- [Verbatim records, constraints, acceptance criteria and the tree (Chinese)](/guide/constraints-and-tree): the requirement ledger, criterion syntax, contract approval and evidence freshness;
- [The agent loop inside dsh (Chinese)](/guide/dsh-loop): automatic feedback, the verification gate, measurement tools and how viewport picks reach the chat;
- [The design tree (Chinese)](/guide/design-tree): local builds with `--node` and sub-assembly caching;
- [CLI and HTTP interfaces (Chinese)](/reference/cli-and-api): all options of `swb where`, `swb version` and `swb view`.
