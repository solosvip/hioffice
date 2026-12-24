"""看板服务：把看板快照和 原型/ 里的网页发给浏览器和 Mac 外壳。对外约定见 .scratch/看板第一版/真数据接口.md。

只听 127.0.0.1。能写的只有两处：网页跟总控说话、叫 Rex 翻到谁那一格、设置页改楼层和分类的几条（怎么防别的网页冒充见 总控入口.py），总控派人的五条（派人入口.py）。快照两种来法：
--样例 读一个文件（做页面、跑测试用，不碰问答台，总控也是假的）；不带就是真数据（来源.py 读问答台、在岗登记、占用白板，快照.py 合成）。
"""
import argparse
import contextlib
import errno
import importlib
import json
import mimetypes
import os
import queue
import re
import select
import signal
import sys
import tempfile
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlsplit

默认资料 = Path.home() / 'Library' / 'Application Support' / 'hioffice'

try:
    import 占位图标
    import 快照
    import 总控入口
    import 日志
    import 日记
    import 来源
    import 派人入口
    import 楼和分类
    from 存表 import 楼层表, 分类表
    from 总控 import 总控
    from 总控连线 import 不成
    from 日志 import 记
    from 本机服务 import 本机服务
    from 样例总控 import 样例总控
except Exception:                             # 装得不全、文件改坏了。开不起来时屏上的话都会原样给用户看
    默认资料.mkdir(parents=True, exist_ok=True)
    with open(默认资料 / '服务.log', 'a', encoding='utf-8') as f:
        f.write(traceback.format_exc())
    sys.exit('hioffice 的程序文件坏了，开不起来。叫 AI 修好 看板/ 里的文件，再点「再试一次」。')

原型 = (Path(__file__).resolve().parent.parent / '原型').resolve()
首页 = '/原型/我的办公室/index.html'
默认问答台 = 'http://127.0.0.1:46000'
心跳秒 = 15
等许可秒 = 2                # 过了这么久还没看完项目文件夹，多半是系统在问用户许不许：先开起来，画面写「正在接上看板」


class 发布:
    """最新的一份快照。内容变了才叫醒连着的网页：只有「时间」不同不算变，不然每算一次就推一次。
    日记那份大，不推，只在快照里带上它的「日记印」；印变了网页自己来 /api/diary 取。
    总控的样子另算一份，只推给要看它的网页；没人看时是 None。"""

    def __init__(self):
        self.条件 = threading.Condition()
        self.序, self.快照, self.日记, self._印 = 0, None, None, None
        self.总序, self.总控 = 0, None
        self.改表锁 = threading.RLock()        # 合一份快照（连着存回楼层表）和页面上改表，一次只办一件
        self.原样例 = None                      # 样例模式里最近读到的那一份（快照，日记），改了表照它重发

    def 放(self, 新, 日记):
        新 = {**新, '日记印': 日记['印']}
        印 = json.dumps({k: v for k, v in 新.items() if k != '时间'}, ensure_ascii=False, sort_keys=True)
        with self.条件:
            self.快照, self.日记 = 新, 日记
            if 印 != self._印:
                self._印 = 印
                self.序 += 1
                self.条件.notify_all()

    def 放总控(self, 新):
        with self.条件:
            if 新 != self.总控:
                self.总控, self.总序 = 新, self.总序 + 1
                self.条件.notify_all()

    def 等(self, 上次, 秒, 上总=None):
        """等到有新的，或者等够了。上总：上回看到的总控是第几份，不看总控的不给。"""
        with self.条件:
            self.条件.wait_for(lambda: self.序 != 上次 or (上总 is not None and self.总控 and self.总序 != 上总), timeout=秒)
            return self.序, self.快照, self.总序, self.总控


def 插一句(页, 答题端口, 口令):
    """网页自己的脚本跑起来之前就要知道是不是真数据、跟总控说话的口令是什么，所以放在 <head> 最前。"""
    句 = (f'<script>window.__真数据={{"答题":{答题端口}}}</script>' + 总控入口.口令句(口令)).encode()
    for 找 in (rb'<head(\s[^>]*)?>', rb'<html(\s[^>]*)?>', rb'<!doctype[^>]*>'):
        中 = re.search(找, 页, re.I)
        if 中:
            return 页[:中.end()] + 句 + 页[中.end():]
    return 句 + 页


class 处理(BaseHTTPRequestHandler):
    server_version = 'hioffice'

    def log_message(self, *_):
        pass

    def _发(self, 码, 内容=b'', 种='application/json; charset=utf-8', 头=None):
        self.send_response(码)
        self.send_header('Content-Type', 种)
        self.send_header('Content-Length', str(len(内容)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        for 键, 值 in {'Cache-Control': 'no-store', **(头 or {})}.items():          # 网页几个窗口在同时改，不让浏览器留旧的
            self.send_header(键, 值)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(内容)

    def _json(self, 码, 数据):
        self._发(码, json.dumps(数据, ensure_ascii=False).encode())

    def _没有(self):
        self._json(404, {'error': 'not found'})

    def _办(self, 做):
        端口 = self.server.server_address[1]
        # 别的网站把域名指到 127.0.0.1 就能借用户的浏览器读写这里的东西，所以只认这两个名字
        if self.headers.get('Host') not in (f'127.0.0.1:{端口}', f'localhost:{端口}'):
            return self._json(403, {'error': 'host'})
        try:
            做(unquote(urlsplit(self.path).path))
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        self._办(self._读)

    do_HEAD = do_GET

    def do_POST(self):
        self._办(lambda 路: self._json(*(派人入口 if 路.startswith('/api/crew/') else 总控入口).收(self, 路)))

    def _读(self, 路):
        if 路 == '/':
            return self._发(302, 头={'Location': quote(首页)})
        if 路.startswith('/原型/'):
            return self._原型(路[len('/原型/'):].split('/'))
        if 路 == '/api/board':
            return self._json(200, self.server.发布.快照)
        if 路 == '/api/diary':
            return self._json(200, self.server.发布.日记)
        if 路.startswith('/api/icon/'):
            return self._图标(路[len('/api/icon/'):])
        看总控 = 路 == '/api/boss' or 路 == '/api/events' and 'boss' in parse_qs(urlsplit(self.path).query)
        if 看总控 and 总控入口.外人连的(self.headers):
            return self._json(403, {'error': 'origin'})
        if 路 == '/api/boss':
            return self._json(200, self.server.总控.现在())
        if 路 == '/api/events':
            return self._推送(看总控)
        if 路 == '/api/health':
            return self._json(200, {'应用': 'hioffice', '进程': os.getpid(), '答题端口': self.server.答题端口,
                                    '连上': bool(self.server.发布.快照.get('连上'))})
        self._没有()

    def _图标(self, 编号):
        有 = self.server.图标(编号)
        if not 有:
            return self._没有()
        # 存一小时：网页每分钟重画一次，不存的话图标每次都闪一下。svg 直接打开时里面的脚本不许跑
        self._发(200, *有, {'Cache-Control': 'max-age=3600', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox"})

    def _原型(self, 段):
        if any(x.startswith('.') or x == '测试' for x in 段):
            return self._没有()
        try:
            目标 = 原型.joinpath(*段).resolve()
            if 原型 not in 目标.parents or not 目标.is_file():
                return self._没有()
            内容 = 目标.read_bytes()
        except (OSError, ValueError):
            return self._没有()
        种 = mimetypes.guess_type(目标.name)[0] or 'application/octet-stream'
        头 = None
        if 种 == 'text/html':
            内容, 头 = 总控入口.只许自己的脚本(插一句(内容, self.server.答题端口, self.server.口令))
        if 种.startswith('text/') or 种 in ('application/json', 'application/javascript'):
            种 += '; charset=utf-8'
        self._发(200, 内容, 种, 头)

    def _走了(self):
        """网页关了没有。只有看总控的要马上知道：没人看了就不再去问 Rex。"""
        try:
            return bool(select.select([self.connection], [], [], 0)[0]) and not self.connection.recv(1024)
        except OSError:
            return True

    def _推送(self, 看总控):
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command == 'HEAD':
            return
        self.wfile.write(b'retry: 2000\n\n')
        with self.server.总控.有人看() if 看总控 else contextlib.nullcontext():
            self._一直推(0 if 看总控 else None)

    def _一直推(self, 上总):
        """上总：总控推到第几份了；None 是这个网页不看总控。"""
        上次, 该跳 = 0, time.monotonic() + 心跳秒
        while 上总 is None or not self._走了():
            序, 新, 总序, 总 = self.server.发布.等(上次, 心跳秒 if 上总 is None else 1, 上总)
            份 = [('快照', 新)] if 序 != 上次 else []
            if 上总 is not None and 总 and 总序 != 上总:
                份.append(('总控', 总))
                上总 = 总序
            上次 = 序
            if 份 or time.monotonic() >= 该跳:
                self.wfile.write((''.join(f'event: {名}\ndata: {json.dumps(x, ensure_ascii=False)}\n\n' for 名, x in 份) or ': ping\n\n').encode())
                self.wfile.flush()
                该跳 = time.monotonic() + 心跳秒


class 开不起来(Exception):
    """给用户看的一句话：说清怎么了、下一步干什么，不带英文原话（原话记进日志）。"""


class 参数表(argparse.ArgumentParser):
    def error(self, message):                 # 原样会打出一大段英文用法
        raise ValueError(message)


def 开端口(端口, 开):
    try:
        return 开()
    except OSError as e:
        if e.errno != errno.EADDRINUSE:
            raise
        raise 开不起来(f'{端口} 这个端口被占着，多半是另一个 hioffice 还开着。退掉它，再点「再试一次」。') from e


def 起转接(端口, 问答台, 看板端口, 只看, 模块='转接'):
    """答题那一页（转接.py）。那一块还没写好时先不起，看板照常开；端口被占是真毛病，照实报错。"""
    try:
        return importlib.import_module(模块).建(端口, 问答台, 看板端口, 只看)
    except OSError:
        raise
    except Exception as e:                                    # noqa: BLE001
        记(f'答题那一页还起不了（{模块}：{e!r}），看板照常开')
        return None


def 跟样例(文件, 出口, 停, 隔, 假总控, 贴):
    """样例文件一改就换上；写到一半读不成的，下一轮再读。"""
    上次 = None
    while not 停.wait(隔):
        上次 = 读样例(文件, 出口, 上次, 假总控, 贴)


def 改楼层(改, 出口, 重推):
    """设置页点的一下：改完马上推一份新快照。拿着锁：正在合的那一轮手上是改之前的表，要等它做完。"""
    def 办(料):
        with 出口.改表锁:
            if 出口.快照 is None:
                raise 不成('看板还在接上，过一会儿再点', 503)
            果 = 改.办(料, 出口.快照)
            try:
                重推()
            except Exception:                                 # noqa: BLE001  已经存下了，不能说没成；新画面下一轮会补上
                记(traceback.format_exc())
        return 果
    return 办


def 读样例(文件, 出口, 上次=None, 假总控=None, 贴=lambda 板: 板):
    """贴：发出去以前照设置页改过的两张表改写。"""
    try:
        现 = 文件.stat()
        印 = (现.st_mtime_ns, 现.st_size, 现.st_ino)
        if 印 == 上次:
            return 上次
        新 = json.loads(文件.read_text(encoding='utf-8'))
        if not isinstance(新, dict):
            return 上次
    except (OSError, ValueError):
        return 上次
    with 出口.改表锁:
        出口.原样例 = ({k: v for k, v in 新.items() if k not in ('日记', '总控')}, 新.get('日记') or 日记.空的(bool(新.get('连上'))))
        出口.放(贴(出口.原样例[0]), 出口.原样例[1])
    if 假总控:
        假总控.照(新.get('总控'))
    return 印


def 跟真数据(源, 出口, 停, 隔, 许可):
    许可.join()                                                # 系统还在问用户许不许看项目文件夹：等点了再出第一份
    while not 停.wait(隔):
        try:
            合一次(源, 出口)
        except Exception:                                     # noqa: BLE001  一轮算坏了不能让画面从此不动
            记(traceback.format_exc())


def 合一次(源, 出口):
    with 出口.改表锁:                                             # 手上这份楼层表要是改之前读的，存回去就把刚改的冲掉了
        料, 现在 = 源.料(), int(time.time() * 1000)
        果 = 快照.合成(料, 现在, 出口.快照)                      # 上一份传进去：组长定了就沿用
        源.存回去(果)
        出口.放(果, 日记.合成(料, 现在))


def 看外壳(叫停):
    """外壳拿着标准输入的另一头：它退出或者崩了，这头就读到完。直接读文件号，退出时不会和缓冲区的锁打架。"""
    try:
        while os.read(0, 4096):
            pass
    except OSError:
        pass
    叫停.put(None)


def 参数(argv=None):
    p = 参数表(description='hioffice 看板服务')
    p.add_argument('--端口', type=int, default=46200)
    p.add_argument('--答题端口', type=int, default=46201)
    p.add_argument('--问答台', help=f'问答台网址，默认 {默认问答台}；样例模式下写了它才起答题那一页')
    p.add_argument('--资料', type=Path, default=默认资料)
    p.add_argument('--样例', type=Path, help='快照用这个文件的，不读问答台')
    p.add_argument('--只看', action='store_true', help='答题那一页什么都交不出去，跟总控说不了话，也不叫 Rex 翻过去；拿真的问答台看效果时必须带上')
    p.add_argument('--跟着外壳', action='store_true', help='标准输入一断就退出')
    p.add_argument('--测试间隔', type=float, help=argparse.SUPPRESS)   # 只给测试用：把隔几秒读一次、算一次调短
    return p.parse_args(argv)


def 备好(参, 停):
    """两个口开起来、第一份快照备好。返回 (看板服务, 答题服务, 来源, 盯数据的线程)。"""
    出口 = 发布()
    服务 = 开端口(参.端口, lambda: 本机服务(('127.0.0.1', 参.端口), 处理))
    问答台 = 参.问答台 or (None if 参.样例 else 默认问答台)
    转 = 问答台 and 开端口(参.答题端口, lambda: 起转接(参.答题端口, 问答台, 服务.server_address[1], 参.只看))
    服务.发布, 服务.答题端口 = 出口, 转.server_address[1] if 转 else 0
    服务.口令, 服务.只看 = 总控入口.新口令(), 参.只看
    服务.总控 = (样例总控(出口.放总控, 参.测试间隔) if 参.样例 else
             总控(参.资料, 出口.放总控, lambda: 出口.快照, f'http://127.0.0.1:{服务.server_address[1]}', 参.只看, 问答台))
    派人入口.备好(服务)

    源 = None
    if 参.样例:
        服务.图标, 服务.切过去 = 占位图标.画, lambda 名: {}          # 没有问答台可转，图标给自己画的；「切过去」当作翻到了
        # 样例模式改的两张表放在 --资料 里；没给资料夹就放临时夹，绝不写用户真的那两张
        服务.临时夹 = tempfile.TemporaryDirectory(prefix='hioffice-样例-') if 参.资料 == 默认资料 else None
        夹 = Path(服务.临时夹.name) if 服务.临时夹 else 参.资料
        楼, 类 = 楼层表(夹 / '楼层表.json'), 分类表(夹 / '工作分类.json')
        贴 = lambda 板: 楼和分类.照表改写(板, 楼, 类)
        重推 = lambda: 出口.放(贴(出口.原样例[0]), 出口.原样例[1])
        上次 = 读样例(参.样例, 出口, 贴=贴)
        if 上次 is None:
            raise 开不起来(f'样例数据读不出来：{参.样例}。换一个文件再开。')
        干活 = threading.Thread(target=跟样例, args=(参.样例, 出口, 停, 参.测试间隔 or 0.2, 服务.总控, 贴), daemon=True)
    else:
        隔 = 参.测试间隔
        源 = 来源.来源(问答台, 参.资料, **({'状态间隔': 隔, '进度间隔': 隔, '已提交间隔': 隔, '额度间隔': 隔, '任务间隔': 隔, '忙闲间隔': 隔} if 隔 else {}))
        服务.图标, 服务.切过去 = 源.额度.图标, 源.切过去
        楼, 类, 重推 = 源.楼层, 源.分类, lambda: 合一次(源, 出口)
        源.开跑()
        许可 = threading.Thread(target=源.等许可, daemon=True)
        许可.start()
        许可.join(等许可秒)
        if not 许可.is_alive():                                # 平时一眨眼就看完，准备好的时候第一份快照也有了
            合一次(源, 出口)
        干活 = threading.Thread(target=跟真数据, args=(源, 出口, 停, 隔 or 1, 许可), daemon=True)
    服务.改表 = 改楼层(楼和分类.改表(楼, 类), 出口, 重推)
    return 服务, 转, 源, 干活


def 开(argv=None):
    日志.先别上屏()
    文件 = 默认资料 / '服务.log'
    日志.设日志(文件)
    停 = threading.Event()
    # 信号会打断主线程，那一刻它手里可能正拿着「停」的锁：在这里直接「停.set()」会自己等自己，永远退不掉。
    # 所以只往队里放一张条子（SimpleQueue 的 put 不怕被打断），主线程取到了再去停
    叫停 = queue.SimpleQueue()
    for 信号 in (signal.SIGTERM, signal.SIGINT):
        signal.signal(信号, lambda *_: 叫停.put(None))
    try:
        参 = 参数(argv)
        文件 = 参.资料 / '服务.log'
        日志.设日志(文件)
        服务, 转, 源, 干活 = 备好(参, 停)
    except 开不起来 as e:
        记(f'开不起来：{e}\n{traceback.format_exc()}')
        sys.exit(str(e))
    except Exception:                         # noqa: BLE001
        记(traceback.format_exc())
        sys.exit(f'看板服务没开起来。点「再试一次」；还是不行，叫 AI 看这个日志：{文件}')
    干活.start()
    服务.总控.开跑()

    开着 = [x for x in (服务, 转) if x]
    for x in 开着:
        threading.Thread(target=x.serve_forever, kwargs={'poll_interval': 0.2}, daemon=True).start()
    print(json.dumps({'端口': 服务.server_address[1], '答题端口': 服务.答题端口, '进程': os.getpid()}, ensure_ascii=False), flush=True)
    日志.上屏()
    if 参.跟着外壳:
        threading.Thread(target=看外壳, args=(叫停,), daemon=True).start()

    while 叫停.empty():       # 系统可能把停的信号交给别的线程：主线程要是睡着干等就永远醒不过来。自己隔一会儿醒一次，处理信号的那段才跑得到
        time.sleep(0.5)
    for 信号 in (signal.SIGTERM, signal.SIGINT):              # 已经在收尾，再来叫停的不用理：Python 正关灯时撞上一个，会被系统当场掐掉
        signal.signal(信号, signal.SIG_IGN)
    停.set()
    for x in 开着:
        x.shutdown()
        x.server_close()
    服务.总控.停()
    if 源:
        源.停()
    # 收完了。Python 退到最后会把信号改回「一收到就死」，这时再来一个叫停的，退出码就成了被打死的：一律不理
    for 信号 in (signal.SIGTERM, signal.SIGINT):
        signal.signal(信号, signal.SIG_IGN)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')                  # 从访达启动时环境里可能没有语言设置
    开()
