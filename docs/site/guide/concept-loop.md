# AIGC 生图循环

> 想看端到端实战案例（从概念图到 364 件高保真 Apollo 11 LM-5 登月舱与 MuJoCo 导出），请直接阅读 **[实战教程一：正向设计全流程](./tutorial-forward-design.md)**。

课题组过去一个月用"生图探路 → 概念建模 → 参数化工程设计"跑通了多型机器人的迭代。生一张图几十秒，建一轮模几十分钟：
先在图上把外观和布局谈拢，再投入建模；建模过程中，选定的概念图一直作为对照物在场。这一页说明工作台里这条循环怎么用。

```text
任务书 ──► swb concept gen ──► 人挑选、批注 ──► 再生成 …… 直到选定（concepts/vision.png）
                                                        │
             ┌──────────────────────────────────────────┘
             ▼
     Astra 搭概念模型 / 细化子系统 ──► swb go --views …（默认带 vision.png 对照）──► 不像就改模型或再生图
             │
             └─ 第 3–6 层要定外形或布局时：swb concept explore --node <子系统>（当前模型做底图，外购件受保护）
```

两条规则：

1. **由系统触发，不靠人催。** `swb go` 的摘要会在需要时附一行建议：还没有概念图；有候选没人挑；某个有外形的子系统处于 L2–L3 却没有该档的候选；
   人刚说过"外形不对、布局乱"。涉及外形和布局的决定，落到模型之前至少要有两套候选（`explore` 少于两张时自动补到两张）。
2. **图是方向，不是尺寸。** 选定的图记成需求台账里的 `suggestion`，不是硬指标；落到参数化模型后照常跑几何检查。外购件不能被生图改变形，
   所以 `explore` 用保护蒙版，并把蒙版区域按底图贴回。

## 三种用法

| 用法 | 什么时候 | 命令 |
|---|---|---|
| 概念探索 | 第 1–2 层：外观、布局、比例还没定 | `swb concept gen -n 4` → 人挑选、批注 → `swb concept gen`（带上批注）→ `swb concept pick <id>` |
| 全程对照 | 每一轮的"观察"一步 | `swb go --views sheet`（首格是 vision.png）或 `swb concept compare`：对照的是整机外观基准壳面加当前模型（壳面作为零件进入构建清单时一起画出；子系统的分配包络属于骨架，不参与造型对照） |
| 中途探索 | 第 3–6 层：外壳、大支架、舱盖过渡、器件排布 | `swb concept explore --node <子系统>` → 挑选 → 写回参数化模型 → `swb concept compare --id <id>` |

档位是 L1 概念与布局骨架 / L2 关键子系统 / L3 机构与工艺 / L4 制造放行。L4（排螺钉、标公差）不再生图，`explore` 会对 L4 的节点给出警告。

## 任务书和批注

- **任务书**写在 `concepts/brief.md`（中文即可）：用途、尺度、自由度、关键外购件、外观方向、出图要求。没有这个文件时，用 `robot.toml` 的名称、
  `description` 和台账里现行的需求原话。
- **补充说明**只对本轮有效：`swb concept gen --prompt "躯干更扁，舵机外露"`。
- **批注**是对某张图的意见：`swb concept note c003 "头小一点，脚板再宽"`。它会进入下一轮同范围的生成（被批注的图作为参考图一起发给生图），
  用过之后记下 `used_in`，不会重复使用。人的批注同时记进需求台账。
- **在某张图的基础上改**：`swb concept gen -n 2 --from c003`。
- 多张候选时每张有一个不同的设计方向（圆润产品感 / 外露结构 / 硬朗棱角 / 简洁纤细），避免四张几乎一样；可用 `--direction` 自己指定。

## 选定

`swb concept pick c003 --reason "比例最好"`：

- 复制为 `concepts/vision.png`；`explore --node X` 的候选复制为 `concepts/nodes/X.png`，不替换整机靶标。
- 人选定时记一条台账 `suggestion`（原话"选定概念图 c003 作为整机概念靶标……"，附件是候选图，带上理由和批注）；agent 选定只记 `note`。
- `swb render` 的审阅板、`swb go --views` 和工作台的对照图都会自动用它。

挑图是人的事。agent 可以生成、可以批注自己的看法，但默认不替人选定。

## 工程中途探索

`swb concept explore --node leg_l`：

1. 用当前构建出一张实际比例的着色图 `concepts/explore/eNNN/base.png`（带 `--node` 时只画这个节点）；
2. 外购件和 `robot.toml [locks].parts` 里的零件做成保护蒙版 `mask.png`（白色 = 不能动）；
3. 底图和蒙版一起发给生图（图生图），生成至少两套候选；
4. 生成后把蒙版区域按底图贴回去，保证外购件在图上不变形（生成的原图另存为 `<id>_raw.png`，`--no-paste` 关闭贴回）。

> **注意**：`explore` 保护蒙版会自动把全部 `kind="purchased"` 零件涂白。若旧模型为了集中配重把*外壳本身*也标成了 `kind="purchased"`（而非独立外购件），直接贴回会把旧简模方块贴回新概念图；这类外形大幅重构场景应改用 `swb concept gen --ref <参考图>`，或在 `explore` 时加 `--no-paste`。

底图另有一张带比例尺的 `base_annotated.png` 给人看。

## 生图提供方

`~/.config/swb/providers.toml`：

```toml
[image]
provider = "codex"        # 默认
parallel = 4              # 同时生成几张

[image.providers.codex]   # Codex CLI 内置 image_gen；需要 ChatGPT 登录的 ~/.codex
codex_home = ""           # 留空时自动剥离继承的 CODEX_HOME（兼容 swb-codex 的独立 CODEX_HOME），回退到 ~/.codex
model = ""
timeout_s = 420

[image.providers.agy]     # AntiGravity CLI（Gemini 的 image-generator 子代理），文生图和图生图都可以
model = ""

[image.providers.openrouter]   # 标准 API：OpenAI 兼容的 chat completions，带 modalities ["image","text"]
type = "api"                   # 内置，不写这一段也能用 --provider openrouter
base_url = "https://openrouter.ai/api/v1"
model = "google/gemini-2.5-flash-image"
api_key_env = "OPENROUTER_API_KEY"   # 密钥只从这个环境变量读取，不写进任何文件

[image.providers.mygen]   # 兜底：任意命令
type = "command"
template = ["mygen", "--prompt-file", "{prompt_file}", "--out", "{out}", "--image", "{base}", "--mask", "{mask}"]
```

`command` 类型的占位符有 `{prompt_file} {out} {base} {mask} {refs} {cwd}`；值为空的占位符连同它前面的 `--flag` 一起去掉。
同样的值也以环境变量 `SWB_IMAGE_PROMPT_FILE`、`SWB_IMAGE_OUT`、`SWB_IMAGE_BASE`、`SWB_IMAGE_MASK`、`SWB_IMAGE_REFS` 给出。

实测结果：

| 方式 | 结果 |
|---|---|
| Codex，ChatGPT 登录（`~/.codex`） | 可用。文生图约 40–60 s/张；`-i` 附底图和蒙版做图生图，构图和比例保持得很好 |
| Codex 经 API key 网关（独立 `CODEX_HOME`，API key 登录） | **不可用**：内置 `image_gen` 只在 ChatGPT 登录下提供，API key 会话里没有这个工具 |
| AntiGravity `agy` | 可用。文生图、图生图都行，约 80–100 s/张 |
| OpenRouter（`api` 类型） | 已实现，未实测。设置这个环境变量后用 `--provider openrouter` 或在 `[image]` 里设 `provider = "openrouter"`。底图、蒙版和参考图以 data URL 随消息发送，回复里取 `choices[0].message.images[0]` |

## 工作台

顶栏的"图库 / 概念"按钮打开视觉工作流页面：上方是「当前视图 → AIGC 想象 → 影棚渲染」控制区（填写提示词、选视角、目标范围与并发张数，一键发起从零生成、当前视图探索或概念↔模型同视角对照）；下方分标签列出影棚渲染、AIGC 概念候选、概念对照、快速视图与参考标注，每张可直接选定、批注或查看原图。
结构树的右键菜单里也有"外形探索（生图）"。这些操作都作为作业排队执行，完成后页面自动刷新。

![工作台「图库与视觉工作流」真实界面截屏（Apollo 11 LM-5 案例，含已选概念靶标与 16 张渲染/候选图）](/images/ui_workbench_gallery_aigc.jpg)
