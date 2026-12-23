"""答题那一页对外的行为：转得过去什么、挡住什么、什么时候推。自己起一个假问答台，不依赖本机装没装问答台，只用标准库。"""
import http.client
import json
import queue
import socket
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 转接  # noqa: E402

看板端口 = 46200
号 = '20261222-060000-ab12'
页 = b'<!DOCTYPE html><html><head><meta charset="utf-8"><script src="/look.js"></script></head><body><div class="app"></div></body></html>'
批注脚本 = b"(() => {\n  if (parent === window || parent !== top) return;\n})();\n"
隔离 = 'sandbox allow-scripts allow-forms allow-modals'


class 假问答台(BaseHTTPRequestHandler):
    """记下收到的每个请求；状态那份 JSON 由测试随时改。"""

    def log_message(self, *_):
        pass

    def _发(self, 码, 内容, 种='application/json; charset=utf-8', 头=None):
        self.send_response(码)
        self.send_header('Content-Type', 种)
        self.send_header('Content-Length', str(len(内容)))
        for k, v in (头 or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(内容)

    def do_GET(self):
        服 = self.server
        服.收到.append(('GET', self.path, dict(self.headers), b''))
        路 = self.path.split('?')[0]
        if 路 == '/':
            return self._发(200, 页, 'text/html; charset=utf-8')
        if 路 == '/api/state':
            return self._发(200, json.dumps(服.状态, ensure_ascii=False).encode())
        if 路 == '/frame.js':
            return self._发(200, 批注脚本, 'text/javascript; charset=utf-8')
        if 路.startswith('/f/'):
            头 = {} if 'bare' in 路 else {'Content-Security-Policy': 隔离}
            if self.headers.get('Origin') == 'null':
                头['Access-Control-Allow-Origin'] = 'null'
            return self._发(200, b'<p>proto</p>', 'text/html; charset=utf-8', 头)
        if 路.startswith('/i/'):
            return self._发(200, bytes(range(256)) * 40, 'image/png')
        self._发(404, b'{"error":"not found"}')

    do_HEAD = do_GET

    def do_POST(self):
        长 = int(self.headers.get('Content-Length') or 0)
        体 = b''
        while len(体) < 长:
            块 = self.rfile.read(min(1 << 20, 长 - len(体)))
            if not 块:
                break
            体 += 块
        self.server.收到.append(('POST', self.path, dict(self.headers), 体))
        if self.server.拒绝:
            return self._发(400, json.dumps({'错': self.server.拒绝}, ensure_ascii=False).encode())
        self._发(200, b'{"\xe5\xa5\xbd":true}')


class 起一对(unittest.TestCase):
    只看 = False

    def setUp(self):
        for 名, 值 in (('轮询秒', 0.05), ('心跳秒', 0.3)):
            self.addCleanup(setattr, 转接, 名, getattr(转接, 名))
            setattr(转接, 名, 值)
        self.上游 = ThreadingHTTPServer(('127.0.0.1', 0), 假问答台)
        self.上游.daemon_threads = True
        self.上游.收到, self.上游.状态, self.上游.拒绝 = [], {'版本': 'a', '待处理': []}, ''
        self.开(self.上游)
        self.上游端口 = self.上游.server_address[1]
        self.转 = 转接.建(0, f'http://127.0.0.1:{self.上游端口}', 看板端口, self.只看)
        self.开(self.转)
        self.端口 = self.转.server_address[1]
        self.自己 = f'http://127.0.0.1:{self.端口}'

    def 开(self, 服):
        threading.Thread(target=服.serve_forever, kwargs={'poll_interval': 0.05}, daemon=True).start()
        self.addCleanup(服.server_close)
        self.addCleanup(服.shutdown)

    def 要(self, 路, 法='GET', 体=None, 头=None, 主机=None):
        连 = http.client.HTTPConnection('127.0.0.1', self.端口, timeout=30)
        self.addCleanup(连.close)
        连.putrequest(法, 路, skip_host=True, skip_accept_encoding=True)
        连.putheader('Host', 主机 or f'127.0.0.1:{self.端口}')
        for k, v in (头 or {}).items():
            连.putheader(k, v)
        if 体 is not None:
            连.putheader('Content-Length', str(len(体)))
        连.endheaders(体)
        回 = 连.getresponse()
        return 回.status, 回.msg, 回.read()

    def 交(self, 路=f'/api/submit/{号}', 体=b'{"a":1}', 来源=None, **其他):
        头 = {'Content-Type': 'application/json'}
        if 来源 is not False:
            头['Origin'] = 来源 or self.自己
        return self.要(路, 'POST', 体, 头, **其他)

    def 收过(self, 法='POST'):
        return [x for x in self.上游.收到 if x[0] == 法]


class 转得过去(起一对):
    def test_网页里插进嵌入的样式和脚本_只让看板嵌(self):
        码, 头, 体 = self.要(f'/?one={号}')
        self.assertEqual(码, 200)
        文 = 体.decode()
        顺序 = [文.index(x) for x in ('/look.js', '/__hioffice__/base.css', '/__hioffice__/embed.css', '/__hioffice__/embed.js', '</head>')]
        self.assertEqual(顺序, sorted(顺序), '插的东西要排在问答台自己的后面、</head> 前面')
        self.assertEqual(头.get_all('Content-Security-Policy'),
                         [f'frame-ancestors http://127.0.0.1:{看板端口} http://localhost:{看板端口}'])
        self.assertEqual(int(头['Content-Length']), len(体))

    def test_嵌入用的三个文件给得出来(self):
        for 名, 种 in (('base.css', 'text/css'), ('tokens.css', 'text/css'), ('embed.css', 'text/css'), ('embed.js', 'text/javascript')):
            码, 头, 体 = self.要(f'/__hioffice__/{名}')
            self.assertEqual((码, 头['Content-Type'].split(';')[0]), (200, 种), 名)
            self.assertTrue(体, 名)
        self.assertEqual(self.要('/__hioffice__/../%E8%BD%AC%E6%8E%A5.py')[0], 404)

    def test_提交原样送到_只把_Host_和_Origin_换成问答台认的(self):
        体 = json.dumps({'卡片': {'c1': {'选': ['A'], '补充': '照这个做，\n别改字 "引号" 🙂'}}}, ensure_ascii=False).encode()
        码, _, 回 = self.交(体=体)
        self.assertEqual((码, json.loads(回)), (200, {'好': True}))
        [(_, 路, 头, 收体)] = self.收过()
        self.assertEqual((路, 收体), (f'/api/submit/{号}', 体))
        self.assertEqual((头['Host'], 头['Origin']), (f'127.0.0.1:{self.上游端口}', f'http://127.0.0.1:{self.上游端口}'))
        self.assertEqual(头['Content-Type'], 'application/json')

    def test_用_localhost_开的这一页也交得出去(self):
        码, _, _ = self.交(来源=f'http://localhost:{self.端口}', 主机=f'localhost:{self.端口}')
        self.assertEqual(码, 200)

    def test_问答台说不行_原话带回来(self):
        self.上游.拒绝 = '这件事已经交过了'
        码, _, 回 = self.交()
        self.assertEqual((码, json.loads(回)), (400, {'错': '这件事已经交过了'}))

    def test_先问一句和打开网站也转(self):
        for 路 in (f'/api/ask/{号}', '/api/open'):
            self.assertEqual(self.交(路=路)[0], 200, 路)
        self.assertEqual([x[1] for x in self.收过()], [f'/api/ask/{号}', '/api/open'])

    def test_大图过得去(self):
        体 = b'{"a":"' + b'x' * (20 * 1024 * 1024) + b'"}'
        self.assertEqual(self.交(体=体)[0], 200)
        self.assertEqual(self.收过()[0][3], 体)

    def test_超过八十兆的当场拒绝_不送过去(self):
        码, _, 回 = self.交(体=b'x' * (80 * 1024 * 1024 + 1))
        self.assertEqual(码, 413)
        self.assertIn('太大', json.loads(回)['错'])
        self.assertEqual(self.收过(), [])

    def test_图片一个字节不差(self):
        码, 头, 体 = self.要(f'/i/{号}/a.png')
        self.assertEqual((码, 头['Content-Type'], 体), (200, 'image/png', bytes(range(256)) * 40))

    def test_原型照样隔离着_问答台哪天没给_这里补上(self):
        for 路 in (f'/f/{号}/a/index.html', f'/f/{号}/bare/index.html'):
            _, 头, _ = self.要(路, 头={'Origin': 'null'})
            self.assertTrue(any(x.startswith('sandbox ') for x in 头.get_all('Content-Security-Policy') or []), 路)
            self.assertFalse(any('allow-same-origin' in x for x in 头.get_all('Content-Security-Policy')), 路)
        self.assertEqual(self.要(f'/f/{号}/a/x.woff2', 头={'Origin': 'null'})[1]['Access-Control-Allow-Origin'], 'null')

    def test_批注脚本在嵌了两层的原型里也干活_套在原型里的小网页照旧不管(self):
        _, _, 体 = self.要('/frame.js')
        self.assertNotIn(b'parent !== top', 体)
        self.assertIn(b"location.ancestorOrigins?.[0] === 'null'", 体)

    def test_问答台没开_网页说连不上_接口说人话(self):
        self.上游.shutdown()
        self.上游.server_close()
        码, 头, 体 = self.要(f'/?one={号}')
        self.assertEqual(码, 502)
        页 = 体.decode()
        self.assertIn("'连不上'", 页)
        self.assertIn('frame-ancestors', 头['Content-Security-Policy'])
        # 字体、颜色取样式令牌，不自己写一套；问答台没开时令牌表照样给
        self.assertIn('href="/__hioffice__/base.css"', 页)
        self.assertNotRegex(页, r'#[0-9a-fA-F]{3,8}\b|-apple-system|PingFang')
        self.assertEqual(self.要('/__hioffice__/base.css')[0], 200)
        码, _, 回 = self.交()
        self.assertEqual((码, json.loads(回)['错']), (502, '连不上问答台服务'))


class 挡得住(起一对):
    def test_别的_Host_读和写都不给(self):
        for 主机 in ('evil.example', f'evil.example:{self.端口}', f'127.0.0.1:{看板端口}', ''):
            self.assertEqual(self.要('/api/state', 主机=主机 or ' ')[0], 403, 主机)
            self.assertEqual(self.交(主机=主机 or ' ')[0], 403, 主机)
        self.assertEqual(self.上游.收到, [])

    def test_不是这一页自己发的提交一律不收(self):
        坏 = [False, 'null', 'https://evil.example', f'http://127.0.0.1:{看板端口}', f'http://127.0.0.1:{self.端口}.evil.example',
              f'https://127.0.0.1:{self.端口}', f'http://127.0.0.1:{self.上游端口}']
        for 来源 in 坏:
            self.assertEqual(self.交(来源=来源)[0], 403, 来源)
        self.assertEqual(self.收过(), [])

    def test_改设置隐藏置顶刷额度这些一概不转(self):
        for 路 in ('/api/settings', '/api/hide', '/api/pin', '/api/quota/refresh', f'/api/submit/{号}/x', '/api/submit/..%2F..%2Fsettings', '/x'):
            self.assertEqual(self.交(路=路)[0], 404, 路)
        self.assertEqual(self.收过(), [])

    def test_别的写法的请求不接(self):
        for 法 in ('PUT', 'DELETE', 'OPTIONS'):
            self.assertIn(self.要(f'/api/submit/{号}', 法)[0], (405, 501), 法)
        self.assertEqual(self.上游.收到, [])


class 只看模式(起一对):
    只看 = True

    def test_什么都交不出去_看还是能看(self):
        for 路 in (f'/api/submit/{号}', f'/api/ask/{号}', '/api/open'):
            码, _, 回 = self.交(路=路)
            self.assertEqual(码, 403, 路)
            self.assertIn('只看', json.loads(回)['错'])
        self.assertEqual(self.收过(), [])
        self.assertEqual(self.要(f'/?one={号}')[0], 200)
        self.assertEqual(self.要('/api/state')[0], 200)


class 实时推送(起一对):
    def 听(self):
        """连上推送，返回一个队列：每来一个事件或心跳就放一条进去。读到多少算多少，攒着不发就会超时。"""
        连 = socket.create_connection(('127.0.0.1', self.端口), timeout=30)
        self.addCleanup(连.close)
        连.sendall(f'GET /api/events HTTP/1.1\r\nHost: 127.0.0.1:{self.端口}\r\n\r\n'.encode())
        来了 = queue.Queue()

        def 读():
            缓 = b''
            try:
                while 块 := 连.recv(4096):
                    缓 += 块
                    while b'\n\n' in 缓:
                        一段, 缓 = 缓.split(b'\n\n', 1)
                        行 = 一段.split(b'\r\n\r\n')[-1].decode().split('\n')
                        来了.put(next((x[7:] for x in 行 if x.startswith('event: ')), 行[0]))
            except OSError:
                pass
        threading.Thread(target=读, daemon=True).start()
        return 连, 来了

    def 等到(self, 来了, 要的, 秒=30):
        while True:
            事 = 来了.get(timeout=秒)
            if 事 == 要的:
                return

    def test_状态一变就推_不攒着_不变只发心跳(self):
        _, 来了 = self.听()
        self.等到(来了, ': ping')
        self.上游.状态 = {'版本': 'a', '待处理': [{'号': 号}]}
        self.等到(来了, '变了')
        self.等到(来了, ': ping')

    def test_从不连问答台自己的推送_免得它以为工作台开着不叫人(self):
        _, 来了 = self.听()
        self.等到(来了, ': ping')
        self.assertFalse([x for x in self.上游.收到 if x[1].startswith('/api/events')])

    def test_问答台断了说一声_回来了接着推(self):
        _, 来了 = self.听()
        self.等到(来了, ': ping')
        端口 = self.上游端口
        self.上游.shutdown()
        self.上游.server_close()
        self.等到(来了, '断了')
        新 = ThreadingHTTPServer(('127.0.0.1', 端口), 假问答台)
        新.daemon_threads = True
        新.收到, 新.状态, 新.拒绝 = [], {'版本': 'b'}, ''
        self.开(新)
        self.等到(来了, '通了')
        self.等到(来了, '变了')

    def test_网页关了就不再去问(self):
        连, 来了 = self.听()
        self.等到(来了, ': ping')
        连.shutdown(socket.SHUT_RDWR)
        连.close()
        threading.Event().wait(0.4)
        几 = len(self.上游.收到)
        threading.Event().wait(0.4)
        self.assertEqual(len(self.上游.收到), 几)


if __name__ == '__main__':
    unittest.main()
