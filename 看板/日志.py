"""看板服务的日志：写进资料夹里的 服务.log（超过 1 MB 重来），平时也打到标准错误。

外壳会把开不起来时的标准错误整段摆到窗口上给用户看，所以开起来之前只进文件，屏上只留一句人话。
"""
import sys
import time
from pathlib import Path

_日志 = {'文件': None, '攒着': None}
日志上限 = 1_000_000


def 设日志(文件):
    _日志['文件'] = Path(文件)


def 先别上屏():
    """开起来之前只进日志文件：这时外壳会把标准错误整段摆到窗口上给用户看。"""
    _日志['攒着'] = []


def 上屏():
    """开起来了：攒着的补打出来，以后照常打。"""
    行们, _日志['攒着'] = _日志['攒着'] or [], None
    for 行 in 行们:
        _打(行)


def _打(行):
    try:
        print(行, file=sys.stderr, flush=True)
    except OSError:
        pass                                  # 外壳先没了，那头是断的


def 记(话):
    行 = f'{time.strftime("%m-%d %H:%M:%S")} {话}'
    文件 = _日志['文件']
    if 文件:
        try:
            文件.parent.mkdir(parents=True, exist_ok=True)
            写法 = 'w' if 文件.is_file() and 文件.stat().st_size > 日志上限 else 'a'
            with open(文件, 写法, encoding='utf-8') as f:
                f.write(行 + '\n')
        except OSError:
            pass
    if _日志['攒着'] is None:
        _打(行)
    else:
        _日志['攒着'].append(行)
