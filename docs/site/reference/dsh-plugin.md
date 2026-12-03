# DeepSeek Harness（`dsh 0.2.x`）插件与多 Agent 协作

仓库根目录本身是一个 `dsh` 插件包（`package.json` 含 `dsh.manifestVersion = 1` 与 `cordis.patch.yml`），`npm run build` 产出 `lib/`
（插件）与 `soar_workbench/static/app.js`（`swb serve` 的独立页面）。两者使用**同一套界面组件**（`src/ui/`，见[工作台界面](../guide/ui.md)），
只是数据通道不同：独立页面走 [HTTP API](./http-api.md)，插件走 dsh 的 Host RPC。

![DeepSeek Harness (dsh --profile swb) 一体化界面：左侧「机械总师 Mech Architect」对话与右侧伴随式 SOAR 3D 工程工作台](/images/ui_dsh_integrated.jpg)

## 1. 三个部分

| 部分 | 文件 | 作用 |
|---|---|---|
| Host | `lib/index.js`（`src/index.ts` + `src/host/`） | `ctx.swb` 服务；在 dsh 连接上注册 `POST /api/swb/rpc` 与 `GET /api/swb/media`，提供与 `swb serve` 相同的数据：项目注册表、状态、装配树、tree-status、检查、速算、台账、合同、证据、作业队列、迭代运行、文件浏览、变更监视 |
| Agent | `lib/agent.js` + `preset-mech`（"机械总师"） | 注册 `swb_*` 工具与系统提示片段（规则、装配树 API、SimpleCADAPI 签名） |
| Client | `lib/client.js`（`src/client.tsx`） | 对话右侧栏伴随标签页（紧凑布局，可全屏，可把结构树节点"引用到对话"）、左侧栏完整页面、`swb_*` 工具调用行（点击跳到对应视图） |

### 当前项目从哪里来

插件**不猜项目目录**。当前项目就是注册表（`$SWB_CONFIG_DIR/projects.json`，见[项目管理](../guide/projects.md)）里的 active 项目：

- 界面的项目切换器、欢迎页、"打开/新建/扫描"都经 `swb project … --json` 改注册表；终端里 `swb project open` 也会实时反映到界面。
- 每个 RPC 都显式带 `project`（注册表 id）；给了不存在的 id 或路径 → 报错，**绝不回落到别的项目**；没有 active 项目 → 报错并提示打开。
- 可选配置 `openProject`（`cordis.patch.yml` 中 `swb-host` 的 config）：启动时打开并激活某个项目。
- agent 工具在迭代运行的候选工作区里执行时（环境变量 `SWB_PROJECT` 由引擎设置），一律固定作用于该工作区，传别的项目会被拒绝。

### 身份

Host 的每次读写都是子进程 `swb [-C <dir>] <cmd> --json`，命令形式与 `soar_workbench/jobs.py` 一致：

- 界面发起的操作（提交需求、改状态、批准/驳回合同、推进阶段、启动/停止/续跑/丢弃运行、采纳、构建等作业）以 `SWB_ACTOR=human` 执行；
- agent 工具以 `SWB_ACTOR=agent` 执行，因此 CLI 的护栏照常生效：agent 不能新增 constraint、不能 `accept`、不能批准/驳回合同、不能建立锁定基线。

作业（构建、检查、速算、CAE、导出、渲染、盲审、采纳）在 Host 内存队列里执行：同一项目严格串行，不同项目并行，可取消（杀进程组）。

## 2. Agent 工具与 `toolProfile: slim`（默认官方精简路线）

`cordis.patch.yml` 默认启用 **`toolProfile: slim`**（即 35 次多基准实测锁定的 **`dsh-astra-slim`** 路线）：在基础文件/终端工具（`bash / read / write / edit / read_image / glob / grep`）之外，只向模型暴露 **3 个内联带图工具**——**`swb_go`**、**`swb_view`** 与 **`swb_concept`**（支持 `gen / explore / pick / compare / list`），其余 `./swb` 子命令均由精简提示词引导通过 `bash` 统一调用。这样将工具目录从 46 个精简至 10 个、首步上下文压缩近一半，同时将工具错误率降至 3.7%–4.2%。

如需恢复全部 26 个显式 `swb_*` 工具，可在 `cordis.patch.yml` 的 `swb-host.config` 中设置 `toolProfile: full`。全量工具清单如下：

| 工具 | 动作 / 参数 | 说明 |
|---|---|---|
| `swb_project` | `list` · `current` · `open <id\|路径>` | 项目注册表 |
| `swb_status` | — | 阶段、质量、检查摘要、证据新鲜度、合同、需求、进行中的运行 |
| `swb_tree` | `node?` | 装配树（整机 → 装配体 → 零件定义 → 实例），可只看子树 |
| `swb_evidence` | — | 每份证据是否对应当前构建与源码；只引用新鲜证据 |
| `swb_contract` | `status` · `diff` · `propose reason=…` | 放宽预算/包络/阶段：先改 `robot.toml`，再 `propose`；人批准前检查仍按批准值判定 |
| `swb_requirement` | `list` · `show` · `propose` · `note` · `status` · `criteria` | agent 不能新增 constraint（用 `propose`）；结果汇报用 `note`，进度用 `status`（`in_progress/implemented/blocked/cannot_verify`） |
| `swb_stage` | `status` · `advance subsystem? level reason?` | 成熟度门禁（L1 概念与布局骨架 / L2 关键子系统 / L3 机构与工艺 / L4 制造放行，作用在节点上）；agent 推进只会写成合同提议 |
| `swb_go` | `views?` `like?` `node?` `images?` | 一次反馈：构建 → 速算卡 → 8 项检查 →（可选）出图 → 与上次构建比较，返回约 25 行摘要（每项失败带修正提示），图随结果返回；改完源码系统会自动跑，通常不必手动调用 |
| `swb_view` | `node?` `dir?` `az?` `el?` `like?` `images?` | 离屏着色图，默认一张 3×3 多视角拼图，图随结果返回 |
| `swb_where` | `node` | 树路径 → 源码文件/函数/行号、骨架条目与接口（`swb where`） |
| `swb_skeleton` | `show` · `check` · `freeze` | 顶层骨架；agent 不能 `unfreeze` |
| `swb_concept` | `list` · `gen` · `explore` · `pick` · `compare id? view? node?` | AIGC 概念图生图、外购件蒙版探索、锁定靶标与同视角并排对照（内联带图） |
| `swb_build` · `swb_check` · `swb_calc` · `swb_fem` | — | 构建 + 8 项检查、单独检查、速算卡、CAE（结果带 `verdict` 与 `credibility_issues`） |
| `swb_export_shop` · `swb_export_isaac` · `swb_render` · `swb_audit` | — | 制造包、仿真包、影棚渲染、盲审 |
| `swb_weigh` | `part_id` `mass_kg` | 记录单件实测质量（agent 执行即合同提议） |
| `swb_run` | `start` · `list` · `status` · `events` · `report` · `stop` | 自主迭代运行；采纳/丢弃由人在工作台决定 |
| `swb_api` | `keyword` | 检索 SimpleCADAPI 签名 |

只读工具（`swb_status` `swb_tree` `swb_evidence` `swb_api` `swb_where`，以及各工具的查看类动作）声明 `isConcurrencySafe`，可并行。
改完自动反馈、带图结果、动态项目摘要、收工前验证门、视口点选与用量统计见 [dsh 里的 agent 内循环](../guide/dsh-loop.md)。

系统提示片段 `swb:cad-cheatsheet` 写明：不得改 `contract.lock.json`、`locks.baseline.json`、`ledger/`、`requirements.md`、`reference_assets/`；
放宽约束走 `swb_contract propose`；结果汇报写 `note/status`；装配树 API（`reg.assembly(...)`、`solid` 列表 = 一个定义多个实例、`mass_kg` 为单件）；
反馈用 `swb_go`（印相板选视角、不逐个角度试）；以及与引擎设计者 prompt 首部**同一份**的建模速查卡与建模纪律
（`soar_workbench/reference/*.md`，构建时由 esbuild 以文本内联进 `lib/index.js`，不另维护副本）。

## 3. Host RPC 方法

浏览器半边（`src/transport/dsh.ts`）与 Host（`src/index.ts::handleRpc`）之间的方法名，返回值与 HTTP API 对应路由的 JSON 相同：

```
projects.list  projects.action  watch  status  manifest  tree  tree_status  checks  calcs  cae  isaac  shop
requirements  contract  evidence  stage  providers  preview.get  preview.set  files.list  files.read  source
jobs.list  jobs.get  jobs.submit  jobs.cancel  runs.list  runs.get  runs.events  runs.report  runs.file  runs.action
requirements.add  requirements.status  contract.action  stage.advance  annotate
selection.attach  selection.clear  usage
```

`GET /api/swb/media?project=&kind=part|render|shop|cae|isaac|file|run&file=…[&run=…]` 提供 STL、图片、图纸与项目文件下载（路径越界一律 404）。
`watch` 是长轮询：Host 每秒比对已打开项目的源码、台账、合同、构建 JSON 与运行文件的 mtime/大小，事件种类同 HTTP API §9。

## 4. 构建、测试、健康检查与安装

```bash
npm run build          # lib/ + soar_workbench/static/app.js
npm run test:plugin    # 在真实 Cordis 中挂载 Host/Agent/Client，验证 slim 10 工具与错误熔断护栏
npm run install:dsh    # 链接到独立的 ~/.dsh/profiles/swb（默认加载 toolProfile: slim）

# 可选稳定性检查与上游补丁：
node scripts/check_dsh_health.mjs --fix-escalation
# 并参考 patches/dsh-llm-pi-ai-transient-server-retry.patch 修复上游 server_busy 重试分类

dsh --profile swb --host 127.0.0.1 --port 8790
```

无头批处理精简配置模板见 `patches/dsh-slim-profile.cordis.patch.yml`。完整双模式安装说明见 [快速开始](../guide/quickstart.md)。

## 5. 不用 dsh 时

`swb serve` 打开同一套界面（首次用打印出的带 `?token=` 的地址），终端里的 Codex / Claude Code 用 `swb` CLI 与工作区技能
`.agents/skills/soar-workbench/SKILL.md`。界面上提交的需求以 human 署名写入台账，agent 用 `swb requirement list` 读取；
源码改动后界面通过 `/api/watch` 自动刷新。`?compact=1` 可以在独立页面里预览插件右侧栏的紧凑布局。

## 6. 深度集成方向与 `dsh` 扩展点对照（基于 `dsh 0.2.2-rc.4` 调研）

> 完整调研记录与源码位置见仓库 `docs/handoff/dsh-extension-points-survey.md`；总体架构见 `docs/HARNESS_DESIGN.md`。

### 6.1 现状与已落地能力

当前插件（`src/host/harness.ts`）已完成核心 Harness 生命周期钩子接入：`tools/post-execute` 改源码自动 `swb go` 反馈、`swb_go / swb_view / swb_concept` 内联带图返回、`systemPrompt.section` 静态前缀 + `systemPrompt.context` 动态项目摘要、`agent/turn-stopping` 收工验证门、2 次同类错误熔断纠偏（含 `JOB_CONTROLLER_UNAVAILABLE` 与 `SANDBOX_ESCALATION_INVALID_ARGUMENT` 护栏）、视口点选引用以及 `/swb-usage` 用量统计；详细机制见 [dsh 里的 agent 内循环](../guide/dsh-loop.md)。下表保留为扩展点设计对照参考：

### 6.2 能力与 `dsh` 扩展点映射表

| 目标能力 | `dsh 0.2.2-rc.4` 实现途径 | 支持程度与实现要点 |
| --- | --- | --- |
| **改完源码自动构建与检查反馈** | 监听 `tools/post-execute`，匹配 `write`、`edit`、`apply_patch` 及改源码的 `bash`，调用构建与检查，将简短结论与修正位移提示放入 `additionalContexts`（`form: 'notice'`，声明 `MessageSourceMap`）；自有工具可用 `exec.deferContext()` | **支持**（参考第一方 `dsh-repeat-tool-reminder`） |
| **工具结果直接带图** | 工具 `execute` 内调 `ctx.attachments.saveImage()`，`output.render` 返回 `{ type: 'image', attachment }` 块，配合 `assertImageCapableRoute` 检查路由多模态支持；默认返回单张多视角拼图 | **支持**（参考 `read_image`、`dsh-cua`；聊天卡片继续走 `tool.call.toolview`） |
| **固定速查卡与动态项目摘要** | 固定速查卡与建模纪律放 `ctx.systemPrompt.section`（静态字符串，保住第 0 节点 KV Cache 前缀）；变化的阶段、结构树与预算余量走缓存安全的 `ctx.systemPrompt.context()`（同步读缓存）或监听 `agent/pre-step` 追加 `form: 'snapshot'` | **支持**（参考 `dsh-time-context`、`dsh-sandbox-policy`） |
| **收工前的验证门** | 监听 `agent/turn-stopping`，未构建、检查未过或结果已过期时调 `agent.steer(...)` 要求继续修复 | **支持**（无第一方验证门示例；**必须自设 `source`** 避免默认继承 `{ kind: 'user' }` 人类权限，并设拦截上限防死循环） |
| **只读空间测量并行化** | 将测距、截面、孔位/安装面查询、干涉详情、构建差异等只读工具设为 `isConcurrencySafe: () => true` | **支持**（现有工具均为 `false`，需按只读属性开启） |
| **约束变更的人工批准** | `tools/pre-execute` 返回 `{ kind: 'ask', reason, displayReason }` 并在工具 `presentCall` 返回 `diff` 卡片（因审批详情槽 `conversation.approval.detail` 已被内置对话组件占用），或调 `ctx.userQuestions.ask` 的 `approval` 意图 | **部分支持**（仅网页端可用；无界面模式一律被拒） |
| **视口点选送达对话** | 客户端调 `inputActions.insertQuote / insertText / addAttachments / submit`，或注册 `@` 引用源 `ctx.inputTriggers.registerSource`，或由 Host RPC 调 `agent.inject()` | **支持** |
| **Agent 驱动视口高亮/切视角** | 工具内 `svc.emit()` 配合现有的客户端 `watch` 长轮询（或注册 `ctx.sessionProjections` 投影） | **部分支持**（`dsh` 无面向外部插件的通用 host→client 推送接口） |
| **目标驱动多轮与完成把关** | 复用 `dsh-goal` + `dsh-goal-round-driver` + `dsh-tool-goal`（替代沉重的外部多轮循环，多轮改为可选）；因无内置评估器接口，在 `tools/pre-execute` 拦截 `update_goal(action='complete')` 或在 `turn-stopping` 注入检查结果 | **部分支持**（无界面模式下 `goal` 续跑从源码推断可行，待实测） |
| **无设计者上下文的独立审查** | 网页端定义受限只读预设 `swb-reviewer`，经 `ctx.subagents.startActivation({ provider: 'spawn', agentPreset, outputSchema })` 启动；无界面模式改用 `ctx.agents.create` + `setup`（`tools.restrict`） | **支持**（审查设为可选） |
| **Token 与工具用量统计** | 订阅 `session/event` 读取 `assistant/message` 的 `usage` 与工具事件 `time`；无界面模式 `--json` 流的 `step_end.usage` 提供每步 Token（无时间戳字段，耗时需外层自计） | **支持** |

> **节点作用域收窄约定**：上表中的反馈、测量与动作能力在实际运行中均按**设计树的当前子装配节点**收窄作用域（例如一次反馈默认只构建和检查当前子装配，相邻子装配以包络代理加接口出现，整机集成放在每轮末尾），详见总体设计文档 `docs/HARNESS_DESIGN.md`。

### 6.3 集成时须遵守的三项 `dsh` 限制

1. **`headless` 无界面模式不支持 `preset`**：`dsh-headless` 不加载 `dsh-agent-preset-registry`，且拒绝在带 `preset` 的会话上续跑；要在无界面模式下使用插件工具与钩子，必须将其挂载在**全局 patch** 中（而非仅挂在 `preset-mech` 内），子代理也不能传 `agentPreset`。
2. **`headless` 下所有审批与提问一律失败**：无界面模式没有实时审批通道，`ask` 一律被拒、`userQuestions` 报 `NO_PROVIDER`。因此无界面模式下放宽约束一律记为「待批准提议」且继续按原批准值检查，人工批准只在网页界面完成。
3. **无「旧工具结果替换为单行摘要」的声明式接口**：`tool-result-pruner` 只在压缩后裁文本不裁图，`image-offload` 仅在图片超预算报错后才被动替换最旧图片。对策是只在最新一次工具调用中带图，并用单张多视角印相板替代多张散图。
