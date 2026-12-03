# `swb serve` HTTP API 参考

> 实现：`soar_workbench/server.py`（路由）、`soar_workbench/jobs.py`（作业与 `swb` 子进程调用）、
> `soar_workbench/projects.py`（项目注册表）。本页与实现保持一致；改路由须同步改本页。

服务端是**多项目**的：它不绑死某个目录，维护一个项目注册表（见[项目管理](../guide/projects.md)），
并且**从不在进程内构建**——构建、检查、导出等计算全部以子进程 `swb -C <dir> <cmd> --json` 作为"作业"执行，
所以改了源码后再构建一定读到新源码。其余数据直接读取核心/引擎写出的文件，或调用只读 CLI（带缓存）。

## 1. 启动与鉴权

```bash
swb ui                                                      # 推荐：幂等复用已有实例，无则在回环（或本机 Tailscale 地址）后台自动启动并打印 URL
swb serve [--host auto|127.0.0.1] [--port 8785] [--ensure] [--rotate-token]  # 不需要 -C；带 -C 则打开并激活该项目
```

启动时在 stdout 打印一行 JSON：

```json
{"ok": true, "listening": "http://127.0.0.1:8785", "url": "http://127.0.0.1:8785/?token=…",
 "token_file": "~/.config/swb/serve_token",
 "docs_url": "http://127.0.0.1:8785/docs/", "active_project": "sr100"}
```

- **绑定地址**只允许回环（`127.0.0.1`/`localhost`/`::1`）或 Tailscale `100.64.0.0/10`，其余直接拒绝启动。
- **持久化会话令牌**：首次启动时生成高熵随机令牌并持久化至 `<SWB_CONFIG_DIR 或 ~/.config/swb>/serve_token`（权限 `0600`），后续重启默认复用同一令牌；可用环境变量 `SWB_SERVE_TOKEN` 覆盖，或传 `--rotate-token` 轮换新令牌。
- **30 天端口隔离 Cookie 与登录**：
  - 打开带 `?token=<正确令牌>` 的任意非 API 地址时，服务端回 `303` 重定向到去掉 `token` 的同一地址，并种下端口隔离 Cookie：`swb_session_<port>=<token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`（同一主机不同端口实例互不覆盖）。
  - 也可直接 `POST /api/auth/login`（请求体 `{"token": "<令牌>"}`）校验并种下同一个 30 天 Cookie；失败返回 `401`。前端在拿到 `401` 时直接呈现内置令牌登录页，输入一次即可持久化，刷新浏览器或重启服务均无需重新输入。
- 所有 `/api/*`（除 `POST /api/auth/login`）需要令牌，优先级：`X-SWB-Token` 请求头 > `?token=` 查询参数 > `swb_session_<port>` Cookie > 兼容 `swb_session` Cookie；缺失或错误 → `401`。
- 所有 `POST /api/*` 另外校验来源：
  - 带 `Origin` 头时必须等于 `http://<Host 头>` 或 `https://<Host 头>`，否则 `403`；
  - 不带 `Origin`（非浏览器客户端）时必须用 `X-SWB-Token` 头鉴权（仅凭 cookie 的无 Origin POST → `403`）。
- `GET /`、`/index.html`、`/static/*`、`/favicon.ico`、`/docs/*` 不需要令牌（界面外壳与文档站）。

界面发起的所有写操作在调用 CLI 时以 `SWB_ACTOR=human` 署名。

## 2. 通用约定

- 请求体与响应均为 JSON（`Content-Type: application/json; charset=utf-8`），文件下载路由除外。
- **项目参数**：除 `/api/projects`、`/api/watch`、`/api/jobs/<id>` 外，读接口取 `?project=<id>`，写接口取请求体
  `project`（也接受查询参数）。省略时用注册表的 active 项目；没有 active → `409`；给了不存在的 id → `404`。
  **绝不回落到别的项目。**
- 路径中的文件名请用 `encodeURIComponent` 逐段编码；服务端先 URL 解码再做"必须位于基目录之内"的校验
  （解析符号链接后越界 → `400`/`404`）。
- **错误形状**（所有非 2xx 的 JSON 响应）：

  ```json
  {"ok": false, "error": "人类可读的原因"}
  ```

  | 状态码 | 含义 |
  |---|---|
  | 400 | 参数缺失/非法、路径越界、未知 action/kind |
  | 401 | 无令牌或令牌错误 |
  | 403 | POST 来源校验失败 |
  | 404 | 路由、项目、文件、运行、作业不存在 |
  | 409 | 未指定项目且没有 active 项目 |
  | 422 | 调用的 `swb` 命令返回 `ok:false`（响应体为 CLI 信封，见下） |
  | 502 | 只读 CLI 调用失败（如 `swb evidence` 报错） |
  | 504 | 同步写命令超时（通常是项目正被长作业持有 `build/.swb.lock`） |
  | 500 | 服务端内部异常 |

- **CLI 信封响应**：凡是"同步转调一条 `swb` 写命令"的接口（需求、合同、阶段、运行的 start/stop/resume/discard、标注），
  原样返回 CLI 信封，成功 `200`，CLI 拒绝 `422`，超时 `504`：

  ```json
  {"ok": true, "exit_code": 0, "result": { … CLI 的 result … }, "warnings": [], "error": null}
  ```

- 时间戳为 ISO-8601 +08:00。

## 3. 项目

### `GET /api/projects`

```json
{
  "ok": true,
  "active": "sr100",
  "projects": [
    {"id": "sr100", "name": "SR100 空间机器人", "path": "~/designs/robots/sr100",
     "added_at": "2026-11-18T21:00:00+08:00", "last_opened_at": "2026-11-18T21:05:00+08:00",
     "open": true, "active": true, "exists": true, "built": true}
  ],
  "roots": ["~/designs/robots"]
}
```

`open` = 被服务端监视的"已打开"项目（类似标签页）；`active` = 当前项目（缺省 `project` 参数时使用）；
`exists` = 目录里仍有 `robot.toml`；`built` = 存在 `build/manifest.json`。

### `POST /api/projects`

| `action` | 其他字段 | 作用 |
|---|---|---|
| `add` | `path` | 注册已有项目目录（需含 `robot.toml`；同一路径重复添加是幂等的） |
| `new` | `path`, `id?`, `name?` | 生成最小项目骨架（`robot.toml`、`robot.py`、`subsystems/`、`calc/`、`reference_assets/`、`.gitignore`），注册、打开并激活，再以 human 身份执行 `swb contract init` |
| `open` | `project`（id 或路径）, `activate?`（默认 `true`） | 标记打开；默认同时设为 active。未注册但含 `robot.toml` 的路径会自动注册 |
| `activate` | `project` | 切换 active 项目（同时标记打开） |
| `close` | `project` | 取消打开；若它是 active，则 active 置空（**不会**自动切到别的项目） |
| `remove` | `project` | 仅从注册表移除，不删除磁盘文件 |
| `scan` | `root`, `depth?`（默认 4） | 递归查找 `robot.toml`（跳过 `build`、`runs`、`node_modules`、`.git`、`__pycache__`、`candidates` 与隐藏目录），全部注册，并把 `root` 记入 `roots` |

响应：本次动作结果 + 最新注册表（同 `GET /api/projects` 的字段）：

```json
{"ok": true, "result": { … }, "warnings": [], "active": "fresh", "projects": [ … ], "roots": [ … ]}
```

- `new` 的 `result` 多 `created: true` 与 `init: [{"cmd": "contract init --reason project created", "ok": true, "error": null}]`；
  初始化失败时项目仍已创建，失败原因同时出现在 `warnings`。
- `scan` 的 `result`：`{"root": …, "added": [项目…], "known": [项目…], "errors": [{"path", "error"}]}`。
- 项目 id 默认取 `[robot].id`（规整为 `[a-z0-9_.-]`），冲突时加 `-2`、`-3`……

## 4. 项目状态与构建产物（读）

均接受 `?project=<id>`。

### `GET /api/status`

没有 active 项目且未给 `project` 时：

```json
{"ok": true, "seq": 12, "instance": "a1b2c3d4", "project": null, "docs_available": true}
```

否则：

```json
{
  "ok": true, "seq": 12, "instance": "a1b2c3d4",
  "project": { …同 /api/projects 的一项… },
  "robot": {"id": "sr100", "name": "SR100", "stage": 2},
  "built": true,
  "summary": {"part_count": 42, "total_mass_kg": 4.81, "center_of_mass_mm": [0, 0, 31.2],
              "bounding_box_mm": [180, 180, 96], "build_id": "3f9c…", "built_at": "…"},
  "checks": {"ok": false, "failed": ["interference"], "build_id": "3f9c…", "locked_parts": { …checks.json 第 8 项… }},
  "calcs_ok": true,
  "evidence": { …`swb evidence --json` 的 result… },
  "contract": { …`swb contract status --json` 的 result… },
  "requirements": { …`swb requirement list --json` 的 result… },
  "jobs": {"running": 1, "queued": 0},
  "active_runs": [{"run_id": "20261118-213000-ab12", "status": "running", "phase": "design", "round": 1}],
  "renders": ["render_hero.png", "review_sheet.jpg"],
  "docs_available": true
}
```

- 未构建时 `summary`、`checks` 为 `null`，`calcs_ok` 为 `null`。
- `evidence`/`contract`/`requirements` 三项来自只读 CLI，若该 CLI 调用失败，对应位置为 `{"ok": false, "error": "…"}`（整体仍 `200`）。
  它们做了缓存：项目被监视的文件变化、作业结束、经本服务的写操作后失效，另有 30 s 上限。
- `robot.stage` 直接取 `robot.toml`（未批准的提议值也会显示在这里；以 `contract` 为准）。
- `active_runs` 只列 `status ∈ created|running|finalizing|awaiting_adoption` 的运行。
- `seq`/`instance` 与 `/api/watch` 同源，可作为长轮询起点。

### 构建产物（直接读文件）

| 路由 | 响应 | 来源 |
|---|---|---|
| `GET /api/manifest` | `{"ok", "manifest": {… + "locked_parts", "keepouts", "subsystems"}}`；未构建 `404` | `build/manifest.json` + `robot.toml` 的 `[locks].parts`、`[[keepouts]]`、`[subsystems.*]` |
| `GET /api/tree` | `{"ok", "tree": <manifest.tree 或 null>}` | `build/manifest.json` 的 `tree`（节点形状见 docs/archive/ROUND2_PLAN.md §3） |
| `GET /api/tree-status` | `{"ok", "tree_status": {节点路径: {…}} 或 null}` | `build/tree_status.json` |
| `GET /api/checks` | `{"ok", "checks": <checks.json 或 null>}` | `build/checks.json`（`checks.<name>`，含第 8 项 `locked_parts`） |
| `GET /api/calcs` | `{"ok", "calcs": … 或 null}` | `build/calcs.json` |
| `GET /api/cae` | `{"ok", "cae": …, "overlay": …}` | `build/cae/cae_report.json`、`build/cae/viewport_cae.json` |
| `GET /api/isaac` | `{"ok", "isaac": … 或 null}` | `build/isaac/lod_equivalence_report.json` |
| `GET /api/shop` | `{"ok", "shop": … 或 null}` | `build/shop/shop_manifest.json` |
| `GET /api/preview-blocks` | `{"ok", "blocks": [ … ]}`（无文件时 `[]`） | `build/preview_blocks.json` |
| `GET /api/glb/<file>` | GLB 装配/增量网格（`model/gltf-binary`），带 `ETag`/`If-None-Match → 304`；带 `?v=<build_id>` 时返回 `Cache-Control: private, max-age=31536000, immutable` | `build/<file>`（默认 `build/assembly.glb`，GLB-only 唯一视口资产） |
| `POST /api/glb-delta` | 请求 `{"project?": id, "hashes": [geometry_hash, …]}`（1–2000 项）→ 仅打包缺失 `geometry_hash` 的 Meshopt 增量 GLB（`model/gltf-binary`，头 `X-SWB-Delta-Count`），供前端 IndexedDB 零件几何缓存按需增量拉取 | 项目/全局 `.npz` 网格缓存 + `build/manifest.json`（不依赖 OCP） |
| `GET /api/parts/<file>` | 二进制 STL（`model/stl`，兼容旧项目遗留目录；`swb build` 默认不再生成 `build/parts/*.stl`） | `build/parts/<file>` |
| `GET /api/renders/<file>` | 图片 | `build/<file>`；`vision.png` 取项目根 |
| `GET /api/shop/files/<rel>` | 文件 | `build/shop/<rel>` |
| `GET /api/cae/files/<rel>` | 文件 | `build/cae/<rel>` |
| `GET /api/isaac/files/<rel>` | 文件 | `build/isaac/<rel>` |

文件类路由不存在或越界 → `404 {"ok": false, "error": "File not found"}`。所有文件路由均支持强 `ETag` 与 `If-None-Match → 304 Not Modified`；`/api/glb/*` 与 `/static/*` 带 `?v=<version>` 时返回 `immutable` 长缓存头。

**候选与历史版本 3D 只读预览参数**：
- 自主迭代候选预览：`/api/manifest`、`/api/tree`、`/api/tree-status`、`/api/checks`、`/api/calcs`、`/api/mechanism`、`/api/preview-blocks`、`/api/source`、`/api/glb/*`（GET 查询参数 `?run=<run_id>&candidate=<A>`）以及 `POST /api/glb-delta`、`POST /api/mechanism/physics`（请求体字段 `run`、`candidate`）均支持只读读取对应候选工作副本 `runs/<run_id>/candidates/<c>/work/` 下的构建产物与源码。独立窗口地址：`/?project=<id>&preview_run=<run_id>&candidate=<c>`。
- 历史版本只读预览：上述同一组只读接口同时支持 `?version=<vid|vN|HEAD>`（及 `POST /api/glb-delta` 请求体 `version`），直接读取 `.swb/history/previews/<vid>/` 轻量化元数据，并按需复用共享 `.npz` 网格缓存与浏览器 IndexedDB 组装 GLB（不依赖 OCP、不修改当前工作区）。独立窗口地址：`/?project=<id>&preview_version=<vid>`。

### 经只读 CLI（带缓存）

| 路由 | 响应 | CLI |
|---|---|---|
| `GET /api/stage` | `{"ok", "stage": <result>}` | `swb stage status --json` |
| `GET /api/requirements` | `{"ok", "requirements": <result>}`（台账折叠后的当前视图：需求、提议、备注） | `swb requirement list --json` |
| `GET /api/contract` | `{"ok", "contract": <result>}`（状态、批准值、待批 diff） | `swb contract status --json` |
| `GET /api/evidence` | `{"ok", "evidence": <result>}`（`manifest` 与各证据 `fresh/stale_reason`） | `swb evidence --json` |
| `GET /api/providers` | `{"ok", "providers": <result>}`（`roles`/`models`/`efforts` 角色默认配置，`providers[]` 每个提供方的 `name/type/executable/available/version/note` 及实时探测出的 `models[]`、`default_model`、`efforts[]`、`default_effort`、`model_selectable`、`effort_selectable`；界面「新运行」表单提供方、模型与思考强度下拉框的实时来源） | `swb run providers --json` |

CLI 失败 → `502 {"ok": false, "error": "swb evidence: …"}`。`<result>` 的字段以核心 CLI 的 `--json` 输出为准
（见 [CLI 与接口规范](./cli-and-api.md) 与 docs/archive/ROUND2_PLAN.md §2）。

### `GET /api/ledger?since=<n>`

原始台账事件（`ledger/requirements.jsonl` 的非空行，从第 `n` 条起，0 起计）：

```json
{"ok": true, "events": [{"seq": 1, "ts": "…", "actor": "human", "type": "requirement", "data": {…}}], "next": 1}
```

下次用 `since=next` 增量读取。

## 5. 文件浏览（只读）

### `GET /api/files?path=<相对目录>`

省略 `path` 为项目根。忽略 `__pycache__`、`.git`、`node_modules` 与 `build/brep`。目录在前、按名称排序。

```json
{"ok": true, "path": "subsystems",
 "entries": [{"name": "wheel", "path": "subsystems/wheel", "type": "dir", "size": null,
              "mtime": "2026-11-18T21:00:00+08:00", "symlink": false},
             {"name": "notes.md", "path": "subsystems/notes.md", "type": "file", "size": 812, "mtime": "…", "symlink": false}]}
```

不是目录或越界 → `404`/`400`。

### `GET /api/file?path=<相对文件>&line=<n>`

UTF-8 文本且 ≤ 512 KB：

```json
{"ok": true, "path": "robot.py", "size": 1840, "mtime": "…", "binary": false, "too_large": false,
 "content": "…全文…", "line_count": 61, "line": 12, "language": "py",
 "download_url": "/api/file?project=sr100&path=robot.py&raw=1"}
```

二进制或超过 512 KB：`content: null`，`binary`/`too_large` 标明原因，界面给 `download_url` 下载链接。
`line` 只是回显，供前端滚动定位高亮。`&raw=1` 返回原始字节（`Content-Disposition: attachment`）。
界面用这两个接口显示图片：需求图片附件、零件 `sources` 里的参考图，以及 `swb view` 的输出（`GET /api/files?path=build/views` 列目录，
`/api/file?path=build/views/<名>.png&raw=1` 取图，`<img>` 不受 `attachment` 影响）；dsh 插件对应 `files.list` 与 `/api/swb/media?kind=file`。
因此没有为 `swb view` 新增路由。
越界路径（`..`、绝对路径、指向项目外的符号链接）→ `400`/`404`。

### `GET /api/source?file=<相对文件>&line=<n>`

零件源码溯源片段（行 `n` 前 14 行到后 16 行）：

```json
{"ok": true, "file": "subsystems/wheel/assembly.py", "line": 40,
 "snippet": [{"line": 26, "text": "…", "active": false}, {"line": 40, "text": "…", "active": true}]}
```

## 6. 作业

作业 = 一个 `swb -C <dir> <cmd> --json` 子进程。**同一项目的作业严格串行**（排队），不同项目并行。
记录持久化在 `$SWB_STATE_DIR/jobs/<id>.json`（日志 `<id>.log`），服务重启时遗留的 `queued/running` 记为
`failed`，`error` 以 `lost:` 开头。

作业记录：

```json
{"id": "20261118-213501-9f3a2c", "project": "sr100", "project_dir": "/…/sr100", "kind": "build",
 "args": {"subsystem": null}, "argv": ["/…/swb", "-C", "/…/sr100", "build", "--json"], "human": true,
 "status": "ok", "created_at": "…", "started_at": "…", "ended_at": "…", "pid": 12345,
 "exit_code": 0, "ok": true, "result": { …CLI 信封的 result… }, "warnings": [], "error": null,
 "log_tail": "…stderr 最后 200 行…"}
```

- `status ∈ queued | running | ok | failed | cancelled`。CLI 返回 `ok:false`（例如构建成功但检查不过，退出码 2）也记 `failed`，
  看 `exit_code` 与 `error` 区分。
- 运行中的 `log_tail` 是实时读取的日志尾部。

| `kind` | `args` | CLI |
|---|---|---|
| `build` | `subsystem?`, `skip_check?` | `swb build [--subsystem s] [--skip-check]` |
| `check` | — | `swb check` |
| `calc` | — | `swb calc` |
| `fem` | — | `swb fem` |
| `render` | `mode?`, `samples?`, `views?` | `swb render [--mode] [--samples] [--views]` |
| `export_shop` | `strict_print_only?` | `swb export shop [--strict-print-only]` |
| `export_isaac` | — | `swb export isaac` |
| `audit` | — | `swb audit` |
| `run_adopt` | `run_id`, `candidate?` | `swb run adopt <id> [--candidate c]`（由 `POST /api/runs {action: adopt}` 创建；采纳前后自动保存 `pre_adopt`/`adopt` 版本快照） |
| `version_restore` | `version`, `message?`, `no_build?`, `skip_check?` | `swb version restore <ref> [-m …] [--no-build] [--skip-check]`（由 `POST /api/versions/restore` 创建；非破坏性回退并生成新版本 `V+1`） |

### `POST /api/jobs`

请求 `{"project": "sr100", "kind": "build", "args": {}}` → `202 {"ok": true, "job": {…作业记录…}}`。未知 `kind` → `400`。

### `GET /api/jobs?project=<id>` / `GET /api/jobs?all=1`

`{"ok": true, "jobs": [{id, project, kind, args, status, created_at, started_at, ended_at, exit_code, ok, error}, …]}`，
新的在前，最多 50 条。省略 `project` 时为 active 项目，`all=1` 为所有项目。

### `GET /api/jobs/<id>`

`{"ok": true, "job": {…完整作业记录…}}`；不存在 `404`。

### `POST /api/jobs/<id>/cancel`

排队中的直接取消；运行中的向整个进程组发 SIGTERM（5 s 后 SIGKILL），记录随后定格为 `cancelled`。
返回 `{"ok": true, "job": {…}}`。

## 7. 需求、合同、阶段、标注（同步写，human 身份）

全部返回 CLI 信封（见 §2）。同步调用上限 90 s；项目正被长作业锁住时可能 `504`，稍后重试。

| 路由 | 请求体 | CLI |
|---|---|---|
| `POST /api/requirements` | `{project?, verbatim, kind?: constraint\|suggestion\|question（默认 constraint）, target?（默认 "whole"）, origin?: text\|annotation\|sketch, attachments?: [相对路径], acceptance?: [Criterion]}` | `swb requirement add <verbatim> --kind k --target t [--origin o] [--attach p]… [--criterion <Criterion JSON>]…` |
| `POST /api/requirements/status` | `{project?, ref: "REQ-0003", status, reason?}` | `swb requirement status <ref> <status> [--reason r]` |
| `POST /api/contract` | `{project?, action: approve\|reject\|init, reason?}` | `swb contract <action> [--reason r]` |
| `POST /api/stage` | `{project?, target_stage: 0..4, force?}` | `swb stage advance <n> [--force]` |
| `POST /api/annotate` | `{project?, note?, red_modify_parts?: [id], green_protect_parts?: [id], red_bbox_mm?, clean_png_b64?, annotated_png_b64?, kind?, acceptance?}` | 先把截图存为 `annotations/annot_<时间>_<随机>_{clean,strokes}.png`，再 `swb requirement add …  --origin annotation --attach annotations/…` |
| `POST /api/preview-blocks` | `{project?, blocks: [ … ]}` | 不经 CLI：原子写 `build/preview_blocks.json`，返回 `{"ok": true, "blocks": […]}` |

`Criterion = {metric, op: <=|<|>=|>|==|!=|approx, value, tol?, unit?, note?}`（docs/archive/ROUND2_PLAN.md §2.1）。
"提交并启动迭代"由前端先 `POST /api/requirements`，取 `result.id` 再 `POST /api/runs {action: "start", requirement_ids: [id]}`。

## 8. 迭代运行

读接口直接读 `runs/<run_id>/` 下的文件（目录结构见 docs/archive/ROUND2_PLAN.md §5.1）。

### `GET /api/runs`

`{"ok": true, "runs": [ {"run_id": …, …run.json 全部字段…} ]}`，按 `run_id` 倒序（新的在前）。
`run.json` 损坏时该项为 `{"run_id", "status": "unreadable"}`。

### `GET /api/runs/<run_id>`

```json
{"ok": true,
 "run": { …run.json… },
 "rounds": [{"round": "1", "candidates": [{"name": "a", "files": ["rounds/1/a/build.json", "rounds/1/a/review.json", "rounds/1/a/diff.patch"]}]}],
 "has_report": true,
 "report": { …report.json 或 null… }}
```

`files` 是相对 `runs/<run_id>/` 的路径，可经下面的文件路由取回。

### `GET /api/runs/<run_id>/events?since=<n>`

`events.jsonl` 从第 `n` 行起（0 起计）的事件；末尾未写完的半行留到下次：

```json
{"ok": true, "events": [{…}, {…}], "next": 17}
```

无法解析的整行以 `{"unparsed": "<原文>"}` 返回。下次用 `since=next`。

### `GET /api/runs/<run_id>/report`

`{"ok": true, "markdown": "<report.md 全文或 null>", "report": <report.json 或 null>}`。

### `GET /api/runs/<run_id>/files/<rel>`

运行目录内任意文件（如 `rounds/1/a/review_packet/front.png`）。越界 → `404`。

### `POST /api/runs`

| `action` | 字段 | 执行方式 |
|---|---|---|
| `start` | `goal`（必填）, `requirement_ids?`, `minutes?`, `rounds?`, `candidates?`, `designer?`, `reviewer?`, `model_designer?`, `model_reviewer?`, `effort_designer?`, `effort_reviewer?`, `adopt?: ask\|on_pass\|never` | 同步：`swb run start --goal … [--req …]… [--minutes …] [--model-designer …] [--effort-designer …] … --detach`，返回 CLI 信封（`result.run_id`） |
| `stop` | `run_id` | 同步：`swb run stop <id>` |
| `resume` | `run_id` | 同步：`swb run resume <id> --detach` |
| `discard` | `run_id` | 同步：`swb run discard <id>` |
| `adopt` | `run_id`, `candidate?` | **作业**（会重建主项目，与构建同队列串行）：返回 `202 {"ok": true, "job": {…}}` |

`run_id` 不存在 → `404`。

## 8.5 版本管理与非破坏性回退

项目级内容寻址线性版本库位于 `<project>/.swb/history/`（自带 `.swb/.gitignore` 写入 `*`，不干扰宿主 Git，不复制 `assembly.glb`）。

| 路由 | 请求 / 响应 | 说明 |
|---|---|---|
| `GET /api/versions` | `{"ok", "head", "head_seq", "dirty", "dirty_files", "current_tree_id", "count", "versions": […]}` | 返回全部版本（新到旧）与当前工作区未保存变更状态 |
| `GET /api/versions/<ref>` | `{"ok", "version": {…}}` | `<ref>` 支持完整 ID、前缀、`HEAD`、`vN`、`N` |
| `GET /api/versions/<ref>/diff?against=<ref_b\|current>` | `{"ok", "diff": {from, to, files, stats, patch, metrics, scene, contract_changed}}` | 对比设计文件、unified diff、总质量/检查指标与 3D 零件增删改 |
| `POST /api/versions` | `{project?, action?: "save"\|"pin"\|"unpin", message?, pinned?, version?}` | 在 `build/.swb.lock` 下创建手动里程碑或切换置顶保护，返回最新列表 |
| `POST /api/versions/restore` | `{project?, version, dry_run?, message?, no_build?, skip_check?}` | `dry_run: true` 同步返回预计写入/删除文件与差异预演；`dry_run: false` 提交 `version_restore` 作业（`202 {"ok": true, "job": …}`），先自动保护未保存改动（`pre_restore`），还原后生成新版本 `V+1` 并向 `ledger/requirements.jsonl` 追加 `version_restore` 审计事件 |

## 9. 事件长轮询

### `GET /api/watch?since=<seq>&timeout=<秒>`

阻塞到出现 `seq > since` 的事件或超时（`timeout` 上限 60，默认 25）。

```json
{"ok": true, "seq": 15, "instance": "a1b2c3d4", "changed": true, "truncated": false,
 "events": [
   {"seq": 14, "ts": "…", "project": "sr100", "kind": "disk_change", "detail": {"files": ["robot.py"]}},
   {"seq": 15, "ts": "…", "project": "sr100", "kind": "job",
    "detail": {"id": "…", "kind": "build", "status": "ok", "exit_code": 0, "ok": true, "error": null, …}}
 ]}
```

- 超时无事件：`changed: false`、`events: []`。
- 服务端只保留最近 1000 条事件；`since` 太旧时 `truncated: true`（应整体刷新）。
- `since` 大于当前 `seq`（服务端重启过）：立即返回 `reset: true`、`events: []`；前端应整体刷新并改用新的 `seq`。
  也可比较 `instance` 判断重启。

事件种类：

| `kind` | `project` | `detail` | 触发 |
|---|---|---|---|
| `disk_change` | 项目 id | `{files: [相对路径]}` | `robot.toml`、`robot.py`、`subsystems/**/*.py`、`calc/**/*.py`、`build/*.json` 变化 |
| `ledger` | 项目 id | `{files}` | `ledger/` 下任意文件变化 |
| `contract` | 项目 id | `{files}` | `contract.lock.json` 变化 |
| `run` | 项目 id | `{files, run_ids: [..]}` | `runs/*/run.json` 或 `runs/*/events.jsonl` 变化 |
| `run_preview` | 项目 id | `{files, run_ids: [..], previews: [{run_id, candidate}]}` | `runs/*/candidates/*/work/build/{manifest,mechanism,checks,calcs}.json` 变化（驱动 3D 视口实时跟随） |
| `versions` | 项目 id | `{files}` 或 `{action, version_id}` | `.swb/history/{versions.jsonl, HEAD, pins.json}` 变化（保存、置顶或回退版本） |
| `job` | 项目 id | 作业简要记录（`id, project, kind, args, status, created_at, started_at, ended_at, exit_code, ok, error`） | 作业入队、开始、结束、取消 |
| `projects` | `null` | `{}` | 注册表文件变化（包括终端里执行 `swb project …`） |
| `watch_error` | `null` | `{error}` | 监视线程遇到异常（继续运行） |

磁盘监视只覆盖**已打开**（`open`）或 active 的项目，每 1 s 轮询一次文件的 mtime/大小；
同一轮检测到的变化按种类各合并为一个事件。

## 10. 其他

- `GET /`、`/index.html`：独立界面；`/static/*`：前端资源；`/docs/*`：VitePress 文档站（需先 `swb docs build`）。
- 未知路由 → `404 {"ok": false, "error": "Route not found: …"}`。
