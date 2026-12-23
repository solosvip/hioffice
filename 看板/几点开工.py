"""「每天 20:00」「周一到周五 9:00、18:00」这种北京时间的写法 → 一个个点，再换成系统定时认的写法（这台电脑的时间）。

一个点：{ 周（0 是周一，每天的是 None）, 时, 分 }。时刻一律是毫秒。
换算只对「下一回」作数：换夏令时以后差一小时，周几也可能跟着变，所以看板开着时隔一阵重算一遍（装定时.py 的 对表）。
"""
import datetime
import re

from 北京时间 import 北京
from 总控连线 import 不成
from 钟点 import 周几

最多几回 = 6                                # 一天里。每回都要花额度
怎么写 = '写成「每天 20:00」「周一到周五 9:00、18:00」「周一、周四 9:00」这样，北京时间，用 24 小时的钟点'
几种天 = {'每天': [None], '工作日': [0, 1, 2, 3, 4], '周末': [5, 6]}


def 认(写的):
    点们 = []
    for 段 in re.split('[，,；;]', 写的 if isinstance(写的, str) else ''):
        中 = re.fullmatch(r'\s*(\D+?)\s*(\d.*?)\s*', 段)
        if not 中:
            raise 不成(f'看不懂「{段.strip()}」。{怎么写}', 400)
        天们, 钟们 = _哪些天(中[1]), [_钟点(x) for x in re.split(r'\s*[、和]\s*|\s+', 中[2])]
        点们 += [{'周': 周, '时': 时, '分': 分} for 周 in 天们 for 时, 分 in 钟们]
    每天的 = {(x['时'], x['分']) for x in 点们 if x['周'] is None}
    点们 = [x for i, x in enumerate(点们) if x not in 点们[:i] and (x['周'] is None or (x['时'], x['分']) not in 每天的)]      # 写重了的只算一回
    几回 = max(sum(x['周'] in (None, 天) for x in 点们) for 天 in range(7))
    if 几回 > 最多几回:
        raise 不成(f'一天 {几回} 回太多了，最多 {最多几回} 回：每回都要花额度', 400)
    return 点们


def _哪些天(写的):
    写的 = re.sub(r'\s', '', 写的)
    if 写的 in 几种天:
        return 几种天[写的]
    出 = []
    for 块 in re.split('[、和]', 写的):
        中 = re.fullmatch('每?周?([一二三四五六日天])(?:[到至~-]周?([一二三四五六日天]))?', 块)
        if not 中 or not re.match('每?周', 写的):
            raise 不成(f'看不懂「{写的}」是哪几天。{怎么写}。每月几号的还不会', 400)
        头, 尾 = [周几.index((x or 中[1]).replace('天', '日')) for x in (中[1], 中[2])]
        出 += range(头, 尾 + 1) if 头 <= 尾 else [*range(头, 7), *range(尾 + 1)]        # 周六到周一，跨过周日的也认
    return list(dict.fromkeys(出))


def _钟点(写的):
    中 = re.fullmatch('([0-9]{1,2})[:：]([0-9]{2})', 写的)
    if not 中 or int(中[1]) > 23 or int(中[2]) > 59:
        raise 不成(f'看不懂「{写的}」是几点。{怎么写}', 400)
    return int(中[1]), int(中[2])


def _挨着的(点, 现, 往):
    """这个点离 现 最近的那一回：往 是 1 找后面的，-1 找前面的，正好是这一刻的算前面的。"""
    今 = datetime.datetime.fromtimestamp(现 / 1000, 北京)
    for 几天 in range(9):
        t = (今 + datetime.timedelta(days=往 * 几天)).replace(hour=点['时'], minute=点['分'], second=0, microsecond=0)
        if 点['周'] in (None, t.weekday()) and (t > 今 if 往 > 0 else t <= 今):
            return t
    raise AssertionError('九天里总有一回')


def 下一回(点们, 现):
    return int(min(_挨着的(x, 现, 1) for x in 点们).timestamp() * 1000)


def 上一回(点们, 现):
    return int(max(_挨着的(x, 现, -1) for x in 点们).timestamp() * 1000)


def 给系统(点们, 现):
    """→ StartCalendarInterval。照每个点的下一回换：那时候这台电脑的钟是几点、周几，就写几点、周几。"""
    出 = []
    for 点 in 点们:
        当地 = _挨着的(点, 现, 1).astimezone()
        项 = {'Hour': 当地.hour, 'Minute': 当地.minute, **({} if 点['周'] is None else {'Weekday': 当地.isoweekday() % 7})}
        出 += [] if 项 in 出 else [项]
    return 出
