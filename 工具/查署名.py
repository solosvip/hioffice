#!/usr/bin/env python3
"""提交前看一眼署名：这个仓库是公开的，提交上写着谁的邮箱谁都看得到，推上去就收不回。只放 GitHub 给的隐藏邮箱过去。

git 提交前自动跑（scripts/guard/guard.json 的 pre_commit_commands）。这台电脑上仓库自己记着的是用户的真邮箱，所以提交时要带上隐藏的那个。
"""
import re
import subprocess
import sys

隐藏的 = '@users.noreply.github.com'


def 谁(哪个):
    """git 这次提交会写上去的邮箱：认 -c user.email、认环境变量、认 --author"""
    话 = subprocess.run(['git', 'var', 哪个], capture_output=True, text=True, check=True).stdout
    return re.search(r'<([^>]*)>', 话)[1]


def main():
    露了 = [名 for 名, 哪个 in (('作者', 'GIT_AUTHOR_IDENT'), ('提交人', 'GIT_COMMITTER_IDENT')) if not 谁(哪个).endswith(隐藏的)]
    if 露了:
        sys.exit(f"【署名】{'、'.join(露了)}写的是真邮箱，仓库是公开的，推上去就收不回。换成主线上用的隐藏邮箱再提交：\n"
                 '  git -c user.email="$(git log -1 --format=%ae origin/main)" commit …')


if __name__ == '__main__':
    main()
