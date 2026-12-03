# 系统概览、安装与 Codex / DSH 双模式快速开始

::: info 源代码发布计划
源代码计划于 2026 年底在 GitHub（[NJU-SOARLAB/soar-workbench](https://github.com/NJU-SOARLAB/soar-workbench)）开源，本页的克隆、安装与运行命令届时可用。
:::

SOAR Workbench（命令行 `swb`）是**一套面向 Agent 的大型空间机器人与机械结构全流程参数化设计工作台**。它把「AIGC 概念视觉闭环 → 参数化 B-rep 与原厂网格混合建模 → 10 项 0 级确定性工程检查 → 相机标定与轮廓叠图 → Blender Cycles 影棚渲染 → 交互式 3D 视口 → 外协制造包与双 LoD 仿真包同源导出」统一收敛在同一个确定性命令行内核 `./swb` 之上，并支持 **Codex CLI** 与 **DeepSeek Harness（`dsh`）** 两条官方精简 Agent 路线。

```mermaid
flowchart LR
    U["工程师 / 需求原话"] --> A1["Codex CLI (codex-cli-slim)"]
    U --> A2["DeepSeek Harness (dsh-astra-slim)"]
    A1 --> CORE["统一内核 ./swb (Python + SimpleCADAPI / OCCT)"]
    A2 --> CORE
    CORE --> AIGC["AIGC 概念生图与对照 (swb concept)"]
    CORE --> REV["原厂资产审计与相机标定 (swb ingest / calibrate / view)"]
    CORE --> CHK["构建 + 速算 + 10 项 0 级检查 (swb go)"]
    CORE --> UI["3D 工程视口 & 文档站 (swb serve :8785)"]
    CORE --> EXP["制造包 / 仿真双 LoD / 影棚渲染 (swb export / render)"]
```

> **实战教程直达**
> - 想在三维视口里指出问题、让 Agent 改模型并复查：见 **[怎么做设计修改](./design-changes.md)**
> - 想从需求出发设计一台新机器人 / 航天器：见 **[正向设计全流程实战教程](./tutorial-forward-design.md)**（动量轮 + Apollo 11 LM-5 登月舱案例）
> - 想根据实拍照片 / 视频 / 原厂资产重建三维模型：见 **[图片逆向重建全流程实战教程](./tutorial-reverse-reconstruction.md)**（AM1 作业无人机案例）

![SOAR Workbench 独立 3D 工程视口全景（Apollo 11 LM-5，364 件，含左栏装配结构树、3D 视口、右栏检查器与顶栏文档站入口）](/images/ui_workbench_3d_apollo.jpg)

---

## 1. 官方双 Agent 路线如何选型

基于 7 路线 × 5 基准（35 次隔离实测）以及 Apollo 11 LM-5 登月舱高保真对比实测，工作台正式锁定两条**精简单轨路线**（按使用习惯二选一，无需“双头混用”）：

| 维度 | `codex-cli-slim`（终端主力路线） | `dsh-astra-slim`（Web 一体化工作台路线） |
| :--- | :--- | :--- |
| **交互形态** | 终端 Codex CLI + 浏览器独立 3D 视口（`./swb serve :8785`） | 浏览器一体化 Web 界面（左对话 + 右侧 3D 视口、结构树点选直接引用到对话） |
| **工具与上下文** | 自包含精简技能 `SKILL.md`（~9.5 KB），自动屏蔽无关全局 skill 与 `web_search` | 仅 10 个核心工具（7 个文件/终端工具 + `swb_go` / `swb_view` / `swb_concept` 内联带图） |
| **自动闭环特性** | Agent 显式运行 `./swb go`、`swb view`、`swb concept` | 改源码后 `post-execute` 自动跑 `swb go` 反馈，工具结果同回合内联看图，`turn-stopping` 验证门防漏检 |
| **实测优势** | **速度最快、非缓存 Token 最低**（4 项快题 398 s；Apollo LM-5 364 件 22.5 min 一次完赛） | **工具报错率最低（3.7%–4.2%）、总输入与输出 Token 更省**，适合人机交互式逐步精修 |
| **推荐场景** | 无人值守批处理建模、大模块一次性重构、脚本化回归 | 人在回路协同设计、边聊边在 3D 视口点选零件局部修改、多人内网共享工作台 |

![7 路线 × 5 基准实测对比总览](/images/agent_paths_matrix.png)

---

## 2. 基础环境安装（两模式共用）

### 2.1 获取代码与目录约定

工作台仓库只放工具本身；你的机器人设计项目可以放在任意目录（见 2.5 节与[项目管理](./projects.md)）：

```bash
git clone https://github.com/NJU-SOARLAB/soar-workbench.git
cd soar-workbench
```

### 2.2 安装 CAD Python 运行时（`SimpleCADAPI 2.3.0` + `OCCT`）

`./swb` 脚本默认自动调用 `~/.local/share/uv/tools/simplecadapi/bin/python`（也可通过环境变量 `SWB_PYTHON` 或 `~/.config/swb/workbench.toml` 覆盖）。建议使用 `uv` 安装隔离工具环境：

```bash
# 1. 安装 SimpleCADAPI 2.3.0 及其 OpenCASCADE (OCP) 与仿真/导出依赖
uv tool install --python 3.12 "simplecadapi[editor]" \
  --with trimesh \
  --with pillow \
  --with ezdxf \
  --with mujoco \
  --with matplotlib \
  --with pyyaml \
  --with psutil

# 2. 验证解释器与关键包
~/.local/share/uv/tools/simplecadapi/bin/python -c \
  "import simplecadapi, OCP, trimesh, PIL, ezdxf, mujoco; print('CAD env OK:', simplecadapi.__file__)"
```

> **注意**：需要导入 `simplecadapi` / `OCP` 的脚本请始终使用 `~/.local/share/uv/tools/simplecadapi/bin/python` 或直接通过 `./swb` 调用。

### 2.3 构建前端 3D 视口、dsh 插件与在线文档站

需要 **Node.js >= 22** 与 **ripgrep (`rg`)**：

```bash
cd soar-workbench

# 安装依赖并构建 dsh 插件 (lib/) 与独立 3D 视口 (soar_workbench/static/app.js)
npm install
npm run build
npm run test:plugin     # 验证插件挂载与 slim 护栏（应全部 PASS）

# 构建配套 VitePress 在线技术文档站（产出至 docs/site/.vitepress/dist）
(cd docs/site && npm install)
./swb docs build
```

若系统尚未安装 `rg`（`dsh` 搜索工具依赖），可通过包管理器安装，或将系统已有 ripgrep 软链到 `~/.local/bin/rg`。

### 2.4 可选：配置 Blender Cycles 影棚运行时

`swb render`（高配影棚五宫格审阅板）与 `swb export blend`（原生可编辑 `.blend`）需要 Blender 3.5+。可通过环境变量 `SWB_BLENDER_BIN` 或 `~/.config/swb/workbench.toml` 指定路径：

```toml
# ~/.config/swb/workbench.toml
[cad]
backend = "simplecadapi"
simplecadapi_python = "<HOME>/.local/share/uv/tools/simplecadapi/bin/python"   # 写绝对路径

[render]
blender_bin = "/path/to/blender-3.5.1-linux-x64/blender"
default_mode = "ground"   # 可选 "ground" | "space"
samples = 96
```

### 2.5 全局一键安装（任意目录直启 Codex + 自动拉起 3D 工作台）

运行内置幂等安装脚本，将 `swb` 与 `soar-workbench` 技能安装到用户全局目录（全部采用符号链接，后续 `git pull` 自动同步）：

```bash
cd /path/to/soar-workbench
bash scripts/install.sh          # 可选 --dsh 同时初始化 ~/.dsh/profiles/swb；--no-serve 跳过自动启服
```

脚本会完成 4 件事：
1. 将 `swb` 与 `swb-codex` 链接至 `~/.local/bin/`（`swb` 自动解析符号链接定位仓库根目录）；
2. 将 `.agents/skills/soar-workbench` 同时链接至 `~/.agents/skills/soar-workbench` 与 `~/.codex/skills/soar-workbench`（`swb-codex` 使用的独立 `CODEX_HOME` 目录存在时也会一并链接），确保在**机器任意目录**启动 `codex` / `swb-codex` / Claude Code 都能立刻认出 `soar-workbench` 技能；
3. 验证全局 `swb --version`；
4. 调用 `swb ui` 自动探测本机是否已有运行中的 3D Web 工作台（复用已有实例，**绝不重复启动**；若未运行则在 `127.0.0.1`（本机装有 Tailscale 时为其内网 IPv4）的空闲端口后台拉起），并打印可直接打开的 `?token=...` 地址。

> **自动拉起规则**：此后在任意目录运行 `swb init`、`swb project new|open|activate`、`swb go` 或 `swb build` 时，若本机尚未运行 3D Web 显示实例，`swb` 会自动后台启动一个并将当前项目设为活动项目（UI 实时切换显示）。若需关闭自动启动，可设环境变量 `SWB_NO_AUTO_SERVE=1` 或在 `~/.config/swb/workbench.toml` 配置 `[serve] auto_start = false`（后台作业、引擎候选沙箱与单测中已自动抑制，不会递归启服）。

### 2.6 一键环境自检与试点项目验证

```bash
# 探测 CAD 后端、AIGC 生图提供方、Blender 与可用 Agent
swb config probe --json

# 查看/确保 3D Web 显示实例地址
swb ui

# 使用仓库内置试点夹具（动量轮模块）跑通一次完整构建 + 速算 + 0 级检查
swb -C examples/pilot_wheel go
```

看到 `build/checks.json` 与 `swb go` 输出摘要且无报错，即表示底层工作台已完全就绪。

---

## 3. 模式一：Codex CLI（任意目录直启 / `codex-cli-slim`）安装与配置

### 3.1 前置配置

1. **安装 Codex CLI**（`codex --version` 实测基线 `0.171.0`）。
2. **完成全局安装**：运行 `bash scripts/install.sh` 后，`~/.local/bin/swb`、`~/.agents/skills/soar-workbench` 与 `~/.codex/skills/soar-workbench` 均已就位，新设计不必放在工作台仓库内部。
3. **模型推理配置（`~/.codex/config.toml`，或 `swb-codex` 使用的独立 `CODEX_HOME`）**：
   使用标准 `codex` 时沿用你的默认配置；`scripts/swb-codex` 会设置一个独立的 `CODEX_HOME`（可用环境变量覆盖），便于把建模推理单独路由到自己的模型网关。我们的实测使用 GPT-6.2 Astra（经 Codex CLI）。**访问令牌/密钥只通过环境变量或独立认证存储提供，不写入仓库或文档**：

   ```toml
   # $CODEX_HOME/config.toml（仅示例非敏感结构）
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

4. **AIGC 概念生图认证（`~/.codex`）**：
   内置 `codex` 生图提供方使用 ChatGPT 账号登录态的 `image_gen` 工具（保存在默认 `~/.codex`）。在 `swb-codex` 内运行时，`soar_workbench/concept.py` 会剥离继承的 `CODEX_HOME`，回退到 `~/.codex` 生图，无需手动切换环境变量。

### 3.2 日常启动与使用（任意目录，自动拉起 3D 工作台）

完成 `bash scripts/install.sh` 后，只需在**机器任意目录**直接启动 `codex`（或精简低 Token 启动器 `swb-codex`）：

```bash
# 1. 新建任意设计目录并进入
mkdir -p ~/designs/my_robot && cd ~/designs/my_robot

# 2. 直接开 Codex（或使用 `swb-codex` 屏蔽 lark-* 等无关全局 skill 并关闭 web_search）
codex
# 然后直接对话："用 soar-workbench 在当前目录新建一个 XXX 机器人并开始设计"
```

Codex 会自动发现全局 `soar-workbench` 技能、调用 `swb init` / `swb go`，并且 **`swb` 会自动复用或后台拉起一个 3D Web 工作台实例**（在终端输出 `[swb ui] 3D 工作台已就绪：http://.../?token=...`），无需手动另开终端跑 `swb serve`。随时也可以运行 `swb ui` 获取链接。

**无头批处理用法**（适合明确任务书后的自动执行）：

```bash
cd ~/designs/my_robot
swb-codex exec \
  "请按 concepts/brief.md 完成概念探索、参数化建模并确保 swb go 全部检查通过，最后输出影棚渲染。"
```

> 在浏览器打开 `swb ui` 打印的带 `?token=...` 地址（首次打开自动种下 **30 天端口隔离 Cookie**，后续刷新与服务重启均无需重输令牌）即可实时查看 3D 装配体、结构树、检查项、版本快照与渲染图；Agent 每次构建后视口自动刷新。

![Codex CLI (codex-cli-slim) 终端主力模式真实命令输出：环境自检、启动精简 Codex 与 ./swb go 单命令反馈](/images/ui_codex_terminal.jpg)

---

## 4. 模式二：DeepSeek Harness（`dsh-astra-slim`）安装与配置

### 4.1 安装与链接隔离 Profile

需要 `dsh 0.2.x`（实测基线 `0.2.2-rc.4`）。运行工作台自带脚本自动创建隔离的 `~/.dsh/profiles/swb`（不影响已有仿真或其他 profile）：

```bash
cd /path/to/soar-workbench
npm run build
npm run install:dsh
```

`cordis.patch.yml` 默认已开启 **`toolProfile: slim`**，自动注册「**机械总师 Mech Architect**」预设（仅挂载 7 个核心文件/终端工具 + `swb_go` / `swb_view` / `swb_concept` 3 个内联带图工具，合计 10 工具）。

### 4.2 配置模型路由（`~/.dsh/profiles/swb/cordis.patch.yml`）

在隔离 profile 的 `cordis.patch.yml` 中配置模型提供方（密钥通过环境变量注入，不写入 YAML；下面的 `<provider>`、`<PROVIDER>_API_KEY` 换成你自己的名称）：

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

### 4.3 应用两项必检稳定性修复

1. **上游瞬时重试补丁（`server_busy / overloaded`）**：
   仓库 `patches/dsh-llm-pi-ai-transient-server-retry.patch` 修复了 `@deepseek-ai/dsh-llm-pi-ai` 未将 SSE `server_busy` 归类为可重试 `SERVER` 错误的问题。请将该补丁应用到已安装的 `@deepseek-ai/dsh-llm-pi-ai` 包（`lib/index.js`）。
2. **权限提权与环境健康自检**：

   ```bash
   cd /path/to/soar-workbench
   node scripts/check_dsh_health.mjs                  # 只读检查
   node scripts/check_dsh_health.mjs --fix-escalation # 修复 orphan justification 报错风暴
   ```

### 4.4 启动 Web 工作台与无头（Headless）模式

**Web 一体化工作台（推荐交互使用）**：

```bash
export <PROVIDER>_API_KEY="<your-key-in-shell-only>"
cd /path/to/robots/my_robot
dsh --profile swb --host 127.0.0.1 --port 8790
```

> 若要从其他机器访问 Web 版 `dsh`，请只绑定私有网络地址（例如 Tailscale 等虚拟专网的本机地址）并配合 TLS 证书（`--tls-cert` / `--tls-key`），不要绑定公网 `0.0.0.0`。

进入浏览器界面后：
1. 新建会话并选择预设 **「机械总师 Mech Architect」**；
2. 右侧栏即显示伴随式 **SOAR Workbench 3D 视口**（结构树、剖切、爆炸、测距、红绿笔批注）；
3. 右键任意 3D 零件或结构树节点选择 **「附到下一条消息」**，即可把源码行号、点击坐标与视口截图一键引用到对话中，实现“指哪打哪”。

![DeepSeek Harness (dsh --profile swb) Web 一体化工作台实拍：左侧「机械总师 Mech Architect」对话与右侧伴随式 3D 工程视口实时联动](/images/ui_dsh_integrated.jpg)

**无头批处理（Headless）模式**：
参考仓库模板 `patches/dsh-slim-profile.cordis.patch.yml` 创建 headless profile（在全局挂载 `swb-host` 与 `swb-agent` 并关闭编排类冗余工具），随后在目标项目目录执行：

```bash
SWB_PROJECT="$PWD" dsh --profile <swb-slim-headless> \
  --json --permission-mode workspace-write --approval-policy never \
  "请按照任务书完成建模并通过 swb go 检查。"
```

---

## 5. AIGC 生图提供方配置（`~/.config/swb/providers.toml`）

`swb concept gen / explore` 默认使用 `codex` 提供方（免配置，走 `~/.codex` ChatGPT 登录）。若需切换为 `agy`（AntiGravity）、`openrouter` 或自定义命令，请编辑 `~/.config/swb/providers.toml`：

```toml
[image]
provider = "codex"          # 可选: codex | agy | openrouter | 自定义名
parallel = 4                # 并发生成候选张数

[image.providers.codex]
codex_home = ""             # 留空自动使用 ~/.codex（即使当前在 swb-codex 中也自动隔离）
timeout_s = 420

[image.providers.agy]
model = ""

[image.providers.openrouter]
type = "api"
base_url = "https://openrouter.ai/api/v1"
model = "google/gemini-2.5-flash-image"
api_key_env = "OPENROUTER_API_KEY"   # 仅填环境变量名，禁止明文密钥
```

验证生图链路是否通畅：

```bash
./swb -C examples/pilot_wheel concept gen -n 1 --prompt "航天级直驱动量轮，外露轻量化铝框与黄铜飞轮"
```

也可以直接在 3D 工作台顶栏点击 **「设置」**，通过图形化 **工作台配置中心** 切换生图服务、查看 CAD 引擎与一键检测环境：

![工作台配置中心实拍：图形化管理 AIGC 生图服务（Codex / OpenRouter / AGY）与 SimpleCADAPI 2.3.0 环境探测](/images/ui_workbench_settings.jpg)

---

## 6. 如何打开文档站与 3D 视口

工作台和文档站由同一个本机服务 `swb serve` 提供：3D 工作台在根路径，文档站在 `/docs/`。服务只允许绑定回环地址（`127.0.0.1`）或本机的 Tailscale 内网地址（`100.64.0.0/10` 网段），不监听公网。

| 访问方式 | 地址 / 操作 | 说明 |
| :--- | :--- | :--- |
| **一键获取链接（推荐）** | `swb ui`（或 `swb ui --status`） | 复用本机已在运行的实例，没有则在空闲端口后台拉起，打印带 `?token=` 的工作台地址与 `/docs/` 文档站地址 |
| **本地前台手动启动** | `swb serve --host auto --port 8785` → 打开 `/docs/` | `--host auto` 在本机装有 Tailscale 时选其内网 IPv4，否则用 `127.0.0.1` |
| **登录** | 首次带 `?token=` 打开工作台 | 自动种下 30 天 Cookie，之后刷新和重启服务都不用再输令牌；`/docs/` 文档站免令牌访问 |
| **固定对外地址** | `~/.config/swb/workbench.toml` 中 `[serve] public_url = "https://<你的反向代理域名>"` | 放在自己的 HTTPS 反向代理后面时，`swb ui` 直接输出该域名下的地址 |
| **3D 视口 / DSH 内一键打开** | 点击顶栏 **「文档站」** 按钮 | 独立版打开新标签页；DSH 插件版在中间面板内置文档阅读器，支持站内搜索与跳转到完整 VitePress 站 |
| **修改文档后热重载 / 重建** | 开发调试：`cd docs/site && npm run dev`<br>发布静态构建：`swb docs build` | `swb docs build` 重建后，运行中的 `swb serve` 自动提供最新页面，无需重启服务 |

本站的公开版本在 [www.soar-lab.org/soar-workbench/docs/](https://www.soar-lab.org/soar-workbench/docs/)，与本机 `/docs/` 由同一份源稿构建。

![在线技术文档站（VitePress /docs/）首页实拍：顶部直达安装指南、正向设计教程、图片逆向教程与 API 速查](/images/ui_docs_site_home.jpg)

---

## 7. 下一步：设计修改与三个实战教程

- **[怎么做设计修改](./design-changes.md)**：在三维视口里定位零件、把意见交给 Agent、看检查差量摘要、同视角复查与版本回退。

1. **[正向设计全流程实战教程](./tutorial-forward-design.md)**：从新建项目、人类定约束合同、`swb concept` 概念探索与选图，到参数化多子装配建模、10 项 0 级确定性检查、影棚渲染，再到加工图包与双 LoD MuJoCo 仿真导出（完整拆解动量轮与 Apollo 11 LM-5 登月舱案例）。
2. **[图片逆向重建全流程实战教程](./tutorial-reverse-reconstruction.md)**：从 `swb ingest` 审计防 `scale:=0.5` 缩放陷阱、混合复用原厂 DAE/STL/STEP 网格与参数化 B-rep 补全，到 `swb calibrate` 纯 NumPy 多视角相机标定、留出帧验证与 `swb view --camera --overlay` 轮廓叠图，再到原生可编辑 `.blend` 与 3D GLB 导出（完整拆解 AM1 作业无人机案例）。
3. **[CAD-CAE 联合优化实战教程](./tutorial-cad-cae-loop.md)**：从视口审图发现的支架隐患出发，Agent 改参数化 CAD 并跑三维有限元，独立审查与自动门禁如实拦下尚未收口的问题（SR-100 动量轮支架案例）。
