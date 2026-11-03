# 第一版只接 Rex 里的 AI，云端助手以后经中转站接入

看板第一版只显示本机 Rex 终端里运行的 AI（Claude Code、Codex、OpenCode）。GrokBot、Muse 这类跑在厂商云上的助手碰不到本机，只能自己往一个外网地址上报状态，需要另建中转站并在各自的应用里写入上报规则，所以放到以后做（用户 2026-11-03 选定）。

## Considered Options

- 第一版就接 GrokBot，中转站放用户的阿里云服务器：数据只经过用户自己的服务器，但要部署和维护外网服务。
- 用 ntfy.sh 公共频道做中转：零部署，但状态数据经过第三方，12 小时清空。
- 复用现有的 `solosvip/grok-bot-relay` issue 通道：每次状态变化都发评论，太慢太吵。

## Consequences

以后接云端助手时，GrokBot、Muse 共用同一个中转站和同一套状态格式；云端助手的在线状态只能靠它自己上报，漏报看板就不知道，和 Rex 里的 AI 不同。接入分析见 `docs/调研/参考-GrokBot看板.md`。
