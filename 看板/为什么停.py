"""停住的人为什么停下：Claude Code 记在对话里的那句英文，换成一句大白话。认不出的也说得出是「出错停下的」，不把英文原样摆给用户看。

照官方的报错对照表和这台电脑上真见过的原话写（2026-12-23）；同一种毛病它有好几种说法，所以先看它归的类，再看话里的字眼。
"""
import datetime
import re
import zoneinfo

from 北京时间 import 北京

说法 = (                                                       # 从上往下，头一条对得上的
    ('^authentication_failed|/login', '登录到期了，要你去它那儿重新登录'),
    ('^account_on_hold|^oauth_org_not_allowed', '账号登不上了，去它那儿看看怎么说'),
    ('^billing_error|usage credits', '要另外付费的额度没了'),
    ('went to sleep', '电脑睡着过，做到一半停下了'),
    ('ECONN|ENOTFOUND|ETIMEDOUT|[Cc]onnection|[Nn]etwork|reach the API', '网断过，做到一半停下了'),
    ('safeguards', '说的话被 Claude 的安全检查拦下了'),
    ('too long', '聊得太长，装不下了'),
    ('^server_error|^overloaded', 'Claude 那边出了毛病，做到一半停下了'))
别的 = '出错停下了，去看看它最后说了什么'
哪份 = (('5-hour|session', '5 小时的额度'), ('weekly', '这一周的额度'), ('Fable', 'Fable 的额度'), ('Opus', 'Opus 的额度'), ('Sonnet', 'Sonnet 的额度'))
清零 = re.compile(r'resets (?:([A-Z][a-z]{2}) (\d{1,2}) at )?(\d{1,2})(?::(\d{2}))?(am|pm)(?: \(([\w/+-]+)\))?')
刚过 = datetime.timedelta(minutes=10)                            # 原话只写到分钟：清零那会儿又被拒的，说的是刚过去的这一回，不是明天
月们 = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()


def 为什么停(类, 原话, 几时, 现在):
    """类：它自己归的类（rate_limit、server_error……）；几时：那句是什么时候记下的。时间一律毫秒。"""
    if 类 != 'rate_limit':
        return next((说 for 样, 说 in 说法 if re.search(样, f'{类} {原话}')), 别的)
    名 = next((说 for 样, 说 in 哪份 if re.search(样, 原话)), '额度')
    到 = _清零于(原话, 几时)
    if 到 and 现在 >= 到:
        return f'{名}已经清零，还停着，跟它说声继续'
    return f'{名}用完了' + (f'，{_哪天几点(到, 现在)} 清零' if 到 else '')


def _清零于(原话, 几时):
    """「resets 10:40am (America/Los_Angeles)」「resets Dec 10 at 12am (…)」→ 毫秒；没写、认不出是 None。只写了钟点的，是那句话以后头一回到这个钟点。"""
    中 = 清零.search(原话)
    if not 中:
        return None
    月, 日, 点, 分, 半天, 区 = 中.groups()
    try:
        起 = datetime.datetime.fromtimestamp(几时 / 1000, zoneinfo.ZoneInfo(区) if 区 else None)
        到 = 起.replace(hour=int(点) % 12 + (12 if 半天 == 'pm' else 0), minute=int(分 or 0), second=0, microsecond=0)
        if 月:
            到 = 到.replace(month=月们.index(月) + 1, day=int(日))
            到 = 到 if 到 > 起 - 刚过 else 到.replace(year=到.year + 1)
        elif 到 <= 起 - 刚过:
            到 += datetime.timedelta(days=1)
    except (ValueError, zoneinfo.ZoneInfoNotFoundError):
        return None
    return int(到.timestamp() * 1000)


def _哪天几点(到, 现在):
    到, 今 = (datetime.datetime.fromtimestamp(x / 1000, 北京) for x in (到, 现在))
    天 = (到.date() - 今.date()).days
    return ('' if 天 <= 0 else '明天 ' if 天 == 1 else f'{到.month} 月 {到.day} 日 ') + f'{到:%H:%M}'
