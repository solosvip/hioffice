"""总控手上那两条命令（派人.py、定时.py）怎么进来。和网页跟总控说话的那几条（总控入口.py）分开：网页来的一律不收，口令也另是一个，只写在总控的家里。

三样都对才收：不是浏览器发的（浏览器会写明从哪一页来，命令不写）；口令对，每次开服务换新的；是总控那一格发的（命令报上自己在 Rex 哪一格），
派出去的人拿同一条命令再开人，就过不了这一道。防不住的：本机的程序成心去读那份口令、冒充那一格。
"""
import hmac
import json
import os
import shlex
import sys
import traceback
from pathlib import Path

import 总控的家
from 总控入口 import 最大, 新口令
from 总控连线 import 不成
from 定时的活 import 定时的活
from 日志 import 记

钥匙 = '.派人.json'
做法 = {
    '/api/crew/open': lambda 服, 料: 服.总控.人手.开(料),
    '/api/crew/see': lambda 服, 料: 服.总控.人手.看(),
    '/api/crew/wait': lambda 服, 料: 服.总控.人手.等(),
    '/api/crew/ask': lambda 服, 料: 服.总控.人手.问(料),
    '/api/crew/close': lambda 服, 料: 服.总控.人手.关(料.get('谁'), 料.get('为什么') or '', bool(料.get('算了'))),
    '/api/crew/timer/add': lambda 服, 料: 服.定时.加(料),
    '/api/crew/timer/change': lambda 服, 料: 服.定时.改(料),
    '/api/crew/timer/see': lambda 服, 料: 服.定时.看(),
    '/api/crew/timer/try': lambda 服, 料: 服.定时.试(料),
    '/api/crew/timer/stop': lambda 服, 料: 服.定时.停(料),
}
命令们 = {'派人': '总控派人只走这一条', '定时': '总控定到点自己开工的活只走这一条'}


def 备好(服):
    """看板服务开起来时叫一回。钥匙和命令每回都重写：口令换了，端口、程序在哪也可能换了。只看模式不写，那时资料夹是别人的。"""
    服.派人口令 = 新口令()
    if 服.只看 or not hasattr(服.总控, '人手'):                     # 样例模式的总控是假的，派不了人
        return
    家 = 服.总控.家
    料 = {'网址': f'http://127.0.0.1:{服.server_address[1]}', '口令': 服.派人口令}
    try:
        总控的家.备好(家)                                       # 总控一直开在 Rex 里、只升级了 hioffice 的，它下回压缩对话时就读到新的
        _写(家 / 钥匙, json.dumps(料, ensure_ascii=False), 0o600)
        for 名, 干什么 in 命令们.items():
            命令 = ' '.join(shlex.quote(str(x)) for x in (sys.executable, '-B', Path(__file__).resolve().with_name(f'{名}.py'), 家))
            _写(家 / 名, f'#!/bin/sh\n# {干什么}。hioffice 每次打开都会重写它，别改\nexec {命令} "$@"\n', 0o700)
    except OSError as e:
        记(f'总控的命令没写成，它这回派不了人，也定不了到点的活：{e}')
    服.定时 = 定时的活(家.parent, 服.总控.人手.取记录)
    服.定时.开跑()


def _写(路径, 字, 权):
    临时 = 路径.with_name(f'.{路径.name}.tmp')
    临时.unlink(missing_ok=True)
    with open(os.open(临时, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 权), 'w', encoding='utf-8') as f:      # 一建出来别人就读不到，不是写完再改
        f.write(字)
    os.replace(临时, 路径)


def _不收(头, 路, 服, 长):
    if 路 not in 做法 or not hasattr(服.总控, '人手'):
        return 404, 'not found'
    if any(k in 头 for k in ('Origin', 'Referer', 'Sec-Fetch-Site', 'Sec-Fetch-Mode')):
        return 403, 'origin'
    if (头.get('Content-Type') or '') != 'application/json':
        return 415, '只收 JSON'
    if not hmac.compare_digest((头.get('X-Hioffice-Crew') or '').encode('utf-8', 'replace'), 服.派人口令.encode()):
        return 401, '口令不对'
    if 服.只看:
        return 403, '现在是只看模式，派不了人'
    return (413, '太长了') if 长 > 最大 else None


def 收(处理, 路):
    """一条命令 → (码, 回什么)。"""
    头, 服 = 处理.headers, 处理.server
    长 = 头.get('Content-Length') or ''
    if not 长.isdecimal():
        return 400, {'错': '请求没写长度'}
    身, 错 = 处理.rfile.read(min(int(长), 16 * 最大)), _不收(头, 路, 服, int(长))
    if 错:
        return 错[0], {'错': 错[1]}
    try:
        料 = json.loads(身)
        if not isinstance(料, dict):
            return 400, {'错': '内容认不出来'}
        if not 服.总控.是它那一格(料.get('格')):
            return 403, {'错': '这条命令只有总控能用。你要人手，跟派你活的说'}
        return 200, 做法[路](服, 料)
    except ValueError:
        return 400, {'错': '内容认不出来'}
    except 不成 as e:
        return e.码, {'错': e.话}
    except Exception:                                         # noqa: BLE001
        记(traceback.format_exc())
        return 500, {'错': 'hioffice 自己出错了，日志里记着。跟用户说一声'}
