# Rex 实测

2026-11-03 在本机实测，全部为只读操作。

## 版本和位置

- App：`/Applications/Rex Beta.app`，更新渠道 Preview。
- 命令行工具 `rex`：在 Rex 终端里由环境变量 `REX_BIN_DIR` 给出目录，本机为 `~/Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/Rex Server.app/Contents/MacOS/rex`。用前先 `export PATH="$REX_BIN_DIR:$PATH"`。
- 版本：`rex 0.0.1793377904-ge6592f`，API revision 8。
- 后台服务地址：`unix://<用户目录>/Library/Application%20Support/rex/server.sock`（环境变量 `REX_SERVER`）。这个通讯文件不能直接用 HTTP 路径访问（所有路径都返回 404），要用 `rex` 命令或它的 API 协议。

## Rex 里的概念

| Rex 术语 | 对应 |
|---|---|
| session（会话） | 一整套工作区。本机目前只有一个：`calm-creek` |
| window（窗口） | 会话里的一个标签页，如 XIAOLU-AI、PAPYRUS |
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
- `rex send`、`rex send-key`：往分屏输入文字或按键（第一版不用）。
- `rex wait`：等某个分屏、标签页或会话结束。
- `rex do <脚本.lua>`：用 Lua 调同一套 API。
- 内置 Tailscale：可让同一 tailnet 的设备连这台电脑的 Rex（本机未登录）。
- `rex skill setup`：给 Claude Code、Codex、OpenCode 装 Rex 的使用说明和开场钩子。本机三个都未装；装了会改 `~/.claude/settings.json` 和 `~/.codex/hooks.json`。它的钩子只告诉 AI 自己所在的会话和分屏编号，不涉及多 AI 协作，和在岗登记钩子不重复。

## 翻到指定的标签（2026-12-23 真机量过）

「去看」「切过去」要让用户眼前的 Rex 停在某个会话的某个标签上。量下来：

| 办法 | 怎样 |
|---|---|
| `rex focus -s 会话 格` | 只改服务那头记的「停在哪个标签、哪一格」，用户眼前的窗口不跟着翻标签；同一个标签里左右几格，窗口听它的 |
| `rex -C 客户端 do session.select session_id= window_id=` | 一步到位，可要用户打开 Rex 的「遥控」（默认关着，不替用户开） |
| 系统脚本 `show(会话)` | 翻到那个会话，停在它上回停的标签；指定不了标签，没翻成也不报错。别的应用在前面时 Rex 上不来 |
| 系统脚本 `show` 再 `activate()` | 0.1 秒站到最前面。hioffice 在前面、从后台的试用程序叫，各量两回：光 `show` 等 2.6 秒都没上来（2026-12-23）；从应用里点是不是也这样，没单独量 |
| 系统脚本 `perform("client.tab.next")`、`"client.tab.previous"` | 一次一个标签，约 50 毫秒。翻到头再翻会跑进隔壁会话，还会改掉那个会话停的位置 |
| `rex://` 网址 | 只管设置页和配对 |

- 窗口自己停在哪个标签，要它告诉服务才知道（`rex session inspect` 的 `active_window_id`）：从别的会话翻过来、从后面站到前面、每翻一下标签，它都会报；Rex 在后面时翻标签不报。
- 锁着屏也算在后面（`frontmost` 回 false）：标签照样翻得动，就是不报，服务记着的是旧的。照旧的走，试出过退进隔壁会话；旧的恰好和要去的一样，又会当成到了。所以 Rex 不在最前面，一步不走，也不算到，`切到` 老实说「没翻到」。锁屏时试不出翻标签对不对，要等解了锁、没人在用的时候试（2026-12-23 真机试过）。
- 报上去要一会儿（晚多久没量过，机器忙的时候会更久）：读得太早拿到的是上一回的，照它再走一遍就翻过头。所以：
  - `show` 以后连着两眼读到一样的才算数；走完还要等读到的和走之前不一样，一直没变就停下说没翻到（最多等 1.5 秒），不照原步数再走；
  - 走步那段系统脚本每走一步先看两样：Rex 在不在最前面（`frontmost`），窗口还在不在这个会话里。用户切走了、自己点到别处去了，就不走；
  - 最后才 `focus` 到那一格（先 `focus` 的话，服务记着的就不是窗口自己停在哪了），没翻到的时候不 `focus`。
  写在 `看板/总控连线.py` 的 `切到`。整套零点几秒到一秒出头。
- `rex block ls -A` 能一次列出所有会话的格，但不肯和 `--json` 一起用，只好一个会话一个会话问。

## Developer 模式里的设置

- Update Channel：稳定版或预览版。
- Rex Installation：用哪个后台程序，默认用 App 自带的。
- Local API URL：即上面的后台服务地址。
- Web Client Origins：允许哪些网页连 Rex 的 WebSocket，默认只允许 `https://rex.superlogical.com`，改了要重启 Rex。浏览器连不上本机通讯文件，所以看板网页要经本机一个小的中转程序取数据，不直接连 Rex。
- Experimental：后台下载更新、自动重启装新版、光标特效。

## 看板要注意的

- 事件流太粗，分屏状态要定时去查（几秒一次），或由 AI 钩子推送。
- 不要结束 Rex 进程或重启服务；本机可能同时跑着多个 Rex 版本。
