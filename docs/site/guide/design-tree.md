# 设计树：子装配文件、几何缓存、顶层骨架与成熟度

机器人设计是一棵树：整机 → 子系统 → 子装配 → 零件。工作台的成熟度、骨架约定、源码位置、几何缓存和检查状态都挂在
这棵树的节点上，数据全部落在 `build/manifest.json`，不依赖任何建模库的对象（换后端时只改 `registry._occ()` 一处）。
方法依据是课题组的机器人机械设计方法（分层细化、骨架先行、逐档成熟），这里只说明工具怎样落实。

## 1. 源码约定：一个子装配一个文件，一个零件一个函数

```text
robot.py                                 reg.include(reaction_wheel)
subsystems/reaction_wheel/assembly.py    reg.include(stator_assy) … 只做组合
subsystems/reaction_wheel/stator_assy.py def base_housing(reg, …): …; reg.add(...)   ← 一个零件一个函数
subsystems/reaction_wheel/geom.py        共用的纯几何小工具（被 import 的文件也算进缓存键）
```

```python
# subsystems/reaction_wheel/stator_assy.py
TITLE = "定子组件"

def base_housing(reg, holes_mm, hole_d_mm):
    ...
    reg.add(name="base_housing", material="AL6061-T6", solid=housing, kind="fabricated", process="cnc")

def build(reg, ctx):
    it = ctx.interface("rw_mount")          # 骨架接口：孔位与轴向（本节点坐标系）、孔径
    base_housing(reg, it["holes_mm"], it["pattern"]["hole_d_mm"])
```

- `reg.include(module, name=None, *, title="", params=None)` 自己打开以文件名命名的装配作用域（`assembly.py` 取目录名），
  子装配文件里不要再 `with reg.assembly(<自己>)`。
- `ctx.params` 是挂载时传入的参数；`ctx.subsystem(name)`、`ctx.interface(id)` 读骨架；其它 `ctx.<属性>` 转发给 `RobotConfig`
  （视为依赖整个配置，缓存更容易失效；在子装配里直接读 `reg.config` 同样记为依赖整个配置）。
- 子装配在**本节点坐标系**里建模：`ctx.interface(id)` 的 `holes_mm`、`axis`（`local_frame`）都已换算到本节点坐标系，可直接拿来开孔、
  放螺栓；整机坐标另见 `holes_world_mm`、`axis_world`（`world_frame`），只用于报告，不要拿来建几何——`reg.include` 还会再把整个节点
  摆到整机位置。`reg.add_appearance` 的外观壳面同样在本节点坐标系里给出、随节点摆放。
- 子装配之间只能通过骨架接口或素材库发生关系，不能直接引用另一个子装配的几何——缓存和 `--node` 都依赖这一条。
- 子装配文件内部可以用后端自带的装配功能摆放零件，但交出来的必须是带位置的 OCP 形体；工作台不用建模库的约束求解定位子装配。

## 2. 节点级几何缓存

`reg.include` 以文件为单位缓存（`$SWB_CACHE_DIR/nodes/`，按内容寻址，可跨项目共用）。命中时直接读上次存下的 OCP B-rep，不执行几何代码。

| 缓存键 | 内容 |
|---|---|
| 静态键 | 挂载路径、文件内容、它（按 AST）导入的所有项目内模块及其包的 `__init__.py`、`params`、`reference_assets/`、几何库版本（SimpleCADAPI / OCP / Build123D 中已安装的）、工作台全部 `soar_workbench/*.py` 的哈希 |
| 动态依赖 | 上次运行时经 `ctx`/`reg.config` 实际读到的骨架条目 / 接口 / 整个配置，该节点的相对坐标变换，以及读过的项目内数据文件（`open`、`Path.read_*`、numpy 等，经审计钩子记录，含模块导入时读的；`load_step_solid`）；值都没变才算命中 |

判断从严，拿不准就重建：用了 `importlib`/`__import__`/`exec`/`eval` 的模块不缓存；登记了范围外零件、含代理、返回值不能序列化的运行不存。
用原生代码直接读文件的库（绕过 Python 的 `open`）看不到，这类读取请经 `load_step_solid` 或放进 `reference_assets/`。
条目按"静态键/依赖哈希"内容寻址，经私有临时目录原子改名写入，写入后不再修改或删除：多个构建（同机任意项目）并发时
互不读到对方写了一半的条目；同一条目已被别的构建先写入时，本构建继续用自己刚写出的 B-rep。
存入后立即改用存下的 B-rep 继续，所以冷构建与热构建导出的几何逐字节相同（`build_id` 相同）；外观壳面一并缓存与恢复。

检查侧：两两干涉的距离与布尔结果、禁区侵入、包络越界都按"零件几何哈希 + 参数"缓存在 `build/check_cache.json`，
只有改动零件参与的配对重算。

## 3. 先量再做：构建耗时分解

`manifest.timing` 与 `swb go` 摘要第二行给出：`load_s`（载入模块）、`geometry_s`（执行建模代码）、`mesh_s`（三角化与 STL）、
`export_s`（B-rep、质量属性、STEP）、`checks_s`、`calcs_s`、`per_node`（每个装配作用域的耗时，嵌套计入上级），
`checks.json` 的 `timing` 再细分到每项检查（干涉拆成距离计算与布尔两部分）。

动量轮示例（19 件 / 10 种，实测）：

按新约定改写后（5 个 `reg.include` 节点：reaction_wheel 及其 4 个子装配）：

| 阶段 | 冷构建（无任何缓存） | 热构建（源码未变） | 只改 `rotor_assy.py` 一处尺寸 |
|---|---|---|---|
| 载入模块 | 0.29 s | 0.29 s | 0.28 s |
| 几何 | 0.73 s | 0.01 s（5/5 命中） | 0.39 s（3/5 命中，重建 rotor_assy 与上级） |
| 网格 | 0.16 s | 0.004 s | 0.03 s |
| 导出 | 0.09 s | 0.09 s | 0.09 s |
| 检查 | 4.82 s，其中干涉距离计算 4.56 s | 0.13 s（79/79 命中） | 0.18 s（70 命中 / 9 重算） |
| **合计** | **6.1 s** | **0.53 s** | **0.96 s** |

结论：这个示例里耗时大头是干涉检查里的 `BRepExtrema_DistShapeShape`（判断零件是否接触，用于连通性），不是几何计算。
所以检查结果缓存比几何缓存收益更大；几何缓存的收益随子装配数量和建模复杂度增加。其他项目的分解请看各自的 `timing`。

## 4. 顶层骨架（布局骨架）

> 与主传力"骨架"不同：这里指整机布局——各节点的坐标系、分配包络、质量预算和安装接口。

```toml
[skeleton]
frozen = true                                  # 冻结状态本身是合同值

[subsystems.reaction_wheel]
mass_budget_kg = 2.85
maturity = 3
[subsystems.reaction_wheel.frame]              # 相对父节点（默认整机）；不是合同值，沿链自由传递
origin_mm = [0, 0, 0]
rpy_deg = [0, 0, 0]                            # R = Rz·Ry·Rx
[subsystems.reaction_wheel.envelope]           # 分配包络，只用盒/圆柱，在本节点坐标系里
kind = "box"
min_mm = [-93, -93, -6.5]
max_mm = [93, 93, 58]

[skeleton.nodes."leg_l/thigh"]                 # 多级骨架：子装配内部再分子骨架，键相同，可写 parent
parent = "leg_l"                               # 或 "joint:<kinematics.joints 的 name>"
mass_budget_kg = 0.12

[interfaces.rw_mount]                          # 一个接口只定义一次，两侧引用
kind = "bolt_pattern"
parent = "reaction_wheel"
sides = ["reaction_wheel", "spacecraft"]       # 不是骨架节点的一侧视为外部，不核对
tolerance_mm = 0.2
[interfaces.rw_mount.pattern]
holes_mm = [[-81, -81], [-81, 81], [81, -81], [81, 81]]   # 接口坐标系 XY，孔轴 = +Z
hole_d_mm = 5.5
spec = "4xM5"
```

- **相对坐标链**：每个节点的位姿相对父节点（或所连关节）给出，包络、接口孔位都在节点自己的坐标系里。上游节点移动或改尺寸，
  下游跟着走，不会引发下游越界和放宽审批；冻结的只是相邻两级之间的局部接口和包络尺寸。
- 子装配在自己的坐标系里建模，`reg.include` 按链自动把它摆到整机位置。
- **哪些坐标随节点走**：包络、接口（`parent` + `frame`）、子骨架、子装配几何与外观壳面都在节点坐标系里。`[[keepouts]]`、
  `[[kinematics.joints]]`、`[cae]` 的 `fixed_bolts_mm` / `spin_axis_origin_mm` / `spin_axis` 默认是**整机坐标**，不随节点移动；
  要让它们随某个节点走，在该表里写 `parent = "<树路径>"`（或 `"joint:<名>"`），坐标即按该节点坐标系解释。
  某个子系统的坐标系相对上次构建移动了、而与它零件相关的这些表仍是整机坐标时，`swb go` 摘要给出 ⚠ 提示（`manifest.changes.frame_warnings`）。
- **关节**：整机上凡是可动的自由度（不是刚性固连），都写在骨架节点上，作为它与父节点之间的关节，位于节点坐标系原点：

  ```toml
  [subsystems.head.joint]          # 或 [skeleton.nodes."leg_l/shin".joint]
  type = "revolute"                # fixed（默认）| revolute | continuous | prismatic
  axis = [0, 0, 1]                 # 节点坐标系
  limits = [-90, 90]               # deg（转动）或 mm（移动）
  ```

  不能把可动自由度藏在单个子装配文件里：文件内部用后端自带装配功能，只限同一刚体（link）内各零件的固连定位。
  `swb export isaac`（嵌套连杆树、限位、执行器）和 `swb fem` 的关节运动扫掠都从这里读，并与旧的 `[[kinematics.joints]]`
  （按 `child_parts` 集合包含关系成链）合并：骨架优先；与骨架关节同名的、或其零件已由骨架关节带动的部分被忽略，并在
  `joint_warnings` 里说明。可选 `name`、`max_torque_nm`、`max_speed_rpm`、
  `max_force_n`、`damping`；转动关节不写 `limits` 按 `continuous`。规则见[结构/热/运动 CAE 与双版本仿真导出](cae-and-sim.md)。
- **包络代理**：骨架节点还没建（或 `--node` 时在范围外且无缓存）时，以分配包络（盒/圆柱，质量取预算）出现，参与构建、出图和干涉检查；
  树节点标 `proxy: true`。
- **整机外观基准壳面**是另一种对象：`reg.add_appearance(name, shape)`，可以是自由曲面、可以跨子系统，只用来和概念图对照，
  无质量、不参与任何检查，树里是 `type: "appearance"` 节点。
- **冻结**：`swb skeleton freeze`（human 直接生效；agent 写成合同提议）。冻结前骨架是草稿，直接取 robot.toml；冻结后改包络、预算、
  接口都成为合同的待批准改动（放宽须人批准），沿用 `contract.lock.json`，不另做一套。`swb skeleton unfreeze` 只限 human。
  没有 `[skeleton]` 表的旧项目按"已冻结"处理（保持原合同行为）。
- `swb skeleton check`：包络两两不重叠（父子除外）、子系统预算之和不超过整机预算、子骨架预算不超过上级、接口孔位在各侧包络内，
  并附最近一次检查里的接口几何核对。

**接口几何核对**（第 9 项检查 `interfaces`）：对每个结构化接口的每个骨架侧，L2 起核对每个孔位附近（孔半径 + 容差内）有该侧材料；
L3 起沿孔轴放探针：半径 r − 容差的芯部不得碰到材料（孔径偏小、孔位偏移或方向不对），r + 容差 … r + 1.5 mm 的环带要有材料
（否则孔径偏大或开在边缘外）。两侧都对照同一份定义，所以两侧一致。

## 5. 成熟度 L1–L4

| 档 | 名称 | 方法文档 | 进入该档前的整机检验（gate） |
|---|---|---|---|
| L1 | 概念与布局骨架 | 第 1–2 层 | — |
| L2 | 关键子系统 | 第 3–4 层 | 合同已批准；新鲜的整机构建（无 `--node`、无过期代理）；检查与速算卡全过；至少 1 条人提的约束；整机质量预算；骨架冻结且 `skeleton check` 通过 |
| L3 | 机构与工艺 | 第 5–6 层 | 上述 + 该子系统有真实零件（不只是包络代理） |
| L4 | 制造放行 | 第 7–8 层 | 上述 + 无包络占位块；多零件子系统有标准紧固件 |
| 放行 | | | 上述 + 新鲜的制造包、无阻断项 |

- 档位记在节点上：子系统写 `[subsystems.<id>] maturity`，更深的节点写 `[maturity.nodes]."<路径>"`；没写的节点继承上级；
  整机档 = 各子系统的最低档。旧的 `stage`（0–4）自动迁移：0/1→L1，2→L2，3→L3，4→L4。
- 检查项随档启用：`connectivity` 从 L2 起；`interfaces` 的位置核对从 L2、孔径孔位从 L3 起。未到档的条目进 `deferred`，不算失败。
  只有声明了 `maturity` 的项目才按档过滤，旧项目照旧全查。
- `swb stage advance <子系统> <档>`：gate 不过不能推进；领先整机一档以上（局部先行）、子装配领先其子系统、或降档，都要 `--reason`
  （记在 `[maturity.reasons]`）。

## 6. 成果只进不退与改动范围

- 第 10 项检查 `progress`：与上一次通过该检查的整机构建（`build/progress.json`）相比，节点不能消失，成熟度不能降低；
  确实要替换或删除时在 robot.toml 记录：

  ```toml
  [[replacements]]
  old = "reaction_wheel/rotor_assy/old_cap"   # 可用通配，但第一段（子系统）必须写明："*"、"re*" 之类不生效
  new = "reaction_wheel/rotor_assy/rotor_drive_cap"
  reason = "压盖与转子合并"                   # 必填
  ```

  `[[replacements]]` 是合同段：agent 写的条目是待批准改动，人批准后才生效。代理节点（包络代理、上次构建的几何）不进基线，
  包络代理被真实零件替换不算退步。

- `manifest.changes`：与上一次构建比，哪些零件定义的几何变了（任一实例几何哈希或实例数变化）、新增、删除。

## 7. 指哪打哪

- `swb where reaction_wheel/stator_assy/base_housing`：源码文件、函数和行号，所在子装配文件，成熟度，缓存/代理状态，所属骨架条目与接口。
- `swb go --node reaction_wheel/rotor_assy`：只构建、只检查这个节点。其余用 `reg.include` 挂载的子装配：源码没变的直接取缓存，
  改过的以上次构建的几何作代理（摘要提示"范围外的源码也改了"），没有缓存的骨架节点以包络代理出现。检查里不涉及该节点的条目进
  `out_of_scope`。局部构建不能作为整机检验的依据（gate 要求不带 `--node` 的构建）。

## 8. 默认值（可撤回）

- 缓存位置 `$SWB_CACHE_DIR/nodes`（默认 `~/.cache/soar-robot-workbench/meshes/nodes`），按内容寻址、跨项目共用，不自动清理。
- 接口核对：位置容差取接口的 `tolerance_mm`（默认 0.2 mm）；探针深度 ±2 mm，环带宽 1.5 mm，环带材料占比 < 30 % 判孔径偏大。
- 未声明 `[skeleton]` 的旧项目视为已冻结；骨架冻结后收紧也走人批准（未做"收紧自动生效"）。
- 档位过滤只在声明了 `maturity` 的项目生效。
