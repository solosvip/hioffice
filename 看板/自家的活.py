"""「定时任务」里总控替用户定的那几条，在系统里只有代号和退出码；名字、用户当时怎么说的、每回做成了什么，都在 定时.json 里，在这里对上。

对上(任务们, 资料) → 换好的任务们，别的原样。总控定的那几条：名、干 照账和活单写；话 成了没成都写最近一回说的那句；另有
  自家  { 说过（用户的原话）, 说于, 夹（活单和每回的结果在哪）, 单错（活单写坏了，下一回做不了：哪里不对）, 回们: 最近几回，新的在前 [{ 始, 成, 话, 文件 }] }
  账上  { 该几点跑的: 好 | 坏 }，看板没开着的那几天也填得上
成没成听账的：系统只记最后一回，电脑重开、改了钟点就忘了。只有系统的日志比账新，才听系统的（hioffice 被挪走了，没跑到记账那一步）。
"""
import itertools
import time

import 定时账
import 活单
from 总控连线 import 不成
from 装定时 import 牌头

给几回, 差不多, 隔多久看 = 5, 60_000, 60
看过的 = {}                                                    # 活单的路 → （什么样的时候看的, 几点看的, 看出什么）：认一回要翻好几个文件夹，画面几秒就要一份


def 对上(任务们, 资料):
    if not any(x['号'].startswith(牌头) for x in 任务们 or []):
        return 任务们
    try:
        活们 = {牌头 + x['号']: x for x in 定时账.定时账(资料).读()['活们']}
    except (不成, KeyError, TypeError):                          # 账坏了：先照系统说的写，对表时会记进日志
        return 任务们
    return [_换(x, 活们[x['号']], 资料) if x['号'] in 活们 else x for x in 任务们]


def _换(x, 活, 资料):
    try:
        return _照账(x, 活, 资料)
    except (KeyError, TypeError, AttributeError):               # 账是用户能改的，少写了一样，不能让整块画面跟着没了
        return x


def _照账(x, 活, 资料):
    回们, (干, 单错) = 活['回们'], _看活单(活, 资料)
    出 = {**x, '名': 活['名'], '干': 干, '账上': {str(r['点']): '好' if r['成'] else '坏' for r in 回们},
         '自家': {'说过': 活['依据']['话'], '说于': 活['依据']['时'], '夹': str(定时账.夹(资料, 活)), '单错': 单错,
                '回们': [{k: r[k] for k in ('始', '成', '话', '文件')} for r in 回们[:-给几回 - 1:-1]]}}
    if not 回们 or x['在跑'] or (x['态'] != '好' and (x['动'] or 0) > 回们[-1]['止'] + 差不多):
        return 出
    末 = 回们[-1]
    if 末['成']:
        return {**出, '态': '好', '话': 末['话']}
    连着 = [r['点'] for r in itertools.takewhile(lambda r: not r['成'], reversed(回们))][::-1]
    return {**出, '态': '没跑成', '码': 1, '话': 末['话'], '动': 末['止'], '几次': 连着}


def _看活单(活, 资料):
    """（一句干什么, 哪里写得不对）。用户能直接改活单，改坏了当时就说，不等到半夜才发现。"""
    路 = 定时账.活单(资料, 活)
    try:
        现 = 路.stat()
        印, 旧 = (现.st_mtime_ns, 现.st_size), 看过的.get(路)
        if not 旧 or 旧[0] != 印 or not 0 <= time.monotonic() - 旧[1] < 隔多久看:
            旧 = 看过的[路] = 印, time.monotonic(), _认(路, 资料)
        return 旧[2]
    except (OSError, ValueError):
        return '', '活单读不到了'


def _认(路, 资料):
    try:
        return 活单.认(路.read_text(encoding='utf-8'), 资料)['干'], ''
    except 不成 as e:
        return '', e.话
