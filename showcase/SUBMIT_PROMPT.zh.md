请帮我把当前这个 SOAR Workbench（swb）项目投稿到官网的作品展示位：https://www.soar-lab.org/soar-workbench/ 。展示位的内容来自仓库 NJU-SOARLAB/soar-workbench 的 showcase/ 目录，投稿方式是提一个 Pull Request。请按下面的步骤做，每一步用真实文件和命令输出说话，不要凭记忆填数字。

## 0. 先确认前提
- 当前目录是一个 swb 项目（有 robot.toml）。运行 `swb go`，确认检查通过并生成了 build/assembly.glb 和 build/manifest.json。检查没过就先停下来告诉我哪一项没过，不要带着失败的检查投稿。
- 确认本机有 git、gh（已登录）、node ≥ 18、python3。

## 1. 准备仓库
- `gh repo fork NJU-SOARLAB/soar-workbench --clone` 到项目目录之外的位置，新建分支 `showcase/<id>`。
- 先读 `showcase/README.md` 和 `showcase/tools/build_index.py`：后者是条目格式的权威定义（字段、体积上限、可选许可）。再看一个现成条目，例如 `showcase/entries/biped25/`。
- 和我确认条目 id（小写字母、数字、连字符，例如 `hexapod-crawler`）以及中英文标题。

## 2. 生成条目文件（都放在 showcase/entries/<id>/）
- **模型**：在仓库根目录执行 `npm install --no-save @gltf-transform/cli@4`，再执行 `node showcase/tools/optimize_glb.mjs <项目>/build/assembly.glb showcase/entries/<id>/model.glb --level 1`。结果必须不超过 8 MB，超了就换 `--level 2`。只想展示某个子装配时加 `--only <装配路径>`。
- **封面**：`cover.jpg`，4:3，宽 1280 像素左右，不超过 600 KB。优先用 `swb render` 生成的主视图，没有 GPU 就用 `swb view` 的离屏视图。
- **提示词**：这是展示位最重要的内容，读者要能照着它复现。从 `requirements.md`、`ledger/requirements.jsonl` 和我们的对话里，把我当时真实给出的需求原话整理成可以直接粘贴给 Coding Agent 的提示词。原话照录，只删掉隐私和内网信息，不要替我润色或补充我没说过的指标。整理完先给我看，我确认后再写入 `prompt.zh.md` 和 `prompt.en.md`（一个是原文，另一个是忠实翻译）。多轮提示就拆成多个文件，按顺序列出。
- **配图（可选）**：概念图、概念图与 CAD 同视角对照、审阅板等 2–4 张，JPEG，单张不超过 600 KB。
- **entry.json**：按校验脚本要求填写。`stats` 最多 6 项，零件数、质量、尺寸一律取自 `build/manifest.json`，耗时取自真实运行记录；`agent` 写清用的是哪个 Agent 工具和模型；`license` 和我确认后填写（默认 CC-BY-4.0）；`author` 写我希望署的名字和链接。

## 3. 隐私检查
提交前在条目目录里检查：不能出现本机路径（/home/…、/Users/…）、内网地址与主机名、密钥或令牌、他人的个人信息；图片里也不能带这些内容（截图的地址栏、路径栏要裁掉）。模型和图片必须是我有权公开的。

## 4. 校验
- 运行 `python3 showcase/tools/build_index.py`，直到没有任何报错；它会重写 `showcase/index.json`，这个文件要一并提交。
- 运行 `python3 -m http.server` 之类的本地服务不是必须的；但请至少确认 `model.glb` 能被校验脚本读出零件数和三角形数。

## 5. 文档页（可选，但推荐）
仿照 `docs/site/showcase/biped25.md` 写 `docs/site/showcase/<id>.md` 和英文版 `docs/site/en/showcase/<id>.md`：这是什么、关键数据、提示词、照着复现的步骤、过程与结果、已知不足。写了的话在 entry.json 里加 `"docs": "showcase/<id>"`。

## 6. 提交 PR
- 只提交 `showcase/entries/<id>/`、`showcase/index.json` 和（如果写了）两个文档页。
- 提交前把 PR 标题（`showcase: <英文标题>`）和正文给我看：正文包含一句话介绍、封面图、关键数据、使用的 Agent 与模型、许可，以及"提示词为真实原话、无隐私信息、校验通过"三项自查。
- 我确认后再 push 并执行 `gh pr create --repo NJU-SOARLAB/soar-workbench`，最后把 PR 链接给我。
