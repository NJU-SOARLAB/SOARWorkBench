# 项目管理

工作台可以同时管理多个机器人项目。项目 = 一个含 `robot.toml` 的目录；注册表记录有哪些项目、哪些已打开、哪个是当前（active）项目。

## 注册表

位置：`$SWB_CONFIG_DIR/projects.json`（默认 `~/.config/swb/projects.json`），读写持文件锁、原子替换。

```json
{"version": 1, "active": "sr100",
 "projects": [{"id": "sr100", "name": "SR100", "path": "/…/robots/sr100",
               "added_at": "…", "last_opened_at": "…", "open": true}],
 "roots": ["/…/robots"]}
```

- **id**：默认取 `[robot].id`，冲突时追加 `-2`、`-3`。
- **open**：已打开（服务端监视其文件变化，界面显示为标签）。
- **active**：省略 `-C` 时 CLI 使用的项目，也是界面默认显示的项目。

## 命令

| 命令 | 作用 |
|---|---|
| `swb project list` | 列出项目（`*` = active，`o` = 已打开，目录丢失时标 `(missing)`） |
| `swb project current` | 显示 active 项目；没有则报错 |
| `swb project add <path>` | 注册已有项目目录 |
| `swb project new <path> [--id x] [--name 名称]` | 生成最小骨架（`robot.toml`（含 `base_groups = ["base/*"]`）、以装配树 API 写的底座 `robot.py`、`subsystems/`、`calc/`、`ledger/`、`reference_assets/`、`.gitignore`），注册并激活，再执行 `swb contract init`（以 human 署名）；初始化失败会作为警告返回，项目仍保留。`swb -C <path> init --id x [--name]` 走同一实现 |
| `swb project open <id\|path>` | 打开并激活（未注册的项目目录会先注册） |
| `swb project activate <id\|path>` | 切换 active |
| `swb project close <id\|path>` | 关闭；若它是 active，active 置空，不会自动换成别的项目 |
| `swb project remove <id\|path>` | 只从注册表移除，**不删除文件** |
| `swb project scan <root> [--depth 4]` | 递归查找并注册 `robot.toml`（跳过 `build`、`runs`、`node_modules`、`.git`、`__pycache__`、`candidates`、隐藏目录） |

所有命令支持 `--json` 信封。在核心 CLI 挂载之前也可以用 `python -m soar_workbench.projects_cli project list` 直接调用。

## 省略 `-C` 时的规则与自动拉起 3D 工作台

`-C` 可以是目录或已注册项目 id。`-C` 省略时按以下优先级解析：
1. 环境变量 `SWB_PROJECT`（迭代引擎给设计 agent 设为它的候选工作区，所以 agent 不带 `-C` 的 `swb build` 只作用于候选副本）；
2. 当前工作目录（`cwd`）下存在 `robot.toml` 时（或执行 `swb init` 时），直接使用当前目录——让你在机器任意项目目录下运行 `swb go` / `swb status` 都精准命中当前目录；
3. 项目注册表中的 `active` 项目；三者都没有则报错并提示 `swb project open`。

给出的显式项目引用（`-C <id|path>`）解析不到时一律报错，**绝不回落到别的项目**——这样 agent 和插件不会在不知情时改错项目。

交互执行 `swb init`、`swb project new|open|activate`、`swb go` 或 `swb build` 时，`swb` 会自动调用幂等的 `ensure_serve`：若本机已有健康的 `swb serve` 实例则直接复用并切换当前活动项目，若尚未启动则在 `127.0.0.1`（本机装有 Tailscale 时为其内网 IPv4）的空闲端口自动后台拉起并在 stderr 打印带令牌地址。随时可运行 `swb ui` 查看当前工作台网址，或通过 `SWB_NO_AUTO_SERVE=1` / `workbench.toml [serve] auto_start = false` 关闭自动拉起。

## 在界面里

`swb serve` 不再绑定单个目录：启动后从注册表读取项目，界面顶栏可列出、新建、打开、关闭、切换项目，左栏"文件"标签只读浏览项目文件。
构建等动作以作业形式排队执行（同一项目串行），每次都在新的 `swb` 子进程里加载源码，所以修改源码后点"构建"一定得到新模型。
接口细节见 [HTTP API 参考](../reference/http-api.md)。
