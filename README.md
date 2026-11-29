<div align="center">

<h1>SOARWorkBench</h1>

<h3>Agent-Oriented Parametric CAD &amp; Mechanical Design Workbench for Complex Robots</h3>

<p><strong>面向 Agent 的大型机器人参数化机械设计工作台</strong></p>

<p>
  <a href="https://www.soar-lab.org/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/institutions-dark.png">
      <img src="assets/institutions.png" alt="Nanjing University · SOARLAB" width="560">
    </picture>
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Status-Open_Source_Late_2026-E8562A?style=flat-square" alt="Open Source Late 2026">
  <img src="https://img.shields.io/badge/CAD-Parametric_OCCT_%7C_BREP_%7C_STEP-1F8EA3?style=flat-square" alt="Parametric OCCT">
  <img src="https://img.shields.io/badge/Workflow-AIGC_%2B_Agent_Harness_%2B_3D_UI-0F2F48?style=flat-square" alt="Agent Harness">
  <a href="https://www.soar-lab.org/"><img src="https://img.shields.io/badge/Lab-SOARLAB@NJU-0F2F48?style=flat-square" alt="SOARLAB"></a>
</p>

<p>
  <a href="#english">English</a> &nbsp;·&nbsp;
  <a href="#中文">中文简介</a> &nbsp;·&nbsp;
  <a href="#soarlab-space-open-source-stack">SOARLAB Space Open-Source Stack</a> &nbsp;·&nbsp;
  <a href="#citation">Citation</a>
</p>

</div>

<p align="center">
  <img src="assets/soarworkbench-overview.jpg" alt="SOARWorkBench AIGC-to-Parametric-CAD review sheet for a 364-part Apollo 11 LM-5 assembly" width="920">
</p>
<p align="center"><sub>AIGC concept reference → 364-part parametric CAD Cycles GPU studio render &amp; orthographic review sheet built with SOARWorkBench.</sub></p>

> **Coming Soon (Late 2026):** This repository is the official public release home for **SOARWorkBench** (SOAR Robot Workbench). Documentation, benchmark projects, and packaging are currently being prepared for open-source release at the end of 2026. Star or watch this repository to stay updated.

---

<a id="english"></a>

## Overview

**SOARWorkBench** is an agent-oriented mechanical design and parametric CAD workbench developed by **SOARLAB (Flying General Intelligence Lab), School of Intelligence Science and Technology, Nanjing University**.

Centered on a persistent hierarchical **Design Tree**, it couples **AIGC visual exploration**, **single-track parametric CAD modeling**, a deterministic engineering **Harness** (build, measurement, inspection, and actions), and **human-in-the-loop review**—enabling coding agents and engineers to design complex multi-hundred-part robots that are geometrically consistent, manufacturable, and ready for physics simulation.

### Key Capabilities

- **Persistent Design Tree & L1–L4 Stage Gating:** Structures designs as whole robot → subsystems → sub-assemblies → parts (`one sub-assembly per file, one part per function`), tracking multi-level relative coordinate skeletons, envelope and mass budgets, BREP/STEP caches, and maturity gates from concept layout (`L1`) and key subsystems (`L2`) to mechanisms (`L3`) and manufacturing release (`L4`).
- **Three Nested Design Loops:** Combines a minute-scale **AIGC visual concept loop** (with locked off-the-shelf component masks and matched-viewpoint review boards), a second-to-minute **sub-assembly Agent Harness loop** (edit → build → measure → verify), and hierarchical whole-robot integration rounds.
- **Deterministic OCCT Verification (`swb go`) & Engineering Analysis:** Single-command feedback bundling GLB build, mass/CoM summary, and 8 deterministic checks (watertight solids, mass budgets, exact OCCT Boolean interference, assembly contact connectivity, FOV/wrench keep-out zones, envelope/interface datums, requirement checks, and locked COTS protection), alongside static FEM overload checks, kinematic motion sweeps, and simplified thermal networks.
- **Interactive 3D Workbench & Coding-Agent Integration:** Browser 3D viewport with structure tree, sectioning, exploded views, measurement, region annotations, and click-to-source navigation; works seamlessly with terminal coding agents (e.g., Codex CLI / Claude Code) and integrated web workspaces.
- **Manufacturing & Simulation Export:** Exports per-part `.step`, hidden-line orthographic drawings (SVG / 1:1 DXF / PDF), print-oriented `.stl`, hierarchical BOMs, GPU Cycles studio review sheets, and paired full-joint + rigid-body LoD simulation packages.

---

<a id="中文"></a>

## 中文简介

**SOARWorkBench**（SOAR Robot Workbench）是南京大学智能科学与技术学院 **SOARLAB（飞行通用智能课题组）** 研发的**面向 Agent 的大型机器人参数化机械设计工作台**。

工作台以一棵不绑定特定建模库的**自有落盘设计树**为核心，将 **AIGC 视觉定型**、**单轨参数化 CAD 建模**、**确定性工程 Harness（构建、测量、检查与动作）** 以及**人的关键把关**串联在一起，让 Coding Agent 与工程师协同完成数百零件级复杂机器人的正向设计与逆向重建，做到结构准确、接口可装配、制造与仿真双出口可用。

### 核心能力

- **自有设计树与 L1–L4 分层门禁**：按「整机 → 子系统 → 子装配 → 零件」（一子装配一文件、一零件一函数）组织上下文与源码，统一管理多级相对坐标骨架、包络与质量预算、BREP/STEP 几何缓存，并按 `L1` 概念布局、`L2` 关键子系统、`L3` 机构工艺到 `L4` 制造放行逐层推进。
- **三个嵌套设计循环**：分钟级 **AIGC 概念图与同视角对照循环**（含外购锁定件保护蒙版）、秒到分钟级子装配 **Agent 内循环（Harness）**（改码 → 自动构建检查 → 测量修正），以及小时到天级的整机分层集成与检验循环。
- **确定性 OCCT 检查（`swb go`）与工程校核**：单命令返回构建、质量/质心速算卡与 **8 项确定性检查**（实体水密性、质量预算、OCCT 精确布尔干涉、装配接触连通、视场锥/扳手通道禁区、包络与接口基准、需求验收条件、外购锁定件保护），并集成粗细双网格静力 FEM、运动扫掠与简化真空热网络校核。
- **交互式三维视口与 Agent 双通道协作**：Web 3D 工程视口支持结构树联动、剖切、爆炸、测距、点选零件定位源码与区域批注；既支持终端直接搭配 Codex / Claude Code 驱动 `swb` CLI，也支持一体化 Web 工作台协作。
- **制造与仿真双导出**：一键输出单件 `.step`、OCCT 消隐三视图（SVG / 1:1 DXF / PDF）、切片 `.stl`、树状 BOM、GPU Cycles 影棚五宫格审阅板，以及完整关节版 + 刚体 LoD 版仿真包。

> **开源计划**：文档站整理、基准案例与开源打包正在进行中，**预计于 2026 年底在本仓库正式开源**。欢迎 Star / Watch 关注发布动态。

### 全栈闭环架构（SOARLAB Space Open-Source Stack）

<p align="center">
  <img src="assets/space-stack-architecture-zh.png" alt="AI Agent 驱动的空间机器人全栈闭环架构图" width="920">
</p>

---

<a id="soarlab-space-open-source-stack"></a>

## SOARLAB Space Open-Source Stack (Late 2026)

<p align="center">
  <img src="assets/space-stack-architecture-en.png" alt="AI-Agent-Driven Space-Robot Stack Architecture (English)" width="920">
</p>

> Full stack overview page / 开源全景页: [**www.soar-lab.org/space-stack/**](https://www.soar-lab.org/space-stack/) · [**中文版**](https://www.soar-lab.org/zh/space-stack/)

| Pillar | Repository | Focus |
| --- | --- | --- |
| **Perception / 感知** | [**NJU-SOARLAB/D2SLAM2.0**](https://github.com/NJU-SOARLAB/D2SLAM2.0) | Aerial swarm collaborative SLAM & planetary/lunar powered-descent VIO on ROS 2 |
| **Simulation / 仿真** | [**NJU-SOARLAB/SOARSpaceLab**](https://github.com/NJU-SOARLAB/SOARSpaceLab) | Space-robot orbital physics, dual-arm manipulation & VR teleoperation platform |
| **Mechanical Design / 机械设计构建** | [**NJU-SOARLAB/SOARWorkBench**](https://github.com/NJU-SOARLAB/SOARWorkBench) | Agent-oriented parametric CAD & mechanical design workbench for complex robots *(this repo)* |

---

<a id="citation"></a>

## Citation

```bibtex
@software{soarworkbench,
  author       = {Xu, Hao and {SOARWorkBench contributors}},
  title        = {{SOARWorkBench}: Agent-Oriented Parametric CAD and Mechanical Design Workbench for Complex Robots},
  organization = {SOARLAB, School of Intelligence Science and Technology, Nanjing University},
  year         = {2026},
  url          = {https://github.com/NJU-SOARLAB/SOARWorkBench}
}
```

## Contact

- Lab Website: [https://www.soar-lab.org/](https://www.soar-lab.org/)
- Organization: SOARLAB, School of Intelligence Science and Technology, Nanjing University
