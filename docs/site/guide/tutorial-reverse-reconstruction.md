# 实战教程二：图片 / 视频逆向重建全流程（以 AM1 作业无人机为例）

::: info 源代码发布计划
源代码计划于 2026 年底在 GitHub 开源，本页命令与仓库内示例（`examples/`、`benchmarks/`）届时可用。
:::

当你手里只有**实拍照片、多视角视频、厂家图纸或混合原厂资产（URDF / Xacro / `.dae` / `.stl` / 多实体 `.step`）**，需要还原出 1:1 物理尺寸、可做多姿态运动学检查、且可直接导出 `.blend` 与 3D 视口的高保真数字孪生模型时，应采用工作台的**混合逆向重建流程**。

本教程以仓库内置标准基准项目 **AM1 四旋翼 + 3-DOF Delta 并联作业无人机**（`benchmarks/am1_drone/README.md` 与 `benchmarks/am1_drone/reference_project/`）为例，完整演示从资产审计到多视角相机标定、实拍轮廓叠图与可编辑交付的 7 个步骤。

```mermaid
flowchart LR
    R1["① swb ingest 尺度审计"] --> R2["② 混合网格与 B-rep"]
    R2 --> R3["③ 登记估读与溯源"]
    R3 --> R4["④ 印相板粗选视角"]
    R4 --> R5["⑤ swb calibrate 标定"]
    R5 --> R6["⑥ 实拍轮廓三联叠图"]
    R6 -->|"偏差/干涉"| R2
    R6 -->|"全绿"| R7["⑦ GLB / blend 交付"]
```

---

## 第一步：原厂资产摄入与「缩放陷阱」审计（`swb ingest`）

逆向重建最致命的隐患不是画得不像，而是**一开始就把全局尺寸搞错**（例如 AM1 历史旧版中，URDF `display.launch` 里带了 `scale:=0.5` 的显示参数，导致整机被错误建成了 1:2 半尺寸 240 mm）。

拿到任何外部资产目录、URDF/Xacro、COLLADA `.dae`、`.stl` 或多实体 `.step` 时，**第一步必须先跑 `swb ingest`**：

```bash
# 审计 URDF/Xacro 目录（自动检测 launch/xacro 中的非 1.0 显示缩放陷阱）
./swb ingest reference_assets/am1_description/ --json

# 审计 COLLADA .dae 并拆分独立连通分量，查看真实毫米包围盒
./swb ingest reference_assets/drone.dae --scale-mm 1000 --json

# 审计多实体外购件 STEP（如 67 实体 Gripper-A.step）
./swb ingest reference_assets/Gripper-A.step --json
```

**如果是纯照片输入（没有任何 CAD/URDF 资产）**：
1. 先找一个**可信物理基准**：规格书参数（如电机型号 MN5008 定子外径）、标尺/硬币/标准紧固件间距，或需求原话给定尺寸；
2. 若完全没有已知尺寸，**必须显式声明假定基准**（例如 `假定电机轴距 210 mm`），后续所有比例换算出来的尺寸都记入 `estimates`。

---

## 第二步：混合建模——真实复用原厂网格 + B-rep 补全

工作台**严禁把现成的原厂 `.dae` / `.stl` / 多实体 `.step` 丢掉，退回手写方块重画**。正确做法是**原厂网格 + SimpleCADAPI 参数化 B-rep 混合装配**：

- **原厂已有的碳板、机臂、电机罩、Delta 连杆、62 实体夹爪**：通过 `soar_workbench.ingest` 读取、按连通分量拆分与刚体变换，经 `reg.add_mesh(..., kind="purchased")` 直接进入装配树；
- **照片中有、但原厂资产缺失或已改装的部件**（如 AM1 实机增高脚架外撑框、顶板机号黄标、四目光学镜片、计算板与线束）：用 `SimpleCADAPI 2.3.0` 参数化 B-rep 精准补建，并通过 `reg.add(...)` 注册。

以下摘自仓库真实代码 `benchmarks/am1_drone/reference_project/subsystems/airframe.py` 与 `camera.py`：

```python
import math
import numpy as np
import simplecadapi as scad
from soar_workbench.ingest import transform_mesh

with reg.assembly("airframe", title="碳纤维机架与脚架"):
    # 1) 真实复用原厂 drone.dae 的连通分量（主碳板、下层板）
    b2 = assets.dae_components(2)
    reg.add_mesh(
        name="main_carbon_plate", material="CFRP-T300",
        mesh=(b2[0]["vertices"], b2[0]["faces"]),
        kind="purchased", finish="matte_carbon", mass_kg=0.052,
        title="机身主碳板", sources=["reference_assets/drone.dae"],
    )

    # 2) 按实拍照片与视频标定，将原厂顶板绕 Z 轴翻转 180° 并抬升至实测 Z = 49.8 mm
    v8, f8 = assets.dae_mesh(8)
    roof_pivot = np.array([-2.94, 0.34, 46.06047], dtype=np.float64)
    v8_rot, f8_rot = transform_mesh(
        v8.astype(np.float64) - roof_pivot, f8,
        rpy=(0.0, 0.0, math.pi), translate=(-2.94, 0.34, top_z),
    )
    reg.add_mesh(
        name="top_carbon_plate", material="CFRP-T300", mesh=(v8_rot, f8_rot),
        kind="purchased", finish="matte_carbon", mass_kg=0.028,
        title="开窗碳纤维顶板",
        # 3) 显式登记估读/标定参数与依据来源，绝不把估计值伪装成已知真值
        estimates=[{
            "name": "顶板上表面Z", "value": round(top_z, 2), "unit": "mm",
            "basis": "4K视频同机位标定", "source": "references/frame_0000.jpg",
        }],
        sources=["reference_assets/drone.dae", "references/photo_02.jpg"],
    )

    # 4) 用 SimpleCADAPI 参数化 B-rep 补全照片中独有的细节零件
    lbl = scad.make_box_rsolid(10.2, 61.0, 0.35, bottom_face_center=(-55.44, 0.34, top_z))
    reg.add(
        name="am1_yellow_label", material="PLA", solid=lbl, kind="purchased",
        mass_kg=0.001, finish="safety_orange", title="机号黄标 AM1",
        sources=["references/photo_05.jpg"],
    )
```

> **第三步提醒（估读溯源）**：凡是从照片估读、按比例换算或因遮挡按工程常识补全的尺寸，一律写入 `reg.add(..., estimates=[...], sources=[...])`。这些字段会自动进入 `build/manifest.json`、3D 视口右侧属性面板与独立审查包，方便人类工程师逐条复核。

![AM1 无人机逆向重建在 3D 工作台中的真实界面：选中「相机白色外壳」即可在右栏直接查看「估计值」溯源表、来源列表与 Python 源码行号](/images/ui_workbench_am1_reverse.jpg)

---

## 第四步：初稿快速粗对齐（`swb go --views sheet --like`）

在还没做精确相机标定、或只有单张斜拍照片时，**不要逐个角度盲试 `az/el`**（浪费轮次与上下文）。用一次 `--sheet` 印相板锁定大致视角：

```bash
# 一次生成 3×3 九宫格印相板（首格放实拍参考图，其余 8 格自动标注 az/el）
./swb go --views sheet --like references/photo_02.jpg

# 从印相板选定最接近的方位角/仰角后，此后只对选定视角生成并排对照图
./swb view --az 30 --el 20 --like references/photo_02.jpg
```

---

## 第五步：纯 NumPy 多视角针孔相机标定与留出帧验证（`swb calibrate`）

对于要求像素级外形对齐的工程重建（如 AM1 的 4K 多视角视频帧 + 7 张实拍图），正交并排图存在透视误差。工作台内置了纯 NumPy 针孔相机 PnP + 焦距联合标定器 `swb calibrate`，并采用 **「标定帧 `fit` + 独立特征点 `test` + 留出验证帧 `holdout`」** 严格防止过拟合。

### 5.1 编写标定规格 `references/calibration_spec.json`

从**实际构建的零件包围盒 / manifest** 提取真实 3D 标志点（绝不硬编码作弊坐标），为每帧实拍图提供 `fit`（机架/脚垫等外框标定点）与 `test`（相机四目镜片、末端电磁铁边缘等未参与求解的检验点）：

```json
{
  "description": "AM1 4K multi-view video camera calibration spec",
  "landmarks_3d": {
    "FR": [102.48, -125.29, 23.7],
    "BR": [-108.35, -125.29, 23.7],
    "BL": [-108.35, 125.98, 23.7],
    "FL": [102.48, 125.98, 23.7],
    "fFR": [125.8, -153.03, -146.94],
    "lens_0": [108.1041, -30.7958, -17.7143],
    "magnet_front_neg_y": [18.9746, -20.2311, -147.0553]
  },
  "cameras": {
    "frame_0000": {
      "image": "references/frame_0000.jpg",
      "image_size": [1440, 810],
      "focal_prior": 1030.0,
      "focal_bounds": [760.0, 1750.0],
      "fit": { "FR": [113, 231], "BR": [318, 84], "BL": [882, 106], "FL": [969, 265], "fFR": [53, 761], "fFL": [1022, 784], "fBL": [908, 422] },
      "test": { "lens_0": [444, 382], "lens_1": [507, 382], "lens_2": [595, 387], "lens_3": [646, 389], "magnet_front_neg_y": [527, 579], "magnet_front_pos_y": [572, 580] }
    },
    "frame_1890": {
      "image": "references/frame_1890.jpg",
      "image_size": [1440, 810],
      "focal_prior": 1030.0,
      "focal_bounds": [760.0, 1750.0],
      "fit": { "FR": [322, 130], "BL": [584, 60], "FL": [872, 75], "fFR": [292, 661], "fBR": [43, 449], "fBL": [611, 345], "fFL": [952, 455] },
      "test": { "lens_0": [577, 221], "lens_1": [623, 212], "lens_2": [681, 201], "lens_3": [710, 194], "magnet_front_neg_y": [490, 476], "magnet_front_pos_y": [525, 467] }
    }
  }
}
```

### 5.2 执行标定并核验留出误差

```bash
./swb calibrate references/calibration_spec.json --out references/cameras.json --json
```

在 AM1 标准基准上，纯 NumPy 标定结果（1440×810 分辨率）：
- 标定帧 `frame_0000` / `frame_1965` 独立测试点平均重投影误差：**`2.49 px`**（目标 ≤ 3.5 px）；
- **留出验证帧 `frame_1890`** 重投影误差：**`6.10 px`**（优于人工 Codex V3 的 `6.46 px`）。

---

## 第六步：同机位透视渲染与实拍轮廓三联叠图（`swb view --camera --overlay`）

拿到 `references/cameras.json` 后，用**完全一致的针孔内参/外参**把三维模型投影到实拍照片上，直接用肉眼逐毫米核验机臂、相机窗口、增高脚架与 Delta 动平台的对齐精度：

```bash
# 输出「实拍原图 | 同机位透视模型 | 绿线模型轮廓叠合原图」三联对比图
./swb view --camera frame_0000 --overlay references/frame_0000.jpg
./swb view --camera frame_1965 --overlay references/frame_1965.jpg
./swb view --camera frame_1890 --overlay references/frame_1890.jpg
```

![AM1 留出验证帧 frame_1890 同机位透视轮廓三联叠图（重投影误差 6.10 px）](/images/am1_frame1890_holdout.jpg)

![AM1 四视角同机位实拍轮廓叠图总览（frame_0000 / 1965 / 1890 / 1350）](/images/am1_multiview_overlay.jpg)

从叠图上一旦发现相机外壳偏前 8 mm、顶板高度差 3.7 mm 或脚架落地高度不足，直接改 `robot.toml` 参数或子装配代码，再跑 `swb go` → `swb view --camera --overlay` 迭代，直至轮廓完全严丝合缝。

---

## 第七步：0 级干涉校验、多姿态闭环与原生 `.blend` / `GLB` 交付

轮廓对齐并不够——重建模型还必须经得起**工程物理检验**与**后续工具链复用**：

```bash
# 1. 0 级确定性检查（确保计算板/托盘、相机/碳板、电磁铁/动平台、脚架/外撑框全部 0 干涉 0 悬空）
./swb go

# 2. 导出交互式 3D 视口装配 GLB（Meshopt 压缩 + 3 级 LOD + 特征边线，通过 glTF-Validator 0 errors）
./swb export glb --json

# 3. 导出原生可编辑 .blend（按装配集合分层、PBR 材质、打包全部实拍图、4 台同机位背景相机与无脚本 Simple 驱动）
./swb export blend \
  --rig blend_rig.py \
  --cameras references/cameras.json \
  --json

# 4. 影棚渲染五宫格审阅板
./swb render --mode ground --json
```

![AM1 三代演进对比：旧版 1:2 半尺寸方块 vs Codex V3 vs 改进后 SOAR Workbench 混合重建](/images/am1_3way_comparison.jpg)

![AM1 作业无人机成品 GPU Cycles 影棚审阅板](/images/am1_review_sheet.jpg)

### AM1 基准实测验收成绩

| 验收项 | 旧版 Workbench+dsh | 改进后 SOAR Workbench |
| :--- | :---: | :---: |
| 物理 1:1 比例（防 `scale=0.5`） | ✗（误建为半尺寸 240 mm） | **✓（自动告警 + 1:1 精校）** |
| 原厂资产真实复用 | ✗（77 个手写方块） | **✓（68 网格 + 60 B-rep + 62 实体夹爪）** |
| 标定帧 / 留出帧 `frame_1890` 重投影误差 | 无 | **`2.49 px` / `6.10 px`** |
| Delta 17 姿态闭环最大铰接误差 | 未测 | **`3.52 × 10⁻⁵ mm`** |
| 0 级确定性检查（干涉 / 连通） | 1:2 错误尺度 | **10/10 全绿（0 干涉 0 悬空）** |
| 原生 `.blend`（`use_scripts=False` 回环） | 0 驱动死网格 | **74 条 Simple 驱动 + 11 打包图 + 4 相机** |
| 全自动端到端构建+校验+标定+导出耗时 | 65 min 才出首版 | **`55.8 s`（基准脚本）/ `18.6 min`（零起点 Agent）** |

---

## 附：在 Codex 与 DSH 模式下发逆向重建任务的提示词范例

无论使用 **`scripts/swb-codex`** 还是 **`dsh --profile swb`（机械总师预设）**，将实拍图与原厂资产放入 `references/` 和 `reference_assets/` 后，均可直接下发如下指令：

```text
请基于 reference_assets/ 中的原厂资产与 references/ 中的实拍照片，完成 1:1 混合三维逆向重建：
1. 先执行 `swb ingest reference_assets/` 审计真实物理尺寸，排查任何 URDF/Xacro 显示缩放陷阱。
2. 用 `soar_workbench.ingest` + `reg.add_mesh(..., kind="purchased")` 真实复用原厂 DAE/STL/STEP 网格，仅用 SimpleCADAPI B-rep 补全原厂缺失或实机改装部件；所有照片估读参数必须登记到 `estimates` 与 `sources`。
3. 先跑 `swb go --views sheet --like references/<主照片>` 粗对齐；若有多视角照片，编写 `references/calibration_spec.json` 并运行 `swb calibrate` 与 `swb view --camera <id> --overlay <photo>` 做同机位轮廓叠图验证（含独立 test 点）。
4. 修复全部干涉与悬空，确保 `swb go` 全部 0 级检查通过，最后导出 `swb export glb`、`swb export blend` 与 `swb render --mode ground`。
```

> 在 **DSH 模式**下，你可以直接把 `swb_view(camera=..., overlay=...)` 生成的三联轮廓叠图内联展示在对话里，并用右侧 3D 视口的**红绿画笔批注**直接圈出轮廓偏差位置，让 Agent 定点微调参数。
