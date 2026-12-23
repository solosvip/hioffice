"""看板服务对外的行为：发什么网页、给什么快照、什么时候推、停得干不干净。经命令行起真进程，只用标准库。"""
import http.client
import json
import os
import queue
import select
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import unittest.mock
from pathlib import Path
from urllib.parse import quote
from xml.etree import ElementTree

这里 = Path(__file__).resolve().parent
sys.path.insert(0, str(这里))
sys.path.insert(0, str(这里.parent))
import 服务  # noqa: E402
from test_来源 import 假问答台, 问  # noqa: E402

服务脚本 = 这里.parent / '服务.py'
样例 = 这里 / '样例快照.json'
首页 = '/原型/我的办公室/index.html'


def 读一行(进程, 秒=30):                    # 等得到就马上走；电脑忙的时候起来要十几秒
    if not select.select([进程.stdout], [], [], 秒)[0]:
        raise AssertionError('等不到服务打出准备好的那一行')
    行 = 进程.stdout.readline()
    if not 行:
        raise AssertionError('服务没起来：' + 进程.stderr.read().decode())
    return json.loads(行)


def 放开了(端口, 秒=30):
    """这个端口过一会儿能重新绑上。"""
    到 = time.time() + 秒
    while True:
        with socket.socket() as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(('127.0.0.1', 端口))
                s.listen()
                return True
            except OSError:
                if time.time() > 到:
                    return False
        time.sleep(0.05)


def 推出来的(样):
    """样例文件里的「日记」不跟快照一起推，只留它的印。"""
    return {**{k: v for k, v in 样.items() if k != '日记'}, '日记印': 样['日记']['印']}


class 起服务:
    """起一个服务进程；家目录指到临时文件夹，读不到本机真的登记和资料。"""

    def __init__(self, 测, *参数, 标准输入=subprocess.DEVNULL, 家=None):
        if not 家:
            家 = Path(tempfile.mkdtemp())
            测.addCleanup(shutil.rmtree, 家, True)
        self.进程 = subprocess.Popen([sys.executable, '-B', str(服务脚本), '--端口', '0', '--答题端口', '0', '--资料', str(家 / '资料'), *参数],
                                   stdin=标准输入, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={**os.environ, 'HOME': str(家)})
        测.addCleanup(self.收掉)
        self.好了 = 读一行(self.进程)
        self.端口 = self.好了['端口']

    def 收掉(self):
        if self.进程.poll() is None:
            self.进程.kill()
        self.进程.wait(30)
        for 管 in (self.进程.stdin, self.进程.stdout, self.进程.stderr):
            if 管:
                管.close()

    def 取(self, 路, 方法='GET', 主机=None):
        连 = http.client.HTTPConnection('127.0.0.1', self.端口, timeout=30)
        try:
            连.request(方法, quote(路, safe='/%?=&'), headers={'Host': 主机} if 主机 else {})
            回 = 连.getresponse()
            return 回.status, dict(回.getheaders()), 回.read()
        finally:
            连.close()

    def 快照(self):
        return json.loads(self.取('/api/board')[2])


class 推送:
    """连着 /api/events，把收到的每一份快照排进队里。"""

    def __init__(self, 测, 服务):
        self.连 = http.client.HTTPConnection('127.0.0.1', 服务.端口, timeout=30)
        self.连.request('GET', '/api/events')
        self.回 = self.连.getresponse()
        self.头 = dict(self.回.getheaders())
        self.队 = queue.Queue()
        threading.Thread(target=self._读, daemon=True).start()
        测.addCleanup(self.连.close)

    def _读(self):
        事件 = None
        try:
            for 行 in self.回:
                行 = 行.decode().rstrip('\n')
                if 行.startswith('event: '):
                    事件 = 行[7:]
                elif 行.startswith('data: ') and 事件 == '快照':
                    self.队.put(json.loads(行[6:]))
        except (OSError, ValueError, AttributeError):
            pass

    def 下一份(self, 秒=30):
        return self.队.get(timeout=秒)

    def 没有新的(self, 秒=1):
        try:
            多 = self.队.get(timeout=秒)
        except queue.Empty:
            return True
        raise AssertionError(f'不该推却推了：{str(多)[:200]}')


class 样例模式(unittest.TestCase):
    def setUp(self):
        夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, 夹, True)
        self.文件 = 夹 / '快照.json'
        self.写(json.loads(样例.read_text(encoding='utf-8')))
        self.服务 = 起服务(self, '--样例', str(self.文件))

    def 写(self, 数据):
        临时 = self.文件.with_suffix('.tmp')
        临时.write_text(json.dumps(数据, ensure_ascii=False), encoding='utf-8')
        os.replace(临时, self.文件)

    def test_准备好了打一行_端口和进程号都对_快照就是那个文件(self):
        self.assertEqual(self.服务.好了['进程'], self.服务.进程.pid)
        self.assertEqual(self.服务.好了['答题端口'], 0)
        self.assertEqual(self.服务.快照(), 推出来的(json.loads(self.文件.read_text(encoding='utf-8'))))

    def test_根地址转到我的办公室(self):
        码, 头, _ = self.服务.取('/')
        self.assertEqual((码, 头['Location']), (302, quote(首页)))

    def test_原型里的网页在head最前插一句_别的文件原样给(self):
        码, 头, 内容 = self.服务.取(首页)
        self.assertEqual(码, 200)
        self.assertIn('text/html', 头['Content-Type'])
        self.assertRegex(内容.decode(), r'<head><script nonce="[\w-]+">window\.__真数据=\{"答题":0\}</script>')
        码, 头, 内容 = self.服务.取('/原型/办公楼/office/feed.js')
        self.assertEqual(码, 200)
        self.assertIn('javascript', 头['Content-Type'])
        self.assertEqual(内容, (这里.parents[1] / '原型/办公楼/office/feed.js').read_bytes())

    def test_原型以外的_测试目录里的_点开头的_都不给(self):
        for 路 in ('/AGENTS.md', '/看板/快照.py', '/原型/../AGENTS.md', '/原型/%2e%2e/AGENTS.md', '/原型/%2E%2E%2F看板%2F快照.py',
                  '/原型/办公楼/../../AGENTS.md', '/原型/办公楼/测试/电梯规则.mjs', '/原型/.DS_Store', '/原型/办公楼', '/原型/没有这个.html'):
            self.assertEqual(self.服务.取(路)[0], 404, 路)

    def test_Host不对一律403(self):
        端口 = self.服务.端口
        for 主机 in ('evil.example', f'evil.example:{端口}', '127.0.0.1:1', '127.0.0.1', f'127.0.0.1.evil.example:{端口}'):
            for 路 in ('/api/board', '/api/events', 首页, '/'):
                self.assertEqual(self.服务.取(路, 主机=主机)[0], 403, (主机, 路))
        self.assertEqual(self.服务.取('/api/board', 主机=f'localhost:{端口}')[0], 200)

    def test_日记另开一个地址_样例里没写就是空的_写了原样给_印变了才推(self):
        听, 样 = 推送(self, self.服务), json.loads(样例.read_text(encoding='utf-8'))
        self.assertNotIn('日记', 听.下一份())
        self.assertEqual(json.loads(self.服务.取('/api/diary')[2]), 样['日记'])
        self.写({k: v for k, v in 样.items() if k != '日记'})
        听.下一份()
        self.assertEqual(json.loads(self.服务.取('/api/diary')[2])['件'], [])
        self.写({**样, '日记': {'印': '新的', '连上': True, '几天': 14, '件': [{'号': '甲'}], '进度': {}}})
        self.assertEqual(听.下一份()['日记印'], '新的')
        self.assertEqual(json.loads(self.服务.取('/api/diary')[2])['件'], [{'号': '甲'}])

    def test_样例模式的图标是自己画的占位图_各家不一样(self):
        图们 = [self.服务.取(f'/api/icon/{编号}') for 编号 in ('claude', 'codex', 'grok', 'antigravity')]
        self.assertEqual([码 for 码, _, _ in 图们], [200] * 4)
        self.assertEqual(len({内容 for _, _, 内容 in 图们}), 4)
        for _, 头, 内容 in 图们:
            self.assertEqual(头['Content-Type'].split(';')[0], 'image/svg+xml')
            self.assertEqual(ElementTree.fromstring(内容).tag, '{http://www.w3.org/2000/svg}svg')
        for 路 in ('/api/icon/', '/api/icon/../board'):
            self.assertEqual(self.服务.取(路)[0], 404, 路)

    def test_health(self):
        码, _, 内容 = self.服务.取('/api/health')
        self.assertEqual((码, json.loads(内容)), (200, {'应用': 'hioffice', '进程': self.服务.进程.pid, '答题端口': 0, '连上': True}))

    def test_没有能写东西的地址(self):
        for 方法 in ('POST', 'PUT', 'DELETE', 'PATCH'):
            self.assertGreaterEqual(self.服务.取('/api/board', 方法=方法)[0], 400, 方法)

    def test_推送_连上先给一份_内容变了才再给(self):
        听 = 推送(self, self.服务)
        self.assertIn('text/event-stream', 听.头['Content-Type'])
        数据 = json.loads(self.文件.read_text(encoding='utf-8'))
        self.assertEqual(听.下一份(), 推出来的(数据))
        self.写(数据)                                   # 原样重写
        听.没有新的()
        self.写({**数据, '时间': 数据['时间'] + 5000})     # 只有时间不同
        听.没有新的()
        self.文件.write_text('{"写到一半', encoding='utf-8')
        听.没有新的()
        self.写({**数据, '等你几件': 0})
        self.assertEqual(听.下一份()['等你几件'], 0)


class 真数据(unittest.TestCase):
    """连着假问答台跑：读进来、推出去、断了照实说。服务平时几秒读一次，这里用 --测试间隔 调短。"""

    def test_问答台和登记进快照_没变不推_断了照实说_回来接上(self):
        家 = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, 家, True)
        项目, 登记 = 家 / '相册', 家 / 'AI在岗登记'
        项目.mkdir()
        登记.mkdir()
        (登记 / 'a1.md').write_text(f'名字：相册-a1（Claude Code）\n目录：{项目}\n在做：主控。合并分组\n', encoding='utf-8')
        台 = 假问答台()
        台.待处理 = [问('甲', 标题='删不删旧图')]
        服务 = 起服务(self, '--问答台', 台.网址, '--只看', '--测试间隔', '0.1', 家=家)

        组 = 服务.快照()['组']                       # 准备好了的时候第一份就是全的
        self.assertEqual([(g['名'], g['楼'], [p['名'] for p in g['人']], g['在等你'][0]['问']) for g in 组], [('相册', 2, ['相册-a1'], '删不删旧图')])
        self.assertEqual(json.loads((家 / '资料' / '楼层表.json').read_text(encoding='utf-8')), {'相册': {'楼': 2, '分类': '没分类'}})

        答题 = 服务.好了['答题端口']                  # 答题那一页起在另一个口上，网页得知道是哪个
        self.assertIn(f'window.__真数据={{"答题":{答题}}}', 服务.取(首页)[2].decode())
        连 = http.client.HTTPConnection('127.0.0.1', 答题, timeout=30)
        连.request('POST', '/api/submit/a', body=b'{}', headers={'Origin': f'http://127.0.0.1:{答题}'})
        self.assertEqual(连.getresponse().status, 403)     # --只看 传到了：什么都交不出去
        连.close()

        听 = 推送(self, 服务)
        self.assertTrue(听.下一份()['连上'])
        读过 = len(台.请求)
        听.没有新的(0.6)
        self.assertGreater(len(台.请求), 读过 + 2, '这段时间里服务该又读过好几遍问答台')
        台.待处理 = [问('甲', 标题='删不删旧图'), 问('乙', 标题='用哪家地图')]
        份, 记 = 听.下一份(), json.loads(服务.取('/api/diary')[2])
        self.assertEqual((份['等你几件'], 份['日记印']), (2, 记['印']))
        self.assertEqual({x['问'] for x in 记['件']}, {'删不删旧图', '用哪家地图'})

        台.额度 = [{'编号': 'claude', '名': 'Claude', '图标': '/q/a.svg', '用': 76, '止': 1, '天数': 7}]
        self.assertEqual([(x['名'], x['用'], x['图标']) for x in 听.下一份()['额度']], [('Claude', 76, '/api/icon/claude')])
        码, 头, 内容 = 服务.取('/api/icon/claude')
        self.assertEqual((码, 头['Content-Type'], 头['Cache-Control'], 内容), (200, 'image/svg+xml', 'max-age=3600', b'<svg/>'))
        self.assertIn('sandbox', 头['Content-Security-Policy'])

        端口 = 台.端口
        台.关()
        份 = 听.下一份()
        self.assertEqual((份['连上'], 份['等你几件'], 份['组'][0]['在等你']), (False, 0, []))
        self.assertFalse(json.loads(服务.取('/api/health')[2])['连上'])
        台 = 假问答台(端口, 额度=台.额度, 待处理=[问('丙')])
        self.addCleanup(台.关)
        self.assertEqual([x['号'] for x in 听.下一份()['组'][0]['在等你']], ['丙'])
        self.assertEqual([p for p in 台.请求 if p.startswith('/api/events')], [])


    def test_系统还在问许不许看项目文件夹时_先开起来不给快照_点了马上有(self):
        家 = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, 家, True)
        for 夹 in ('AI在岗登记', '相册'):
            (家 / 夹).mkdir()
        (家 / 'AI在岗登记' / '甲.md').write_text(f"名字：甲\n目录：{家 / '相册'}\n在做：干活\n", encoding='utf-8')
        点了, 停, 真看 = threading.Event(), threading.Event(), os.listdir
        self.addCleanup(停.set)
        参 = 服务.参数(['--端口', '0', '--答题端口', '0', '--问答台', 'http://127.0.0.1:9', '--资料', str(家 / '资料'), '--测试间隔', '0.05'])
        看 = unittest.mock.patch('来源.os.listdir', side_effect=lambda 夹: (点了.wait(30), 真看(夹))[1])
        with unittest.mock.patch.dict(os.environ, HOME=str(家)), 看:
            看板, 转, 源, 干活 = 服务.备好(参, 停)
            for 收 in (源.停, 看板.server_close, 转.server_close):
                self.addCleanup(收)
            干活.start()
            time.sleep(0.2)
            self.assertIsNone(看板.发布.快照)
            点了.set()
            self.assertEqual([g['名'] for g in 看板.发布.等(0, 30)[1]['组']], ['相册'])

    def test_组长定了就记住_服务把上一回的传进去(self):
        家 = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, 家, True)
        项目, 登记 = 家 / '相册', 家 / 'AI在岗登记'
        项目.mkdir()
        登记.mkdir()

        def 记(名, 在做, 多久前):
            文件 = 登记 / f'{名}.md'
            文件.write_text(f'名字：{名}\n目录：{项目}\n在做：{在做}\n', encoding='utf-8')
            os.utime(文件, (time.time() - 多久前,) * 2)

        记('甲', '分组', 10)
        记('乙', '地图', 100)
        台 = 假问答台()
        self.addCleanup(台.关)
        服务 = 起服务(self, '--问答台', 台.网址, '--只看', '--测试间隔', '0.1', 家=家)
        长 = lambda 份: [p['名'] for p in 份['组'][0]['人'] if p['组长']]
        听 = 推送(self, 服务)
        self.assertEqual(长(听.下一份()), ['甲'])            # 没有主控、没人问过事：最近改过登记的
        记('乙', '换一家地图', 0)
        份 = 听.下一份()
        self.assertEqual((sorted(p['在做'] for p in 份['组'][0]['人']), 长(份)), (['分组', '换一家地图'], ['甲']))


class 开不起来说人话(unittest.TestCase):
    """外壳把标准错误整段摆到窗口上给用户看：只能有一句看得懂的，英文原话进日志。"""

    def setUp(self):
        self.家 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.家, True)

    def 跑(self, *参数, 前=None):
        命令 = [str(服务脚本), '--端口', '0', '--答题端口', '0', '--资料', str(self.家 / '资料'), *参数]
        if 前:                                        # 先做点手脚，造出没料到的毛病
            命令 = ['-c', f'import runpy, sys\nsys.path.insert(0, {str(服务脚本.parent)!r})\n{前}\n'
                          f'sys.argv = {命令!r}\nrunpy.run_path({str(服务脚本)!r}, run_name="__main__")']
        果 = subprocess.run([sys.executable, '-B', *命令], capture_output=True, text=True, timeout=60, env={**os.environ, 'HOME': str(self.家)})
        self.assertEqual((果.returncode, 果.stdout), (1, ''), 果.stderr)
        话 = 果.stderr.strip()
        self.assertEqual(len(话.splitlines()), 1, 话)
        for 英文 in ('Traceback', 'Error', 'Errno', 'Address', 'usage'):
            self.assertNotIn(英文, 话)
        return 话

    def 日志(self, 夹='资料'):
        return (self.家 / 夹 / '服务.log').read_text(encoding='utf-8')

    def 占一个(self):
        s = socket.socket()
        self.addCleanup(s.close)
        s.bind(('127.0.0.1', 0))
        s.listen()
        return s.getsockname()[1]

    def test_看板端口被占(self):
        口 = self.占一个()
        话 = self.跑('--端口', str(口), '--样例', str(样例))
        self.assertEqual(话, f'{口} 这个端口被占着，多半是另一个 hioffice 还开着。退掉它，再点「再试一次」。')
        self.assertIn('Address already in use', self.日志())

    def test_答题端口被占_连不上问答台的那句也不上屏(self):
        口 = self.占一个()
        话 = self.跑('--答题端口', str(口), '--问答台', 'http://127.0.0.1:9')
        self.assertEqual(话, f'{口} 这个端口被占着，多半是另一个 hioffice 还开着。退掉它，再点「再试一次」。')

    def test_没料到的毛病(self):
        话 = self.跑('--问答台', 'http://127.0.0.1:9', 前='import 来源\n来源.来源 = lambda *a: 1 / 0')
        self.assertIn('再试一次', 话)
        self.assertIn(str(self.家 / '资料' / '服务.log'), 话)
        self.assertIn('ZeroDivisionError', self.日志())

    def test_参数不认识_也是一句人话(self):
        self.assertIn('再试一次', self.跑('--没有这个', 前='pass'))

    def test_程序文件坏了(self):
        话 = self.跑('--样例', str(样例), 前='sys.modules["快照"] = None')
        self.assertIn('再试一次', 话)
        self.assertIn('快照', self.日志('Library/Application Support/hioffice'))

    def test_样例读不出来(self):
        self.assertIn('没有这个.json', self.跑('--样例', str(self.家 / '没有这个.json')))


class 停得干净(unittest.TestCase):
    def 端口们(self, 服务):
        return [p for p in (服务.端口, 服务.好了['答题端口']) if p]

    def 停了(self, 服务):
        端口们 = self.端口们(服务)
        self.assertEqual(服务.进程.wait(30), 0, 服务.进程.stderr.read().decode())
        for 端口 in 端口们:
            self.assertTrue(放开了(端口), f'端口 {端口} 没放开')

    def test_TERM和CtrlC都干净退出_端口放开(self):
        for 信号 in (signal.SIGTERM, signal.SIGINT):
            服务 = 起服务(self, '--样例', str(样例), '--问答台', 'http://127.0.0.1:9')
            推送(self, 服务).下一份()             # 还有网页连着也要停得掉
            服务.进程.send_signal(信号)
            self.停了(服务)

    def test_叫停的信号连着来_也不会自己等自己(self):
        """信号会打断主线程：它手里正拿着锁时，处理信号的那段再去要同一把锁，就永远退不掉、端口一直占着。
        一直发到它退干净：Python 退到最后会把信号改回「一收到就死」，赶在那时来的也不能把它打死。"""
        for 服务 in [起服务(self, '--样例', str(样例)) for _ in range(4)]:
            止 = time.monotonic() + 30
            while 服务.进程.poll() is None and time.monotonic() < 止:
                服务.进程.send_signal(signal.SIGTERM)
            self.停了(服务)

    @unittest.skipUnless(Path('/proc/self/task').is_dir(), '要能点名把信号发给某一个线程（Linux）')
    def test_停的信号落在别的线程上_照样退(self):
        """系统可以把它交给任何一个线程。主线程要是睡着干等，就一直醒不过来，服务停不掉。"""
        服务 = 起服务(self, '--样例', str(样例))
        别的 = next(int(x.name) for x in Path(f'/proc/{服务.进程.pid}/task').iterdir() if int(x.name) != 服务.进程.pid)
        os.kill(别的, signal.SIGTERM)
        self.停了(服务)

    def test_跟着外壳_标准输入一断就退(self):
        服务 = 起服务(self, '--样例', str(样例), '--跟着外壳', 标准输入=subprocess.PIPE)
        time.sleep(0.5)
        self.assertIsNone(服务.进程.poll())
        服务.进程.stdin.close()
        self.停了(服务)

    def test_跟着外壳_外壳被强杀_几秒内端口放开(self):
        家 = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, 家, True)
        命令 = [sys.executable, '-B', str(服务脚本), '--端口', '0', '--答题端口', '0', '--样例', str(样例), '--跟着外壳', '--问答台', 'http://127.0.0.1:9']
        假外壳 = ('import subprocess, sys, time\n'
                  f'p = subprocess.Popen({命令!r}, stdin=subprocess.PIPE, stdout=subprocess.PIPE)\n'
                  'sys.stdout.write(p.stdout.readline().decode()); sys.stdout.flush(); time.sleep(60)\n')
        壳 = subprocess.Popen([sys.executable, '-B', '-c', 假外壳], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={**os.environ, 'HOME': 家})
        self.addCleanup(lambda: (壳.kill(), 壳.wait(30), 壳.stdout.close(), 壳.stderr.close()))
        好了 = 读一行(壳)
        壳.kill()
        for 端口 in (好了['端口'], 好了['答题端口']):
            if 端口:
                self.assertTrue(放开了(端口), f'端口 {端口} 没放开')

    def test_平时在后台跑_标准输入是空的也不退(self):
        服务 = 起服务(self, '--样例', str(样例))
        time.sleep(1)
        self.assertIsNone(服务.进程.poll())


if __name__ == '__main__':
    unittest.main()
