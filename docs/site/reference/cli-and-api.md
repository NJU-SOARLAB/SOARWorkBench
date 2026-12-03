# CLI 与 HTTP 接口规范

## 1. `./swb` 命令行契约

全局选项：`-C <robot_dir>`（省略时优先级：`$SWB_PROJECT` → 当前目录含 `robot.toml` 时用当前目录 → 项目注册表的 `active` 项目）、`--json`、
`--actor human|agent|system`（省略时取环境变量 `SWB_ACTOR`，默认 `agent`；只是署名）。加 `--json` 时固定输出：

```json
{"ok": true, "exit_code": 0, "result": {}, "warnings": [], "error": null}
```

退出码：`0` 通过，`2` 检查/判定未通过，`1` 参数、IO 或身份护栏错误。会写 `build/` 或台账的命令持有 `build/.swb.lock`（最多等 600 s）。

| 子命令 | 说明 |
| --- | --- |
| `swb init --id <id> [--name]` | 初始化目录骨架（`robot.toml`、`robot.py`、`.gitignore`、`ledger/`）；随后由人 `contract init` |
| `swb status` | 阶段、合同状态与 diff、证据新鲜度、需求视图与实时判据、（新鲜的）检查与速算摘要 |
| `swb go [--views sheet\|iso\|…\|<az>,<el>]… [--like <图>]… [--node <树路径>]` | **一次反馈**：构建 → 速算卡 → 10 项检查 →（可选）出图 → 与上一次构建比较，输出不超过约 25 行的中文摘要（构建成败、质量/尺寸及变化、**耗时分解**（几何/网格/导出/检查/速算，子装配缓存命中数）、**改动范围**（几何变/新增/删除的零件）、每项失败一行带涉及节点与修正提示、新增/已解决问题、图片路径、本轮剩余时间）；完整结果写 `build/go.json`，`--json` 的 `result` 只有 `{summary, build_id, checks_ok, calcs_ok, files, full_result}`。`--node` 只构建、只检查该节点：其余用 `reg.include` 挂载的子装配取缓存（源码改过的以上次几何作代理）、未建的骨架节点以分配包络代理出现；范围外源码被改时摘要提示（不拦截）；视图也只画该节点。见[设计树](../guide/design-tree) |
| `swb build [--subsystem <name>] [--skip-check]` | 全新模块环境构建 → `manifest.json`（含 `tree`、`build_id`、`skeleton`、`changes`、`timing`）、`brep/`、`meshes/*.npz`、`assembly.glb`（GLB-only，不再生成 `parts/*.stl`）、`mechanism.json`、`model.step`；随后速算卡 + 10 项检查，并自动保存版本快照。`--subsystem` 只保留该子系统的零件，写到 `build/<name>/`。不带 `--json` 时输出与 `swb go` 相同的精简摘要；`--json` 仍是完整结果 |
| `swb check` | 10 项检查（原 8 项 + `interfaces` 骨架接口两侧核对 + `progress` 成果只进不退），按已批准合同判定；档位未到的条目进 `deferred`，`--node` 构建范围外的进 `out_of_scope`，都不算失败，写 `checks.json` 与 `tree_status.json`；不带 `--json` 时每项失败一行（带修正提示） |
| `swb calc` | `calc/*.py` 速算卡 → `calcs.json` |
| `swb tree [--json]` | 装配树（新鲜检查存在时带节点状态；零件节点带 `estimates`/`sources`） |
| `swb view [--dir …]… [--az --el] [--node] [--size] [--out] [--like <图>]… [--sheet] [--camera <id>] [--overlay <照片>]` | 离屏着色图（无 Blender/GPU）写到 `build/views/`；`--like` 生成"参考 \| 模型"对照图；`--sheet` 一张 3×3 印相板（每格标 az/el，≤1600 px 宽，`--like` 时参考图占首格）；`--camera` + `--overlay` 使用标定针孔相机渲染同机位透视图并与实拍图叠合轮廓（见[图片逆向重建教程](../guide/tutorial-reverse-reconstruction.md)） |
| `swb ingest <path> [--scale-mm 1000] [--xacro-arg k=v] [--no-split]` | 审计并导入 URDF/Xacro（自动检测 `scale:=0.5` 等显示缩放陷阱）、COLLADA `.dae`/`.stl` 连通组件或 Multi-Solid STEP 资产 |
| `swb calibrate <spec.json> [--out references/cameras.json]` | 纯 NumPy 多视角针孔相机标定（PnP + 焦距联合优化）及留出帧像素重投影误差评估 |
| `swb evidence` | 各证据文件相对当前构建/源码是否新鲜 |
| `swb version list\|save\|show\|diff\|restore\|pin\|unpin\|verify` | 项目级内容寻址线性版本管理（`.swb/history/`）：`save -m "…"` 建里程碑、`diff <vA> [vB]` 对比源码/指标/3D 零件增删改、`restore <vN> [--dry-run] [--no-build]` 非破坏性回退（先自动保护未保存改动并生成新版本 `V+1`）、`verify` 校验全部 SHA-256 对象 |
| `swb mech info\|dof\|pose\|sweep\|suggest` | 机构约束编译摘要、自由度与闭环诊断、交互/闭环位姿求解（`--set j=15`）、全行程扫掠气隙检查与自动连接建议 |
| `swb requirement add "<原话>" --kind constraint\|suggestion\|question --target <节点> [--criterion …]… [--origin text\|annotation\|sketch] [--attach <path>]…` | 新增需求；`constraint` 仅 human |
| `swb requirement propose "<文本>" [--target] [--related REQ-…]` | 提议（agent 提约束只能用它） |
| `swb requirement status <REF> <status> [--reason] [--run-id] [--commit]` | 状态；agent 只能 `in_progress implemented blocked cannot_verify` |
| `swb requirement accept <REQ> [--criterion …]` | human：设定判据；不带 `--criterion` 即确认 agent 提议的判据 |
| `swb requirement criteria <REQ> --criterion …` | agent：为无判据的需求提议判据（待人确认） |
| `swb requirement note "<文本>" [--ref]` | 结果汇报 |
| `swb requirement list\|show <REF>` | 折叠后的当前视图 + 实时判据求值 |
| `swb ledger list [--since n]` / `swb ledger migrate` | 原始事件 / human 迁移旧 `requirements.md` |
| `swb contract [status]\|diff` | 合同状态（`approved\|pending_change\|uninitialized`）与逐项 diff |
| `swb contract propose --reason …` | 把当前 `robot.toml` 的合同变更写成台账提议 |
| `swb contract approve\|reject\|init [--reason …]` | human：批准 / 恢复 toml 为批准值 / 首次建立 |
| `swb locks [verify]` / `swb locks baseline` | 锁定件与参考资产校验 / human 更新 `locks.baseline.json` |
| `swb stage [status]` / `swb stage advance <1..4>` / `swb stage advance <树路径> <1..4> [--reason …] [--force]` | 节点成熟度 L1 概念与布局骨架 / L2 关键子系统 / L3 机构与工艺 / L4 制造放行（方法文档第 1–2/3–4/5–6/7–8 层）。整机检验（只认新鲜的整机构建与检查，合同须 `approved`）通过才能把子系统推进到下一档；领先整机一档以上（局部先行）或降档须 `--reason`；agent 推进 = 合同提议；`--force` 仅 human。旧 Stage 0–4 自动迁移（0/1→L1，2→L2，3→L3，4→L4） |
| `swb skeleton [show]\|check\|freeze\|unfreeze` | 顶层骨架（相对坐标链、分配包络、质量预算、结构化接口）：查看 / 静态核对（包络不重叠、预算闭合、接口孔位在包络内）并附最近一次几何核对 / 冻结（human 直接生效，agent 为合同提议）/ 解冻（仅 human） |
| `swb where <树路径或实例 id>` | 节点的源码位置（文件、函数、行）、所在子装配文件、成熟度、缓存与代理状态、所属骨架条目与接口 |
| `swb export shop [--strict-print-only]` | 单件 STEP、消隐三视图、切片 STL、`bom_tree.csv` 与分类 BOM（按零件定义出图并标数量） |
| `swb export sim [--profile all\|bench\|flight\|rigid] [--no-usd]` | 导出三级凝聚物理仿真包（MJCF / URDF / OpenUSD UsdPhysics）并自动校验刚体凝聚惯量等价性 |
| `swb export isaac` | 完整关节 + 刚体 LoD（MJCF/URDF）与 MuJoCo 自检 |
| `swb export blend [--rig <py>] [--cameras <json>]` | 导出原生可编辑 Blender `.blend` 场景并执行 `use_scripts=False` 干净回环核验 |
| `swb export glb` / `swb export stl` | 单独重生成 Meshopt `assembly.glb` / 按需批量导出制造用 `build/parts/*.stl` |
| `swb fem` | CAE 模板 → `verdict: pass\|fail\|not_credible` 与 `credibility_issues`；`ok` 仅当 `pass` |
| `swb weigh <part_id> <kg>` | 实测质量写入 `[measured_masses]`（属于合同：human 同时更新 lock） |
| `swb audit` | 确定性采购/装配清单 + 无作者理由的审查包（只认新鲜证据） |
| `swb render [--mode ground\|space]` | Blender Cycles 影棚视图（写 `render_meta.json`） |
| `swb api [keyword] [--cheatsheet]` | SimpleCADAPI 2.3.0 签名检索 |
| `swb ui [--host auto\|<ip>] [--port <n>] [--status]` | 幂等确保 3D Web 工作台实例正在运行（复用已有实例，无则后台启动）并打印可点击 URL |
| `swb serve [--host auto\|<ip>] [--port <n>] [--ensure] [--rotate-token]` / `swb watch [--url] [--since] [--token]` | 多项目 3D 服务（`--ensure` 后台幂等确保运行） / 长轮询（`X-SWB-Token` 取 `--token` 或 `SWB_SERVE_TOKEN`） |
| `swb config get\|probe\|set '<json>'` | 查看全局配置（`workbench.toml` + `providers.toml`）、一键探测 CAD/生图/Blender/Agent 环境、安全更新配置（human） |
| `swb concept gen\|add\|list\|pick\|note\|compare\|explore` | AIGC 生图循环（见下方小节） |
| `swb run …` / `swb project …` | 由迭代引擎与项目层通过 CLI 钩子提供（见对应页面） |
| `swb docs build` | 构建本文档站 |

### `swb concept`：AIGC 生图循环

产物都在项目的 `concepts/` 下（见[生图循环](../guide/concept-loop)）。生图走 `~/.config/swb/providers.toml` 的 `[image]` 段，
默认 `codex`（外部程序：Codex CLI 内置 `image_gen`，要 ChatGPT 登录），另有内置 `agy`（AntiGravity / Gemini）、
`openrouter`（标准 API，`api` 类型，密钥取环境变量 `OPENROUTER_API_KEY`）和兜底的 `command` 类型。

| 子命令 | 说明 |
| --- | --- |
| `swb concept gen [-n 4] [--prompt "<补充说明>"] [--from <id>]… [--ref <图>]… [--direction "<方向>"]… [--provider <名>]` | 按任务书 `concepts/brief.md`（没有时用 `robot.toml` 名称与现行需求原话）+ 本轮补充说明 + 未用过的批注，并行生成 N 张候选，写 `concepts/candidates/<id>.png` 与 `<id>.json`（提示词、参考图、视角、生成方、耗时、轮次）。N > 1 时每张给一个不同的设计方向；`--from` 把某张候选作为参考图在其基础上改；被带进来的批注记下 `used_in` |
| `swb concept add <图> [--prompt "<当时的提示词>"] [--provider <生成方>] [--direction] [--node]` | 把别处生成的图（聊天应用里手工生成、别的工具）导入为候选，连续导入的归同一轮，`mode: import` |
| `swb concept list` | 候选、选定标记（★）、批注数；`--json` 给完整状态（`vision`、`candidates[]`、`compares[]`、`provider`） |
| `swb concept pick <id> [--reason]` | 复制为 `concepts/vision.png`（`explore --node X` 的候选复制为 `concepts/nodes/X.png`），同一范围内只保留一个选定。human 选定记一条需求台账 `suggestion`（`origin: annotation`，附件为候选图，原话含理由与批注）；agent 选定记 `note` |
| `swb concept note <id> "<批注>"` | 批注写进候选 json，成为下一轮同范围 `gen` / `explore` 的输入（批注过的图作为参考图带上）；human 批注同时记一条台账 `suggestion` |
| `swb concept compare [--id <id>] [--view iso\|…\|az,el] [--node]` | 概念图（默认 `vision.png`）与当前模型（含构建清单里的外观基准壳面）按概念图视角并排（复用 `swb view --like`，不用 Blender），写 `concepts/compare/` |
| `swb concept explore [--node <树路径>] [-n 2] [--view …] [--prompt] [--no-paste]` | 工程中途探索：以当前构建的着色图为底图（`concepts/explore/eNNN/base.png`，带 `--node` 时只画该节点），外购件与 `[locks].parts` 做保护蒙版（`mask.png`，白 = 不能动），图生图出至少两套候选；生成后把蒙版区域按底图贴回（原图另存 `<id>_raw.png`，`--no-paste` 关闭）。节点已到 L4 时警告 |

`swb go` 的配合：存在 `concepts/vision.png` 且带 `--views` 时，它是默认的参考图（`sheet` 的首格、方向视图的对照图）；摘要末尾按触发条件附一行建议
（还没有概念图 → `concept gen`；有候选未选定 → 请人挑选；有外形的子系统处于 L2–L3 且该档没有候选 → `concept explore --node X`；
最新的人话提到外形或布局 → `concept explore`）。`swb serve` 把 `concept_gen|explore|compare|pick|note` 作为排队作业执行（human 署名）。

**检查结果里的修正提示**（`swb check --json` 各条目，`swb go` 摘要逐条引用其 `hint`）：
干涉 `collisions[]` 带 `overlap_mm {X,Y,Z}`（干涉区包围盒）与 `escape {part, axis, move_mm}`（沿单一轴移开的最小量），干涉区是薄层
（体积不足其包围盒 40 %）时另给 `layer_mm ≈ 2V/A`（多为孔/轴尺寸重叠）；禁区侵入 `intrusions[]` 同样带 `overlap_mm/escape`；
包络越界 `protrusions[]` 带 `exceed_mm {"+X": …}`（曲面侧给 `outside_extent_mm`）；悬空件 `floating_parts[]` 带
`nearest {part, distance_mm, direction}`（到最近连通件的最短距离与方向，`BRepExtrema`）。

**构建期防静默失败**：`reg.add` / `add_instance` 对体积为 0、B-rep 无效的实体直接报错；自制件（`fabricated`）由互不接触的几块组成
（切割把零件切开、`union` 的体不接触，或 `cut_rsolid` 返回的 `Pieces`）时报错并列出各块之间的最小间距。外购件/标准件允许多体。

**dsh 插件工具**：插件把上述命令封装成 `swb_*` agent 工具（以 `SWB_ACTOR=agent` 执行），另加 `swb_view`、`swb_where`、`swb_skeleton`、
`swb_concept`；只读工具可并行，出图类工具把图片直接随结果返回，设计源码改动后系统自动运行 `swb go`，回合结束前有验证门。
工具表见 [dsh 插件](./dsh-plugin.md#_2-agent-工具)，循环说明见 [dsh 里的 agent 内循环](../guide/dsh-loop.md)。

**CLI 钩子**：`soar_workbench.engine.cli` 与 `soar_workbench.projects_cli` 若可导入，`cli.py` 调用其 `register(sub, common)` 注册子命令，
并在分发时先调用 `handle(args, project_dir) -> 信封 | None`（`project_dir` 为解析出的项目，解析失败时为 `None`）。

## 2. `swb serve` HTTP 接口

`swb serve` 是多项目服务：不必带 `-C`，项目由注册表管理（见[项目管理](../guide/projects.md)）；
只允许绑定回环或 Tailscale 内网，所有 `/api/*` 需要启动时打印的会话令牌，写请求另校验来源。
构建等计算以 `swb` 子进程作业执行。完整路由、参数、返回形状与事件种类见 [HTTP API 参考](./http-api.md)。
