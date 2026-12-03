---
layout: home

hero:
  name: SOAR Workbench
  text: 面向 Agent 的机械全流程自动化设计工作台
  tagline: 人提需求、在三维视口里指出问题，Agent 改参数化源码并跑确定性检查；从 AIGC 概念图到制造包与仿真模型，同一棵设计树一路到底。源代码计划于 2026 年底开源。
  actions:
    - theme: brand
      text: 快速上手
      link: /guide/quickstart
    - theme: alt
      text: 作品展示
      link: /showcase/
    - theme: alt
      text: 设计修改教程
      link: /guide/design-changes
    - theme: alt
      text: CAD-CAE 案例
      link: /guide/tutorial-cad-cae-loop
    - theme: alt
      text: GitHub
      link: https://github.com/NJU-SOARLAB/soar-workbench

features:
  - title: AIGC 生图迭代循环与影棚对照
    details: 先在图上低成本敲定构型与布局，锁定外购件蒙版防变形，建模全程以同视角离屏着色（swb view --like）及 Blender Cycles 五宫格审阅板（swb render）持续对齐视觉靶标。
  - title: 自有分层设计树与可替换建模后端
    details: 以不绑定任何建模库对象的自有设计树为核心（L1–L4 四档推进、多级父子相对坐标骨架），保持单轨参数化建模，支持 Build123D / SimpleCADAPI 可替换后端并以 OCP 形体与 STEP/BREP 衔接。
  - title: 人机交互：指哪改哪
    details: 在三维视口里点选零件、剖切、测距、用红绿笔圈出要改和要保护的区域，零件路径与源码行号随意见一起交给 Agent；硬指标进需求台账，放宽约束须人批准。
  - title: 确定性检查与制造/仿真双导出
    details: 基于 OCP 的 0 级确定性检查（干涉、连通、禁区、预算、需求判据、锁定件等）不随建模后端替换；一键导出外协制造包（STEP/消隐三视图/STL/BOM）与完整关节版、刚体版双版本仿真包。
---
