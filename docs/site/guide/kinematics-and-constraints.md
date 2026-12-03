# 装配约束、运动学、力传导与三级仿真导出

SOAR Workbench 提供完整的参数化 CAD 装配约束、刚体凝聚、闭环运动学求解、浏览器 60 FPS 交互拖拽、实时物理力传导预览与三级仿真资产导出（MuJoCo MJCF / URDF / 标准 `UsdPhysics`）。

## 1. 设计理念：连接图优先 + 双层骨架合同

1. **骨架是合同，代码是实现**：
   - `robot.toml` 的 `[joints.<name>]` 仅声明跨子系统、飞控或上层任务可见的关键自由度（如共轴直升机的 `upper_rotor_spin`、`lower_rotor_spin`、`servo_a`、`servo_b`）。
   - 子装配内部机构自由度（倾斜盘球铰、防转槽、双拉杆、销-球变距连杆、离心折桨铰链等）全部保留在 Python 连接图代码中；对应到骨架合同的关节通过 `realizes="servo_a"`（或 `realizes=ctx.joint("servo_a")`）绑定，构建时自动校验类型与轴向一致性（误差 > 1.5° 直接报错）。
2. **连接图（Joint-First）+ SolidWorks Mate 语法糖**：
   - 原生支持四大连接家族：
     - **固连与紧固件**：`reg.connect.rigid / press_fit / clamp / bond / latch`、`reg.bolt(...)`；
     - **运动副**：`reg.connect.revolute / continuous / prismatic / cylindrical / spherical / universal / planar / point_on_line / point_on_plane / slot`、`reg.bearing(...)`、`reg.ball_link(...)`；
     - **线性联动（Coupler）**：`reg.connect.gear / belt / rack_pinion / screw / mimic`；
     - **力元与传动映射**：`reg.spring_damper(...)`、`reg.stop(...)`、`reg.contact_pair(...)`、`reg.transmission(...)`。
   - 同时提供 SolidWorks 风格 Mate 语法糖：`reg.mate.concentric / coincident / parallel / distance / angle`，编译时通过 6-DOF SVD 自动合成为规范运动副，并在单节点内部采用确定性闭式生成树（`at="auto"`）及闭式连杆二元求解（`ball-ball` / `pin-ball`），不引入全局歧义非线性 Mate 摆位。
3. **几何基准（Datum）与 B-rep 谓词**：
   - 既可显式声明基准（`reg.datum.frame / axis / point`），也可直接在 OCCT B-rep 拓扑上用唯一性几何谓词自动拾取基准（`reg.datum.bore / hole / shaft / plane / sphere`）；命中数 ≠ 1 立即报错，防止装配漂移。

## 2. 紧固件凝聚与 0 级连接检查（`connections`）

每次 `swb build` 自动运行机构编译器生成 `build/mechanism.json` 与轻量预览模型 `build/mechanism_preview.xml`：

- **并查集（Union-Find）刚体凝聚**：所有 `rigid` 连接、螺钉/垫圈/轴承座等 `fastens` 组自动凝聚为单一物理刚体，同时用精确平行轴定理完整保留 100% OCCT 质量、质心与 3×3 惯量张量（精度至 `1e-12 kg·m²`）。例如 `coaxial_swarm v8` 的 **135 个真实 SolidWorks 零件** 自动凝聚为 **17 个刚体**（1 基座 + 16 可动刚体）。
- **同轴并行轴承自动归并**：同一对刚体间的双同轴深沟球轴承自动归并为一个运动副，不产生冗余闭环。
- **最小深度 BFS 生成树**：优先选取低跳数、驱动关节与单自由度关节入树，球铰与槽约束（`point_on_plane` / `point_on_line`）留作对称闭环切口。
- **0 级检查第 11 项 `connections`**：自动拦截运动副被螺钉/固连短接（`joint_short_circuit` / `fastener_short_circuit`）、未解析基准、骨架合同轴向/类型偏差与装配残留超差。

![Coaxial Swarm v8 按刚体着色：135 个真实 SolidWorks 零件（含 74 颗紧固件与轴承）自动凝聚为 17 个物理刚体](/images/ui_v8_rigid_body_condensation.jpg)

## 3. 闭环运动学诊断与 CLI 命令（`swb mech`）

| 命令 | 说明 |
| --- | --- |
| `swb mech info [--json]` | 输出凝聚刚体数、可动刚体、树关节、闭环切口、联动器与问题列表 |
| `swb mech dof [--samples 7] [--json]` | **多姿态收敛后 SVD 自由度与三档闭环应力诊断**：在每个采样姿态先做 Gauss-Newton 闭环收敛，再做雅可比奇异值分解，把自由度划分为 `driven` / `passive` / `idle` / `uncontrolled` 四桶，并将闭环按间隙预算判定为 `redundant_consistent`（≤ 0.005 mm）、`compliant_overconstraint`（≤ 间隙预算）或 `binding`（卡滞） |
| `swb mech pose --set servo_a=15 --set lower_rotor_spin=90 [--json]` | 闭环运动学正/逆解（含大转角同伦步进防分支翻转），输出各关节值与刚体世界增量矩阵 |
| `swb mech sweep [--steps 12] [--json]` | 闭环联动 OCCT 精确最小气隙扫掠（验证复杂联杆机构全行程无碰撞） |
| `swb mech suggest [--json]` | 基于导入 STEP/B-rep 的同心球面与同轴孔轴几何探测，自动生成可粘贴的 `reg.connect.*` 建议代码 |

## 4. 3D 视口交互拖拽、按刚体着色与实时物理力传导

在独立 3D 工作台（`swb serve`）与 `dsh` 插件视口中：

1. **按刚体着色（配色 → 按刚体）**：按 `mechanism.json` 的凝聚刚体归属着色并显示图例，一眼验证几十颗螺钉与结构件是否已正确凝聚为同一刚体。
2. **运动模式拖拽（工具栏「运动」图标）**：
   - **纯前端闭环运动学模式（默认，60 FPS / 零网络延迟）**：左键按住任意可动刚体拖拽，内置纯 TypeScript 闭环投影 Gauss-Newton 求解器（含活跃限位硬停保护）在 `< 0.3 ms/帧` 内同步驱动整个开链与闭环机构；空位拖拽或右键仍正常旋转视角。
   - **实时物理力传导模式**：切换至「物理力传导」后，通过常驻 MuJoCo 4.0 子进程（`POST /api/mechanism/physics`）施加虚拟弹簧力，可在右侧「机构」面板实时查看各闭环连杆反力（N）与关节力矩（N·m）。
   - **驱动锁定**：开启「锁定驱动关节」后拖拽被动件（如折桨）不会反向拖动电机/舵机；关闭时拖拽桨夹可顺滑反驱倾斜盘与双舵机。
3. **右侧「机构」面板**：提供全关节滑块、循环演示播放/暂停、复位零位、3D 关节轴与闭环约束叠加开关、凝聚刚体展开/高亮与源码跳转。

![透视模式下的无剪刀臂倾斜盘闭环实时求解：servo_a = 20°、lower_rotor_spin = 90.5° 驱动变距 pitch_1 = 8.7° / pitch_2 = 8.9°，闭环残差 0.000 mm](/images/ui_v8_swashplate_xray_motion.jpg)

![共轴双旋翼四桨叶离心折桨铰链 + 倾斜盘联动交互运动预览](/images/ui_v8_folded_blades.jpg)

## 5. 三级仿真简化导出与多引擎回读验证（`swb export sim`）

执行 `./swb -C <project> export sim --profile all --json`，从同一份参数化设计树一次导出三档资产到 `build/sim/`：

| 档位 | 目标场景 | 简化策略 | 导出产物 |
| --- | --- | --- | --- |
| `bench` | 机构台架仿真、硬件在环、闭环载荷验证 | 凝聚全部紧固件与固连件，**保留所有闭环约束与联动器** | `bench/model.xml` (MJCF) · `bench/model.urdf` · `bench/model.usda` (`UsdPhysics`) |
| `flight` | 飞行控制 / 强化学习高频仿真（Isaac / MuJoCo） | 锁定 `sim_policy="lock"` 折桨/冗余副；按 `reg.transmission(...)` 自动采样并拟合周期变距谐波/LUT 传动表（校验拟合误差界），剪枝内部连杆并把质量/惯量无损吸收回对应刚体 | `flight/model.xml` · `flight/model.urdf` · `flight/model.usda` · `flight/transmission.json` |
| `rigid` | 远场刚体 LoD | 锁死全部关节为单一等效刚体，与完整版质量/质心/惯量严格守恒 | `rigid/model.xml` · `rigid/model.urdf` · `rigid/model.usda` |

公共侧车文件：
- `build/sim/part_map.json`：视觉网格 `(rigid_body, finish)` 合并后的零件溯源映射；
- `build/sim/mechanisms.json`：关节/闭环/联动器/力元声明式规范（供外部引擎读取）；
- `build/sim/sim_equivalence_report.json`：自动在 **MuJoCo 4.0** 与纯标准 **`pxr.UsdPhysics`**（**零 `physx*` 私有属性**，Z-up、`metersPerUnit = 1.0`）中完成独立加载与质量/质心回读验收报告。

## 6. 共轴双旋翼真机基准（`benchmarks/coaxial_swarm_v8`）

仓库内置完整 `coaxial_swarm v8` 基准工程（135 个 SolidWorks B-rep 实例 → 17 个凝聚刚体、16 个树关节、5 个无剪刀臂倾斜盘闭环、4 个驱动自由度 + 4 个折桨被动自由度、0 未控自由度），可按仓库内 `benchmarks/coaxial_swarm_v8/README.md` 一键复现全部验证流程。
