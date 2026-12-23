"""答题那一页：把问答台原样转过来，嵌在看板的「查看」面板里。对外约定见 .scratch/看板第一版/真数据接口.md。

题目、提交、送回 AI 全是问答台自己的代码（ADR-0005），看板不另写一套。这里只做四件事：
1. 另开一个口转给问答台，网页 `/` 里插进 答题/嵌入.css、嵌入.js；
2. 只让看板嵌它、只收从它自己这一页发来的提交，收下后把 Host、Origin 换成问答台认的；改设置、隐藏项目这些一概不转；
3. 实时推送不转问答台的 /api/events：问答台靠数连着几个网页决定新事来了要不要叫人，看板里嵌着的这一页一连上，
   它就以为工作台开着、不再打开窗口叫用户。改成隔一会儿取一次 /api/state，变了就推，网页那头看到的事件和原来一样；
4. 原型批注脚本里「只在直接嵌进问答台时干活」的那句判断放宽：这里问答台自己又嵌在看板里，多了一层。
"""
import hashlib
import http.client
import json
import re
import select
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import quote, urlsplit

from 本机服务 import 本机服务

轮询秒 = 1.5
心跳秒 = 15
提交上限 = 80 * 1024 * 1024        # 和问答台一样：贴的图跟着提交走

这里 = Path(__file__).resolve().parent
自带 = {                            # /__hioffice__/<名>
    'base.css': (这里.parent / '原型' / '办公楼' / 'base.css', 'text/css'),
    'tokens.css': (这里.parent / '原型' / '办公楼' / 'tokens.css', 'text/css'),     # base.css 开头载入的令牌
    'embed.css': (这里 / '答题' / '嵌入.css', 'text/css'),
    'embed.js': (这里 / '答题' / '嵌入.js', 'text/javascript'),
}
插进去 = (b'<link rel="stylesheet" href="/__hioffice__/base.css"><link rel="stylesheet" href="/__hioffice__/embed.css">'
          b'<script src="/__hioffice__/embed.js"></script>')
能交 = re.compile(r'/api/(submit|ask)/[0-9A-Za-z-]+|/api/open')      # 答题用得着的就这三样
带回去 = ('Content-Type', 'Cache-Control', 'X-Content-Type-Options', 'Content-Security-Policy', 'Access-Control-Allow-Origin')
隔离 = 'sandbox allow-scripts allow-forms allow-modals'                # 和问答台的「原型隔离」一致
批注原句 = b'if (parent === window || parent !== top) return;'
批注改成 = b"if (parent === window || location.ancestorOrigins?.[0] === 'null') return;"    # 原型里再套的小网页照旧不管
连不上 = '连不上问答台服务'
连不上页 = f'''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/__hioffice__/base.css"><body style="background:transparent">
<script>parent !== window && parent.postMessage({{ hioffice: '答题', 事: '连不上', 号: new URLSearchParams(location.search).get('one') }}, '*')</script>
<p style="text-align:center;margin-top:48px;color:var(--ink-3)">{连不上}</p>'''


class 处理(BaseHTTPRequestHandler):
    server_version = 'hioffice-answer'

    def log_message(self, *_):
        pass

    def _发(self, 码, 内容=b'', 种='application/json; charset=utf-8', 头=()):
        self.send_response(码)
        self.send_header('Content-Type', 种)
        self.send_header('Content-Length', str(len(内容)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for k, v in 头:
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(内容)

    def _错(self, 码, 话):
        self._发(码, json.dumps({'错': 话}, ensure_ascii=False).encode())

    def _是自己(self, 头, 前缀=''):
        端口 = self.server.server_address[1]
        return self.headers.get(头) in (f'{前缀}127.0.0.1:{端口}', f'{前缀}localhost:{端口}')

    def _只让看板嵌(self):
        端口 = self.server.看板端口
        return ('Content-Security-Policy', f'frame-ancestors http://127.0.0.1:{端口} http://localhost:{端口}')

    def _办(self, 做):
        # 别的网站把域名指到 127.0.0.1 就能借用户的浏览器读写这里的东西，所以只认这两个名字
        if not self._是自己('Host'):
            return self._发(403, b'{"error":"host"}')
        try:
            做(urlsplit(self.path).path)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        self._办(self._读)

    do_HEAD = do_GET

    def do_POST(self):
        self._办(self._写)

    def _读(self, 路):
        if 路 == '/api/events':
            return self._推送()
        if 路.startswith('/__hioffice__/'):
            文件, 种 = 自带.get(路[len('/__hioffice__/'):], (None, None))
            if not 文件 or not 文件.is_file():
                return self._发(404, b'{"error":"not found"}')
            return self._发(200, 文件.read_bytes(), f'{种}; charset=utf-8')
        self._转(路)

    def _扔掉(self, 长):
        """不收的提交也要读完再回话，不然浏览器只看到连接断了，看不到原因。"""
        剩 = min(长, 提交上限 * 2)
        while 剩 > 0 and (块 := self.rfile.read(min(1 << 16, 剩))):
            剩 -= len(块)

    def _写(self, 路):
        长 = self.headers.get('Content-Length') or ''
        if not 长.isdigit():
            return self._错(411, '请求没写长度')
        长 = int(长)
        if 长 > 提交上限:
            码, 话 = 413, '提交的内容太大了（图片太多或太大）'
        elif not self._是自己('Origin', 'http://'):
            码, 话 = 403, 'origin'
        elif not 能交.fullmatch(路):
            码, 话 = 404, 'not found'
        elif self.server.只看:
            码, 话 = 403, '现在是只看模式，这里什么都交不出去。要回答请到问答台。'
        else:
            return self._转(路, 长)
        self._扔掉(长)
        self._错(码, 话)

    def _上游头(self, 长):
        主机, 端口 = self.server.上游
        头 = {'Host': f'{主机}:{端口}', 'Accept': self.headers.get('Accept') or '*/*', 'Accept-Encoding': 'identity'}
        if 长 is not None:
            头.update({'Origin': f'http://{主机}:{端口}', 'Content-Length': str(长),
                       'Content-Type': self.headers.get('Content-Type') or 'application/json'})
        elif self.headers.get('Origin') == 'null':      # 原型被隔离着算外人，读自己的字体、数据靠问答台见到这一句放行
            头['Origin'] = 'null'
        return 头

    def _转(self, 路, 长=None):
        连 = http.client.HTTPConnection(*self.server.上游, timeout=300)
        try:
            try:
                原样路 = quote(self.path.encode('iso-8859-1'), safe="/?=&%:@,;+$!*'()#[]-._~")
                连.putrequest(self.command, 原样路, skip_host=True, skip_accept_encoding=True)
                for k, v in self._上游头(长).items():
                    连.putheader(k, v)
                连.endheaders()
                剩 = 长 or 0
                while 剩 > 0 and (块 := self.rfile.read(min(1 << 16, 剩))):
                    连.send(块)
                    剩 -= len(块)
                回 = 连.getresponse()
            except (OSError, http.client.HTTPException):
                if 路 == '/' and 长 is None:
                    return self._发(502, 连不上页.encode(), 'text/html; charset=utf-8', [self._只让看板嵌()])
                return self._错(502, 连不上)
            self._回话(路, 回)
        finally:
            连.close()

    def _回话(self, 路, 回):
        内容 = None
        if self.command == 'GET' and 回.status == 200:
            if 路 == '/' and (回.getheader('Content-Type') or '').startswith('text/html'):
                页 = 回.read()
                内容, 几 = re.subn(rb'</head>', lambda _: 插进去 + b'</head>', 页, count=1, flags=re.I)
                内容 = 内容 if 几 else 插进去 + 页
            elif 路 == '/frame.js':
                内容 = 回.read().replace(批注原句, 批注改成)
        self.send_response(回.status)
        for 名 in 带回去:
            for 值 in 回.msg.get_all(名) or []:
                self.send_header(名, 值)
        if 路 == '/':
            self.send_header(*self._只让看板嵌())
        if 路.startswith('/f/') and not (回.getheader('Content-Security-Policy') or '').startswith('sandbox'):
            self.send_header('Content-Security-Policy', 隔离)          # 原型是 AI 写的网页：没隔离着就能替用户提交
        长 = len(内容) if 内容 is not None else 回.getheader('Content-Length')
        if 长 is not None:
            self.send_header('Content-Length', str(长))
        self.end_headers()
        if self.command == 'HEAD':
            return
        if 内容 is not None:
            return self.wfile.write(内容)
        while 块 := 回.read1(1 << 16):
            self.wfile.write(块)

    def _指纹(self):
        """问答台现在的样子；连不上是 None。"""
        连 = http.client.HTTPConnection(*self.server.上游, timeout=20)
        try:
            连.request('GET', '/api/state')
            回 = 连.getresponse()
            return hashlib.sha1(回.read()).hexdigest() if 回.status == 200 else None
        except (OSError, http.client.HTTPException):
            return None
        finally:
            连.close()

    def _走了(self, 秒):
        """等这么久；这期间网页关了就提前回来说一声。"""
        if not select.select([self.connection], [], [], 秒)[0]:
            return False
        try:
            return not self.connection.recv(1024)
        except OSError:
            return True

    def _推送(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command == 'HEAD':
            return
        self.wfile.write(b'retry: 2000\n\n')
        变了 = 'event: 变了\ndata: null\n\n'
        上次, 通, 该跳 = None, True, time.monotonic() + 心跳秒
        while True:
            印, 话 = self._指纹(), ''
            if 印 is None:
                话, 通 = ('event: 断了\ndata: null\n\n' if 通 else ''), False
            else:
                if not 通:
                    话, 通 = 'event: 通了\ndata: null\n\n' + 变了, True
                elif 上次 and 印 != 上次:
                    话 = 变了
                上次 = 印
            if not 话 and time.monotonic() >= 该跳:
                话 = ': ping\n\n'
            if 话:
                self.wfile.write(话.encode())
                该跳 = time.monotonic() + 心跳秒
            if self._走了(轮询秒):
                return


def 建(端口, 问答台网址, 看板端口, 只看=False):
    """返回一个没开跑的服务（端口写 0 随便挑），看板服务在线程里跑它。"""
    拆 = urlsplit(问答台网址)
    服 = 本机服务(('127.0.0.1', 端口), 处理)
    服.上游, 服.看板端口, 服.只看 = (拆.hostname, 拆.port or 80), 看板端口, 只看
    return 服
