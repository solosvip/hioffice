"""假 Rex 的标签：里面几格怎么摆，用户眼前的那个窗口停在哪一个。

窗口的脾气照 2026-12-23 真机量的编：它自己记着每个会话停在哪个标签，服务那头改了它不跟；它翻到一个会话、换了一个标签，就告诉服务自己停在哪；
「下一个标签」翻过头，就跑进隔壁会话的头一个标签，「上一个」跑进隔壁的最后一个。
报给服务要一会儿才到：机器忙的时候，服务记着的还是上一回的（规矩['晚几眼']：再被问几回停在哪才记下）。
"""


def 量(点, 左=0, 上=0, 宽=1, 高=1):
    """给每一块算上占多大：rect 是左、上、宽、高，整页是 0 0 1 1。"""
    if 'split' not in 点:
        return {**点, 'rect': [左, 上, 宽, 高]}
    刀, 占 = 点['split'], 点['split']['ratio']
    横 = 刀['direction'] == 'horizontal'
    前 = 量(刀['before'], 左, 上, 宽 * 占 if 横 else 宽, 高 if 横 else 高 * 占)
    后 = 量(刀['after'], 左 + 宽 * 占 if 横 else 左, 上 if 横 else 上 + 高 * 占, 宽 * (1 - 占) if 横 else 宽, 高 if 横 else 高 * (1 - 占))
    return {'rect': [左, 上, 宽, 高], 'split': {**刀, 'before': 前, 'after': 后}}


def 有它(点, 号):
    return 点.get('block_id') == 号 or 'split' in 点 and (有它(点['split']['before'], 号) or 有它(点['split']['after'], 号))


def 改排(点, 号, 换成):
    """把树上那一格换成别的；换成 None 是关掉它，旁边那块占满空出来的。"""
    if 点.get('block_id') == 号:
        return 换成
    if 'split' not in 点:
        return 点
    前, 后 = (改排(点['split'][边], 号, 换成) for 边 in ('before', 'after'))
    return {'split': {**点['split'], 'before': 前, 'after': 后}} if 前 and 后 else 前 or 后


def 服务记的(会):
    """服务记着这个会话停在哪个标签；那个标签关了就算头一个。"""
    们 = [w['id'] for w in 会['窗']]
    return 会['停在'] if 会.get('停在') in 们 else (们 or [None])[0]


def 选(样, 会, 窗号=None):
    """窗口停到这个会话的这个标签上，并且告诉服务。没说哪个标签，就是它上回停的那个；头一回来，照服务记的。"""
    眼 = 样.setdefault('眼前', {'停在': {}})
    眼['会话'], 眼['停在'][会['id']] = 会['id'], 窗号 or 眼['停在'].get(会['id']) or 服务记的(会)
    晚 = 样['规矩'].get('晚几眼', 0)
    if 晚:
        会.setdefault('在路上', []).append([晚, 眼['停在'][会['id']]])
    else:
        会['停在'] = 眼['停在'][会['id']]


def 看一眼(会):
    """服务被问了一回这个会话停在哪：报在路上的走近一步，到了的记下。"""
    路 = 会.get('在路上') or []
    for 报 in 路:
        报[0] -= 1
    while 路 and 路[0][0] <= 0:
        会['停在'] = 路.pop(0)[1]


def 走(样, 动作, 几):
    步 = {'client.tab.next': 1, 'client.tab.previous': -1}[动作]
    for _ in range(int(几)):
        会们 = 样['会话']
        会 = next(s for s in 会们 if s['id'] == 样['眼前']['会话'])
        们 = [w['id'] for w in 会['窗']]
        到 = 们.index(样['眼前']['停在'][会['id']]) + 步
        if 0 <= 到 < len(们):
            选(样, 会, 们[到])
        else:
            隔壁 = 会们[(会们.index(会) + 步) % len(会们)]
            选(样, 隔壁, 隔壁['窗'][0 if 步 > 0 else -1]['id'])
