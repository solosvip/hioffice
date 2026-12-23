#!/usr/bin/env python3
"""署名查两道：这个仓库是公开的，提交上写着谁的邮箱谁都看得到，推上去就收不回。只放 GitHub 给的隐藏邮箱过去。

  查署名.py                  提交之前：这次要写上去的作者、提交人（scripts/guard/guard.json 的 pre_commit_commands）
  查署名.py --推 远端名 网址    推之前：这回要推上去、远端还没有的每个提交和附注标签（pre_push_commands；标准输入是 git 给 pre-push 的那几行）
  查署名.py --改 [分支]        把这条分支上还没推出去的提交里的真邮箱换成隐藏的，别的一个字不动，合并提交一样改；不写分支就是当前这条

推之前那道才是兜底的：合并、挑提交、改基、撤销是 git 自己出提交，不走提交之前那一关。
这台电脑上仓库自己记着的是用户的真邮箱，所以提交时要带上隐藏的那个。报错里不打出那个邮箱：终端和日志里也留不得。
"""
import re
import subprocess
import sys

隐藏的 = '@users.noreply.github.com'
网页合并的 = 'noreply@github.com'  # 在 GitHub 网页上合并，提交人记的是 GitHub 自己
署名行 = re.compile(rb'(author|committer) (.*) <([^<>]*)> (.*)')


def git(*参, 输入=None):
    return subprocess.run(['git', *参], input=输入, stdout=subprocess.PIPE, check=True).stdout


def 露了(邮, 是提交人=False):
    return not (邮.endswith(隐藏的) or (是提交人 and 邮 == 网页合并的))


def 全零(号):
    return set(号) == {'0'}


def 查这一次():
    """git 这次提交会写上去的邮箱：认 -c user.email、认环境变量、认 --author"""
    谁 = [(名, re.search(r'<([^>]*)>', git('var', 哪个).decode('utf-8', 'replace'))[1])
         for 名, 哪个 in (('作者', 'GIT_AUTHOR_IDENT'), ('提交人', 'GIT_COMMITTER_IDENT'))]
    坏 = [名 for 名, 邮 in 谁 if not 邮.endswith(隐藏的)]
    if 坏:
        sys.exit(f"【署名】{'、'.join(坏)}写的是真邮箱，仓库是公开的，推上去就收不回。换成主线上用的隐藏邮箱再提交：\n"
                 '  git -c user.email="$(git log -1 --format=%ae origin/main)" commit …')


def 逐个读(号们):
    """一次 git 把这些对象都读出来：(种类, 内容)"""
    剩 = git('cat-file', '--batch', 输入=''.join(f'{号}\n' for 号 in 号们).encode())
    while 剩:
        头, _, 剩 = 剩.partition(b'\n')
        _, 种, 长 = 头.split()
        yield 种, 剩[:int(长)]
        剩 = 剩[int(长) + 1:]


def 查要推的(远端名, 网址, 那几行):
    行们 = [x.split() for x in 那几行.splitlines()]
    行们 = [x for x in 行们 if len(x) == 4 and not 全零(x[1])]  # 删分支、删标签：没有东西要推上去
    if not 行们:
        return
    # 远端已经有的不再查。直接往网址推的认不出是哪个远端，就认所有远端分支上有的
    已有 = ['--remotes' if 远端名 == 网址 else f'--remotes={远端名}', *[x[3] for x in 行们 if not 全零(x[3])]]

    def 没推过的(格式, *头):  # 推多少个提交都只叫一次 git
        return git('log', '--no-show-signature', '--ignore-missing', f'--format={格式}', *头, '--not', *已有).decode('utf-8', 'replace')

    坏 = []
    for 行 in 没推过的('%H%x00%h%x00%ae%x00%ce%x00%s', *[x[1] for x in 行们]).split('\n'):
        if not 行:
            continue
        号, 短, 作者, 提交人, 题 = 行.split('\0', 4)
        哪位 = [名 for 名, 是 in (('作者', 露了(作者)), ('提交人', 露了(提交人, True))) if 是]
        if 哪位:
            坏.append((号, 短, '、'.join(哪位), 题))

    标签行, 坏标签 = [x for x in 行们 if x[2].startswith('refs/tags/')], []
    if 标签行:  # 附注标签另记着「打标签的人」
        for 行, (种, 料) in zip(标签行, 逐个读(x[1] for x in 标签行)):
            人 = re.search(rb'^tagger .* <([^<>]*)> ', 料.partition(b'\n\n')[0], re.M) if 种 == b'tag' else None
            if 人 and 露了(人[1].decode('utf-8', 'replace')):
                坏标签.append(行[2][len('refs/tags/'):])
    if 坏 or 坏标签:
        sys.exit(拦下的话(行们, 坏, 坏标签, 没推过的))


def 拦下的话(行们, 坏, 坏标签, 没推过的):
    归 = {}  # 提交号 → 它是哪一行带上去的
    for 本地, 头, 远端, _ in 行们:
        for 号 in 没推过的('%H', 头).split():
            归.setdefault(号, (本地, 远端))
    话 = ['【署名】这次要推的里有写着真邮箱的。仓库是公开的，推上去就收不回，整批先拦下了：']
    改法 = []
    for 号, 短, 哪位, 题 in 坏:
        本地, 远端 = 归[号]
        标签 = 远端.startswith('refs/tags/')
        话.append(f"  {'标签 ' if 标签 else ''}{远端.split('/', 2)[-1]}  {短}  {哪位}  {题}")
        if 本地.startswith('refs/heads/'):
            一条 = f"  python3 工具/查署名.py --改 {本地[len('refs/heads/'):]}"
        elif 标签:
            一条 = '  在它所在的分支上跑 python3 工具/查署名.py --改，再把标签重打在改好的提交上'
        else:
            一条 = '  python3 工具/查署名.py --改'
        if 一条 not in 改法:
            改法.append(一条)
    for 名 in 坏标签:
        话.append(f'  标签 {名}  打标签的人')
        改法.append(f"  git tag -f {名} '{名}^{{commit}}'    # 改成轻标签，指的还是那个提交")
    return '\n'.join([*话, '改法（只换邮箱，内容、日期、说明都不动，合并提交也一样改），改完照原样再推：', *改法])


def 主线上用的():
    for 邮 in git('log', '-50', '--format=%ae', 'origin/main').decode().split():
        if 邮.endswith(隐藏的):
            return 邮.encode()
    sys.exit('【署名】主线上没找到隐藏邮箱。到 GitHub 的邮箱设置里抄那个隐藏邮箱，带着它重新提交。')


def 改(分支):
    """照原样重写还没推出去的提交，只换掉真邮箱（后面接着的提交跟着换上新爹）。直接写提交对象：不重放改动，不会冲突，合并提交照旧"""
    引用 = f'refs/heads/{分支}' if 分支 else 'HEAD'
    头 = git('rev-parse', '--verify', f'{引用}^{{commit}}').strip()
    隐藏邮箱, 新号 = 主线上用的(), {}

    def 改一行(行):
        if 行.startswith(b'parent '):
            return b'parent ' + 新号.get(行[7:], 行[7:])
        人 = 署名行.fullmatch(行)
        if 人 and 露了(人[3].decode('utf-8', 'replace'), 人[1] == b'committer'):
            return 人[1] + b' ' + 人[2] + b' <' + 隐藏邮箱 + b'> ' + 人[4]
        return 行

    for 号 in git('rev-list', '--reverse', '--topo-order', 头.decode(), '--not', '--remotes').split():
        上半, 空, 说明 = git('cat-file', 'commit', 号.decode()).partition(b'\n\n')
        料 = b'\n'.join(改一行(x) for x in 上半.split(b'\n')) + 空 + 说明
        新号[号] = git('hash-object', '-t', 'commit', '-w', '--stdin', 输入=料).strip()
    换了 = sum(1 for 旧, 新 in 新号.items() if 旧 != 新)
    if 换了:
        git('update-ref', '-m', '查署名：换掉真邮箱', 引用, 新号.get(头, 头).decode(), 头.decode())
    print(f'换好了 {换了} 个提交，照原样再推。' if 换了 else '这条分支上没有要换的。')


def main(参):
    if 参[:1] == ['--推']:
        查要推的(参[1], 参[2], sys.stdin.buffer.read().decode('utf-8', 'replace'))
    elif 参[:1] == ['--改']:
        改(参[1] if len(参) > 1 else '')
    else:
        查这一次()


if __name__ == '__main__':
    main(sys.argv[1:])
