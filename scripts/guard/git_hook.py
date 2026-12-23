#!/usr/bin/env python3
"""git 自己的钩子的入口：.githooks/ 下的三个脚本都只有一行，调这里并带上钩子名。

git 的钩子不挑工具、不挑窗口——手动提交、任何 AI、会话钩子没生效的窗口都要经过，是会话钩子之外的第二道：
  pre-commit          暂存的源码违反行数或行宽规则就拒绝（规则在 file_lines.py、line_width.py）；
                      暂存的改动里有密钥、调试标记、删了留档文件也拒绝（规则在 commit_rules.py）。
                      这几项过了，再按顺序跑本项目自己的几秒钟检查（guard.json 的 pre_commit_commands），一条没过就拒绝。
                      本项目的检查写在 guard.json 里，不写进 .githooks/pre-commit：套件测试拿项目的 .githooks 在临时仓库里跑。
                      用户同意的行数例外靠 git commit --no-verify 绕开它（见 file_lines.py 开头）。
  prepare-commit-msg  当前分支是 main 就拒绝新建提交，普通提交、--amend、合并提交都算。
                      例外：仓库还没有任何提交时的第一次提交放行（那时还没有别的分支可开）。
                      不在 main 上的，有新写的东西就先拷问，答全了才放行（hook_commit_review.py）。
                      这两样不放在 pre-commit：--no-verify 绕得开 pre-commit，绕不开这里。
  pre-push            这次推送里有要更新远端 main 的（含删除）就拒绝。
                      例外：远端还没有 main（git 告诉我们远端那一栏是全 0），第一次推送放行。
                      主线这关过了，再按顺序跑本项目自己的推送前检查（guard.json 的 pre_push_commands），一条没过整批不推。
主线守卫的分支名和说明文字与会话钩子共用 main_guard.py，两边看到的话一样。
"""
from __future__ import annotations

import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 用 python3 -I 启动时也找得到同目录的模块

import commit_rules  # noqa: E402
import guard_config  # noqa: E402
import hook_commit_review  # noqa: E402
from file_lines import collect_changes, describe_change, find_violations, rule_text as lines_rule  # noqa: E402
from guard_git import current_branch, has_commit  # noqa: E402
from hook_runtime import block_with, utf8_stdio  # noqa: E402
from line_width import describe_wide_line, find_wide_lines, rule_text as width_rule  # noqa: E402
from main_guard import PROTECTED, message_of  # noqa: E402

MAIN_GUARD = '主线守卫(git)'
SHOWN_WIDE_LINES = 20


def pre_commit(cwd: str) -> int:
    config = guard_config.load()
    out = []
    violations = find_violations(collect_changes(cwd, staged=True, config=config), config)
    if violations:
        out.append('【提交前检查】行数检查不通过（暂存的改动对比上一个提交）：')
        out += [f'  {describe_change(v.change)}　← {v.reason}' for v in violations]
        out.append(lines_rule(config))
    wide = find_wide_lines(cwd, staged=True, config=config)
    if wide:
        out.append(f'【提交前检查】行宽检查不通过：暂存的改动里有 {len(wide)} 行超过 {config.line_width} 个字符')
        out += [f'  {describe_wide_line(entry)}' for entry in wide[:SHOWN_WIDE_LINES]]
        if len(wide) > SHOWN_WIDE_LINES:
            out.append(f'  ……还有 {len(wide) - SHOWN_WIDE_LINES} 行')
        out.append(width_rule(config))
    content = commit_rules.find_problems(cwd, staged=True, config=config)
    if content:
        out.append('【提交前检查】暂存的改动里有不该提交的东西：')
        out += [f'  {problem}' for problem in content[:SHOWN_WIDE_LINES]]
        out.append(commit_rules.rule_text())
    if out:
        sys.stderr.write('\n'.join(out) + '\n')
        return 1
    return project_checks(cwd, config.pre_commit_commands)


def project_checks(cwd: str, commands, when: str = '提交', extra=(), stdin=None) -> int:
    """套件那几项过了，再按顺序跑本项目自己的检查（guard.json 的 pre_commit_commands、pre_push_commands），一条没过就拦下。
    extra、stdin 是 git 交给钩子的参数和标准输入，原样转给每条命令；报错里只写命令本身（远端网址里可能带着口令）"""
    for command in commands:
        name = ' '.join(command)
        try:
            code = subprocess.run([*command, *extra], cwd=cwd, input=stdin).returncode
        except OSError as error:
            sys.stderr.write(f'【{when}前检查】本项目的检查「{name}」没法运行：{error}\n')
            return 1
        if code != 0:
            sys.stderr.write(f'【{when}前检查】本项目的检查「{name}」没通过（退出码 {code}），照上面的输出改完再{when}。\n')
            return 1
    return 0


def prepare_commit_msg(cwd: str, message_path: str) -> int:
    if current_branch(cwd) == PROTECTED and has_commit(cwd, 'HEAD'):
        block_with(MAIN_GUARD, '在main上提交', 'git 提交', message_of('main-commit'), exit_code=1)
    hook_commit_review.review(cwd, message_path)
    return 0


def pre_push(cwd: str, remote, stdin: bytes) -> int:
    # 标准输入每行四段：本地引用 本地提交 远端引用 远端提交；远端还没有这个分支时，远端提交是全 0
    for line in stdin.decode('utf-8', 'replace').splitlines():
        fields = line.split()
        if len(fields) < 4 or fields[2] != f'refs/heads/{PROTECTED}':
            continue
        if set(fields[3]) == {'0'}:
            continue  # 远端还没有 main：新仓库的第一次推送
        block_with(MAIN_GUARD, '推送main', f'{fields[0]} → {fields[2]}', message_of('main-push'), exit_code=1)
    return project_checks(cwd, guard_config.load().pre_push_commands, '推送', remote, stdin)


def main(argv) -> int:
    utf8_stdio()
    hook = argv[0] if argv else ''
    cwd = os.getcwd()
    if hook == 'pre-commit':
        return pre_commit(cwd)
    if hook == 'prepare-commit-msg':
        return prepare_commit_msg(cwd, argv[1])
    if hook == 'pre-push':
        return pre_push(cwd, argv[1:3], sys.stdin.buffer.read())
    sys.stderr.write(f'护栏的 git 钩子入口：不认识的钩子「{hook}」\n')
    return 1


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except SystemExit:
        raise
    except Exception as error:  # noqa: BLE001
        # 钩子自己出错时拒绝这次操作并说清楚：宁可让人看见，也不悄悄放过
        sys.stderr.write(f'护栏的 git 钩子自身出错：{error}\n请把这条报错告诉用户，修好再继续。\n')
        sys.exit(1)
