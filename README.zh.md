<p align="center">
  <img src="web/assets/logo.png" width="116" alt="SOAR Workbench 标志">
</p>

<h1 align="center">SOAR Workbench</h1>
<h3 align="center">面向 Coding Agent 的大型机器人与航天器机械设计工作台</h3>

<p align="center">
  <a href="https://www.soar-lab.org/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/institutions-dark.png">
      <img src="assets/institutions.png" width="440" alt="南京大学 · SOARLAB@NJU">
    </picture>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/源码-2026_年底开源-E8562A?style=flat-square" alt="源码 2026 年底开源">
  <a href="https://www.soar-lab.org/soar-workbench/zh/"><img src="https://img.shields.io/badge/官网-soar--workbench-0F2F48?style=flat-square" alt="项目官网"></a>
  <a href="https://www.soar-lab.org/soar-workbench/docs/"><img src="https://img.shields.io/badge/文档-VitePress-1F8EA3?style=flat-square" alt="文档站"></a>
  <a href="https://www.soar-lab.org/soar-workbench/zh/#showcase"><img src="https://img.shields.io/badge/作品展示-浏览器里看三维-1F8EA3?style=flat-square" alt="三维作品展示"></a>
  <img src="https://img.shields.io/badge/CAD-参数化_OCCT_%7C_BREP_%7C_STEP-0F2F48?style=flat-square" alt="参数化 OCCT CAD">
  <img src="https://img.shields.io/badge/Agent-Codex_CLI_%7C_Claude_Code-0F2F48?style=flat-square" alt="Codex CLI 与 Claude Code">
</p>

<p align="center">
  <a href="README.md">English</a> &nbsp;·&nbsp;
  <b>简体中文</b> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/zh/">官网</a> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/docs/">文档</a> &nbsp;·&nbsp;
  <a href="https://www.soar-lab.org/soar-workbench/zh/#showcase">作品展示</a> &nbsp;·&nbsp;
  <a href="#把你的作品放上展示位">投稿</a>
</p>

---

> **即将开源。** 源代码计划于 2026 年底在本仓库发布。[项目官网](https://www.soar-lab.org/soar-workbench/zh/)、
> [文档站](https://www.soar-lab.org/soar-workbench/docs/)和作品展示已经上线，它们就是由本仓库构建的。
> 点 Star 或 Watch，发布时会收到通知。

**SOAR Workbench**（命令 `swb`）由**南京大学智能科学与技术学院 SOARLAB** 研发。它让 Codex CLI、
Claude Code 这类 Coding Agent 在工程师的指点下，把一段文字需求做成可加工、可装配、可仿真的整机。
只写建模代码的 Agent 做出来的东西“看起来对”；工作台补上让它真正对的那部分：落盘的设计树、
每次构建都跑的确定性检查、有限元，以及面向车间和仿真器的导出。

<table>
  <tr>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/showcase/apollo-lm.html"><img src="showcase/entries/apollo-lm/cover.jpg" alt="Apollo 11 登月舱 LM-5"></a></td>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/showcase/biped25.html"><img src="showcase/entries/biped25/cover.jpg" alt="biped25 桌面双足"></a></td>
    <td width="33%"><a href="https://www.soar-lab.org/soar-workbench/docs/showcase/wheel-mount-cae.html"><img src="showcase/entries/wheel-mount-cae/cover.jpg" alt="SR-100 动量轮支架"></a></td>
  </tr>
  <tr>
    <td><b>Apollo 11 登月舱 LM-5 “Eagle”</b><br>1:1 复刻，386 件，15,124 kg。一次 22.5 分钟的 Agent 运行把它从 106 件做到 364 件。</td>
    <td><b>biped25 桌面双足</b><br>26 cm、12 个总线舵机、299 件。一夜之间从概念图推到 L4 制造放行。</td>
    <td><b>SR-100 动量轮支架</b><br>CAD 与有限元闭环：支架一阶基频 20.9 → 128.0 Hz，12g 安全系数 0.59 → 3.36。</td>
  </tr>
</table>

这三个作品在[作品展示](https://www.soar-lab.org/soar-workbench/zh/#showcase)里都能当场转着看，
旁边附有当时交给 Agent 的提示词。

## 能做什么

- **落盘的设计树。** 整机 → 子系统 → 子装配 → 零件，一个子装配一个文件，一个零件一个函数。
  每个节点带骨架坐标系、包络、质量预算，以及从 `L1`（概念布局）到 `L4`（制造放行）的成熟度。
- **三个嵌套循环。** 分钟级的 AIGC 概念图循环，把概念图和同视角的 CAD 渲染并排比对；
  秒到分钟级的子装配 Agent 内循环（改源码、构建、检查、测量）；以及整机的分层集成轮次。
- **每次构建都跑确定性检查。** `swb go` 一条命令完成构建、质量与质心速算和 11 项检查，
  包括实体水密、质量预算、OCCT 精确布尔干涉、装配接触连通、禁区、包络与接口，以及每条需求的验收条件。
  摘要不超过 25 行，只报告与上次构建相比的变化。
- **浏览器里的三维工作台。** 结构树、剖切、爆炸、测距；点选零件得到它的源码位置；
  用画笔圈出区域做批注；版本快照可随时对比和回退。
- **CAE。** 内置粗细双网格静力有限元、运动扫掠与简化真空热网络；更复杂的工况写成项目内的计算卡，
  例如动量轮支架用例里 Agent 自己写的三维四面体有限元（模态、过载、扭转、导热）。
  结果不可信时如实判为 `not_credible`。
- **导出。** 面向车间：单件 STEP、消隐三视图（SVG、1:1 DXF、PDF）、打印摆放 STL、树状 BOM；
  面向仿真：完整关节版与刚体版两套仿真包，经 MuJoCo 自检，可进 Isaac。

## 怎么改设计

改一处设计，不需要把整台机器重新描述一遍。

1. 在三维视口里点中零件，或圈出区域。
2. 工作台把它对应到源码里的一个函数（`swb where <路径>`），Agent 只改这个函数。
3. `swb go` 重新构建并复检。
4. 每一轮都是一个版本快照，可以对比，也可以回退。

完整过程见[设计修改教程](https://www.soar-lab.org/soar-workbench/docs/guide/design-changes.html)。
[动量轮支架用例](https://www.soar-lab.org/soar-workbench/docs/showcase/wheel-mount-cae.html)
展示了同一个循环加上有限元之后的样子，包括被独立盲审 Agent 打回的那一轮（封闭内腔，铣刀进不去），
运行结束时仍未收口的 3 项门禁，以及分析暴露出来的主框架柔度问题。

## 先看一眼命令

源码发布后可用。

```bash
swb go                      # 构建 + 质量速算 + 确定性检查，摘要不超过 25 行
swb view                    # 离屏正交视图，不需要 GPU
swb where <树/路径>          # 节点的源码位置、成熟度与接口
swb fem                     # 静力有限元，带网格收敛判定
swb export shop             # STEP、图纸、STL、BOM
swb export sim --profile all
swb version list            # 版本快照；用 swb version restore <id> 回退
```

## 文档

| | |
| --- | --- |
| [快速上手](https://www.soar-lab.org/soar-workbench/docs/guide/quickstart.html) | `swb` 命令行、浏览器工作台与两种使用方式 |
| [正向设计教程](https://www.soar-lab.org/soar-workbench/docs/guide/tutorial-forward-design.html) | 从需求和概念图出发，由 `L1` 推进到 `L4` |
| [图片逆向重建教程](https://www.soar-lab.org/soar-workbench/docs/guide/tutorial-reverse-reconstruction.html) | 按标定照片重建一架现有无人机 |
| [设计修改教程](https://www.soar-lab.org/soar-workbench/docs/guide/design-changes.html) | 指哪改哪：改一个函数，复检，回退 |
| [CAD-CAE 联合优化](https://www.soar-lab.org/soar-workbench/docs/guide/tutorial-cad-cae-loop.html) | SR-100 动量轮支架全过程 |
| [作品展示](https://www.soar-lab.org/soar-workbench/docs/showcase/) | 模型、关键数据与复现提示词 |

## 把你的作品放上展示位

展示位留有空位。在 Coding Agent 里打开你的 `swb` 项目，把
[`showcase/SUBMIT_PROMPT.zh.md`](showcase/SUBMIT_PROMPT.zh.md)
（[English](showcase/SUBMIT_PROMPT.en.md)）粘贴给它：它会压缩模型、整理提示词与关键数据、跑校验并提 PR。
条目格式与审核标准见[投稿说明](https://www.soar-lab.org/soar-workbench/docs/showcase/contribute.html)。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `web/` | 官网首页：一份模板加一份文案，由 `web/build.py` 生成中英两页 |
| `web/viewer/` | 三维作品查看器（three.js，随仓库放在 `web/vendor/`） |
| `showcase/` | 展示条目、校验脚本与投稿提示词 |
| `docs/site/` | VitePress 文档站，中英双语 |
| `scripts/site/assemble.sh` | 把首页、作品展示和文档组装成一个静态站点 |

本地预览：

```bash
(cd docs/site && npm ci && SITE_BASE=/soar-workbench/ DOCS_BASE=/soar-workbench/docs/ SWB_DOCS_PUBLIC=1 npm run build)
scripts/site/assemble.sh _site/soar-workbench
python3 -m http.server --directory _site      # 打开 http://127.0.0.1:8000/soar-workbench/zh/
```

## SOARLAB 空间开源全栈

<p align="center">
  <img src="assets/space-stack-architecture-zh.png" alt="Agent 驱动的空间机器人全栈架构" width="920">
</p>

| 方向 | 仓库 | 内容 |
| --- | --- | --- |
| 感知 | [NJU-SOARLAB/D2SLAM2.0](https://github.com/NJU-SOARLAB/D2SLAM2.0) | 空中集群协同 SLAM 与动力下降段视觉惯性里程计（ROS 2） |
| 仿真 | [NJU-SOARLAB/SOARSpaceLab](https://github.com/NJU-SOARLAB/SOARSpaceLab) | 空间机器人轨道动力学、双臂操作与 VR 遥操作 |
| 机械设计 | [NJU-SOARLAB/soar-workbench](https://github.com/NJU-SOARLAB/soar-workbench) | 本仓库 |

## 引用

```bibtex
@software{soarworkbench,
  author       = {Xu, Hao and {SOAR Workbench contributors}},
  title        = {{SOAR Workbench}: A Mechanical Design Workbench for Coding Agents},
  organization = {SOARLAB, School of Intelligence Science and Technology, Nanjing University},
  year         = {2026},
  url          = {https://github.com/NJU-SOARLAB/soar-workbench}
}
```

## 许可

源代码的许可将随发布公布。展示条目按各自 `entry.json` 中写明的知识共享许可发布。
站点随附的 three.js 采用 MIT 许可（`web/vendor/three/LICENSE`）。

## 联系

[SOARLAB](https://www.soar-lab.org/)，南京大学智能科学与技术学院。
