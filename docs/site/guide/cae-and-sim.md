# 结构/热/运动 CAE 与双版本仿真导出

SOAR Workbench 在完成单轨参数化 CAD 建模与 8 项 0 级检查后，直接打通工程分析（`swb fem` 与自定义 3D 四面体 FEM 速算卡）与双版本物理仿真资产导出（`swb export isaac`）。

> 完整的 Agent 驱动参数化 CAD + 3D 四面体 FEM（模态/12g 过载/反应力矩/真空导热/刀路与装配扫掠）实战闭环案例，见 [实战教程三：Agent 驱动的 CAD-CAE 联合优化全流程（SR-100 动量轮支架）](./tutorial-cad-cae-loop.md)。

## 1. 模板化 CAE 与如实判定（`swb fem`）

`./swb -C <robot_dir> fem --json` 输出 `build/cae/cae_report.json`（带 `build_id`）、`cae_summary.png` 与视口云图 `viewport_cae.json`。
报告顶层 `verdict ∈ pass | fail | not_credible`、`credibility_issues:[…]`；**`ok` 仅当 `verdict == pass`**。
任一可信分项失败 → `fail`；否则任一分项不可信 → `not_credible`。所有物理参数取自已批准合同的 `[cae]`，缺了就对应分项 `not_credible`，不再用写死默认：

| 分项 | 需要的 `[cae]` 键 | 不可信条件 |
| --- | --- | --- |
| `structural`：体素 Hex8 线弹性静力（粗/细双网格，PCG） | `structure_part`（匹配规则）、`fixed_bolts_mm`、`fixed_bolt_radius_mm`、`journal_radius_mm`、`roark_plate_span_mm`、`roark_plate_thickness_mm`；门槛 `launch_overload_g`(12)、`min_safety_factor`(2.0) | 粗细网格最大位移差 > 10%、PCG 未收敛、支反力平衡误差 > 1e-3、参数缺失 |
| `frequency` | `min_fundamental_hz` | 只有静刚度估算 `static_stiffness_freq_estimate_hz`，**不是模态分析**，频率判据一律 `not_credible` |
| `rotor_burst`：超速环向应力 | `rotor_parts`、`rated_rpm`、`rotor_rim_inner_radius_mm`，可选 `burst_overspeed_factor`(1.25) | 参数缺失或未匹配到转子 |
| `kinematic_sweep`：OCCT 运动气隙扫掠 | 转子：`rotor_parts`、`spin_axis_origin_mm`、`spin_axis`；无这三个键时按关节树扫掠（见下）；可选 `sweep_exclude`、`min_dynamic_clearance_mm`(0.5) | 转子参数缺失且没有关节；关节树里没有一个可扫掠的关节 |
| `thermal`：集总真空导热 + 辐射网络 | `[cae.thermal]`：`nodes=[{name, capacitance_j_k, emissivity, space_area_m2}]`、`links=[[a, b, G_W/K]]`、`radiation_links?`、`deck_node`、`deck_conductance_w_k`、`deck_temp_c`、`sink_temp_k`、`load_node`、`steady_load_w`、`steady_s?`、`burst_load_w`、`burst_s`、`limit_node`、`limit_c` | 未给出即整项不可信 |

结构安全系数按**最大** von Mises 应力（同时给 p99 参考值 `safety_factor_p99_ref`）。目前不接 Gmsh + CalculiX。

**运动扫掠**有两条路：

- `[cae]` 写了 `rotor_parts` / `spin_axis_origin_mm` / `spin_axis` 中任一键时，沿用转子路径：转子组绕自旋轴转 0…330°（12 步），
  对非转子自制件求间隙（动量轮试点即此路）。
- 否则读与 `swb export isaac` 相同的关节树（骨架关节优先，没有可动骨架节点时回退 `[[kinematics.joints]]`）：逐个关节，
  其余关节停在零位，把该关节**整棵子树**的零件（标准件、骨架包络代理除外）在它的行程内转动/平移——
  有限位的转动关节和移动关节在 `limits` 内均匀取 12 个样本，`continuous`（及无限位转动）转一整圈 12 步；
  与不随它运动的自制件和布局包络件（`kind = "envelope"` 且非代理，可用 `sweep_exclude` 排除）求 OCCT 精确最小距离。
  每步按包围盒间距从近到远求解、下界超过当前最小值即停，结果仍是精确最小值；双足 12 关节约 10 s。
  报告 `joints[]`（每个关节的 `samples`、`global_min_clearance_mm`、`closest_pair`、`ok`）、`skipped_joints`（无随动件或无静止件）
  和总 `global_min_clearance_mm`；所有扫掠过的关节都 ≥ `min_dynamic_clearance_mm` 才 `pass`。
  移动关节没写 `limits` 时只查零位并记一条不可信说明。

## 2. 可操作航天器双版本同源导出与 MuJoCo 4.0 自检（`swb export isaac`）

每次执行 `./swb -C <robot_dir> export isaac --json` 从同一棵参数化装配树一次同时导出两套完全对齐的模型至 `build/isaac/`：

- **完整关节物理版**：`model_full.xml` (MJCF) 与 `model_full.urdf`。连杆树：基座 + 每个可动关节一个连杆，按关节父子嵌套
  （髋 → 膝 → 踝是一条链，不是全挂在基座上）。MJCF 各 body 坐标系与整机坐标系同向（不旋转），整机坐标的 STL 以
  `geom pos = −(body 原点)` 放置；转动/`continuous` 为 `hinge`，移动为 `slide`；有 `limits` 时写 `limited="true"` 与 `range`
  （弧度 / 米）。每个关节一个 `motor`，`ctrlrange` 取 `max_torque_nm`（转动）或 `max_force_n`（移动）。URDF 同一棵树：
  有限位为 `revolute` 带 `<limit lower upper effort velocity>`，无限位转动为 `continuous`，移动为 `prismatic`，关节原点相对父连杆。
  各连杆质心与惯量按平行轴定理由零件合成。
- **远场刚体 LoD 版**：`model_rigid_lod.xml` (MJCF) 与 `model_rigid_lod.urdf`（锁死全部关节，合并为单一刚体航天器/模块）；
- **飞控与硬件参数包**：`hardware_frames.json`（安装基准点、骨架结构化接口 `skeleton_interfaces`、整机质心惯量、禁区视场）与
  `reaction_wheels.json`（只列 `continuous` 关节：自旋轴、实算极惯量、角动量容量）；
- **MuJoCo 4.0 离线物理自检（`lod_equivalence_report.json`）**：
  - 自动在 `mujoco 4.0.1` 加载两套模型，验证总质量差 `< 1e-4 kg`、质心偏差 `< 0.05 mm`，并与 CAD 质量/质心比较；
  - 零重力自由漂浮下从静止对第一个带零件的关节施加力矩（移动关节为力）200 步：有限位关节的力矩按 MuJoCo 质量矩阵缩小到
    只走行程同侧的 1/4（不测撞限位）；之后整机绕系统质心的总角动量与总线动量都须为零（相对冲量 `< 1e-6`），且基座确实反向
    转动/平移，才算 `conserved`。报告 `zero_g_momentum_impulse_test` 含所用 `joint`；`continuous` 关节另给飞轮转速与基座反转角速度。
  - `articulated_joints` 与 `kinematic_tree`（关节 → 父连杆、类型、限位、自有零件数、来源 `skeleton | kinematics`、
    `defaults_used`）。

### 关节从哪里来

两个来源合并（骨架优先）：

1. 骨架节点（`[subsystems.<id>.joint]` 或 `[skeleton.nodes."<路径>".joint]`）是 `revolute | continuous | prismatic` 的关节。
   关节在节点坐标系原点，轴从节点坐标系换到整机坐标；关节名取 `joint.name`，否则为路径（`/` 换成 `_`）。
   父连杆 = 沿骨架 `parent` 链向上最近的可动节点（没有则基座）。零件归属：从零件 `def_id` 所在的最深骨架节点
   （`a/b` 前缀匹配 `a/b/x`，不匹配 `a/bc`）沿 `parent` 链向上找到的第一个可动节点，没有则归基座；包络代理也计质量。
2. 加上 `robot.toml` 的 `[[kinematics.joints]]`：与骨架关节同名的忽略；已由骨架关节带动的零件仍归骨架关节，只剩其余零件
   按它运动；没有剩下零件的忽略——这些都写进 `joint_warnings`（Isaac 报告与 CAE 扫掠项里）。字段：`name`、`type`、`origin_mm` 与 `axis`
   （整机坐标；写 `parent = "<树路径>"` 时为该节点坐标系）、`limits_deg`/`limits`、
   `child_parts` 匹配规则、`damping`、`max_torque_nm`、`max_speed_rpm`、`max_force_n`）。按匹配集合包含关系建树：零件归匹配到它的
   集合最小的关节；关节的父关节是匹配集合为其最小真超集的关节，没有则基座。所以腿上依次写 hip_roll（整条腿）→ hip_pitch
   （大腿以下）→ knee（小腿以下）即成链。旧式 `type = "revolute"` 不写限位按 `continuous` 处理（试点动量轮即此）。

未给出的参数用默认值，并在 `kinematic_tree.<关节>.defaults_used` 中列出：`damping` 0.00015、`max_torque_nm` 0.55 N·m、
`max_force_n` 50 N、`max_speed_rpm`（`continuous` 5500，`revolute` 60）、移动关节 URDF 速度 0.1 m/s。
