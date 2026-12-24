"""网页能让这台电脑动起来、或改用户设置的几条地址怎么收：跟总控说话的四条，让 Rex 翻到谁那一格的一条，设置页改楼层和分类的一条。总控能在用户电脑上动手，别的网页哪怕只骗进来一句，
也等于替用户下命令（ADR-0004、0007）。

所以一道一道查：Host 只认本机这两个名字（服务.py 里每个请求都先查）；Origin 只认自己这一页；只收 JSON；还要带口令。
口令每次开服务新生成，只写在我们自己发的网页里，别的网站读不到。没有一条放开跨站读取，浏览器替别的网站先来问「许不许」也不答应。
"""
import hmac
import json
import re
import secrets
import traceback

from 总控连线 import 不成
from 日志 import 记

最大 = 64 * 1024
做法 = {
    '/api/boss/say': lambda 服, 料: 服.总控.说(料.get('说'), 料.get('号') or '', 料.get('替') or ''),
    '/api/boss/call': lambda 服, 料: 服.总控.叫它来(),
    '/api/boss/show': lambda 服, 料: 服.总控.去看(),
    '/api/boss/role': lambda 服, 料: 服.总控.换(料.get('工具'), 料.get('模型')),
    '/api/people/show': lambda 服, 料: 服.切过去(str(料.get('名') or '')),
    '/api/floors': lambda 服, 料: 服.改表(料),
}


def 新口令():
    return secrets.token_urlsafe(32)


def 口令句(口令):
    """插进网页的一句：网页自己的脚本从这儿拿口令。"""
    return f'<script>window.__总控口令="{口令}"</script>'


def 只许自己的脚本(页):
    """要发出去的网页 → (页, 回应头)。文件里原有的每个 <script 都写上一个号，每回新生成；没有号的，浏览器不跑。

    网页里到处是别的 AI 写的标题和话，哪处漏了转义，夹在里面的脚本就能拿着口令替用户给总控下命令。转义要写对几十处，这一道只在这里。
    也不让别的网站把这一页套在自己里面，骗用户点总控的按钮。
    """
    号 = secrets.token_urlsafe(16)
    页 = re.sub(rb'<script(?=[\s>])', f'<script nonce="{号}"'.encode(), 页, flags=re.I)
    return 页, {'Content-Security-Policy': f"script-src 'self' 'nonce-{号}'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"}


def 外人连的(头):
    """别的网站读不到推送，可光是连上就算有人在看，会把总控叫出来。浏览器自己会写明从哪来的；没写的（命令行）照给。"""
    return 头.get('Sec-Fetch-Site') in ('cross-site', 'same-site') or 头.get('Origin') not in (None, f'http://{头.get("Host")}')


def _不收(头, 路, 口令, 只看, 长):
    """哪一道没过：(码, 话)；都过了是 None。口令不对时不说是哪里不对，也不记日志。"""
    if 路 not in 做法:
        return 404, 'not found'
    if 头.get('Origin') != f'http://{头.get("Host")}':
        return 403, 'origin'
    if (头.get('Content-Type') or '').split(';')[0].strip().lower() != 'application/json':
        return 415, '只收 JSON'
    if not hmac.compare_digest((头.get('X-Hioffice-Key') or '').encode('utf-8', 'replace'), 口令.encode()):
        return 401, '这一页是旧的，刷新一下再说'
    if 只看:
        return 403, '现在是只看模式，只能看，动不了'
    if 长 > 最大:
        return 413, '太长了'
    return None


def 收(处理, 路):
    """一次提交 → (码, 回什么)。不收的也先把送来的读掉再回话，不然浏览器只看到连接断了。"""
    头, 服 = 处理.headers, 处理.server
    长 = 头.get('Content-Length') or ''
    if not 长.isdecimal():
        return 400, {'错': '请求没写长度'}
    长 = int(长)
    身 = 处理.rfile.read(min(长, 16 * 最大))
    错 = _不收(头, 路, 服.口令, 服.只看, 长)
    if 错:
        return 错[0], {'错': 错[1]}
    try:
        料 = json.loads(身)
    except ValueError:
        料 = None
    if not isinstance(料, dict):
        return 400, {'错': '内容认不出来'}
    try:
        return 200, {'好': True, **做法[路](服, 料)}
    except 不成 as e:
        return e.码, {'错': e.话}
    except Exception:                                         # noqa: BLE001
        记(traceback.format_exc())
        return 500, {'错': 'hioffice 自己出错了，日志里记着'}
