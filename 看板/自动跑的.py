"""哪些文件「自己会跑起来」：AI 一开工、一动手就跑的钩子和外接工具，git 的钩子，系统定时要跑的脚本。没人看着的窗口关在沙箱里，可要是改得了这些，
等于在沙箱外面跑代码。所以活单准它动的那一圈里，也要把这些扣掉（开工窗.py 写进沙箱和权限两处）。

查(圈们) → { 扣掉: [圈里写不得的], 不行: [整个圈都不行的] }，都是完整路径。扣哪些：
  钩子、外接工具的脚本所在的整个文件夹：它会用到旁边别的文件，只护它自己那一份不够。脚本直接搁在家里、「文稿」、桌面、下载这几处的，只算那一份
  系统定时要跑的脚本：只算那一份，不然一个项目里有它，整个项目就都动不了
  圈在哪个项目里、圈里有哪个项目，那个项目自己放钩子和设置的几处（项目里的几处）
只认得出命令里写明了路径的。项目别的脚本（以后有人去跑才跑）不算。
"""
import json
import plistlib
import re
import shlex
from pathlib import Path

项目里的几处 = ('.claude', '.codex', '.githooks', '.husky', '.vscode', '.mcp.json', '.envrc', '.git/hooks', '.git/config')
宽的 = ('', 'Documents', 'Desktop', 'Downloads')


def 查(圈们):
    家, 圈们 = Path.home().resolve(), [Path(x).resolve() for x in 圈们]
    项目们 = sorted({p for 圈 in 圈们 for p in (*_在哪些里面(圈, 家), *里面的项目(圈))})
    写不得 = {脚本 if 脚本.parent in {家 / x for x in 宽的} else 脚本.parent for 脚本 in _钩子们(家, 项目们)}
    写不得 |= {p / x for p in 项目们 for x in 项目里的几处} | set(_系统要跑的(家))
    写不得 = {x for x in 写不得 if not 写不得 & set(x.parents)}                 # 已经在另一处里面的，不用再写一遍
    return {'扣掉': sorted(str(x) for x in 写不得 if any(圈 in x.parents for 圈 in 圈们)),
            '不行': sorted(str(圈) for 圈 in 圈们 if any(圈 == x or x in 圈.parents for x in 写不得))}


def 里面的项目(夹, 几层=2):
    """往下两层，哪几个文件夹是一个项目（里面有 .git）。它自己不算，藏着的不看。"""
    出, 这层 = [], [夹]
    for _ in range(几层):
        下层 = []
        for 上 in 这层:
            try:
                下层 += [x for x in sorted(上.iterdir()) if not x.name.startswith('.') and x.is_dir() and not x.is_symlink()]
            except OSError:                                 # 不是文件夹、不让看的
                continue
        出 += [x for x in 下层 if (x / '.git').exists()]
        这层 = [x for x in 下层 if x not in 出]
    return 出


def _在哪些里面(圈, 家):
    """圈自己、和从它往上到家目录为止，是项目的那几个。圈是个文件夹的话它自己总算一个：现在没有 .claude，也不能让它建一个出来。"""
    return [x for x in (圈, *圈.parents) if (x == 圈 and x.is_dir()) or (家 in x.parents and any((x / y).exists() for y in ('.git', '.claude', '.codex')))]


# ── 从设置里认出脚本 ──

def _钩子们(家, 项目们):
    for 文件, 项目 in [(家 / '.claude/settings.json', None), (家 / '.claude/settings.local.json', None), (家 / '.codex/hooks.json', None),
                     (家 / '.claude.json', None),
                     *((p / x, p) for p in 项目们 for x in ('.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.mcp.json'))]:
        try:
            表 = json.loads(文件.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            continue
        for 命令 in _命令们(表):
            yield from _脚本们(命令, 家, 项目)
    try:                                                      # Codex 的外接工具写在这份里，不是 JSON：引号里的一段段拿来认，是真有的文件才算
        段们 = re.findall(r'"([^"\n]+)"', (家 / '.codex/config.toml').read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return
    for 段 in 段们:
        yield from _脚本们(shlex.quote(段), 家)


def _命令们(物):
    """设置里每一处「command」，不管在第几层：钩子的、底下状态栏的、外接工具的（脚本多半在 args 里），都是自己会跑的。"""
    if isinstance(物, dict):
        if isinstance(物.get('command'), str) and isinstance(物.get('args'), list):
            yield from (shlex.quote(x) for x in 物['args'] if isinstance(x, str))
        for k, v in 物.items():
            if k == 'command' and isinstance(v, str):
                yield v
            else:
                yield from _命令们(v)
    elif isinstance(物, list):
        for x in 物:
            yield from _命令们(x)


def _脚本们(命令, 家, 项目=None):
    """一句命令里写到的、真有的那几个文件。sh -c '…' 里面再拆一层。"""
    try:
        字们 = shlex.split(命令)
    except ValueError:
        字们 = 命令.split()
    for 字 in 字们:
        真 = re.sub(r'\$\{?HOME\}?|^~(?=/)', lambda _: str(家), 字.strip(';&|()'))
        真 = re.sub(r'\$\{?CLAUDE_PROJECT_DIR\}?', lambda _: str(项目), 真) if 项目 else 真
        路 = Path(真) if 真.startswith('/') else 项目 / 真 if 项目 else None
        if 路 and _有(路):
            yield from {路.parent.resolve() / 路.name, 路.resolve()}      # 换掉那个快捷方式，和改它指着的那份，一样危险
        elif re.search(r'\s', 字) and 字 != 命令:
            yield from _脚本们(字, 家, 项目)


def _有(路):
    try:
        return Path(路).is_file()
    except (OSError, ValueError):                             # 长长一段话当成名字去问，系统会嫌太长
        return False


def _系统要跑的(家):
    for 单 in (家 / 'Library/LaunchAgents').glob('*.plist'):
        try:
            表 = plistlib.loads(单.read_bytes())
            字们 = [*(表.get('ProgramArguments') or []), 表.get('Program') or '']
        except Exception:                                     # noqa: BLE001  写坏的单子系统自己也不会跑
            continue
        for 字 in filter(lambda x: isinstance(x, str), 字们):
            yield from _脚本们(shlex.quote(字) if _有(字) else 字, 家)
