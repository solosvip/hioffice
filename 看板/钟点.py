"""定时任务写的那些钟点：上一个、下一个是什么时候，一段时间里有哪几个，多久跑一次怎么说。

单子上写的是这台电脑的时间，这里收和给的 datetime 也都是；只有「多久一次」是说给人听的，一律换成北京时间（用户 12-12 定）。
"""
import datetime

from 北京时间 import 北京

周几 = '一二三四五六日'
看几天 = 6                 # 画面上除了今天，再往前看几天的点


def _那天的(一, 日):
    """StartCalendarInterval 的一项在那天有哪几个点；没写的那项是「每」。"""
    if 一.get('Month', 日.month) != 日.month or 一.get('Day', 日.day) != 日.day or 一.get('Weekday', 日.isoweekday()) % 7 != 日.isoweekday() % 7:
        return []
    return [datetime.datetime.combine(日, datetime.time(时, 刻)) for 时 in ([一['Hour']] if 'Hour' in 一 else range(24))
            for 刻 in ([一['Minute']] if 'Minute' in 一 else range(60))]


def _们(定):
    return 定 if isinstance(定, list) else [定]


def _找(定, 现, 往, 要, 挑):
    """从今天起一天天往前（-1）或往后（1）找，每一项找到第一个要的，再在各项里挑一个。"""
    出 = []
    for 一 in _们(定):
        for 几天 in range(367):
            有 = [t for t in _那天的(一, 现.date() + datetime.timedelta(days=往 * 几天)) if 要(t)]
            if 有:
                出.append(挑(有))
                break
    return 挑(出) if 出 else None


def 上一个点(定, 现):
    return _找(定, 现, -1, lambda t: t <= 现, max)


def 下一个点(定, 现):
    return _找(定, 现, 1, lambda t: t > 现, min)


def 段里的(定, 从, 到):
    """[从, 到) 里的点，按先后。"""
    天们 = [从.date() + datetime.timedelta(days=i) for i in range((到.date() - 从.date()).days + 1)]
    return sorted({t for 一 in _们(定) for 日 in 天们 for t in _那天的(一, 日) if 从 <= t < 到})


def _哪些周几(们):
    """{0, 1, 2, 3, 4} → 周一到周五；{0, 2} → 周一、周三；七天都有 → 每天。"""
    排 = sorted(们)
    if len(排) == 7:
        return '每天'
    if len(排) > 2 and 排[-1] - 排[0] == len(排) - 1:
        return f'周{周几[排[0]]}到周{周几[排[-1]]}'
    return '、'.join(f'周{周几[i]}' for i in 排)


def _定点说法(定, 现):
    段, 日子 = {}, {}                          # 日子：同一个钟点落在哪些周几
    for 一 in _们(定):
        点 = 下一个点(一, 现)
        if 'Hour' not in 一:
            return '每小时' if 'Minute' in 一 else '每分钟'
        if 点 is None:
            continue
        北 = 点.astimezone(北京)
        钟 = f'{北.hour}:{北.minute:02d}'
        if 'Weekday' in 一:
            日子.setdefault(钟, set()).add(北.weekday())
        else:
            段.setdefault(f'每年 {北.month} 月 {北.day} 日' if 'Month' in 一 else f'每月 {北.day} 号' if 'Day' in 一 else '每天', []).append(北)
    for 钟, 们 in 日子.items():
        段.setdefault(_哪些周几(们), []).append(datetime.datetime.strptime(钟, '%H:%M'))
    return '，'.join(f'{前} ' + '、'.join(dict.fromkeys(f'{t.hour}:{t.minute:02d}' for t in sorted(钟们, key=lambda t: (t.hour, t.minute))))
                    for 前, 钟们 in 段.items()) or '不会再跑'


def _隔多久(秒):
    for 一个, 叫 in ((86400, '天'), (3600, '小时'), (60, '分钟')):
        if 秒 >= 一个 and 秒 % 一个 == 0:
            return f'每 {秒 // 一个} {叫}'
    return f'每 {秒} 秒'


def 哪种(单, 现):
    """(类, 多久一次)。类：定点（每天、每周到点跑）| 常跑（隔一阵就跑）| 一直（一直开着）| 盯着（文件夹一变就跑）| 开机。"""
    定, 隔 = 单.get('StartCalendarInterval'), 单.get('StartInterval')
    if 单.get('KeepAlive') is True:
        return '一直', '一直开着'
    if 定:
        说 = _定点说法(定, 现)
        return ('常跑' if 说 in ('每小时', '每分钟') else '定点'), 说
    if 隔:
        return '常跑', _隔多久(隔)
    if 单.get('WatchPaths') or 单.get('QueueDirectories'):
        return '盯着', '文件夹一变就跑'
    return '开机', '开机跑一次'
