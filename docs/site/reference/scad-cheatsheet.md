# SimpleCADAPI 2.3.0 高密度建模速查卡

本页签名均直接核实自 `simplecadapi 2.3.0` 真机环境。默认长度单位为 **毫米 (`mm`)**，右手系 **`+Z` 向上**。

## 1. 标准导入与入口模板

```python
import simplecadapi as scad
from soar_workbench import PartRegistry, RobotConfig, load_step_solid


def build(reg: PartRegistry, config: RobotConfig) -> str:
    base = scad.make_box_rsolid(120.0, 120.0, 6.0, bottom_face_center=(0.0, 0.0, 0.0))
    hole = scad.make_cylinder_rsolid(16.0, 10.0, bottom_face_center=(0.0, 0.0, -2.0))
    base = scad.cut_rsolid(base, hole)
    reg.add("reaction_wheel", "base_plate", "AL6061-T6", base, kind="fabricated", finish="aluminium")
    return "Base plate with center bore"
```

## 2. 基本体素（Primitives）

- `scad.make_box_rsolid(width, height, depth, bottom_face_center=(0, 0, 0))`
  底面中心位于 `bottom_face_center`，沿 `X` 跨 `[-w/2, +w/2]`，沿 `Y` 跨 `[-h/2, +h/2]`，沿 `+Z` 生长 `depth`。
- `scad.make_cylinder_rsolid(radius, height, bottom_face_center=(0, 0, 0), axis=(0, 0, 1))`
- `scad.make_cone_rsolid(bottom_radius, height, top_radius=0.0, bottom_face_center=(0, 0, 0), axis=(0, 0, 1))`
  **注意参数顺序**：第 2 个位置参数是 `height`，第 3 个才是 `top_radius`！
- `scad.make_sphere_rsolid(radius, center=(0, 0, 0))`

## 3. 二维草图线框、截面与扫掠成形

- `scad.make_circle_rwire(center, radius, normal=(0, 0, 1))`（注意：`center` 在前，`radius` 在后）
- `scad.make_circle_rface(center, radius, normal=(0, 0, 1))`
- `scad.make_rectangle_rwire(width, height, center=(0, 0, 0), normal=(0, 0, 1))`
- `scad.make_polyline_rwire([(x0, y0, z0), (x1, y1, z1), ...], closed=True)`（回转体母线首选！）
- `scad.make_segment_redge(start, end)` / `scad.make_three_point_arc_redge(start, middle, end)`
- `scad.make_interpolated_spline_redge(points=[(x0, y0, z0), ...], periodic=False)`
- `scad.make_wire_from_edges_rwire([edge1, edge2, ...])`
- `scad.make_face_from_wire_rface(wire, normal=(0, 0, 1))`
- `scad.make_face_from_wires_rface(outer_wire, [inner_wire1, ...], normal=(0, 0, 1))`
- `scad.extrude_rsolid(profile, direction=(0, 0, 1), distance=10.0)`
- `scad.revolve_rsolid(profile, axis=(0, 0, 1), angle=360, origin=(0, 0, 0))`
- `scad.loft_rsolid([wire1, wire2, ...], ruled=False)`
- `scad.sweep_rsolid(profile, path, is_frenet=False)`

## 4. 空间变换与阵列（返回新实体，不原地修改）

- `scad.translate_shape(shape, (dx, dy, dz))`
- `scad.rotate_shape(shape, angle_deg, axis=(0, 0, 1), origin=(0, 0, 0))`（角度制！）
- `scad.mirror_shape(shape, plane_origin=(0, 0, 0), plane_normal=(1, 0, 0))`
- `scad.linear_pattern_rsolidlist(shape, direction=(1, 0, 0), count=4, spacing=25.0)`
- `scad.radial_pattern_rsolidlist(shape, center=(0, 0, 0), axis=(0, 0, 1), count=6, total_rotation_angle=360.0)`

## 5. 布尔运算、倒角与外部 STEP 导入

- 并集：`scad.union_rsolid(solid_a, solid_b, ...)`
- 差集（挖孔/减重槽）：`scad.cut_rsolid(base_solid, tool_1, tool_2, ...)`（切裂成多块时用 `scad.cut_rsolid_list`）
- 交集：`scad.intersect_rsolid(solid_a, solid_b)`
- 圆角/倒角：`scad.fillet_rsolid(solid, solid.edges, radius)` / `scad.chamfer_rsolid(solid, edges, distance)`
  建议圆角半径小于最小壁厚的 `0.4` 倍；复杂阵列孔前先对主轮廓倒圆角更稳健。
- 抽壳：`scad.shell_rsolid(solid, faces_to_remove, thickness)`
- 外购件原始 STEP：`load_step_solid("reference_assets/mn5008.step")`

## 6. 内置工程材料与视觉表面涂装代号

- **工程材料（`material`）**：`AL6061-T6`、`AL7075-T6`、`TC4`、`SUS304`、`BRASS-H62`、`CFRP-T700`、`PEEK`、`PLA`、`KAPTON-MLI`
- **PBR 涂装（`finish`）**：`aluminium`、`anodized_dark`、`titanium`、`steel`、`brass_rotor`、`copper_winding`、`matte_carbon`、`porcelain_white`、`white_paint`、`gold_mli`、`solar_cell`、`safety_orange`、`smoke_glass`、`coated_lens`、`cyan_glow`
