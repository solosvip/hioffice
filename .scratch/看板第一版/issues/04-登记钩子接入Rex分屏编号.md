Status: needs-info

# 要不要改共享的在岗登记钩子，接入 Rex 分屏编号

背景见 `docs/调研/数据来源.md`「分屏和登记怎么对上」「顺带能解决的登记钩子问题」。

要定：是否修改 `~/memory/bin/在岗登记钩子.py`，让它读 `REX_BLOCK`、问 Rex 分屏是否还在，用来认出 Codex 窗口和清理已关闭窗口的登记。这个钩子所有正在运行的 AI 都在用，按 AGENTS.md H 段禁令，动手前要用户同意，改完在 Claude Code 和 Codex 里各实测一次。

不改的话，看板要另想办法把分屏和登记对上（比如只靠工作目录匹配，不可靠）。

## Comments
