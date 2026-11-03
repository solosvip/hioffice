# Rex 实测

2026-11-03 在本机实测，全部为只读操作。

## 版本和位置

- App：`/Applications/Rex Beta.app`，更新渠道 Preview。
- 命令行工具 `rex`：在 Rex 终端里由环境变量 `REX_BIN_DIR` 给出目录，本机为 `/Users/solos/Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/Rex Server.app/Contents/MacOS/rex`。用前先 `export PATH="$REX_BIN_DIR:$PATH"`。
- 版本：`rex 0.0.1793377904-ge6592f`，API revision 8。
- 后台服务地址：`unix:///Users/solos/Library/Application%20Support/rex/server.sock`（环境变量 `REX_SERVER`）。这个通讯文件不能直接用 HTTP 路径访问（所有路径都返回 404），要用 `rex` 命令或它的 API 协议。

## Rex 里的概念

| Rex 术语 | 对应 |
|---|---|
| session（会话） | 一整套工作区。本机目前只有一个：`calm-creek` |
| window（窗口） | 会话里的一个标签页，如 XIAOHU-AI、HI-STYLE |
| block（块） | 标签页里的一个分屏，每个 AI 占一个 |
| client（客户端） | 连着服务的 Rex App |

每个终端都带环境变量：`REX_SESSION`（会话编号）、`REX_BLOCK`（分屏编号）、`REX_SERVER`、`REX_BIN_DIR`。

## 已实测的命令

| 用途 | 命令 | 结果 |
|---|---|---|
| 列出所有 API 方法 | `rex api list` | 约 70 个服务方法 + 16 个终端分屏方法 |
| 服务状态 | `rex api call server.status` | 进程号、会话数、Tailscale 状态（本机为未登录） |
| 列出会话 | `rex ls` | `calm-creek` |
| 列出分屏 | `rex block ls -s "$REX_SESSION" --json` | 每个分屏的 `block_id`、`label`（全部是默认的 `shell`）、`window_id` |
| 标签页和布局 | `rex window ls -s "$REX_SESSION" --json` | 每个标签页的 `label`、`focused_block_id`、分屏布局 |
| 分屏里在跑什么 | `rex do com.superlogical.terminal.process -s SESSION -b BLOCK` | `foreground` 字段给出前台程序的 `pid`、`name`（Claude Code 显示为版本号如 `2.1.317`，路径含 `claude`；Codex 为 `codex`）、`path`、`cwd` |
| 分屏标题 | `rex do com.superlogical.terminal.title -s SESSION -b BLOCK` | 本机全部为空 |
| 实时事件 | `rex events -s SESSION --json` | 只有会话级事件（如客户端连上），不报「某个分屏开始忙了」 |

判断前台是哪种 AI：看 `foreground.path` 或 `invoked_path` 里含 `claude`、`codex` 还是 `opencode`，不要只看 `name`。

## 查到但未实测的能力

- `rex capture -s SESSION -b BLOCK --trim`：读分屏的屏幕和滚动历史，可输出文本、HTML、VT 格式。
- `rex focus`、`rex -C CLIENT do session.select session_id=SESSION`：切换 App 显示的会话、分屏。
- `rex send`、`rex send-key`：往分屏输入文字或按键（第一版不用）。
- `rex wait`：等某个分屏、标签页或会话结束。
- `rex do <脚本.lua>`：用 Lua 调同一套 API。
- 内置 Tailscale：可让同一 tailnet 的设备连这台电脑的 Rex（本机未登录）。
- `rex skill setup`：给 Claude Code、Codex、OpenCode 装 Rex 的使用说明和开场钩子。本机三个都未装；装了会改 `~/.claude/settings.json` 和 `~/.codex/hooks.json`。它的钩子只告诉 AI 自己所在的会话和分屏编号，不涉及多 AI 协作，和在岗登记钩子不重复。

## Developer 模式里的设置

- Update Channel：稳定版或预览版。
- Rex Installation：用哪个后台程序，默认用 App 自带的。
- Local API URL：即上面的后台服务地址。
- Web Client Origins：允许哪些网页连 Rex 的 WebSocket，默认只允许 `https://rex.superlogical.com`，改了要重启 Rex。浏览器连不上本机通讯文件，所以看板网页要经本机一个小的中转程序取数据，不直接连 Rex。
- Experimental：后台下载更新、自动重启装新版、光标特效。

## 看板要注意的

- 事件流太粗，分屏状态要定时去查（几秒一次），或由 AI 钩子推送。
- 不要结束 Rex 进程或重启服务；本机可能同时跑着多个 Rex 版本。
