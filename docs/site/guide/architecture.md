# 系统架构与目录规范

## 1. 总体定位与核心框架

SOAR Workbench（命令行 `swb`）是**一套面向 agent 的大型机械（机器人）设计工具**。它以一棵分层细化的**自有落盘设计树**为核心；用 **AIGC 生图和参数化建模之间的迭代**来定方向；用 **Harness（反馈、测量、动作）**让 agent 的每一步又准又省；底层采用**可替换的参数化建模后端（Build123D / SimpleCADAPI）**；**人在关键处指点和把关**（完整设计见仓库 `docs/HARNESS_DESIGN.md`）。

系统围绕**「一棵设计树、三个嵌套循环、可替换后端软件栈」**运转：

![SOAR Workbench 系统流程总览：自有落盘设计树、AIGC 视觉定型循环、子装配 Agent 内循环与 L1–L4 分层整机闭环](/images/swb_system_pipeline_overview.png)

1. **自有落盘设计树（整机 → 子系统 → 子装配 → 零件，已定）**：设计树不建在任何建模库的对象上，每个节点承载多级骨架契约（父子相对位姿、分配包络、结构化安装接口、质量预算）、当前细化成熟度（`L1`–`L4`）、对应的源码文件与函数位置、节点级 BREP 几何缓存以及检查通过状态。在 `L1` 层将**整机外观基准壳面**（供与 AIGC 概念图对照造型，不参与越界布尔检查）与**各子系统的分配包络**（简单几何，作骨架约束与邻近子装配的包络代理）分离；agent 一次只在一个子装配工作单元内作业（遵循「一个子装配一个文件，一个零件一个函数」）。
2. **三个嵌套循环**：
   - **AIGC 生图迭代循环（分钟级，可配置生图提供方：外部程序如 `codex-cli` 或接 OpenRouter 的标准 API）**：生候选图 → 人挑选与批注 → 落回参数化模型 → 同视角渲染与概念图对照（`L2`–`L3` 局部改外形时叠加外购件锁定蒙版），低成本谈拢方向；
   - **agent 内循环 / Harness（秒到分钟）**：在单个子装配内编写建模代码（现阶段控制变量统一用 GPT-6.2 Astra，配置层保留切换开关）→ 自动构建检查与修正提示 → 按需空间测量 → 确定性装机动作（多子装配可并行）；
   - **分层轮次循环（小时到天）**：按课题组的机器人机械设计方法推进四档成熟度（**`L1` 概念与布局骨架 → `L2` 关键子系统 → `L3` 机构与工艺 → `L4` 制造放行**），每轮末尾完成整机集成、同视角观察与整机检验（仿真验证只留接口，当前不做闭环）。
3. **软件分层与可替换建模后端（已定）**：
   - **过程层（本项目主体，不替换）**：设计树、多级骨架、成熟度、缓存、反馈/测量/动作、`dsh` 集成、三栏界面与 Token 统计；
   - **检查与测量底座（不替换）**：自有基于 OpenCASCADE（`OCP`）的确定性检查 + 独立调用的 `simplecadapi.inspect.brep`（只读 STEP 检查器）；
   - **机器人知识层（不替换，随具体任务逐步增加）**：素材库以「STEP + 接口元数据」跨后端存储标准件与外购件，提供配套孔刀体与配对函数；
   - **几何层 / 建模后端（可替换：Build123D 或 SimpleCADAPI）**：保持「单轨参数化建模」原意（**不再分先写 Blender 网格再推倒重写 CAD 两套脱节几何**），两边在内存以 OCP `TopoDS_Shape`（Build123D `.wrapped` 零拷贝 / SimpleCADAPI `to_ocp` 毫秒级转换）、在文件以 BREP（缓存）和 STEP（素材与交付）衔接。*(注：当前代码已接通 SimpleCADAPI 后端；Build123D 后端正在接入中，新项目默认后端待动量轮对照后确认。)*

```mermaid
flowchart LR
  A["用户原话 + 设计约束\nledger/ + contract.lock.json"] --> B["AIGC 视觉靶标与对照循环\nvision.png + 外购件锁定蒙版"]
  B --> C["自有设计树与多级骨架\n外观基准壳面 + 父子相对坐标包络"]
  C --> D["单轨参数化源码（一子装配一文件）\n可替换后端：Build123D / SimpleCADAPI"]
  D --> E["OCP 形体 / BREP·STEP 接缝\n子装配内循环（Harness 反馈/测量/动作）"]
  E --> F["8 项 OCP 确定性检查 + inspect.brep\nswb check / swb calc"]
  E --> G["同视角对照与 Cycles 影棚\nswb view --like / swb render"]
  G -->|"视觉偏差反馈"| B
  F --> H["dsh 伴随视口 / 独立三栏网页\n点选定位源码 + 制造/仿真双导出"]
  G --> H
```

## 2. 机器人项目标准目录

每个机型是一个独立的项目目录（可放在任意位置，例如 `robots/<robot_id>/`），标准结构如下：

```text
robots/sr100/
├── robot.toml                  # 阶段、预算、子系统包络与接口、锁定件与禁区（以 contract.lock.json 批准值为准）
├── contract.lock.json          # 已批准的设计约束（人批准；agent 不得直接改）
├── locks.baseline.json         # 锁定件几何签名与 reference_assets 哈希基线（人 baseline）
├── ledger/requirements.jsonl   # 需求与原话事件记录（只追加）
├── requirements.md             # 事件记录的自动生成视图（勿手改）
├── vision.png                  # 当前选定的 AIGC 概念靶标图（swb render 自动拼入对照板）
├── studio.toml                 # 影棚镜头角度、焦距或太空/地面模式轻量覆盖（可选）
├── reference_assets/           # 经核实的外购件原始 STEP（严禁缩放）
├── calc/                       # 确定性工程速算卡脚本（compute(manifest, config)）
│   └── attitude_wheel.py
├── subsystems/                 # 各子系统独立目录（按子装配拆文件、按零件拆函数）
│   └── reaction_wheel/
│       └── assembly.py         # 子装配建模源码（交出 OCP 形体登记入树）
├── robot.py                    # 整机总装入口（组合各子系统）
└── build/                      # 自动构建产物（Git 忽略）
    ├── model.step              # 带颜色与实例命名的整机 STEP
    ├── manifest.json           # build_id/source_hash、扁平实例 parts、结构树 tree、质量惯量、源码行号溯源
    ├── brep/*.brep             # 每个实例/节点的精确 B-rep（检查/CAE/出图按文件加载）
    ├── checks.json             # 8 项确定性检查报告（含 build_id 与包围盒近似修正提示）
    ├── tree_status.json        # 节点 → ok|warn|fail
    ├── calcs.json              # 工程速算卡结果
    ├── parts/*.stl             # 命中磁盘网格缓存的分件三角网格
    └── review_sheet.jpg        # 「AIGC 概念图 | CAD 同视角主图 | 正交三视图」五宫格审阅板
```

## 3. 三类零件质量与比例硬约束

登记接口在录入每个实体时强制区分三类工程属性，**严禁隐式使用 `1000 kg/m³` 默认密度**：

1. **外购成品件（`kind="purchased"`）**：如电机、舵机、相机、轴承、航插。**整机设计里外购件只需准确的外形包络与安装接口，不刻画内部绕组等细节**；`scale` 必须严格等于 `1.0`（非 `1.0` 立即报错），且必须显式填写厂家手册单件质量 `mass_kg` 或实测单件质量 `measured_mass_kg`。
2. **标准紧固件（`kind="standard"`）**：如内六角螺钉、螺母、垫圈、定位销。必须指定真实材料牌号（如 `SUS304`、`TC4`），装配体中一律采用无螺旋牙面的简化螺钉几何，通过 `assembly_unit` 按标准代号归并 BOM 计数，并通过 `fastens=("part_a", "part_b")` 声明被连接件。
3. **自制加工件（`kind="fabricated"`）**：如 CNC 铝合金承力座、黄铜飞轮缘、碳纤板、3D 打印结构件。必须填写 `ENGINEERING_MATERIALS` 中已核实的材料牌号，由 OpenCASCADE 精确体积乘以真实密度算出质量与质心惯量张量（单件由互不接触多块组成、零体积或切裂时在构建期直接报错拦截）：

$$
\mathbf{I}_0 = \sum_k \left( \mathbf{I}_{\mathrm{com},k} + m_k \left[ (\mathbf{r}_k \cdot \mathbf{r}_k)\mathbf{E} - \mathbf{r}_k \otimes \mathbf{r}_k \right] \right)
$$

## 4. 四档分层（`L1`–`L4`）与现有 `swb stage` 映射

总体架构已正式定名四档分层为 **`L1 概念与布局骨架` / `L2 关键子系统` / `L3 机构与工艺` / `L4 制造放行`**（命令仍为 `swb stage`）。当前代码库已实现的 `Stage 0`–`Stage 4` 与正式四档的对应关系如下（代码正迁移至 `L1`–`L4`）：

| 正式四档（已定） | 当前代码 `swb stage` | 当前系统校核内容 |
| --- | --- | --- |
| **`L1` 概念与布局骨架** | `Stage 0`（需求部分）+ `Stage 1` | 登记需求硬指标并批准初始约束；划定子系统分配包络盒 `[subsystems.<id>.envelope]`、质量配额与接口基准（未细化模块可用占位块配平质心）。 |
| **`L2` 关键子系统** | `Stage 0`（锁外购件）+ `Stage 2` | 1:1 锁死外购件并建立 `locks baseline`；建立主承力结构与主装配，`topdown_envelopes` 自动求交验证零越界超出分配包络且不偏离接口基准。 |
| **`L3` 机构与工艺** | `Stage 3`（运动/通道部分） | 校验运动链扫掠、扳手通道与视场/羽流禁区、`calc/` 工程速算卡。 |
| **`L4` 制造放行** | `Stage 3`（紧固闭环）+ `Stage 4` | 完成紧固件连接对与全部 8 项检查；`swb export shop` 输出局部原点 `.step`、OCCT `HLRBRep` 消隐三视图及 6 向自动摆正切片 `.stl`。 |

## 5. 八项确定性检查（`swb check` / `swb go`）

每次 `swb build` 或 `swb go` 自动串联速算卡与以下 8 项基于 OCP 的检查（不随建模后端替换）；全部按**已批准约束**判定，每条问题带 `node_path` 与近似脱离修正量：

| 检查项 | 算法原理 | 拦截的典型工程缺陷 |
| --- | --- | --- |
| `brep_validity` | `BRepCheck_Analyzer` + 正体积校验 | 布尔切割退化、破面、零体积空壳 |
| `mass_budget` | 精确质量对比已批准 `[budgets].mass_kg` | 超重、漏算配重 |
| `interference` | AABB 粗筛 + `BRepAlgoAPI_Common` 精确交集体积 | 零件穿模、轴承座与转子干涉 |
| `connectivity` | `BRepExtrema_DistShapeShape` 接触距离 + 紧固件图 BFS | 空中悬空件 |
| `keepouts` | 圆锥/圆柱/盒禁区实体求交 | 挡视场、羽流打外壳、扳手插不进 |
| `topdown_envelopes` | `BRepAlgoAPI_Cut(part, envelope)` + 接口距离 + 子系统质量配额 | 越界、超配额、偏离安装基准 |
| `requirements_acceptance` | 逐条求值有效人类约束的量化验收条件 | 需求数值约束无人核对 |
| `locked_parts` | `locks.baseline.json` 对比外购件签名/质量与参考资产哈希 | 外购件被缩放/改形/改质量、参考资产被改 |

约束批准、结果与构建版本绑定及当前装配树接口细则见[原话记录、设计约束、验收条件与结构树](./constraints-and-tree.md)；`dsh` 钩子与扩展点对照见 [dsh 插件与多 Agent 协作](../reference/dsh-plugin.md)。
