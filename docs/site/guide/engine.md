# 自主迭代引擎（`swb run`）

> 独立引擎是可选的薄壳：主循环在 dsh 里（见 [dsh 里的 agent 内循环](./dsh-loop.md)），`swb run` 只用于限时无头评测与多提供方对比。

`swb run` 是一个**确定性的运行控制器**：在限定时间内驱动"设计 agent 改设计 → 控制器自己构建与检查 → 受保护路径复原 → 独立审查 agent → 评分决定"的多轮循环，
到时收尾、如实写报告，最后由人决定是否采纳。agent 的自述从不作为通过依据。

> 真实航天器部件多轮 CAD-CAE 联合优化与独立盲审拦截实录，见 [实战教程三：Agent 驱动的 CAD-CAE 联合优化全流程（SR-100 动量轮支架）](./tutorial-cad-cae-loop.md)。

## 快速使用

```bash
swb run providers --json                                   # 探测可用的 agent 提供方（不需要项目）
swb -C examples/pilot_wheel run start --goal "转子组件减重 10%" --req REQ-0003 \
    --minutes 30 --rounds 3 --designer claude --reviewer codex --detach
swb -C examples/pilot_wheel run events <run_id> --since 0 --json   # 实时事件（界面轮询用）
swb -C examples/pilot_wheel run status <run_id> --json
swb -C examples/pilot_wheel run stop <run_id>              # 优雅停止（写出部分报告）
swb -C examples/pilot_wheel run resume <run_id> --detach   # 从最近完成的步骤续跑
swb -C examples/pilot_wheel run report <run_id>
swb -C examples/pilot_wheel run adopt <run_id> [--candidate B]   # 或 discard
swb -C examples/pilot_wheel run metrics <run_id> --json    # 评测口径的一行：Token、回合、命令数、模型行数、零件数
```

`start` 的其他参数：`--candidates 1..3`（并行候选）、`--explore-rounds`（前几轮多候选并行，之后择优保留一个）、
`--finalize-reserve-pct`（收尾预留，默认 18%）、`--model-designer/--model-reviewer`、`--effort-designer/--effort-reviewer`（思考强度，如 Codex `low|medium|high|xhigh`、Claude `low|medium|high|max`，Web UI「新运行」表单实时从 `swb run providers` 探测各 CLI 最新模型与强度档位）、`--adopt ask|on_pass|never`、
`--reviewer none`（不做独立审查，收敛条件退化为硬门全过，报告写明"未做独立审查"；默认开启审查）。
不带 `--detach` 时控制器在前台运行到结束。

> **运行期实时 3D 预览与版本安全网**：
> - 每个候选在独立副本 `runs/<run_id>/candidates/<c>/work/` 内构建，一旦产出 `work/build/manifest.json` 与 `assembly.glb`，`swb serve` 会立即发出 `run_preview` 事件，界面支持内嵌或弹窗只读预览运行中的候选 3D 装配体（零污染主项目）。
> - `swb run adopt` 采纳候选前会自动保存 `pre_adopt` 置顶版本快照、采纳并重建后再保存 `adopt` 置顶快照；界面在已采纳运行上提供一键「撤销采纳…」，可随时非破坏性回退。

## 每轮流程

1. **设计**：生成中文 prompt，分两段。**前段各轮、各运行逐字相同**（命中提供方的前缀缓存）：角色说明、建模函数速查卡与装配树登记
   （`soar_workbench/reference/scad_cheatsheet.md`）、建模纪律（`reference/modeling_discipline.md`）、反馈命令 `swb go` 的用法与硬规则；
   **后段是动态内容**：运行号与轮次、目标、需求原话与判据、已批准合同、结构树摘要、上轮反馈（检查失败、审查意见、零改动、超时中断、构建过慢）、
   多候选时的方向提示、目标需求带参考图时的"按图建模工作法"（见[按照片/图纸重建三维模型](./image-to-model)）、本轮可用时间。
   在候选工作区启动设计者。设计者时限：第一轮（且不止一轮时）= 建模剩余时间 × 0.5，其余轮 = 本轮时间片 × 0.75，均不超过距建模截止。
   设计者环境带 `SWB_DESIGNER_DEADLINE`（本轮截止的 Unix 时间），每次 `swb go` 末行显示本轮剩余时间，不足 90 s 时提醒立即收尾——
   这是与提供方无关的"到点提醒"（三种提供方的无头模式都不能在运行中插话）。被杀的设计者在事件 `designer_finished.timed_out`、
   报告各轮表与用量表里标"超时中断"。设计前先给工作区拍快照 `before/`。
   **启动失败**：设计者非零退出且运行不足 10 s，或可执行文件不存在（启动前就检查），运行立即以 `failed` 结束并写明错误，不再空转后续轮次。
2. **受保护路径复原**：`contract.lock.json`、`locks.baseline.json`、`reference_assets/`、台账中起点已有的行若被改动，恢复为起点内容，
   记 `integrity_checked` 事件与报告"受保护路径恢复记录"，照常继续。复原在构建之前做，所以本轮检查按原合同判定。
3. **构建与检查**：控制器自己跑 `swb build --json`（含全部检查与速算卡）与 `swb tree --json`；构建耗时记入 `build.json.parsed.build_s`、
   事件 `build_finished.build_s` 与报告，超过 60 s 时下一轮 prompt 提醒"模型过细导致构建慢，请简化"。若目标需求的判据引用 `cae.*`，
   构建后控制器再自动跑一次 `swb fem`，随后 `swb check` 用新鲜的 CAE 结果重新判定（事件 `cae_finished`；硬门本身不强制 fem）。
4. **独立审查**（`--reviewer none` 时跳过，`review.json = {status: disabled}`）：组装审查包（结构树、manifest 摘要、checks、calcs、合同、需求、本轮 diff `diff.patch`、相对运行起点的累计 diff
   `diff_cumulative.patch`、有新鲜结果时的 `cae_report.json`、零件估计值清单 `estimates.json`、OCCT HLR 线框图 `views/`：整机与失败检查涉及节点的前/侧/俯/轴测、
   `swb view` 整机着色图 `shaded/`（轴测/前/右/俯）；目标需求带图片附件（或原话引用 `references/` 图片）时另有参考图 `references/` 与每张参考图一张
   "参考 | 模型"对照图 `compare/`，视角取设计者写在 `references/views.json` 的 `{<图片路径>: {az, el}}`，没有则轴测），
   **不含设计者输出**；复制到只读临时目录，用全新会话的只读审查者审查，要求只输出规定 JSON。解析失败重试一次，
   仍失败记 `review_unavailable`，不算通过。本轮 diff 触及 `calc/` 时，审查 prompt 与报告都明确标出"判据依赖的速算卡本轮被修改"。
   有参考图时审查 prompt 增加"外形比对"：逐张参考图指出缺失/多余/比例不对的特征，并核对估计值清单是否完整。审查者与设计者都被要求
   **用中文输出**（JSON 键与枚举值保持英文）。codex 审查者经 `-i` 附上参考图、对照图与着色图；claude 审查者用 Read 读包内图片。
5. **决定**：硬门（构建成功、检查全过、速算卡全过、判据无 fail）+ 审查（结论 **`accept`**、无 blocker、目标需求无 `not_met`；
   无审查时省略）全满足即收敛；`revise` 永远不算收敛。报告结论行并列写出审查者 met / not_met / cannot_judge 计数。
   **零改动不算进展**：本轮设计文件零改动（`diff.json` 为空）时 `decision.no_change = true`，评分去掉硬门加分且不高于上一轮；
   设计仍与运行起点相同则不能收敛；所有候选连续两轮零改动时提前收尾（结束原因 `no_progress`）。

收尾在收敛、轮次用尽或到达建模截止（预算 × (1 − 收尾预留)）时进入；所有子进程超时都以总截止时间减去报告余量为上限，保证报告在截止前写完。

## 运行目录

```
runs/<run_id>/
  run.json  events.jsonl  controller.log  controller.pid
  base/                    起点设计源码快照（不含 build/ 与 reference_assets）
  assets.json  requirements.json  contract.json  tree_start.json
  candidates/<A|B|C>/work/ 候选工作区（reference_assets 为只读副本：文件 0444、目录 0555，绝不硬链接）
  rounds/<n>/<c>/          before/ prompt.md agent_output.{txt,json} integrity.json build.json tree.json
                           diff.patch diff.json review_packet/ review_<k>/ review.json decision.json
  final.patch  report.md  report.json  adopt.patch  adoption.json
```

`status ∈ created|running|finalizing|awaiting_adoption|adopted|discarded|done|failed|stopped`。
事件：`run_started, resumed, round_started, designer_started/finished, integrity_checked, build_finished, review_started/finished,
cae_finished, decision, candidate_selected, finalizing, report_written, awaiting_adoption, adopted, discarded, error, stopped`，每条带
`seq, ts, run_id, type, round, candidate, data`。`designer_finished`/`review_finished` 的 `data.usage` 是用量摘要，`build_finished` 带
`build_s`，`decision` 带 `no_change`。结束原因 `finish_reason ∈ converged|rounds_exhausted|modeling_deadline|no_progress`。

## 用量统计

每次提供方调用的 `agent_output.json` / `review_<k>` 尝试都带 `usage`，`review.json.usage` 是本轮审查各次尝试之和；
`report.json.usage = {by_role, by_round, total}`，`report.json.metrics` 是与既有评测（`all_18_metrics.json`）同口径的一行，
`report.md` 有"用量"表；`swb run metrics <id> --json` 随时（运行中也可）输出这一行。

| 字段 | 含义 |
|---|---|
| `turns` | 模型调用次数（claude `num_turns`，dsh `step_end` 数）；codex 只给出整次 `exec` 的回合数（总是 1） |
| `input_tokens` / `cached_input_tokens` / `uncached_input_tokens` | 全部输入（含缓存命中）/ 缓存命中 / 其余（含写入缓存） |
| `cache_creation_tokens` | 写入缓存的输入（claude、codex；dsh 不给出 → null） |
| `output_tokens` / `reasoning_tokens` | 输出 / 其中推理（claude `thinking_tokens`、codex `reasoning_output_tokens`；dsh 不给出 → null） |
| `total_tokens` / `non_cached_plus_out` | 输入 + 输出 / 非缓存输入 + 输出 |
| `cost_usd` | 只有 claude 给出 |
| `commands` / `failed_commands` | 工具/命令调用数 / 其中返回错误的（claude 的 `is_error` 含被拒的权限请求） |
| `duration_s` | 调用墙钟时间 |
| `partial` | 进程被杀、没有最终汇总事件：数字取事件流里已有的部分（claude 的输出 Token 此时偏小） |
| `model_loc` / `part_count`（仅 metrics） | 候选 `robot.py` + `subsystems/**/*.py` 非空行数 / 最后一次构建的零件实例数 |

提供方给不出的项一律记 `null`，不估算。数据来源：claude `--output-format stream-json --verbose`（最终文本与总量取 `result` 事件，
命令数数 `tool_use` 块、失败数数 `is_error` 的 `tool_result`）；codex `exec --json`（`turn.completed.usage`，命令 = `command_execution`/
`file_change`/`mcp_tool_call`/`web_search` 条目，失败 = `status: failed` 或非零退出码）；dsh `--json` NDJSON（逐步 `status/step_end.usage`
的 `inputTokens`（非缓存）/`cacheReadTokens`/`outputTokens`，`tool_call`/`tool_result`，最终文本取 `final` 事件）。

**续跑**：轮内每一步以输出文件为完成标记（`agent_output.json` → `build.json` → `review.json` → `decision.json`），
`resume` 从第一个缺失的文件继续；中断的设计步骤先恢复 `before/` 快照再重做；上一个控制器遗留的提供方进程组会先被杀掉。
截止时间不随续跑延长。

## 采纳

`adopt` 要求主项目设计文件自运行起点后未变（台账与生成的 `requirements.md` 除外），否则拒绝并列出改动文件。
通过后依次：把候选相对起点的设计差异写入主项目 → 在主项目重新 `swb build`（于是重放的 status 事件带新构建的 `build_id`）→
把候选台账新增事件经 `swb requirement …` 以 agent 身份重放到主台账（`note`、`status`、`proposal`、agent 的
`requirement add --kind suggestion|question`、`requirement criteria` 提议判据；其余事件不重放，在报告"未带回主台账的事件"与
`adoption.json.not_carried_over` 列出）→ 输出完整 diff 摘要、待批准合同变更，以及设计者留下的**非设计杂文件**
（不在 `robot.py`、`robot.toml`、`references/views.json`、`subsystems/`、`calc/`、`ledger/` 下的新增文件，`misc_files`，已一并带回，请人检查）。
合同变更采纳后仍是"待批准"，由人另行 `swb contract approve`。

采纳可续：`adoption.json = {stage: applying|built|replaying|done, candidate, replayed, replay, id_map, main_build, …}`
逐步落盘。中途失败后重跑 `swb run adopt <id>`：若主项目已等于候选则跳过应用（不会被"主项目已改动"拒绝），已重放的事件按
`replayed` 计数跳过，不会重复写入台账。

## 提供方

配置 `$SWB_CONFIG_DIR/providers.toml`（默认 `~/.config/swb/`），项目 `robot.toml [engine]` 可覆盖 `designer/reviewer/model_designer/model_reviewer`：

```toml
[roles]
designer = "claude"
reviewer = "codex"

[providers.claude]
model = "opus"

[providers.mytool]
type = "command"
template = ["mytool", "--prompt-file", "{prompt_file}", "--cwd", "{cwd}", "--model", "{model}"]
read_only_template = ["mytool", "--read-only", "--prompt-file", "{prompt_file}"]
```

| 提供方 | 设计者（可写） | 审查者（只读） |
|---|---|---|
| `claude` | `claude -p --output-format stream-json --verbose --no-session-persistence --permission-prompts none --allowedTools Bash,Read,Edit,Write,Glob,Grep --permission-mode acceptEdits [--model]` | `… --tools Read,Glob,Grep --permission-mode dontAsk` |
| `codex` | `codex exec --json -s workspace-write -C <cwd> --skip-git-repo-check --ephemeral --color never -o <file> [-m]` | `… -s read-only`，线框图经 `-i` 附上 |
| `dsh` | `dsh --profile soar-run --json --permission-mode workspace-write --approval-policy never -` | `… --permission-mode read-only` |
| `command` | `template`，占位 `{prompt_file} {cwd} {model} {role}` | `read_only_template`（未配置则不能担任审查者） |

prompt 经 stdin 传入（command 用 `{prompt_file}`）。所有提供方子进程独立进程组，超时或停止时杀整组；环境设置 `SWB_ACTOR=agent`、
`SWB_PROJECT=<候选工作区>`（设计者不带 `-C` 的 `swb …` 只作用于候选副本，绝不会落到主项目/活动项目）、把 `swb` 所在目录加入 `PATH`，
并带 `SWB_RUN_ID/ROUND/CANDIDATE/ROLE/ATTEMPT`；不传 `SWB_SERVE_TOKEN`。

**claude 的隔离**（按 `claude --help` 2.1.326 核对并实测）：两种角色都带 `--safe-mode --restricted --strict-mcp-config`——不注入
CLAUDE.md/AGENTS.md/记忆/技能/插件/钩子/MCP，不读用户与项目设置，文件工具限于工作目录（项目位于带 `AGENTS.md` 的上层目录之下时实测也读不到）。
设计者另加 `--tools Bash,Read,Edit,Write,Glob,Grep --allowedTools "Bash(swb *)" Read Edit Write Glob Grep
--disallowedTools "Bash(swb *--actor*)" "Bash(swb --actor*)" "Bash(swb -C*)" "Bash(swb *-C *)" "Bash(swb *--project*)"
--permission-mode acceptEdits --permission-prompts none`。实测：`swb …`、`cat`、区内 Edit/Write 可用；区外重定向/写文件、`python3`、
`SWB_ACTOR=human swb …`、`swb … --actor …`、`swb -C <别的项目> …` 都被拒。因此设计者不能跑临时 python：计算用 `swb` 命令或写进 `calc/` 速算卡。
codex/dsh 用各自的 workspace-write 沙箱。

**测试与演练用的脚本化提供方**：生产包里不再有 `mock` 提供方。测试侧脚本 `tests/mock_agent.py <script.json> <prompt_file>`
（按 `SWB_RUN_ROUND/CANDIDATE/ATTEMPT/ROLE` 选一步：`chmod/write/append/delete/sleep/text/exit_code`）配置成普通 `command` 提供方：

```toml
[roles]
designer = "mock"
reviewer = "mock"

[providers.mock]
type = "command"
template = ["python3", "/path/to/repo/tests/mock_agent.py", "/path/to/script.json", "{prompt_file}"]
read_only_template = ["python3", "/path/to/repo/tests/mock_agent.py", "/path/to/script.json", "{prompt_file}"]
```

`tests/test_engine_e2e.py` 用真实 `swb` 与 `command` 提供方（`tests/e2e_agent.py`）跑一轮并采纳，覆盖引擎 `parse_*` 与真实 CLI 的接缝。
