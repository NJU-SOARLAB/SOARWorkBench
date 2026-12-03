# Three.js WebGPURenderer 迁移评估（仅评估不实施）

> 结论先行：**当前阶段不建议立即迁移到 `WebGPURenderer`**。经视口渲染管线改造后，基于 **WebGL2 + 装配级 GLB (`EXT_meshopt_compression`) + 3 级 LOD + `BatchedMesh` + 视锥剔除 + 交互自动降级** 的现有管线在 5,980 零件 / 825 万三角形压测场景上已达到 **首屏可交互 41 ms、全细节 1.88 s、交互 60.6 FPS（25 Draw Call）、静止阴影+GTAO 59.0 FPS（41 Draw Call）**（NVIDIA RTX5880-Ada-24Q，ANGLE Vulkan），远超 30 FPS / 5 s 目标，且在独立网页与 `dsh` 内嵌环境下具备 100% 兼容性。建议将 **5 万零件以上单装配件 / 需 GPU 遮挡剔除 / 需实时光追或节点材质编辑器** 作为启动 WebGPU 迁移的触发阈值。

---

## 1. 现有 WebGL2 管线实测位置（RTX5880-Ada-24Q）

| 指标（`biped25_stress20`，5,980 零件 / 8.25M 三角形） | 早期 STL 基线 | GLB + BatchedMesh + LOD | 验收目标 |
| --- | ---: | ---: | ---: |
| 首屏可交互 / 全细节加载 | 86.9 s | **0.04 s / 1.88 s** | ≤ 5.0 s |
| 交互轨迹 FPS | 13.5 FPS | **60.6 FPS** | ≥ 30 FPS |
| 静止全特效 FPS（PMREM + 软阴影 + GTAO） | — | **59.0 FPS** | — |
| 交互态 Draw Call / 几何体对象 | 11,962 / 11,962 | **25 / 27** | — |

当前主要剩余成本已不在 WebGL2 提交本身，而在 **GTAO 多 Pass 光栅开销** 与 **CPU 端 `Raycaster` 对超大 `BatchedMesh` 精确拾取**。

---

## 2. 迁移到 `WebGPURenderer` 的成本

| 维度 | 改造工作量与风险 |
| --- | --- |
| **Three.js 版本与打包体积** | 现有 vendored Three.js r170 的 `WebGPURenderer` 仍处于快速演进期，稳定支持需升级至 r174+ 并引入 `three.webgpu.js` + `three.tsl.js`（打包体积预计增加 ~450–650 KB，且与 `dsh` 插件 `lib/client.js` 构建链路需重新验证）。 |
| **着色器与后处理重写（TSL）** | `EffectComposer` + `GTAOPass` + `OutputPass` 无法直接复用，必须迁移到 `THREE.PostProcessing` + **TSL（Three Shading Language）** `ao()` / `denoise()` 节点图；线框、隐藏线、剖切与自定义 CAE 叠加着色需同步适配 `MeshStandardNodeMaterial`。 |
| **浏览器与内嵌环境兼容性** | 工作台需同时服务内网中的 macOS Safari、Linux Chrome/Firefox、Windows Edge 及 `dsh` 嵌入式 WebView；Linux Chrome（尤其是 Vulkan/Wayland 组合与无头回归环境）和旧版 Safari 的 WebGPU 可用性仍存在驱动黑名单差异，意味着**必须同时维护 WebGPU 与 WebGL2 双后端与双套测试矩阵**。 |
| **工程估算** | 首次迁移 + 双后端回退 + 回归验收预计 **2 ～ 3 人周**，且持续带来约 20–30% 的渲染层维护成本。 |

---

## 3. 迁移到 `WebGPURenderer` 的收益

1. **Compute Shader GPU 驱动剔除（Hi-Z 遮挡剔除 + 视锥剔除）**：无需 CPU 逐子装配/逐实例遍历，5 万 ～ 50 万级零件装配体可在 GPU 端用 Compute Shader 生成 `drawIndexedIndirect` 缓冲，显著降低高遮挡密闭机舱/卫星内部结构的无效光栅化。
2. **原生 Indirect Multi-Draw 与 StorageBuffer 实例化**：摆脱 WebGL2 对 `WEBGL_multi_draw` 扩展和 `DataTexture` 矩阵上传的变通，单次提交吞吐与每实例属性扩展（如应力云图、装配爆炸偏移、高亮掩码）更干净。
3. **Compute GTAO / 接触阴影与异步管线编译**：屏幕空间 AO 与降噪改走 Compute Shader 可减少全屏后处理带宽占用（预计在 4K 高分屏下比 WebGL2 片段着色 GTAO 快 1.8×–2.5×），并减少切换材质/剖切时的主线程着色器编译卡顿。
4. **面向未来的 Three.js 路线对齐**：Three.js 团队将新特性（TSL 材质节点、实时间接光、原生计算着色器）集中投入 `WebGPURenderer`，长期看有助于统一 CAD 材质与轻量级实时影棚渲染。

---

## 4. 决策建议与演进路线

- **短期（当前 → 2 万零件级整机）**：**保持 WebGL2 管线**。`BatchedMesh` + 3 级 LOD + 预烘焙特征边 + 交互自动降级已具备充足性能余量，无需承担双后端维护税。
- **中期前置准备（低成本）**：保持视口渲染层（`threeScene.ts` / `glbLoader.ts`）与 UI/业务层（`Viewport3D.tsx`）解耦；避免新增手写 GLSL `ShaderMaterial`，为未来切换 TSL 留干净边界。
- **触发迁移条件（满足任一项即立项）**：
  1. 真实航天器/人形机器人整机装配突破 **3 ～ 5 万零件**，WebGL2 下 CPU 剔除或静态 GTAO 帧率跌破 30 FPS；
  2. 需要在视口内实时渲染 **大规模密闭舱体遮挡剔除（Hi-Z）** 或 **GPU 端实时点云/CAE 体素网格计算**；
  3. 目标终端（含 Linux/macOS Chrome、Safari 与 `dsh` 容器）WebGPU 稳定覆盖率 ≥ 95%，允许停止维护 WebGL2 复杂后处理分支。
