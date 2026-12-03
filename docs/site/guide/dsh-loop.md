# 在 dsh 里的 agent 内循环：反馈、测量、动作

dsh 插件（`src/host/harness.ts`）把"改源码 → 构建检查 → 看结果"这一圈放进 dsh 自己的 agent 循环里：
**反馈由系统主动给，不占模型的回合**；测量是只读工具，可以并行；图片直接随工具结果返回。
同一套能力在命令行里也有（`swb go`、`swb view`、`swb where` …），只是少了"自动"的部分。

## 1. 改完自动反馈

| 时机 | 做什么 |
|---|---|
| `tools/pre-execute`（`write` `edit` `apply_patch` `str_replace_editor` `bash`） | 记下设计源码（项目根的 `robot.toml` 和项目里的 `*.py`，不含 `build/` `runs/` `concepts/` `ledger/` `reference_assets/` 等）的 mtime/大小 |
| `tools/post-execute` | 对比得出改了哪些文件；改了就运行 `swb go`，把 ≤25 行摘要作为 `additionalContexts`（来源 `swb-feedback`，`form: notice`）接在这次工具结果后 |

- **合并**：一批工具调用里有多次编辑时，只在最后一次编辑之后构建一次（看本次 assistant 消息里排在后面的工具调用）。排在后面的是
  `swb_go`/`swb_build` 时也不重复构建。这一批没构建上的（例如后面的调用被拒），在下一步开始前（`agent/pre-step`）补跑。
- **只建子装配**：改动的文件都对应同一个子装配（按上一次构建的装配树里各节点的 `source.file`，零件自己的文件归到它的父装配）时带
  `--node <树路径>`；改了 `robot.toml`、`robot.py` 或对不上的文件就构建整机。
- **构建失败**也给可用的报错：`swb go` 摘要里有出错的项目文件、行号与异常。
- `bash` 里自己跑了 `swb go`/`swb build` 并且构建已是最新，就不再重复。
- **视觉检查点自动带图（`autoView`）**：`swb-host` 支持 `autoView: 'checkpoint' | 'always' | 'off'`（默认 `'checkpoint'`）。当首次构建、检查首次全绿或几何连续改动 ≥2 次未看图时，自动反馈会附带 1 张当前节点/整机视图（沿用上次锁定的 `az,el` 或 3×3 印相板）。若当前模型路由未声明 `image` 输入能力，不再静默丢图，而是显式追加文字告警提示模型勿假装已做视觉核验。

关掉：`swb-host` 的配置 `autoFeedback: false` / `autoView: 'off'`。

## 2. 工具结果直接带图

`swb_view`（默认一张 3×3 多视角拼图）、`swb_go views=[…]`、`swb_concept action=compare` 把图片存进 dsh 附件库
（`attachments.saveImage`），作为 image 块和文字一起返回，模型同一回合就能看到，不用再 `read_image`。

- 默认每次只带 1 张（`images` 参数可调）；
- 同一批调用里有多个出图调用时，只有最后一个带图，前面的只给路径；
- 当前模型路由没有声明图片输入时只给路径。

dsh 不支持"旧结果换成一行摘要"，旧图片只在超出模型预算时才被替换（见 `docs/handoff/dsh-extension-points-survey.md` 第 4 节），所以靠少带图控制上下文。

## 3. 固定速查卡与动态摘要分开

| 内容 | 放在哪 | 为什么 |
|---|---|---|
| 规则、建模速查卡、建模纪律、反馈与验证门的说明 | `systemPrompt.section('swb:cad-cheatsheet')`，静态 | 文本不变，前缀缓存保持有效 |
| 当前项目：结构树概要（成熟度、是否以包络代理出现、源码文件）、骨架是否冻结、未达标项 | `systemPrompt.context('swb:project-snapshot')`，每步开始前异步刷新缓存 | 只在内容变化时追加到历史末尾，不破坏前缀；不放质量、构建号等每次都变的数 |

## 4. 收工前验证门

`agent/turn-stopping`：本回合改过设计源码时检查——

1. 源码比构建新 → 系统先自己跑一次 `swb go`；
2. 构建失败，或有**本回合新出现**的未达标项 → 用 `agent.steer(...)` 要求继续，消息来源显式设为 `swb-gate`（不会继承人的权限）；
3. 只剩**开工前就存在**的未达标项 → 只提醒一次：在范围内就修，不在范围内用 `swb_requirement action=note` 说明后结束。

每回合最多拦截 `maxGateSteers` 次（默认 3），之后放行。没改源码的回合（问答、查看）不拦。关掉：`gate: false`。

## 5. 测量工具（只读，可并行）

声明了 `isConcurrencySafe` 的工具：`swb_status`、`swb_tree`、`swb_evidence`、`swb_api`、`swb_where`、
`swb_project list|current`、`swb_contract status|diff`、`swb_requirement list|show`、`swb_stage status`、`swb_skeleton show|check`、
`swb_concept list`、`swb_run list|status|events|report`。

| 工具 | CLI | 用途 |
|---|---|---|
| `swb_where node=…` | `swb where <树路径>` | 源码文件、函数与行号，所在骨架条目与接口 |
| `swb_skeleton action=show\|check\|freeze` | `swb skeleton …` | 骨架；agent 不能 `unfreeze` |
| `swb_stage action=status\|advance` | `swb stage status` / `swb stage advance [<树路径>] <档> [--reason …]` | 成熟度 L1 概念与布局骨架 / L2 关键子系统 / L3 机构与工艺 / L4 制造放行；agent 推进只写成提议 |
| `swb_concept action=list\|compare` | `swb concept list\|compare` | 概念图候选；按概念图视角对照（带图） |
| `swb_view` | `swb view --sheet` / `--dir` / `--az --el` | 离屏着色图（带图） |

`swb_where`、`swb_stage`、`swb_skeleton show|check` 返回 CLI 的紧凑文字摘要（JSON 结果里的 `text` 字段），不是整份 JSON。

## 6. 视口点选送达对话

工作台里在视口零件上右键（或结构树节点右键）选"附到下一条消息"：视口右键会带上点击点（mm，整机坐标）和视口截图；独立网页（`swb serve`）没有对话，不显示这一项。
底层是 Host RPC `selection.attach {project, path, point_mm?, note?, screenshot_png_b64?}`（浏览器侧 `createDshTransport(...).attachSelection`）：
先跑 `swb where <path>` 取文字摘要，截图存到项目 `annotations/`，然后挂起；
该项目上的 agent 下一次收到**人的消息**时，把"树路径、源码位置、点击坐标、截图"作为一条 `swb-selection` 快照附在这句话后面，只附一次。
`selection.clear` 取消。

## 7. 用量统计

订阅 `session/event`：每个会话记回合数、模型调用数、非缓存输入、缓存命中、缓存写入、输出、推理 Token、各工具调用次数、自动反馈次数、
验证门拦截次数。查看：

- 对话里 `/swb-usage`；
- Host RPC `usage {session_id?}`（浏览器侧 `getUsage`）；
- 每回合结束写 `$SWB_STATE_DIR/dsh-usage/<会话>.json`（默认 `~/.local/state/swb/`）。

各提供方报告的字段不同，拿不到的记 0，不估算。

## 8. 无界面（headless）运行

headless 不加载 preset，插件要插在**全局**组合里。在 profile 的 `cordis.patch.yml` 末尾加：

```yaml
- insert:
    - id: swb-host
      name: soar-robot-workbench
      config:
        openProject: ''
        # autoFeedback: true
        # gate: true
        # maxGateSteers: 3
    - id: swb-agent
      name: soar-robot-workbench/agent
```

并在 profile 的 `node_modules/` 放一个指向本仓库的 `soar-robot-workbench` 链接（`package.json` 的 `dependencies` 写 `link:<仓库>`）。
Web profile 已经由 `preset-mech` 挂载 agent 半边，**不要**再加全局 `swb-agent`，否则每个钩子会跑两遍。
项目由注册表的当前项目或环境变量 `SWB_PROJECT` 决定。

```bash
SWB_PROJECT=$PWD dsh --profile <headless-profile> --json --permission-mode workspace-write --approval-policy never "任务"
```

## 9. 换模型做对照

插件、钩子和提示词不写死模型或提供方；模型路由只在 dsh 配置层（profile 的 `llm-pi-ai` 与 `agent-default-model` 两段）。
设计阶段为控制变量用 GPT-6.2 Astra，换别的模型做对照有两种方式，插件部分不动：

- **并列 profile**：复制 headless profile 目录，只改 `agent-default-model` 的 `provider/model`（需要时在 `llm-pi-ai.providers` 里加路由），
  插件的 `insert` 段原样保留；运行时换 `--profile`。
- **patch 覆盖**：写一个只含模型段的小 patch，运行时叠加，例如

  ```yaml
  # model-xxx.patch.yml
  - id: agent-default-model
    config:
      provider: <提供方>
      model: <模型 id>
      reasoningEffort: high
  ```

  `dsh --profile <headless-profile> --patch ./model-xxx.patch.yml --json …`。

对照时同一任务、同一项目副本、同一 `maxGateSteers`，用 `/swb-usage` 或 `dsh-usage/<会话>.json` 比回合数与 Token。

## 10. 实测（首次真实运行）

无界面 dsh，GPT-6.2 Astra（经网关路由，reasoning high），`examples/pilot_wheel` 的副本（先构建过一次，开工时 REQ-0002 整机高度 62 mm > 57.5 mm 未达标）。
"改动前"是同一模型、同一 profile，插件换成基线提交 `b0abaf9`（无自动反馈、无验证门、无带图结果）。各跑一次，样本很小。

| | 任务 A 改动前 | 任务 A 改动后 | 任务 B 改动后 |
|---|---|---|---|
| 任务 | 飞轮外径 +2 mm，保持所有检查通过 | 同左 | 只改飞轮外径，看一眼外观 |
| 模型调用（dsh step） | 25 | 27 | 22 |
| 非缓存输入 | 43,180 | 37,606 | 39,906 |
| 缓存命中 | 733,440 | 859,264 | 627,556 |
| 输出 | 2,682 | 3,329 | 1,888 |
| 合计 | 779,302 | 900,199 | 669,350 |
| 耗时 | 191 s | 142 s | 131 s |
| 手动 `swb_go` | 1 | 0 | 0 |
| 自动反馈 / 验证门 / 带图结果 | — | 2 / 0 / 0 | 1 / 1 / 1 |
| 结果 | 外径 173 mm，底座沉孔 4.6 mm，8/8 通过 | 外径 173 mm，底座沉孔 5 mm，8/8 通过 | 外径 173 mm；REQ-0002 按验证门提示记 note 并标 blocked |

- 钩子都真实触发：A 改动后两次编辑各得到一次 `swb go --node reaction_wheel` 自动摘要，模型没有手动构建；B 里验证门因开工前就存在的
  REQ-0002 拦了一次，模型随后写 note、标 blocked 再结束；`swb_view` 的结果带 image 块。动态项目摘要随 runtime-context 快照更新（未达标项从 REQ-0002 变为"无"）。
- A 改动后多出的 2 次调用里有 1 次是 dsh 沙箱自身的 `bash` 启动失败（`landlock-run` 缺失）、1 次是 `python` 不在 PATH，与插件无关。
- 一次对照**不足以说明省了多少**：调用数和 Token 互有涨跌，只有"不再手动构建"和耗时缩短是这次能看到的。

## 11. 把同类视觉与自动反馈带给 Codex / Claude / Antigravity（三层通用架构）

除 dsh 插件外，SOAR Workbench 通过三层通用机制把“边改边看图 + 自动核验”完整开放给 Codex CLI、Claude Code、Antigravity 等通用 Agent：

1. **第一层（单源 Skill 与内核状态）**：`soar_workbench/reference/visual_loop.md` 作为视觉闭环唯一事实源，同时供 `SKILL.md`（标记块逐字校验）、`src/host/prompt.ts` 与 `soar_workbench/engine/prompts.py` 复用；内核 `soar_workbench/visual_state.py` 在 `build/view_state.json` 持续追踪 `last_rendered_build_id`、`last_inspected_build_id`、锁定视角 `fixed_view` 与 `unviewed_geometry_builds`，`swb go` 连续 ≥2 次改几何未看图即输出视觉提醒，`swb view` 终端末尾提示调用读图工具查看。
2. **第二层（10 工具内联回图 `swb mcp`）**：`soar_workbench/mcp_server.py` 向 Codex 等 MCP 宿主暴露 `swb_go`、`swb_view`、`swb_concept`、`swb_render`、`swb_status` 等 10 个工具，直接返回 base64 PNG 图像块并记为已检视；其中 `swb_go` 默认 `auto_view="checkpoint"`，在首建、检查首绿或连改未看图时自动随文字摘要附带 1 张视图。
3. **第三层（跨宿主生命周期钩子 `swb hook`）**：`soar_workbench/hooks.py` 提供 `session-start`、`user-prompt`、`post-tool`、`stop` 四个统一事件处理器，非 `robot.toml` 项目直接毫秒级返回 `{}` 零干扰；进入机器人项目时自动注入项目快照、回传 3D 视口点选与批注截图、在 `post-tool` 标记 `view_image` / `Read` 读图并提醒 CLI 读图，并在 `stop` 收工门发现源码过期、检查未过或最新构建从未看图时自动落盘 `sheet_whole.png` 并拦截一次请模型检视。

一键安装与状态核对：

```bash
bash scripts/install.sh              # 自动注册全局 swb、skill、swb mcp 与 Codex/Claude/AGY hooks
swb hook status                      # 查看各宿主 MCP 与钩子注册状态及当前项目视觉状态
```

