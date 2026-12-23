"""从定时任务自己的日志里看出两件事：最后一句说了什么、连着哪几回没成。只读，读不到就当没有。

怎么认「哪几回没成」：系统只记着最后一回没成，更早的它不记。日志每行开头写了时间的，隔开半小时以上算另一回；
从最后一回往前数，收尾是同一句话的（数字不一样不要紧）就是同样没成，碰到收尾不一样的就停。
"""
import datetime
import os
import re

只读末尾 = 65536
隔开秒 = 1800
最长 = 120
行首 = re.compile(r'\[?(\d{4})[-/](\d\d)[-/](\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?[^\s\]]*\]?\s*(.*)')


def 最新的(路径们):
    """几个日志里最后写过的那个：(路径, 什么时候写的)；都读不到是 (None, None)。空的不算。"""
    有 = []
    for 路 in dict.fromkeys(p for p in 路径们 if p):
        try:
            现 = os.stat(路)
        except OSError:
            continue
        if 现.st_size:
            有.append((现.st_mtime, 路))
    return (max(有)[1], int(max(有)[0] * 1000)) if 有 else (None, None)


def _行们(路径):
    try:
        with open(路径, 'rb') as f:
            f.seek(max(0, os.path.getsize(路径) - 只读末尾))
            return [行.strip() for 行 in f.read().decode('utf-8', 'replace').splitlines() if 行.strip()]
    except OSError:
        return []


def _拆(行):
    """「2026-12-20 09:00:08 没有完成」→（时间, 没有完成）；开头不是时间的是（None, 整行）。日志写的是这台电脑的时间。"""
    中 = 行首.fullmatch(行)
    if not 中:
        return None, 行
    try:
        return datetime.datetime(*(int(x or 0) for x in 中.groups()[:6])).timestamp(), 中[7]
    except ValueError:
        return None, 行


def 看(路径, 现在):
    """(最后一句, 连着没成的那几回[毫秒])；日志不写时间的，第二样是空的。"""
    行们 = [_拆(行) for 行 in _行们(路径)]
    if not 行们:
        return '', []
    话 = 行们[-1][1]
    话 = 话 if len(话) <= 最长 else 话[:最长 - 1] + '…'
    回们 = []                                  # 每一回：[开头的时间, 最后写的时间, 收尾那句]
    for 时, 句 in 行们:
        if 时 is None:
            if 回们:
                回们[-1][2] = 句
        elif 回们 and 0 <= 时 - 回们[-1][1] < 隔开秒:
            回们[-1][1:] = [时, 句]
        else:
            回们.append([时, 时, 句])
    if not 回们 or 回们[-1][1] * 1000 > 现在 + 60000:            # 写的不是这台电脑的时间，不敢用
        return 话, []
    样, 出 = lambda 句: re.sub(r'\d+', '#', 句), []              # noqa: E731
    for 开头, _, 句 in reversed(回们):
        if 样(句) != 样(回们[-1][2]):
            break
        出.append(int(开头 * 1000))
    return 话, 出[::-1]
