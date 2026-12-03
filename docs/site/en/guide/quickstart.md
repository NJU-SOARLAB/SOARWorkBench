# Overview, Installation and the Codex / DSH Modes

::: info Source release
The source code is planned for open release on GitHub ([NJU-SOARLAB/soar-workbench](https://github.com/NJU-SOARLAB/soar-workbench)) at the end of 2026. The clone, install and run commands on this page work from then on.
:::

SOAR Workbench (command `swb`) is **an agent-oriented, end-to-end parametric design workbench for large space robots and mechanical structures**. It brings the whole chain — AIGC concept images, hybrid modeling with parametric B-rep and vendor meshes, Tier-0 deterministic engineering checks, camera calibration and contour overlays, Blender Cycles studio renders, an interactive 3D viewport, and manufacturing and dual-LoD simulation exports from the same source — onto one deterministic command-line core, `./swb`. Two lean agent routes are supported: **Codex CLI** and **DeepSeek Harness (`dsh`)**.

```mermaid
flowchart LR
    U["Engineer / verbatim requirements"] --> A1["Codex CLI (codex-cli-slim)"]
    U --> A2["DeepSeek Harness (dsh-astra-slim)"]
    A1 --> CORE["Core ./swb (Python + SimpleCADAPI / OCCT)"]
    A2 --> CORE
    CORE --> AIGC["AIGC concepts & comparison (swb concept)"]
    CORE --> REV["Vendor asset audit & camera calibration (swb ingest / calibrate / view)"]
    CORE --> CHK["Build + calc cards + Tier-0 checks (swb go)"]
    CORE --> UI["3D viewport & docs (swb serve :8785)"]
    CORE --> EXP["Shop / dual-LoD sim / studio renders (swb export / render)"]
```

> **Jump to a tutorial**
> - Point at problems in the 3D viewport, have the agent change the model, and review it: **[Making Design Changes](./design-changes.md)**
> - Design a new robot or spacecraft from requirements: **[Forward Design Tutorial](./tutorial-forward-design.md)** (reaction wheel and Apollo 11 LM-5 lunar module)
> - Rebuild a 3D model from photos, video or vendor assets: **[Reconstruction from Photos Tutorial](./tutorial-reverse-reconstruction.md)** (AM1 manipulation drone)

![The standalone 3D engineering viewport (Apollo 11 LM-5, 364 parts): assembly tree on the left, 3D viewport in the middle, inspector on the right, docs link in the top bar](/images/ui_workbench_3d_apollo.jpg)

---

## 1. Choosing between the two agent routes

Based on 35 isolated runs (7 routes × 5 benchmarks) and a high-fidelity comparison on the Apollo 11 LM-5 lunar module, the workbench settled on two **lean single-track routes**. Pick one by working style; there is no need to mix them.

| Aspect | `codex-cli-slim` (terminal route) | `dsh-astra-slim` (integrated web route) |
| :--- | :--- | :--- |
| **Interaction** | Codex CLI in a terminal + standalone 3D viewport in the browser (`./swb serve :8785`) | One browser UI: chat on the left, 3D viewport on the right; tree picks are quoted straight into the chat |
| **Tools and context** | Self-contained lean skill `SKILL.md` (~9.5 KB); unrelated global skills and `web_search` are hidden | Only 10 core tools (7 file/terminal tools + `swb_go` / `swb_view` / `swb_concept` returning images inline) |
| **Automatic loop** | The agent runs `./swb go`, `swb view` and `swb concept` explicitly | After a source edit, `post-execute` runs `swb go` automatically; tool results show images in the same turn; a `turn-stopping` gate catches missed checks |
| **Measured strengths** | **Fastest, lowest non-cached tokens** (4 quick tasks in 398 s; Apollo LM-5 with 364 parts finished in one 22.5 min run) | **Lowest tool error rate (3.7%–4.2%) and fewer total input and output tokens**; suited to step-by-step interactive refinement |
| **Recommended for** | Unattended batch modeling, one-shot refactors of large modules, scripted regressions | Human-in-the-loop design, picking parts in the 3D viewport for local edits while chatting, a workbench shared on a private network |

![Comparison overview: 7 routes × 5 benchmarks](/images/agent_paths_matrix.png)

---

## 2. Base installation (shared by both modes)

### 2.1 Getting the code

The workbench repository holds only the tool itself; your robot design projects can live in any directory (see 2.5 and [Project management (Chinese)](/guide/projects)):

```bash
git clone https://github.com/NJU-SOARLAB/soar-workbench.git
cd soar-workbench
```

### 2.2 Installing the CAD Python runtime (`SimpleCADAPI 2.3.0` + `OCCT`)

The `./swb` script calls `~/.local/share/uv/tools/simplecadapi/bin/python` by default (override with the `SWB_PYTHON` environment variable or `~/.config/swb/workbench.toml`). An isolated `uv` tool environment is recommended:

```bash
# 1. Install SimpleCADAPI 2.3.0 with OpenCASCADE (OCP) and simulation/export dependencies
uv tool install --python 3.12 "simplecadapi[editor]" \
  --with trimesh \
  --with pillow \
  --with ezdxf \
  --with mujoco \
  --with matplotlib \
  --with pyyaml \
  --with psutil

# 2. Verify the interpreter and key packages
~/.local/share/uv/tools/simplecadapi/bin/python -c \
  "import simplecadapi, OCP, trimesh, PIL, ezdxf, mujoco; print('CAD env OK:', simplecadapi.__file__)"
```

> **Note**: scripts that import `simplecadapi` / `OCP` must always run with `~/.local/share/uv/tools/simplecadapi/bin/python`, or go through `./swb`.

### 2.3 Building the 3D viewport, the dsh plugin and the docs site

Requires **Node.js >= 22** and **ripgrep (`rg`)**:

```bash
cd soar-workbench

# Install dependencies; build the dsh plugin (lib/) and the standalone viewport (soar_workbench/static/app.js)
npm install
npm run build
npm run test:plugin     # plugin mounting and slim guards (all should PASS)

# Build the companion VitePress docs site (output in docs/site/.vitepress/dist)
(cd docs/site && npm install)
./swb docs build
```

If `rg` is missing (the `dsh` search tool needs it), install it with your package manager or symlink an existing ripgrep to `~/.local/bin/rg`.

### 2.4 Optional: Blender Cycles studio runtime

`swb render` (studio review sheet) and `swb export blend` (native editable `.blend`) need Blender 3.5+. Point to it with `SWB_BLENDER_BIN` or `~/.config/swb/workbench.toml`:

```toml
# ~/.config/swb/workbench.toml
[cad]
backend = "simplecadapi"
simplecadapi_python = "<HOME>/.local/share/uv/tools/simplecadapi/bin/python"   # absolute path

[render]
blender_bin = "/path/to/blender-3.5.1-linux-x64/blender"
default_mode = "ground"   # "ground" | "space"
samples = 96
```

### 2.5 Global install (start Codex anywhere, workbench starts on demand)

The idempotent install script puts `swb` and the `soar-workbench` skill into your user directories (all symlinks, so a later `git pull` updates them):

```bash
cd /path/to/soar-workbench
bash scripts/install.sh          # --dsh also initializes ~/.dsh/profiles/swb; --no-serve skips auto-start
```

The script does four things:
1. Links `swb` and `swb-codex` into `~/.local/bin/` (`swb` resolves the symlink to find the repository root);
2. Links `.agents/skills/soar-workbench` into both `~/.agents/skills/soar-workbench` and `~/.codex/skills/soar-workbench` (and into the separate `CODEX_HOME` used by `swb-codex` if that directory exists), so `codex`, `swb-codex` or Claude Code started **from any directory** recognize the `soar-workbench` skill;
3. Verifies the global `swb --version`;
4. Calls `swb ui` to check whether a 3D web workbench is already running on this machine (an existing instance is reused, never duplicated; otherwise one is started in the background on a free port at `127.0.0.1`, or at the machine's Tailscale IPv4 if Tailscale is installed) and prints a ready-to-open `?token=...` URL.

> **Auto-start rule**: from then on, running `swb init`, `swb project new|open|activate`, `swb go` or `swb build` in any directory starts a 3D web instance in the background if none is running and makes the current project active (the UI switches live). To turn this off, set `SWB_NO_AUTO_SERVE=1` or `[serve] auto_start = false` in `~/.config/swb/workbench.toml` (background jobs, engine candidate sandboxes and unit tests already suppress it).

### 2.6 Environment self-check and pilot project

```bash
# Probe CAD backends, AIGC image providers, Blender and available agents
swb config probe --json

# Show / ensure the 3D web instance URL
swb ui

# Run a full build + calc cards + Tier-0 checks on the bundled pilot fixture (reaction wheel module)
swb -C examples/pilot_wheel go
```

If `build/checks.json` appears and `swb go` prints its summary without errors, the workbench is ready.

---

## 3. Mode 1: Codex CLI (`codex-cli-slim`, start from any directory)

### 3.1 Prerequisites

1. **Install Codex CLI** (measured baseline `codex --version` = `0.171.0`).
2. **Finish the global install**: after `bash scripts/install.sh`, `~/.local/bin/swb`, `~/.agents/skills/soar-workbench` and `~/.codex/skills/soar-workbench` are in place; new designs do not have to live inside the workbench repository.
3. **Model configuration (`~/.codex/config.toml`, or the separate `CODEX_HOME` used by `swb-codex`)**:
   Plain `codex` uses your default configuration. `scripts/swb-codex` sets a separate `CODEX_HOME` (overridable through the environment), which makes it easy to route modeling to your own model gateway. Our measurements used GPT-6.2 Astra (through Codex CLI). **Access tokens and keys come only from environment variables or a separate credential store, never from the repository or the docs**:

   ```toml
   # $CODEX_HOME/config.toml (non-sensitive structure only)
   model = "gpt-6.2-astra"
   model_provider = "<provider>"
   model_reasoning_effort = "high"
   approval_policy = "never"
   sandbox_mode = "workspace-write"

   [model_providers.<provider>]
   name = "OpenAI"
   base_url = "https://<your-gateway>/backend-api/codex"
   wire_api = "responses"
   ```

4. **Authentication for AIGC concept images (`~/.codex`)**:
   The built-in `codex` image provider uses the `image_gen` tool of a ChatGPT-account login (stored in the default `~/.codex`). When running inside `swb-codex`, `soar_workbench/concept.py` drops the inherited `CODEX_HOME` and falls back to `~/.codex` for image generation, so no manual switching is needed.

### 3.2 Daily use (any directory, workbench starts on demand)

After `bash scripts/install.sh`, start `codex` (or the lean low-token launcher `swb-codex`) **in any directory**:

```bash
# 1. Create a design directory and enter it
mkdir -p ~/designs/my_robot && cd ~/designs/my_robot

# 2. Start Codex (or `swb-codex`, which hides unrelated global skills and turns off web_search)
codex
# Then just say: "Use soar-workbench to create a new XXX robot in this directory and start designing"
```

Codex finds the global `soar-workbench` skill and calls `swb init` / `swb go`, and **`swb` reuses or starts a 3D web workbench in the background** (the terminal prints `[swb ui] 3D 工作台已就绪：http://.../?token=...`), so there is no need to run `swb serve` in another terminal. `swb ui` prints the link at any time.

**Headless batch use** (for executing a clear brief):

```bash
cd ~/designs/my_robot
swb-codex exec \
  "Following concepts/brief.md, do concept exploration and parametric modeling, make sure swb go passes all checks, and finish with a studio render."
```

> Open the `?token=...` URL printed by `swb ui` (the first visit sets a **30-day, port-scoped cookie**, so reloads and service restarts need no token) to watch the 3D assembly, tree, checks, version snapshots and renders live; the viewport refreshes after every agent build.

![Codex CLI (codex-cli-slim) in the terminal: environment self-check, starting the lean Codex, and the single-command ./swb go feedback](/images/ui_codex_terminal.jpg)

---

## 4. Mode 2: DeepSeek Harness (`dsh-astra-slim`)

### 4.1 Install and link an isolated profile

Requires `dsh 0.2.x` (measured baseline `0.2.2-rc.4`). The bundled script creates an isolated `~/.dsh/profiles/swb` (other profiles are untouched):

```bash
cd /path/to/soar-workbench
npm run build
npm run install:dsh
```

`cordis.patch.yml` enables **`toolProfile: slim`** by default and registers the **Mech Architect** preset (7 core file/terminal tools + 3 inline-image tools `swb_go` / `swb_view` / `swb_concept`, 10 tools in total).

### 4.2 Model routing (`~/.dsh/profiles/swb/cordis.patch.yml`)

Configure the model provider in the isolated profile's `cordis.patch.yml` (keys are injected through environment variables, never written into the YAML; replace `<provider>` and `<PROVIDER>_API_KEY` with your own names):

```yaml
- id: llm-pi-ai
  config:
    providers:
      <provider>:
        displayName: GPT-6.2 Astra
        apiKeyEnv: <PROVIDER>_API_KEY
        api: openai-responses
        baseURL: https://<your-gateway>/v1
        retryPolicy:
          mode: normal
          maxRetries: 10
          retryableCodes: [EMPTY_RESPONSE, RATE_LIMIT, SERVER, STREAM_CLOSED, TIMEOUT, TRANSPORT]
          backoff:
            initialDelayMs: 1500
            maxDelayMs: 25000
            jitterRatio: 0.2
        models:
          - id: gpt-6.2-astra
            name: GPT-6.2 Astra
            input: [ text, image ]
            contextWindow: 500000
            maxTokens: 64000
            reasoningEfforts: { low: low, medium: medium, high: high, xhigh: xhigh, max: max }

- id: agent-default-model
  config:
    provider: <provider>
    model: gpt-6.2-astra
    reasoningEffort: high
```

### 4.3 Two required stability fixes

1. **Upstream transient-retry patch (`server_busy / overloaded`)**:
   `patches/dsh-llm-pi-ai-transient-server-retry.patch` fixes `@deepseek-ai/dsh-llm-pi-ai` not classifying the SSE `server_busy` event as a retryable `SERVER` error. Apply it to the installed `@deepseek-ai/dsh-llm-pi-ai` package (`lib/index.js`).
2. **Permission escalation and environment health check**:

   ```bash
   cd /path/to/soar-workbench
   node scripts/check_dsh_health.mjs                  # read-only check
   node scripts/check_dsh_health.mjs --fix-escalation # fix the orphan-justification error storm
   ```

### 4.4 Web workbench and headless mode

**Integrated web workbench (recommended for interactive use)**:

```bash
export <PROVIDER>_API_KEY="<your-key-in-shell-only>"
cd /path/to/robots/my_robot
dsh --profile swb --host 127.0.0.1 --port 8790
```

> To reach the web `dsh` from other machines, bind only to a private-network address (for example the machine's address on a VPN such as Tailscale) and use a TLS certificate (`--tls-cert` / `--tls-key`). Do not bind to the public `0.0.0.0`.

In the browser:
1. Start a session and choose the **Mech Architect** preset;
2. The right side shows the companion **SOAR Workbench 3D viewport** (tree, section, explode, measure, red/green brush annotations);
3. Right-click any 3D part or tree node and choose **附到下一条消息** (*Attach to next message*) to quote its source line, click point and a viewport screenshot into the conversation.

![DeepSeek Harness (dsh --profile swb) integrated web workbench: Mech Architect chat on the left, companion 3D viewport on the right](/images/ui_dsh_integrated.jpg)

**Headless mode**:
Create a headless profile from `patches/dsh-slim-profile.cordis.patch.yml` (it mounts `swb-host` and `swb-agent` globally and turns off orchestration tools), then run in the project directory:

```bash
SWB_PROJECT="$PWD" dsh --profile <swb-slim-headless> \
  --json --permission-mode workspace-write --approval-policy never \
  "Model the design according to the brief and pass swb go."
```

---

## 5. AIGC image providers (`~/.config/swb/providers.toml`)

`swb concept gen / explore` uses the `codex` provider by default (no configuration; it uses the `~/.codex` ChatGPT login). To switch to `agy` (AntiGravity), `openrouter` or a custom command, edit `~/.config/swb/providers.toml`:

```toml
[image]
provider = "codex"          # codex | agy | openrouter | custom name
parallel = 4                # candidates generated in parallel

[image.providers.codex]
codex_home = ""             # empty = ~/.codex (isolated automatically even inside swb-codex)
timeout_s = 420

[image.providers.agy]
model = ""

[image.providers.openrouter]
type = "api"
base_url = "https://openrouter.ai/api/v1"
model = "google/gemini-2.5-flash-image"
api_key_env = "OPENROUTER_API_KEY"   # environment variable name only, never a plaintext key
```

Check the image pipeline:

```bash
./swb -C examples/pilot_wheel concept gen -n 1 --prompt "Space-grade direct-drive reaction wheel, exposed lightweight aluminum frame and brass flywheel"
```

You can also open **设置** (*Settings*) in the workbench top bar and use the graphical configuration center to switch image providers, inspect the CAD engine and run an environment check:

![Workbench configuration center: AIGC image providers (Codex / OpenRouter / AGY) and SimpleCADAPI 2.3.0 environment probe](/images/ui_workbench_settings.jpg)

---

## 6. Opening the docs site and the 3D viewport

The workbench and the docs are served by the same local service, `swb serve`: the 3D workbench at the root path, the docs at `/docs/`. The service binds only to loopback (`127.0.0.1`) or to the machine's Tailscale address (the `100.64.0.0/10` range); it never listens on a public interface.

| Access | Address / action | Notes |
| :--- | :--- | :--- |
| **Get the link (recommended)** | `swb ui` (or `swb ui --status`) | Reuses a running instance or starts one on a free port, and prints the workbench URL with `?token=` and the `/docs/` URL |
| **Start in the foreground** | `swb serve --host auto --port 8785` → open `/docs/` | `--host auto` picks the Tailscale IPv4 if Tailscale is installed, otherwise `127.0.0.1` |
| **Sign-in** | Open the workbench once with `?token=` | Sets a 30-day cookie, so reloads and restarts need no token; `/docs/` needs no token |
| **Fixed external address** | `[serve] public_url = "https://<your-reverse-proxy-domain>"` in `~/.config/swb/workbench.toml` | Behind your own HTTPS reverse proxy, `swb ui` prints URLs under that domain |
| **From the 3D viewport / DSH** | **文档站** (*Docs*) button in the top bar | The standalone UI opens a new tab; the DSH plugin has a built-in reader in the center panel with search and a link to the full VitePress site |
| **Edit and rebuild the docs** | Development: `cd docs/site && npm run dev`<br>Static build: `swb docs build` | After `swb docs build`, a running `swb serve` serves the new pages without a restart |

The public edition of this site is at [www.soar-lab.org/soar-workbench/docs/](https://www.soar-lab.org/soar-workbench/docs/); it is built from the same sources as the local `/docs/`.

![The VitePress docs site (/docs/) home page with links to installation, the forward design tutorial, the reconstruction tutorial and API references](/images/ui_docs_site_home.jpg)

---

## 7. Next: design changes and three tutorials

- **[Making Design Changes](./design-changes.md)**: locate parts in the 3D viewport, hand your comments to the agent, read the check summary, compare before and after at the same angle, and roll back versions.

1. **[Forward Design Tutorial](./tutorial-forward-design.md)**: from a new project, a human-approved constraint contract, `swb concept` exploration and picking, through parametric multi-assembly modeling, Tier-0 deterministic checks and studio renders, to shop packages and dual-LoD MuJoCo exports (reaction wheel and Apollo 11 LM-5 lunar module).
2. **[Reconstruction from Photos Tutorial](./tutorial-reverse-reconstruction.md)**: `swb ingest` audits that catch the `scale:=0.5` trap, reuse of vendor DAE/STL/STEP meshes alongside parametric B-rep, pure-NumPy multi-view camera calibration with `swb calibrate` and hold-out validation, `swb view --camera --overlay` contour overlays, and native editable `.blend` and GLB exports (AM1 manipulation drone).
3. **[CAD-CAE Optimization Tutorial](./tutorial-cad-cae-loop.md)**: starting from a bracket problem spotted in the viewport, the agent edits parametric CAD and runs 3D finite-element analysis, while an independent review and automated gates report the problems that are still open (SR-100 reaction-wheel mount).
