# 原话记录、设计约束、验收条件与结构树

本页说明需求台账（原话记录）、设计约束的审批、验收条件、结果与构建版本的匹配（证据新鲜度），以及装配树。目标不是防恶意篡改，而是：**agent 好心放宽约束时，人一定看得见；人批准前，检查仍按原值判定**。历史由 git 负责。

## 1. 需求台账 `ledger/requirements.jsonl`

- 每行一个事件 `{seq, ts, actor, type, data}`，只追加。`actor ∈ human | agent | system` 只是署名：取 `--actor`，否则环境变量 `SWB_ACTOR`，默认 `agent`；界面操作以 `human` 署名。
- 事件类型：

| 类型 | 内容 | 谁可以 |
| --- | --- | --- |
| `requirement` | `{id: REQ-0001, kind: constraint\|suggestion\|question, target, verbatim, acceptance:[Criterion], origin: text\|annotation\|sketch, attachments}` | `constraint` 仅 human；agent 想加约束用 `proposal` |
| `proposal` | `{id: PROP-0001, target, text, related}`（合同提议另带 `contract_diff`、`proposed_hash`） | 任意 |
| `status` | `{ref, status, reason, evidence:{build_id, run_id, commit}}` | agent：`in_progress implemented blocked cannot_verify`；human 另可 `open accepted rejected superseded reopened withdrawn` |
| `acceptance` | `{ref, acceptance:[Criterion], proposed?}` | human 设定/确认；agent 只能给**没有判据**的需求提议判据（`proposed: true`，不参与判定） |
| `note` | `{ref?, text}` | 任意；结果汇报写这里，不要写成 requirement |

- 编号取历史最大值 +1，不复用。`requirements.md` 是**自动生成的只读视图**（文件头注明勿手改），每次追加后重写。
- 旧格式迁移：`swb --actor human ledger migrate` 把旧 `requirements.md` 的条目按原时间导入为 human requirement（保留原话与原编号 `legacy_id`）。

### 验收条件（判据 Criterion）

`{metric, op: <= | < | >= | > | == | != | approx, value, tol?, unit?, note?}`（`approx` 必须给 `tol`）。CLI 写法 `"<metric> <op> <value>[±tol] [unit]"`（运算符两侧要有空格）或一个 JSON 对象。
判据按指标**自身单位**比较，不做换算：`unit` 只能不填或与指标单位一致（`bbox/com` 为 mm，键尾 `_kg/_mm/_hz/_mpa/_rpm/…` 即其单位，速算卡指标名末尾的 `(单位)` 即其单位），不一致登记时直接报错（例如 `manifest.total_mass_kg <= 1 g` 被拒）。

| 指标路径 | 含义 |
| --- | --- |
| `manifest.total_mass_kg`、`manifest.bbox.x\|y\|z`（mm）、`manifest.com.x\|y\|z`、`manifest.<键…>` | 构建清单 |
| `tree.<节点路径>.mass_kg\|bbox.z\|com.x\|count\|quantity`；`tree.mass_kg` 为整机 | 装配树节点（如 `tree.reaction_wheel/rotor_assy.mass_kg`） |
| `check.<检查名>.<键…>` | 本次检查结果（如 `check.interference.ok`） |
| `calc.<卡片 id>.ok`、`calc.<卡片 id>.metrics.<键>` | 速算卡（键可含空格） |
| `cae.verdict`、`cae.<键…>` | `swb fem` 报告 |

解析不到、或所需证据不新鲜 → `unresolved`。第 7 项检查 `requirements_acceptance` 对所有有效（未 superseded/withdrawn/rejected）的 human constraint 逐条求值：任一 `fail` 则检查不通过；`unresolved` 单列；没有判据的列入 `unverifiable`（不判失败，报告里显示"无法判定"）。

## 2. 设计合同 `contract.lock.json`

合同 = `robot.toml` 中 `[robot].stage|base_groups`（连通性根）、`[budgets]`、`[locks]`、`[checks]`、`[cae]`（含子表）、`[[keepouts]]`、`[measured_masses]`、`[manufacturing]`（含 `printer`：打印仓、最小内圆角等决定 DFM 的参数），以及每个 `[subsystems.<id>]` 的 `mass_budget_kg | envelope | interfaces | stage` 与其余数值键。

- `contract.lock.json = {version, approved_at, approved_by, reason, contract, hash}` 保存**已批准值**。
- 构建、检查、门禁、CAE **一律按已批准值判定**；`RobotConfig.load()` 返回已批准值，`config.contract` 带状态与 diff。
- `robot.toml` 与 lock 不一致 → `pending_change`，diff 逐项列出 `{path, approved, proposed, direction: relaxed|tightened|other}`；检查报告的 `contract` 与 `flags` 显式带出；阶段推进在有未决变更时被拒。
- 没有 lock → `uninitialized`：检查按当前 toml 跑但整体标 `contract_unapproved`，阶段不可推进。
- 命令：`swb contract status|diff`；`swb contract propose --reason …`（任意身份，写台账 proposal）；`swb --actor human contract approve|reject|init [--reason …]`。`reject` 把 `robot.toml` 的合同值恢复为批准值：差异全是标量/数组值时**逐条原位替换**（注释、多行数组、段落顺序都不动），只有结构性差异（增删键/表）才整段重写合同部分。
- diff 方向：放宽豁免/根的集合（`exempt_parts`、`allow_interference_pairs`、`base_groups`、`sweep_exclude`）被替换成覆盖更宽的通配（如 `["*"]`）记 `relaxed`；`[measured_masses]` 条目的增删记 `other`（改值时变小记 `relaxed`）。
- `stage advance`、`weigh`：human 执行时同时更新 lock 中对应的那一个值；agent 执行时只改 `robot.toml`（成为 pending change），`stage advance` 另写一条合同提议，等人批准。

## 3. 证据新鲜度

- `manifest.json` 记录 `source_hash`、`build_id`、`built_at`。`source_hash` 覆盖项目内全部 `*.py`（`build/`、`runs/` 除外）、`reference_assets/**`、**已批准**合同的 hash 与 `robot.toml` 的非合同部分；`build_id = sha256(source_hash + 各实例几何哈希/质量 + 树结构)[:16]`。
- 每份证据（`checks.json`、`calcs.json`、`cae/cae_report.json`、`shop/shop_manifest.json`、`isaac/lod_equivalence_report.json`、`audit_packet/audit_result.json`、`render_meta.json`、`tree_status.json`）写入 `build_id` 与 `generated_at`。
- `swb evidence --json` → `{manifest:{exists, build_id, source_hash, source_fresh}, kinds:{checks:{exists, build_id, fresh, verdict, stale_reason}, …}}`。
- `checks.json` 另记 `inputs = {constraints_hash, baseline_hash, referenced_evidence}`：当前有效 human 约束的 id 与生效判据、`locks.baseline.json`、判据引用的 `calcs.json`/`cae_report.json` 的哈希。任一变化（人新增约束或改判据、重做基线、重跑 `swb calc`/`swb fem`）→ checks 过期，须重跑 `swb check`。agent 写 note/status 不会使检查过期。判据引用的 `calc.*`/`cae.*` 证据不新鲜时，该判据记 `unresolved`，不用旧值。
- 阶段门禁、`audit`、`status` 只认 `fresh` 证据；过期视同缺失并说明原因。
- 同一进程重复构建也会读到新源码：构建/速算前后清除项目内模块缓存，构建期间不写 `__pycache__`。

## 4. 锁定件 `locks.baseline.json`（第 8 项检查 `locked_parts`）

`swb --actor human locks baseline` 记录 `reference_assets/` 每个文件的 SHA-256，以及所有外购件与 `[locks].parts` 匹配件每个实例的**位姿无关**几何签名（体积、表面积、主惯量）和单件质量。`swb locks verify` / 第 8 项检查发现资产增删改、锁定件被移除、改形或改质量即失败；移动锁定件不算违规。没有基线时该检查报 `no_baseline` 并通过。新检出项目只要文件在仓库里就无需额外步骤；更换外购件后由人重新 `baseline`。

## 5. 装配树

```python
def build(reg, config):
    with reg.assembly("reaction_wheel", title="扁平直驱动量轮"):      # 顶层装配体 = [subsystems.reaction_wheel]
        with reg.assembly("rotor_assy", title="转子组件"):
            reg.add(name="flywheel_rotor", material="BRASS-H62", solid=rotor, process="lathe")
        with reg.assembly("fasteners", title="紧固件"):
            m3 = reg.add(name="m3_rotor_bolts", material="SUS304", solid=bolts, kind="standard",
                         assembly_unit="ISO4762-M3x8", fastens=("rotor_drive_cap", "mn5008_motor"))
            reg.add_instance(m3, extra_bolt)                         # 分散登记同一定义的实例
```

- `reg.assembly(id, title=, description=)` 可嵌套；其中 `reg.add(name=…)` 落在当前装配体下。旧签名 `reg.add(group, name, material, solid, …)` 保留：`group` 按 `/` 拆成装配路径并接在当前上下文后。
- `solid` 传列表 = **一个零件定义、N 个实例**。实例 id：数量为 1 时就是定义路径 `a/b/name`，否则 `a/b/name#k`。
- **破坏性变更**：`mass_kg` / `measured_mass_kg` 现在是**单件**质量（旧行为是把总质量均分给列表里的每一块）。
- 自制件（`kind="fabricated"`）**不得**传 `mass_kg` / `measured_mass_kg`（报错）：质量 = CAD 体积 × 材料密度；称重值用 `swb weigh` 写入 `[measured_masses]`（合同内容，人批准后生效）。
- 零件定义路径不能与装配体路径重名或互为前缀（`a/b` 已是零件时不能再登记 `a/b/c`），否则报错。
- 包围盒：单件用 `BRepBndLib.AddOptimal`（精确几何、不含公差间隙，冷/热缓存一致）；整机 `manifest.bbox_*` 与每个树节点的 `bbox_mm` 一律取所含零件包围盒的并集，`manifest` 与树根一致。
- 共享网格缓存（`$SWB_CACHE_DIR`）的 STL 与 meta 都经临时文件 + `os.replace` 写入、meta 最后写；读到缺失/半截/旧格式条目按未命中处理，并行构建安全。
- `manifest.json`：扁平 `parts` 每个实例一条，新增 `def_id`、`instance`、`quantity`、`path`（段列表）、`assembly_path`、`brep`、`shape_signature`；新增 `tree`：`{id, name, title, type: assembly|part, kind?, process?, material?, quantity, mass_kg（含子节点）, center_of_mass_mm, bbox_mm, part_def_count, instance_count, instance_ids, source, estimates?, sources?, children}`，根节点为整机；零件记录另有 `estimates`、`sources`（默认空列表）。
- 检查按 manifest 逐实例加载 `build/brep/<file>.brep`（不再重读 STEP 按顺序对零件）；每条问题带 `node_path`；`build/tree_status.json` = `{build_id, generated_at, nodes: {节点 id: {status: ok|warn|fail, issues}}}`（祖先节点汇总子孙）。
- `swb tree [--json]` 打印/输出树（有新鲜检查时带状态点；登记了估计值的零件标"估计值 N 项"）。
- **估计值随零件走**：不是来自图纸标注或规格书的尺寸（照片估读、按比例换算、假定基准、看不见按常规补的部分）登记在零件上：
  `reg.add(..., estimates=[{"name": "输出端倒角", "value": 3.0, "unit": "mm", "basis": "照片估读", "source": "references/03.jpg"}], sources=["references/03.jpg"])`。
  `estimates` 每项必须有 `name`，可选 `value/unit/basis/source/note`（其他键报错）；`sources` 是该零件依据的参考文件。二者写入
  manifest 的零件记录与树的零件节点（`swb tree --json` 带出），进入引擎审查包 `estimates.json`，界面属性面板显示。
  复用这个零件的人因此能看到哪些尺寸只是估计。
- 制造包新增 `shop/bom_tree.csv`（层级号 1 / 1.1 / 1.1.1、名称、类型、数量、材料、工艺、单重、总重）；图纸与单件 STEP 按零件定义出一份并标数量。

### 匹配规则（检查、仿真导出、CAE、锁定件共用）

`fnmatch` 语义（区分大小写），匹配实例 `id`、定义 `def_id` 或 `name` 之一；不带通配符即精确匹配。例：`m5_mount_bolts`、`reaction_wheel/fasteners/m5_mount_bolts*`、`reaction_wheel/rotor_assy/*`。`[robot].base_groups`、`[[keepouts]].exempt_parts`、`[checks].allow_interference_pairs`、`[[kinematics.joints]].child_parts`、`[cae].structure_part|rotor_parts|sweep_exclude`、`[locks].parts` 都按此规则。

## 6. agent 不得做的事

- 不得手改 `contract.lock.json`、`locks.baseline.json`、`ledger/`、`reference_assets/`、`requirements.md`（生成视图）。
- 需要放宽预算/包络/禁区：改 `robot.toml` 后 `swb contract propose --reason …`，在人批准前检查仍按原值判定。
- 不得以 `--actor human` 署名；不得新增 constraint、`requirement accept`、设置 `accepted/rejected/withdrawn…` 状态、`contract approve/reject/init`、`locks baseline`。
- 结果汇报写 `swb requirement note`，进度写 `swb requirement status <REQ> implemented|blocked|…`。
- 只引用新鲜证据；源码改动后先 `swb build`。

## 7. 试点夹具 `examples/pilot_wheel/`

SR-100 扁平动量轮已提交基线（转子外径 171 mm、预算 2.85 kg、包络 ±93 mm），树为 `reaction_wheel → stator_assy / rotor_assy / bearing_set / fasteners`。台账含迁移来的 REQ-0001（速算卡 ≥10 deg/s、10°/s 所需转速 ≤5500 rpm）与 REQ-0002（`manifest.bbox.z <= 57.5`、`manifest.total_mass_kg < 2.85`）。基线实际总高 62.0 mm（精确包围盒 −5.5 … 56.5 mm），所以 REQ-0002 **如实失败**；`[cae.thermal]` 未给出，`swb fem` 得到 `not_credible`。
