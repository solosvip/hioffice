"""一组人在一屏里怎么摆（用户 2026-12-23 定）：一组一个标签，组长在左边占大格，组员在右边。组员一个就占满，两三个上下排，
四个两行两列，再多还是两列、往下加。只有一个人就是整页。

这里只算，不碰 Rex。排法是一棵树，照 rex window inspect --json 说的来：一格是 { block_id }；切了一刀的是 { split: { direction,
ratio, before, after } }，direction 是 horizontal（左右两半）或 vertical（上下两半），ratio 是前一半（左、上）占几成。
"""
组长占 = .55


def 格们(点):
    刀 = 点.get('split')
    return 格们(刀['before']) + 格们(刀['after']) if 刀 else [点['block_id']]


def _几份(点, 方向):
    """这一块顺着这个方向要分几份：同方向的一刀，两边相加；另一个方向的，取多的那边。"""
    刀 = 点.get('split')
    if not 刀:
        return 1
    前, 后 = _几份(刀['before'], 方向), _几份(刀['after'], 方向)
    return 前 + 后 if 刀['direction'] == 方向 else max(前, 后)


def _该占(刀, 组长格):
    """这一刀的前一半该占几成：左右一刀、一边正好是组长那一格的，组长占大的；别的照份数平分。"""
    for 边, 占 in (('before', 组长占), ('after', 1 - 组长占)):
        if 组长格 and 刀['direction'] == 'horizontal' and 刀[边].get('block_id') == 组长格:
            return 占
    前, 后 = _几份(刀['before'], 刀['direction']), _几份(刀['after'], 刀['direction'])
    return 前 / (前 + 后)


def 歪的(点, 组长格):
    """哪几刀没切匀：[(方向, 边线前面挨着的一格, 边线后面挨着的一格, 前一半该占几成)]。"""
    刀 = 点.get('split')
    if not 刀:
        return []
    前, 后, 该 = 刀['before'], 刀['after'], _该占(刀, 组长格)
    这刀 = [(刀['direction'], 格们(前)[-1], 格们(后)[0], 该)] if abs(刀['ratio'] - 该) > .005 else []
    return 这刀 + 歪的(前, 组长格) + 歪的(后, 组长格)


def _匀好的(点, 组长格, 左=0, 上=0, 宽=1, 高=1):
    """都切匀了的话，每一格在哪、多大：[(格, 左, 上, 宽, 高)]，整页是 0 0 1 1。"""
    刀 = 点.get('split')
    if not 刀:
        return [(点['block_id'], 左, 上, 宽, 高)]
    占 = _该占(刀, 组长格)
    if 刀['direction'] == 'horizontal':
        return _匀好的(刀['before'], 组长格, 左, 上, 宽 * 占, 高) + _匀好的(刀['after'], 组长格, 左 + 宽 * 占, 上, 宽 * (1 - 占), 高)
    return _匀好的(刀['before'], 组长格, 左, 上, 宽, 高 * 占) + _匀好的(刀['after'], 组长格, 左, 上 + 高 * 占, 宽, 高 * (1 - 占))


def 下一刀(树, 组长格, 还要):
    """再来一个人，拆哪一格：(那一格, 往哪边拆, 新的占百分之几)。还要：连他在内，这一回还有几个人要放进来。
    先只看怎么拆，大小放完了一起调。拆最大的那格；一样大的拆最下面、最左边的，读起来是一行一行往下。"""
    旁 = [x for x in _匀好的(树, 组长格) if x[0] != 组长格]
    if not 旁:
        return 组长格, 'right', round((1 - 组长占) * 100)
    哪格, _, _, 它宽, _ = max(旁, key=lambda x: (round(x[3] * x[4], 3), round(x[2], 3), -x[1]))
    通栏 = 它宽 > .9 * (max(左 + 宽 for _, 左, _, 宽, _ in 旁) - min(x[1] for x in 旁))
    return 哪格, 'right' if 通栏 and len(旁) + 还要 >= 4 else 'below', 50
