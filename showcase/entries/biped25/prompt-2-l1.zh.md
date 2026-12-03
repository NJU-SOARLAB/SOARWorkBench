用 SOAR Workbench（`swb`）在当前 biped25 项目里做 L1 概念与布局骨架。下面先是每次任务都适用的共用规则，然后是 L1 任务书。

# 共用规则

### 工具
- 反馈用 `swb -C . go`（≤25 行摘要）；看图用 `swb -C . view ...` 再读 PNG；不写手工渲染脚本，不运行 `swb render`（Blender 由组织者统一跑）。
- 每条重计算命令前面加 `timeout <秒>`（构建 ≤ 600 s、扫掠 ≤ 900 s）。

### 不得做的事
- 只写任务书允许的文件。不改工作台源码，不改 `contract.lock.json`、`ledger/`、`requirements.md`、`references/`，不以 human 身份签任何东西，不执行 `contract approve/init`、`requirement accept`、`locks baseline`。
- 不 git commit。不读取或打印任何 auth/.env 凭证文件。
- 外购件（舵机、电池、主控板、相机、转接板、降压板）只建准确外形包络和安装接口（安装孔、舵盘法兰孔、输出轴位置），每个外购件 ≤ 6 个实体，不建内部细节。
- 自制件不填 `mass_kg`；材料用 `ENGINEERING_MATERIALS` 牌号（打印件用 PETG 或 PLA 牌号，先 `grep -n "PETG\|PLA" .../soar_workbench/materials.py` 查实际名字）。

### 架构约定（顶层骨架 + 设计树，必须遵守）
- 坐标：X 向前，Y 向左，Z 向上，单位 mm；原点在零位站立时两脚中点的地面上。
- **每个舵机关节（12 个）都在骨架里是父子节点之间的关节**：`skeleton/joints.py` 定义每个关节的父 link、子 link、相对父关节坐标系的原点偏移、轴线方向、零位、限位（deg）。每个运动环节（link）是设计树的一个节点。
- 零件在**所属 link 的局部坐标系**里建模（原点 = 该 link 的驱动关节轴心）；整机位置只由 `robot.py` 用骨架正运动学（相对坐标链）摆放。**禁止**在子装配文件里用约束或手算把可动件摆到某个姿态后输出静态形体；单文件内部只做同一刚体内零件的固连定位。
- 一个子装配一个文件（`subsystems/<子系统>/assembly.py`），一个零件一个函数，参数显式传入。子装配之间只通过 `skeleton/interfaces.py` 里的接口或 `purchased/` 里带接口定义的外购件发生关系，不得 import 另一个子装配的几何。
- 子装配函数返回 `list[PartSpec]`（`skeleton/spec.py`：name、link、solid（link 局部坐标）、material、kind、process、finish、mass_kg、assembly_unit、fastens、estimates、sources、color/finish 等），由 `robot.py` 统一变换并 `reg.add`。在 swb 设计树里每个 link 是子系统下的一层 `reg.assembly`（路径如 `leg_l/thigh_l/<零件>`），这样关节能按路径找到子零件。
- 左右腿只写左腿（`subsystems/leg/assembly.py`），右腿由 `robot.py` 关于 XZ 平面镜像生成；右腿横滚关节轴取镜像（-X），使"正角 = 向外"两侧一致；俯仰轴两侧都是 +Y。
- 外观基准壳面（`skeleton/appearance.py`，可跨子系统，用于和概念图对照，不参与干涉/越界检查）与各 link 的分配包络（`skeleton/envelopes.py`，简单盒/圆柱，作为骨架约束和相邻子装配的包络代理）是两样东西，分开维护。
- 估计值/假定尺寸一律用 `estimates=[...]` 登记到零件上，不只写注释；拿不准的外购件参数标"待确认"。

# 任务书 L1：概念与布局骨架（biped25）

先读上面的共用规则，再看 `concepts/vision.png`（选定外观方向 B）。

时间上限：**50 分钟**。到时没做完也要停下，在 `docs/astra_reports/L1.md` 写清做到哪里。

### 对象
小型舵机双足机器人，总高约 250 mm（验收区间 240–262）。12 个 Feetech STS3215 总线舵机：
- 每条腿 5 个：髋滚转、髋俯仰、膝俯仰、踝俯仰、踝滚转（**没有髋偏航**）。
- 头颈 2 个：偏航、俯仰。
- 结构件 3D 打印（PETG，用 `reg.register_engineering_material("PETG", 1270, finish=...)` 注册；颜色用 `reg.define_finish` 定义 `print_dark_grey`≈(0.16,0.17,0.19) 与 `print_blue`≈(0.10,0.30,0.85)）。躯干内装电池和主控板，头部一对小相机（横向方块头）。

### 组织者给定的布局（目标值，可在 ±5 mm 内调整并说明理由）
link 与关节（左腿；右腿镜像；正角约定见共用规则）：
| 关节 | 父 link → 子 link | 轴 | 原点（相对父关节，零位） | 目标限位 deg |
|---|---|---|---|---|
| hip_roll_l | torso → hip_l | +X | 相对整机 (0, +33, 168) | -20 … +35（正=向外） |
| hip_pitch_l | hip_l → thigh_l | +Y | (0, 0, -24) | -90 … +30（负=抬腿向前） |
| knee_l | thigh_l → shank_l | +Y | (0, 0, -52) | 0 … +120 |
| ankle_pitch_l | shank_l → ankle_l | +Y | (0, 0, -52) | -60 … +60 |
| ankle_roll_l | ankle_l → foot_l | +X | (0, 0, -23) | -30 … +30 |
| 脚底 | foot_l | — | 踝滚转轴下 17 mm 为地面 | — |
| neck_yaw | torso → neck | +Z | 相对整机 (0, 0, 215)，舵盘面在躯干顶面 | -90 … +90 |
| neck_pitch | neck → head | +Y | (0, 0, +17) | -35 … +40 |
按上表：踝滚转 17、踝俯仰 40、膝 92、髋俯仰 144、髋滚转 168（mm，离地）。

舵机安放（哪个舵机的机身属于哪个 link，这是布局的核心，按此做）：
- 髋滚转舵机：机身竖直装在躯干（link torso）下部，输出轴沿 X、舵盘朝前或朝后，机身大部分在躯干内；
- 髋俯仰舵机：机身在 hip_l（由髋滚转舵盘驱动的 U 形支架上），输出轴沿 Y；
- 膝舵机：机身在 thigh_l，竖直，输出轴在膝；
- 踝俯仰舵机：机身在 shank_l，竖直，输出轴在踝；
- 踝滚转舵机：机身在 ankle_l（踝十字块）或 foot_l，二选一，轴沿 X；
- 颈偏航舵机：机身在躯干顶部内，输出向上；颈俯仰舵机：机身在 neck（偏航舵盘上的支架）；
- 电池：2S 磷酸铁锂 18650 双节组（6.4 V 标称、7.3 V 满电，落在 STS3215 7.4 V 版 4–7.4 V 工作范围内；包络 38×20×68 mm，约 90 g，型号待确认），放在两髋滚转舵机之间、颈偏航舵机下方；
- 主控：Raspberry Pi Zero 2 W（65×30 mm 板，4×M2.5 孔 58×23 mm，约 11 g；带插针高度按 12 mm 包络）+ 总线舵机转接板（包络 45×30×15，约 10 g，型号待确认）+ 5 V 降压模块（包络 25×18×8，约 5 g）；
- 相机：双目同步 USB 相机模组（基线约 60 mm，包络 80×24×22，镜头 Ø14×6 凸出，约 30 g，型号待确认），装在头部方块里；
- 躯干：约 100（Y）× 75（X）× 52（Z），底面约 z=163。脚：约 90×55，底板 4 mm。
左右髋 Y 间距 66 mm 是目标；若舵机、支架加壁厚放不下，可以加大到 ≤ 76 并说明。

### 要做的文件（只写这些）
```
robot.py                     顶层：读骨架，正运动学摆放各 link 的 PartSpec；环境变量 BIPED25_POSE=<姿态名> 选姿态（默认 zero）；BIPED25_VARIANT=appearance 时只构建外观基准壳面
robot.toml                   子系统 torso、leg_l、leg_r、head_neck（删掉 base）：每个子系统的零位整机包络盒、mass_budget_kg、接口条目；[budgets] mass_kg=1.40；base_groups 指向躯干结构；[kinematics] joints 由 tools/sync_kinematics.py 从骨架生成（name/type/axis/origin_mm/child_parts=子 link 及其后代的路径通配）
skeleton/spec.py             PartSpec 数据类
skeleton/joints.py           关节树、相对坐标链、限位、正运动学（numpy 4×4）、姿态表 POSES：zero、squat(髋-60/膝+120/踝-60)、step_l(左髋-45/左膝+70/左踝-25)、lean_l(两髋滚转+15/两踝滚转-15 的侧移)、look(颈偏航+90 与俯仰+40)
skeleton/envelopes.py        各 link 的分配包络（link 局部坐标）与质量预算
skeleton/interfaces.py       IF_HIP_L / IF_HIP_R（躯干↔腿：髋滚转舵机托架与躯干底板的 4×M3 孔组）、IF_NECK（躯干↔头颈：颈偏航舵机托架的 4×M3 孔组）；舵机通用接口引用 purchased/sts3215.py
skeleton/appearance.py       外观基准壳面（按概念图 B 的大形：方块头、带斜角的躯干壳、开放腿框、脚掌），可用简单体
purchased/sts3215.py         STS3215 包络：机身（45.23×24.73×32，输出端竖边倒角）、上下凸台、25T 输出齿简化圆柱、下轴台 Ø6；主舵盘 Ø20×4.5、副舵盘 Ø20×3.1 作为单独零件；接口数据：输出轴位置、主/副舵盘 4×M3 PCD14 孔位、机身固定孔（图纸只给了螺钉规格没给位置的按比例估读并登记 estimates，标"待确认"）。局部坐标：原点在输出轴线与机身顶面交点，+Z 为输出方向，+X 指向输出端。质量 55 g（含舵盘），舵盘零件填 0.003 kg、机身 0.049 kg
purchased/battery.py, purchased/electronics.py, purchased/camera.py   上述外购件包络与安装孔
subsystems/leg/assembly.py   左腿：L1 只放外购件（5 个舵机及舵盘）+ 每个 link 的结构分配包络占位（kind="envelope"，质量取预算）
subsystems/torso/assembly.py 躯干：同上（含两个髋滚转舵机？——不，髋滚转舵机归 leg 文件，经 IF_HIP 接到躯干）
subsystems/head_neck/assembly.py 头颈：颈两舵机、相机、头壳和支架的包络占位
tools/sync_kinematics.py     从骨架生成 robot.toml 的 [kinematics]
tools/sweep.py               关节全行程自撞检查（见下）
tools/summary.py             读 build/manifest.json：总质量、质心（零位）、总高、质心投影是否在两脚支撑多边形内及到边缘的余量、各子系统质量对预算、各 link 质量
checks/L1/                   本层检验证据（json + png）
docs/astra_reports/L1.md     你的工作汇报（做了什么、实测数字、问题、估计值清单、耗时）
```
注意：髋滚转舵机机身属于 link torso，但写在 leg 文件里（它通过 IF_HIP 固定到躯干），PartSpec.link 填 "torso"；颈偏航舵机同理写在 head_neck 文件里、link 填 "torso"。

### tools/sweep.py 要求
- 直接 import 骨架与各子装配的 `parts()` 函数取 link 局部几何（不读 build 产物），用骨架正运动学摆放。
- 检查对象：不同 link 的零件两两之间（同一 link 内不查）。允许接触的对（关节处舵盘↔被驱动支架、同轴副舵盘↔支架）列在 `tools/sweep_allow.toml`，每条写理由，越少越好；包络占位与舵机之间只有设计上必须贴合的才能列。
- 采样：每个关节单独从下限到上限、步长 ≤ 5°（其余关节零位）；相邻关节对（髋俯仰×膝、膝×踝俯仰、髋滚转×踝滚转、颈偏航×颈俯仰）10° 网格；加上 POSES 里每个姿态；两腿之间也查（lean_l、step_l 时）。
- 判据：重叠体积 > 1 mm³ 即碰撞。可先用包围盒/包围球粗筛，再用 OCP 精算（`BRepAlgoAPI_Common` 体积或 `BRepExtrema_DistShapeShape`）。
- 输出 `checks/<层>/sweep.json`（每个关节：声明限位、实测无碰撞区间、首个碰撞角及碰撞零件对）和一行一关节的摘要；整次运行 ≤ 15 分钟（命令行参数 `--level L1 --step 5`）。
- 结论写清：每个关节在声明限位内是否全程无碰撞；不满足的给出实际可达区间。

### L1 验收标准（全部给出实测数字）
1. `swb -C . go` 构建通过：几何有效、零位无干涉（允许列表之外为 0）、连通性通过（腿部零件经舵盘接触连到躯干）。合同未批准导致的预算/包络判定问题照实记录，不要绕开。
2. 总高 240–262 mm；总质量 ≤ 1.40 kg（含占位）；零位质心在两脚支撑多边形内，前后偏离脚掌中心 ≤ 10 mm。
3. `tools/sweep.py --level L1` 跑完：12 个关节在目标限位内无碰撞，或给出实测可达区间与原因。腿部最低要求：髋滚转 ±20、髋俯仰 -80…+25、膝 0…110、踝俯仰 ±45、踝滚转 ±25；颈偏航 ±90、颈俯仰 ±30；squat 姿态无碰撞。达不到最低要求就调布局（舵机朝向、偏置、支架包络），不要只改限位。
4. 对照图：`swb -C . view --sheet --like concepts/vision.png` 看一次选视角，然后出 1 张选定视角对照图；`BIPED25_VARIANT=appearance` 的外观壳也出 1 张同视角对照图。图存到 `checks/L1/`。
5. 镜像右腿与左腿对称；`python tools/sync_kinematics.py` 生成的 12 个关节进 robot.toml。

完成后在 `docs/astra_reports/L1.md` 写汇报（中文，先结论后依据，实测和推断分开）。
