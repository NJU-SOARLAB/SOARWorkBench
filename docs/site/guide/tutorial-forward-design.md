# 实战教程一：正向设计全流程（从概念构想到高保真航天器与仿真导出）

::: info 源代码发布计划
源代码计划于 2026 年底在 GitHub 开源，本页命令与仓库内示例（`examples/`、`benchmarks/`）届时可用。
:::

本教程通过两个真实项目——入门级的 **SR-100 扁平直驱动量轮（`examples/pilot_wheel`）** 与复杂航天器级的 **Apollo 11 LM-5 登月舱（`apollo_lm`，364 件 / 14 种 PBR 材质 / 15,123.65 kg）**——手把手演示如何用 SOAR Workbench 跑通完整的**正向机械设计闭环**。

```mermaid
flowchart LR
    S1["① 立项与硬约束合同"] --> S2["② AIGC 概念锁靶标"]
    S2 --> S3["③ 分层参数化建模"]
    S3 --> S4["④ swb go 0 级检查"]
    S4 --> S5["⑤ 同视角视觉对照"]
    S5 -->|"未达标"| S3
    S5 -->|"双达标"| S6["⑥ 渲染与双导出"]
```

---

## 第一步：创建项目、登记硬约束与初始化合同

正向设计绝不“直接写代码画个壳”，而是先落盘**可机检的工程合同与需求台账**。

### 1.1 初始化项目骨架（机器任意目录均可）

完成全局安装（`bash scripts/install.sh`）后，可在任意目录直接新建项目；命令会自动注册激活项目，并**自动复用或后台启动 3D Web 工作台实例**：

```bash
# 方式 A：直接创建并初始化新目录
swb project new ~/designs/my_lander \
  --id my_lander \
  --name "月球着陆器正样设计"

# 方式 B：已在空目录中直接初始化（也适合打开 Codex 后由 Agent 执行）
mkdir -p ~/designs/my_lander && cd ~/designs/my_lander
swb init --id my_lander --name "月球着陆器正样设计"
```

命令会自动生成标准目录结构：

```text
my_lander/
├── robot.toml           # 全局预算、外购锁定件、包络/接口、禁区、CAE、关节与检查容差
├── robot.py             # 顶层装配入口 build(reg, config)
├── subsystems/          # 按「一子装配一文件、一零件一函数」拆分建模代码
├── calc/                # 工程速算卡 (*.py)
├── concepts/            # AIGC 任务书 brief.md、候选图与选定靶标 vision.png
├── ledger/              # 需求原话与决策台账 (requirements.jsonl，由 CLI 维护)
├── reference_assets/    # 原厂外购件 STEP / 参考资料（只读保护）
└── contract.lock.json   # 人类批准的约束快照（Agent 禁止手改）
```

### 1.2 人类署名登记硬指标与合同

只有人类（`SWB_ACTOR=human`）可以登记 `constraint`（硬约束）和初始化/批准设计合同。以 `examples/pilot_wheel` 为例：

```bash
# 登记带可机检判据的硬约束
SWB_ACTOR=human ./swb -C examples/pilot_wheel requirement add \
  "动量轮整机质量不超过 2.85 kg，轴向高度不超过 63 mm" \
  --kind constraint \
  --target reaction_wheel \
  --criterion "manifest.total_mass_kg <= 2.85" \
  --criterion "manifest.bbox.z <= 63 mm"

# 初始化合同锁文件（之后 Agent 若想放宽预算，必须走 swb contract propose 提议并经人批准）
SWB_ACTOR=human ./swb -C examples/pilot_wheel contract init --reason "冻结首轮总体指标"
```

### 1.3 配置 `robot.toml`（预算、接口、禁区与关节）

`examples/pilot_wheel/robot.toml` 展示了典型正向设计项目的完整契约配置：

```toml
[robot]
id = "sr100"
name = "SR-100 扁平直驱动量轮先导模块"
stage = 4
base_groups = ["reaction_wheel/stator_assy/base_housing"]

[budgets]
mass_kg = 2.85
power_w = 95.0

[locks]
# 外购锁定件：禁止缩放，保持 1:1 真实外形与接口
parts = [
  "reaction_wheel/stator_assy/mn5008_motor",
  "reaction_wheel/bearing_set/bearing_6808",
]

[checks]
interference_tol_mm3 = 1.0
contact_gap_mm = 0.6

# 接口定义一次，底座打孔与 M5 螺栓排布共同引用
[interfaces.rw_mount]
kind = "bolt_pattern"
parent = "reaction_wheel"
sides = ["reaction_wheel", "spacecraft"]
tolerance_mm = 0.2
[interfaces.rw_mount.pattern]
holes_mm = [[-81.0, -81.0], [-81.0, 81.0], [81.0, -81.0], [81.0, 81.0]]
hole_d_mm = 5.5
spec = "4xM5 ISO4762, 162x162 mm"

# 扳手通道禁区：防止任何结构挡住四角安装螺钉
[[keepouts]]
name = "wrench_access_corner_1"
kind = "cylinder"
origin_mm = [81.0, 81.0, 12.0]
axis = [0.0, 0.0, 1.0]
radius_mm = 5.5
length_mm = 90.0
exempt_parts = ["reaction_wheel/fasteners/m5_mount_bolts*"]

# 运动关节定义（导出 Isaac / MuJoCo 时自动生成完整关节版 + 刚体 LoD 版）
[[kinematics.joints]]
name = "reaction_wheel_spin_joint"
type = "revolute"
origin_mm = [0.0, 0.0, 20.0]
axis = [0.0, 0.0, 1.0]
damping = 0.00015
max_torque_nm = 0.55
max_speed_rpm = 5500.0
child_parts = ["reaction_wheel/rotor_assy/*", "reaction_wheel/fasteners/m3_rotor_bolts*"]
```

---

## 第二步：AIGC 概念探索与视觉靶标锁定

> **为何绝对不能跳过这一步？**
> 在 Apollo 11 LM-5 登月舱实测中，没有 AIGC 视觉闭环时，即便物理质量与 10 项工程检查全绿，模型仍停留在光秃方盒与平板贴片（106 件 L1 简模）；开启 `swb concept gen → pick → compare` 后，同一个 Agent 在 22–29 分钟内将模型推进为 **359–364 件、14 种 PBR 材质的高保真参数化航天器**，同时质量精度保持在 ±0.36 kg 内、MuJoCo 惯量误差 `< 1.1e-7 kg·m²`。

### 2.1 编写概念任务书 `concepts/brief.md`

用简洁中文写清楚**构型比例、核心组件、表面层次、配色材质与视角要求**：

```markdown
# Apollo 11 LM-5 Eagle 登月舱高保真外观任务书
- 尺度：整高 ~7.0 m，四足跨距 ~9.4 m，上升级八面体乘员舱 + 下降级八边形主壳体
- 上升级重点：斜眉多面体乘员舱、深凹三角形观测窗、前舱门、顶部对接通道与锁环、
  四象限桁架 RCS 喷口与黑色斜置羽流挡板、顶置双抛物面雷达/高增益天线及三脚馈源
- 下降级重点：分块折皱金色/铜色 Kapton MLI 多层隔热毯、黑金热控撞色、嵌入式设备舱门、
  带弧形扶手的格栅 EVA 平台与 9 级舷梯、四组阶梯伸缩着陆腿与 Ø940 mm 碟形足垫、触月探杆
- 材质与风格：硬朗真实航天工程质感，无文字水印，前右 45°/仰角 20° 无缝影棚视角
```

### 2.2 生成多方向候选图并锁定 `concepts/vision.png`

```bash
# 从任务书生成 3 套差异化候选图（如有历史参考图可附加 --ref）
./swb concept gen -n 3 --ref reference_assets/nasa_5961.jpg

# 查看候选图列表与路径（concepts/candidates/c001.png, c002.png, ...）
./swb concept list

# 如果需要微调，对某张图写批注后基于它再生一轮
SWB_ACTOR=human ./swb concept note c001 "窗框再深凹一点，下降级金箔分块更明显"
./swb concept gen -n 2 --from c001

# 敲定最终视觉靶标（自动复制为 concepts/vision.png，并追加台账记录）
SWB_ACTOR=human ./swb concept pick c001 --reason "上下级比例、窗框深度与热控箔层次最协调"
```

![Apollo 11 LM-5 经 swb concept gen 生成并锁定的概念靶标图](/images/apollo_vision.jpg)

在工作台 Web 界面点击顶栏 **「图库」** 按钮，也可以直接以可视化表单完成概念生成、挑选靶标、同视角对照与 Cycles 影棚渲染：

![工作台「图库与视觉工作流」实拍：一键发起 AIGC 想象、从零生图、概念↔模型对照与影棚渲染](/images/ui_workbench_gallery_aigc.jpg)

> **关键避坑提示：`swb concept gen` vs `swb concept explore`**
> - **`swb concept gen [--ref ...]`**：适合从零起步或对整机外壳做大幅高保真升级。
> - **`swb concept explore --node <子系统>`**：适合在已有精确外购件（如电机、轴承、标准传感器）基础上**局部探索外壳或支架造型**。它会自动生成保护蒙版，把 `kind="purchased"` 与 `[locks].parts` 区域涂白，并在生图后把旧模型像素贴回保护区。
> - **注意**：如果你的旧模型为了集中质量配平而把*外壳本身*也标成了 `kind="purchased"`（如早期 L1 登月舱壳体），直接跑带贴回的 `explore` 会把旧方块贴回新概念图！此时应改用 `swb concept gen --ref ...`，或在 `explore` 时显式加 `--no-paste`。

---

## 第三步：分层参数化建模（L1 骨架 → L3 高保真装配）

工作台严格遵守**「一个子装配一个文件、一个零件一个函数」**与**三类零件质量纪律**：

| 零件类型 `kind` | 适用对象 | 质量规则 | 检查要点 |
| :--- | :--- | :--- | :--- |
| `fabricated`（默认） | 自制结构件、外壳、支架、飞轮 | **严禁手填 `mass_kg`**，严格按 `几何体积 × 真实材料密度` 计算 | 必须是单一连通水密实体；材料取自标准库（`AL6061-T6 / AL7075-T6 / TC4 / SUS304 / BRASS-H62 / CFRP-T700 / PEEK / PLA / KAPTON-MLI`） |
| `purchased` | 外购电机、轴承、推进器、标准载荷 | `scale = 1.0`，按规格书填写单件 `mass_kg` | 保持真实外轮廓与安装接口，可纳入 `[locks].parts` 锁定 |
| `standard` | 螺钉、销钉、垫片等标准紧固件 | 可按材料算或填单件质量 | 必须写 `fastens=("partA", "partB")` 以建立连通图并豁免螺纹轻微重叠 |

### 3.1 顶层入口与子装配划分（`examples/pilot_wheel` 真实例）

顶层 `robot.py` 只负责装配调度，保持极简：

```python
from soar_workbench import PartRegistry, RobotConfig
from subsystems.reaction_wheel import assembly as reaction_wheel

def build(reg: PartRegistry, config: RobotConfig | None = None) -> str:
    reg.include(reaction_wheel, title="扁平直驱动量轮", description="SR-100 pilot reaction wheel")
    return "SR-100 flat nested-bearing MN5008 reaction wheel"
```

子装配 `subsystems/reaction_wheel/rotor_assy.py` 负责具体 B-rep 建模与 PBR 材质注册：

```python
import simplecadapi as scad
from soar_workbench import PartRegistry
from .geom import ring

TITLE = "转子组件"

def flywheel_rotor(reg: PartRegistry) -> None:
    rotor_raw = scad.union_rsolid(
        ring(26.0, 31.5, 17.5, z0=7.5),    # 轮毂套筒，配合 6808 轴承外圈
        ring(30.5, 77.0, 3.6, z0=14.2),    # 轻量化辐板
        ring(76.2, 85.5, 29.0, z0=8.5),    # 惯量配重外缘 OD 171 mm
        ring(29.8, 32.6, 26.0, z0=25.0),   # 驱动立柱（避让 MN5008 外转子）
    )
    web_holes = scad.radial_pattern_rsolidlist(
        scad.make_cylinder_rsolid(13.5, 12.0, bottom_face_center=(53.5, 0.0, 10.0)),
        (0.0, 0.0, 0.0), (0.0, 0.0, 1.0), 6, 360.0,
    )
    pillar_win = scad.make_box_rsolid(12.0, 80.0, 16.0, bottom_face_center=(0.0, 0.0, 29.0))
    rotor = scad.cut_rsolid(
        rotor_raw, *web_holes,
        *[scad.rotate_shape(pillar_win, a, (0.0, 0.0, 1.0)) for a in (0.0, 60.0, 120.0)],
    )
    reg.add(
        name="flywheel_rotor", title="黄铜飞轮", material="BRASS-H62",
        solid=rotor, kind="fabricated", process="lathe", roughness="Ra 1.6",
        finish="brass_rotor",
    )
```

多实例紧固件只需将 `list[Solid]` 传给 `solid` 参数，并从 `ctx.interface("rw_mount")` 读取统一孔位，避免坐标散落硬编码：

```python
def m5_mount_bolts(reg: PartRegistry, holes_mm) -> None:
    m5 = [scad.make_cylinder_rsolid(4.2, 4.5, bottom_face_center=(x, y, z + 6.5)) for x, y, z in holes_mm]
    reg.add(
        name="m5_mount_bolts", material="SUS304", solid=m5, kind="standard",
        finish="steel", assembly_unit="ISO4762-M5x16", fastens=("base_housing",),
    )

def build(reg: PartRegistry, ctx) -> None:
    mount = ctx.interface("rw_mount")
    m3_rotor_bolts(reg)
    m5_mount_bolts(reg, mount["holes_mm"])
```

建模完成后打开工作台 3D 视口，左侧结构树列出全部 19 件零件定义与实例，右侧实时汇总整机质量（`2.995 kg / 预算 3.200 kg`）及每个零件的质量占比：

![SR-100 扁平直驱动量轮在 3D 工程视口中的真实界面：左栏结构树、中栏 PBR 实体与包络线、右栏质量占比汇总](/images/ui_workbench_sr100.jpg)

---

## 第四步：单命令工程闭环（`swb go`）与视觉对照打磨

每完成一个子装配，直接执行单命令 `swb go`：

```bash
# 构建 B-rep/STEP/STL/GLB + 执行速算卡 + 跑满全部 0 级确定性检查 + 输出相对上次的变化摘要
./swb go

# 仅构建单个子装配以加速迭代
./swb go --node reaction_wheel/rotor_assy
```

`swb go` 会输出不超过 25 行的紧凑反馈：
- **质量与预算**：整机质量、各子装配占比、与合同预算的差值；
- **精确布尔干涉**：若两零件重叠超过 `interference_tol_mm3`，直接报告重叠体积与**推荐脱离轴向/移动距离**；
- **装配连通防悬空**：从 `base_groups` 出发沿物理接触与 `fastens` 图遍历，任何孤立悬空件都会报错并提示最近邻距离；
- **禁区 / 包络 / 需求判据 / 外购锁**：逐条给出实际值与阈值对比。

### 同视角视觉迭代（至少 2 轮）

在全部工程检查变绿后，运行 `swb concept compare` 将选定的 `concepts/vision.png` 与当前 CAD 模型按相同视角并排拼接，再用 `swb view --sheet` 检查全部 9 个方向是否存在背面穿帮或细节空洞：

```bash
# 概念靶标与当前 CAD 同视角并排对照（输出至 concepts/compare/）
./swb concept compare

# 3×3 九宫格离屏着色印相板（免 Blender / 免 GPU，数秒出图）
./swb view --sheet
```

在 Apollo 11 LM-5 案例中，Agent 通过 2 轮 `swb concept compare` 逐项打磨了**3D 折皱分块 Kapton 金箔与铜箔 MLI、深凹三角形窗框、顶部对接通道过渡环、四组 RCS 羽流挡板、双抛物面三脚馈源与 9 级格栅舷梯**，并同步重平衡内部配重块以锁死 NASA 湿重（`15,123.65 kg`）：

![Apollo 11 LM-5 同视角概念对照：概念靶标 c001 vs 364 件参数化 CAD](/images/apollo_compare.jpg)

![有无 AIGC 概念闭环的三联实测对比：原 L1 简模 (106 件) vs codex-cli-slim (364 件) vs dsh-astra-slim (359 件)](/images/apollo_3way_showdown.jpg)

---

## 第五步：影棚渲染、CAE 校核与制造 / 仿真双导出

当模型外观与 0 级检查全部通过后，执行最终交付链路：

```bash
# 1. GPU Cycles 内置高配影棚渲染（输出主图、三视图与含概念靶标的五宫格审阅板）
./swb render --mode space     # 航天器深空硬光；地面机器人用 --mode ground

# 2. 结构过载 FEM + 运动扫掠 + 热网络（缺参数会如实标为 not_credible，绝不伪造通过）
./swb fem --json

# 3. 导出外协加工制造包（单件 STEP + OCCT 消隐三视图 SVG/1:1 DXF/PDF + 6 向摆正 STL + 树状 BOM）
./swb export shop --json

# 4. 导出完整关节版 + 刚体 LoD 版双模型仿真包，并自动运行 MuJoCo 4.0 动力学等价性自检
./swb export isaac --json

# 5. 检查所有交付证据是否与最新源码一致（未过期）
./swb evidence --json
```

![Apollo 11 LM-5 成品 GPU Cycles 五宫格影棚审阅板](/images/apollo_review_sheet.jpg)

![Apollo 11 LM-5（364 件）在工作台交互式 3D 视口中的实时检查界面：GLB 加速渲染、合同 v2 已批准与 15,123.6 kg 预算进度条](/images/ui_workbench_3d_apollo.jpg)

> **Apollo 11 LM-5 正向重构最终验收结果（`codex-cli-slim`）**：
> - 零件数：`106 → 364 件`，PBR 表面工艺：`7 → 14 种`，端到端总耗时 `22.5 min`；
> - 总湿重：`15,123.65 kg`（相对 NASA 基线偏差 `-0.36 kg`），0 级确定性检查 `10/10` 全绿（0 干涉、0 悬空）；
> - MuJoCo full + rigid LoD 双模型自检 PASS，最大惯量张量偏差仅 `1.08 × 10⁻⁷ kg·m²`。

---

## 第六步：在 Codex 与 DSH 模式下如何驱动 Agent

### 在 Codex（任意目录直启 / `swb-codex`）中（适合端到端高保真构建）

在任意新目录或已有项目目录下直接运行 `codex`（或精简低 Token 启动器 `swb-codex`）——全局安装的 `soar-workbench` 技能会自动生效，且 `swb` 在执行初始化与构建时会自动拉起/复用 3D Web 工作台。输入清晰的分阶段提示词：

```text
请完成当前机器人的 L3 高保真正向设计与交付，严格遵守以下阶段：
1. 概念阶段：阅读 concepts/brief.md 与 robot.toml，执行 `swb concept gen -n 3`，展示候选图并等我挑选（或：我授权你自主审图并用 `swb concept pick <id>` 锁定最佳候选）。
2. 建模阶段：按「一子装配一文件」编写 SimpleCADAPI 参数化代码，杜绝光秃方盒；每改完一个子装配运行 `swb go` 直到全部 0 级检查通过（0 干涉、0 悬空、质量在预算内）。
3. 视觉打磨：至少进行 2 轮 `swb concept compare` 与 `swb view --sheet` 肉眼审图，补齐细节与 PBR finish。
4. 交付阶段：运行 `swb render --mode space`（或 ground）与 `swb export isaac` / `swb export shop`，汇总 `swb evidence` 与检查指标。
```

### 在 `dsh-astra-slim` 中（适合边聊边在 3D 视口把关）

1. 在 `dsh --profile swb` 中选择 **「机械总师 Mech Architect」** 预设；
2. 先让 Agent 跑 `swb_concept(action="gen")` 产出候选图——图片会**直接内联显示在聊天流与顶栏「概念」页**，你在界面点选锁定；
3. 建模过程中每当 Agent 修改 `.py` 源码，Harness 会自动触发 `swb go` 并将 ≤25 行摘要回喂给模型，无需手动催促构建；
4. 你在右侧 3D 视口旋转剖切审图，看到任何不满意的零件直接**右键 → 附到下一条消息**，输入“把这个支架加宽 4 mm 并倒 R2 圆角”，Agent 会立即定位到精确源码行号完成局部修改并自动复检。完整做法见[怎么做设计修改](./design-changes.md)。

![DSH Web 一体化模式实拍：选择「机械总师 Mech Architect」预设，右侧同步挂载 SOAR Workbench 3D 视口](/images/ui_dsh_integrated.jpg)
