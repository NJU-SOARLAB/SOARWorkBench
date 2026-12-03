# 投稿你的作品

展示区收录用 SOAR Workbench 做出来、别人照着提示词能做出相近结果的项目。投稿就是向 GitHub 仓库 `NJU-SOARLAB/soar-workbench` 提一个 PR，在 `showcase/entries/` 下加一个条目目录。首页和本文档站读的是同一份数据，合入后两处同时出现。

::: info
源代码计划于 2026 年底在 GitHub 开源，下列命令届时可用。
:::

## 步骤

1. **在自己的 `swb` 项目里跑通。** `swb go` 的确定性检查全部通过，关键尺寸与质量落在你在提示词里给的范围内。保留当时交给 Agent 的提示词原文。
2. **压缩模型。** 工作台导出的 `build/assembly.glb` 带多级网格，直接上传太大。用仓库里的脚本只保留一级实体网格和特征边：

   ```bash
   npm install --no-save @gltf-transform/cli@4
   node showcase/tools/optimize_glb.mjs build/assembly.glb model.glb --level 1
   ```

   大型整机可以用 `--level 2` 再降一级，或用 `--only 路径,路径` 只保留某几个子装配。脚本保留零件名和装配路径，查看器靠它们显示零件名提示。
3. **建条目目录** `showcase/entries/<id>/`，`<id>` 用小写字母、数字和连字符。目录里放 `entry.json`、模型、封面、提示词和过程图，格式见下文。目录里每个文件都要被 `entry.json` 引用，多余文件会被校验器拒绝。
4. **校验。** 在仓库根目录运行：

   ```bash
   python3 showcase/tools/build_index.py
   ```

   它检查字段、文件大小与引用关系，并重新生成 `showcase/index.json`。没有报错再提交。
5. **提 PR。** 把条目目录和更新后的 `showcase/index.json` 一起提交，PR 描述里写一句这是什么、用的 Agent 和模型。

## 条目字段

`entry.json` 的权威定义是校验器 `showcase/tools/build_index.py`。各字段含义：

| 字段 | 要求 |
| --- | --- |
| `id` | 与目录名相同 |
| `title`、`summary` | 中英双语对象 `{"zh": …, "en": …}`；摘要中文不超过 70 字、英文不超过 40 词 |
| `tags` | 小写英文标签，如 `spacecraft`、`legged-robot`、`cae` |
| `author` | `name` 必填，`url` 可选 |
| `date` | `YYYY-MM-DD` |
| `license` | `CC-BY-4.0`、`CC-BY-SA-4.0` 或 `CC0-1.0` 之一 |
| `cover` | 封面图文件名 |
| `models` | 至少一个 `{id, label, file}`；多个模型（如优化前后）在查看器里可切换 |
| `viewer` | 可选，初始视角 `azimuth`、`elevation`（度） |
| `stats` | 最多 6 项 `{label, value}`，挑读者一眼能懂的：零件数、质量、尺寸、自由度、耗时、关键 CAE 指标 |
| `agent` | 可选，`harness`、`model`、`wall_time` |
| `prompts` | 至少一个 `{label, file: {zh, en}}`；多轮提示按顺序列出 |
| `gallery` | 可选，`{file, caption}` 过程图 |
| `docs` | 可选，文档站里对应展示页的路径 |

提示词文件（`prompt*.md`）只放提示词正文：保留原话，只删去私人信息，在开头用一句话交代"用 SOAR Workbench 在当前目录新建项目并做到哪一档"，多段原话之间加小标题。中文、英文各一份，英文是忠实翻译。可参考本站三个作品的条目。

## 体积与许可

- 每个模型文件不超过 8 MB，必须是 glTF 2.0 二进制（`.glb`）。
- 封面和过程图每张不超过 600 KB，建议 JPEG、长边不超过 1600 px。
- 每个提示词文件不超过 64 KB。
- 条目内容按你在 `license` 里选的知识共享许可发布。只投你有权公开的内容。

## 审核标准

- **提示词真实、可复现**：是当时实际交给 Agent 的内容，维护者照着做能得到相近的结构和关键数字。
- **没有隐私和内网信息**：不含内网地址、本机路径、密钥、个人联系方式，也不引用读者拿不到的私有文件。校验器会拦下一部分（本机路径、内网 IP、类似令牌的字符串），其余靠人工检查。
- **模型能在查看器里打开**：本地预览文档站，确认展示页里的模型能加载、能旋转、零件名提示正常。
- 未完成或未验证的部分在展示页里如实写出。

## 交给 Agent 的投稿提示词

不想手工整理时，在项目目录里把下面这段交给你的 Coding Agent，由它完成压缩、建条目和校验，你检查后再提 PR。

<<< @/../../showcase/SUBMIT_PROMPT.zh.md{md}
