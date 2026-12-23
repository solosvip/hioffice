"""动态和日记那张图（「长河」）要的一份数据：最近十四天的事，和各项目每张工单做到哪了。

只做合成，不读文件、不联网（读数据在 来源.py）。比快照大得多，所以不跟快照一起推：网页按快照里的「日记印」知道变了，才来 /api/diary 取。
时间一律是毫秒，日子是北京时间的「年-月-日」，还没有的是 null。画面拿到的样子：

  印、连上、几天
  件[]      号、项目、名（窗口）、问、答、话、问于、答于、做完于；最近动过的在前。只告知的、用户没答就过去的不算
  进度{}    项目名 → 段[]：名、态（做完 | 在做 | 等你 | 没开始）、件[]：名、态（问答台的工单状态，原样）、完（哪天做完）
            没开「进度」的项目不在里面。一张工单一件，归在幕后的不算，数法和问答台的「进度」一样
"""
import datetime
import hashlib
import json

from 快照 import 北京, 答过

几天 = 14


def 问于(号, 兜底):
    """事号开头就是提问那一刻：20261222-213806-0c2b，写的是电脑所在地的时间。认不出、或比回答还晚（电脑换过时区），就当是回答那一刻问的。"""
    try:
        时 = int(datetime.datetime.strptime(号[:15], '%Y%m%d-%H%M%S').astimezone().timestamp() * 1000)
    except (ValueError, OSError, OverflowError):
        return 兜底
    return min(时, 兜底)


def _起点(现在):
    今天 = datetime.datetime.fromtimestamp(现在 / 1000, 北京).replace(hour=0, minute=0, second=0, microsecond=0)
    return int((今天 - datetime.timedelta(days=几天 - 1)).timestamp() * 1000)


def _等着的(x):
    return {'号': x['号'], '项目': x['项目'], '名': x['窗口'], '问': x['标题'], '答': None, '话': None,
            '问于': 问于(x['号'], x['时间']), '答于': None, '做完于': None}


def _答了的(x):
    果 = x.get('结果')
    return {'号': x['号'], '项目': x['项目'], '名': x['窗口'], '问': x['标题'], '答': x['摘要'], '话': 果['话'] if 果 else None,
            '问于': 问于(x['号'], x['时间']), '答于': x['时间'], '做完于': max(果['时间'], x['时间']) if 果 else None}


def _最后(x):
    return x['做完于'] or x['答于'] or x['问于']


def _段态(件):
    有 = {x['态'] for x in 件} - {'不做'}
    if '等你' in 有:
        return '等你'
    if 有 == {'做完'}:
        return '做完'
    return '在做' if 有 & {'做完', '在做'} else '没开始'


def _一项(进度):
    段们, 见过 = [], set()
    for 段 in 进度['段']:
        件 = []
        for 单 in (单 for x in 段['件'] for 单 in x.get('单', [])):
            if 单['号'] not in 见过:            # 一张工单写在两件事底下的，只算先出现的那次
                见过.add(单['号'])
                件.append({'名': 单['名'], '态': 单['态'], '完': 单['完'] or None})
        段们.append({'名': 段['名'], '态': _段态(件), '件': 件})
    return 段们


def _盖印(果):
    return {'印': hashlib.sha1(json.dumps(果, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12], **果}


def 空的(连上):
    return _盖印({'连上': 连上, '几天': 几天, '件': [], '进度': {}})


def 合成(料, 现在):
    待 = 料['待处理'] if 料['连上'] else []      # 连不上时不拿旧的「在等你」冒充
    藏, 起 = set(料['隐藏']) - {x['项目'] for x in 待}, _起点(现在)
    件 = [_等着的(x) for x in 待] + [_答了的(x) for x in 料['已提交'] if x['项目'] not in 藏 and 答过(x)]
    return _盖印({
        '连上': 料['连上'], '几天': 几天,
        '件': sorted((x for x in 件 if _最后(x) >= 起), key=lambda x: (_最后(x), x['号']), reverse=True),
        '进度': {名: _一项(份) for 名, 份 in sorted(料['进度'].items()) if 名 not in 藏},
    })
