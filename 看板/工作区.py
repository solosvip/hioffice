"""放工作区的文件夹算哪个项目，删掉的工作区原来是谁的。
人在工作区里面，问 git 就有答案（来源.py 问）；这里管 git 答不上来的。只看文件，不起 git：一个文件夹里几十个工作区，挨个问要很久。"""
import re
from pathlib import Path


def 仓库名(公共):
    """git 的公共目录 → 项目名，就是主文件夹的名字。"""
    公共 = Path(公共)
    return 公共.parent.name if 公共.name == '.git' else re.sub(r'\.git$', '', 公共.name)


def _子夹们(夹):
    try:
        return [x for x in 夹.iterdir() if x.is_dir()]
    except OSError:
        return []


def _谁的工作区(夹):
    """主仓库的公共目录；夹不是工作区就是 None。工作区里的 .git 是个小文件，git 在里面写着它挂在主仓库的哪里。"""
    try:
        中 = re.match(r'gitdir:\s*(.+)', (夹 / '.git').read_text(encoding='utf-8'))
    except (OSError, UnicodeDecodeError):
        return None
    挂在 = 中 and (夹 / 中[1].strip()).resolve()
    return 挂在.parent.parent if 挂在 and 挂在.parent.name == 'worktrees' else None


def _是主仓库(夹):
    return (夹 / '.git').exists() and not _谁的工作区(夹)


def 放的是谁的(夹):
    """专门放工作区的文件夹 → 那个项目的名字。里面有主仓库（平常放项目的地方）、或工作区是几个仓库的，说不准，None。"""
    里 = _子夹们(夹)
    主们 = {主 for 主 in map(_谁的工作区, 里) if 主}
    return 仓库名(主们.pop()) if len(主们) == 1 and not any(map(_是主仓库, 里)) else None


def 像谁的(名, 夹, 随便什么尾巴=False):
    """按名字猜：夹里哪个仓库的名字是它的开头，取最长的（甲、甲-乙 都在，甲-乙-修 算甲-乙的）。
    平常后面得跟着 wt、worktree 这样的字才算；随便什么尾巴：已经知道它是删掉的工作区了，不挑。"""
    尾 = r'[-_.].+' if 随便什么尾巴 else r'[-_.](wt|worktrees?)([-_.].*)?'
    if not re.fullmatch('.+' + 尾, 名):       # 多半一看名字就知道不是，不用翻文件夹
        return None
    return max((x.name for x in _子夹们(夹) if re.fullmatch(re.escape(x.name) + 尾, 名) and _是主仓库(x)), key=len, default=None)
