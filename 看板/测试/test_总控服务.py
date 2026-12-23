"""网页能让这台电脑动起来的几条地址（跟总控说话、翻到谁那一格）：收什么、回什么、谁冒充都不收。起真的服务进程，Rex 和 claude 是假的（假总控工具.py）。"""
import http.client
import json
import os
import queue
import re
import signal
import socket
import subprocess
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path
from urllib.parse import quote

这里 = Path(__file__).resolve().parent
sys.path[:0] = [str(这里), str(这里.parent)]
from test_服务 import 起服务, 首页  # noqa: E402
from 假总控工具 import 台面  # noqa: E402

样例 = 这里 / '样例快照.json'
五条 = {'/api/boss/say': {'说': '在吗'}, '/api/boss/call': {}, '/api/boss/show': {}, '/api/boss/role': {'工具': 'Claude Code', '模型': 'Sonnet'},
      '/api/people/show': {'名': '相册-a1'}}


class 听着:
    """连着推送，每一份按名字放好。"""

    def __init__(self, 测, 端口, 问='?boss=1'):
        self.连 = http.client.HTTPConnection('127.0.0.1', 端口, timeout=60)
        self.连.request('GET', '/api/events' + 问)
        self.线 = self.连.sock                              # 回话一到它就不挂在 连 上了，先留着，好真的断开
        self.回 = self.连.getresponse()
        self.队, self.全 = queue.Queue(), []
        threading.Thread(target=self._读, daemon=True).start()
        测.addCleanup(self.走)

    def _读(self):
        事 = None
        try:
            for 行 in self.回:
                行 = 行.decode().rstrip('\n')
                if 行.startswith('event: '):
                    事 = 行[7:]
                elif 行.startswith('data: '):
                    self.全.append(事)
                    if 事 == '总控':
                        self.队.put(json.loads(行[6:]))
        except (OSError, ValueError, AttributeError):
            pass

    def 走(self):
        """网页关了。"""
        try:
            self.线.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass

    def 等到(self, 成, 秒=60):
        到, 份 = time.monotonic() + 秒, None
        while time.monotonic() < 到:
            try:
                份 = self.队.get(timeout=.2)
            except queue.Empty:
                continue
            if 成(份):
                return 份
        raise AssertionError(f'等不到；最后一份是 {份}')


class 台(unittest.TestCase):
    参数 = ('--问答台', 'http://127.0.0.1:9')

    def setUp(self):
        self.台 = 台面(self)
        换 = unittest.mock.patch.dict(os.environ, self.台.环境)
        换.start()
        self.addCleanup(换.stop)
        self.服务 = self.起()

    def 起(self, *多):
        服 = 起服务(self, *self.参数, '--测试间隔', '0.1', *多, 家=self.台.家)
        服.口令 = re.search(r'window\.__总控口令="([\w-]{30,})"', self.取(首页, 服)[2].decode())[1]
        return 服

    def 取(self, 路, 服=None):
        连 = http.client.HTTPConnection('127.0.0.1', (服 or self.服务).端口, timeout=60)
        try:
            连.request('GET', quote(路, safe='/%?=&'))
            回 = 连.getresponse()
            return 回.status, dict(回.getheaders()), 回.read()
        finally:
            连.close()

    def 发(self, 路, 身, 方法='POST', 去掉=(), 服务=None, **改):
        """像我们自己的网页那样发；改、去掉 用来冒充。"""
        服 = 服务 or self.服务
        头 = {'Host': f'127.0.0.1:{服.端口}', 'Origin': f'http://127.0.0.1:{服.端口}', 'Content-Type': 'application/json', 'X-Hioffice-Key': 服.口令}
        头.update({k.replace('_', '-'): v for k, v in 改.items()})
        连 = http.client.HTTPConnection('127.0.0.1', 服.端口, timeout=60)
        try:
            体 = 身 if isinstance(身, bytes) else json.dumps(身).encode()
            连.request(方法, 路, body=体, headers={k: v for k, v in 头.items() if k not in 去掉})
            回 = 连.getresponse()
            self.头, 文 = dict(回.getheaders()), 回.read()
            return 回.status, json.loads(文) if 'json' in 回.getheader('Content-Type', '') else 文
        finally:
            连.close()

    def 现(self):
        return json.loads(self.取('/api/boss')[2])


class 说得上话(台):
    def test_打开网页就把它叫来_说一句_答了就推过来(self):
        听 = 听着(self, self.服务.端口)
        听.等到(lambda x: x['态'] == '闲')
        码, 回 = self.发('/api/boss/say', {'说': '谁在等我？'})
        self.assertEqual(码, 200)
        self.assertTrue(回['好'])
        听.等到(lambda x: [(y['说'], y['态']) for y in x['件们']] == [('谁在等我？', '在做')])
        self.台.答完('没人等你。')
        件 = 听.等到(lambda x: x['件们'] and x['件们'][-1]['态'] == '做完')['件们'][-1]
        self.assertEqual((件['答'], 件['用秒'], 件['步'], 件['窗'], 件['提']), ('没人等你。', 2, [], [], []))
        self.assertEqual(self.现()['件们'], [件])

    def test_叫它来_去看_换由谁当(self):
        self.assertEqual(self.现()['态'], '没开')
        self.assertEqual(self.发('/api/boss/say', {'说': '在吗'})[0], 409)
        self.assertEqual(self.发('/api/boss/show', {})[0], 409)
        self.assertEqual(self.发('/api/boss/call', {}), (200, {'好': True}))
        self.assertEqual(self.发('/api/boss/show', {}), (200, {'好': True}))
        码, 回 = self.发('/api/boss/role', {'工具': 'Claude Code', '模型': 'Haiku'})
        self.assertEqual((码, 回['好'], '下次' in 回['话']), (200, True, True))
        self.assertEqual(self.现()['由谁'], {'工具': 'Claude Code', '模型': 'Haiku', '下次': True})
        码, 回 = self.发('/api/boss/role', {'工具': 'Codex', '模型': 'GPT Terra'})
        self.assertEqual((码, '还没接' in 回['错']), (400, True))

    def test_去看_遥控关着走系统脚本_不许的_没装Rex的_各说各的(self):
        self.发('/api/boss/call', {})
        self.台.规矩(不让切=True)
        self.assertEqual(self.发('/api/boss/show', {}), (200, {'好': True}))
        self.assertEqual([x[2] for x in self.台.看()['翻到过']], ['hioffice-总控'])
        self.台.规矩(脚本='-1743')
        码, 回 = self.发('/api/boss/show', {})
        self.assertEqual((码, '自动化' in 回['话']), (200, True))
        (self.台.夹 / 'rex').rename(self.台.夹 / '收起')
        码, 回 = self.发('/api/boss/show', {})
        self.assertEqual((码, '没找到 Rex' in 回['错']), (503, True))

    def test_localhost打开的网页也一样(self):
        名 = f'localhost:{self.服务.端口}'
        self.assertEqual(self.发('/api/boss/call', {}, Host=名, Origin=f'http://{名}')[0], 200)

    def test_没要总控的连接_不推总控_也不去问Rex(self):
        听 = 听着(self, self.服务.端口, '')
        time.sleep(1)
        self.assertEqual(self.台.流水('rex'), [])
        听着(self, self.服务.端口).等到(lambda x: x['态'] == '闲')
        self.assertIn('快照', 听.全)
        self.assertNotIn('总控', 听.全, '别的网页在看，也不推给它')

    def test_网页关了就不再问(self):
        听 = 听着(self, self.服务.端口)
        听.等到(lambda x: x['态'] == '闲')
        self.台.改克(态='busy')                              # 它忙着的时候每秒都问，停没停一看就知道
        听.等到(lambda x: x['态'] == '忙')
        听.走()
        走于, 前 = time.monotonic(), None
        while 前 != (前 := len(self.台.流水('rex'))):
            time.sleep(3)
        self.assertLess(time.monotonic() - 走于, 14, '等下一回心跳才发现就太晚了')


class 点了谁就翻到谁那一格(台):
    """登记、Claude Code 报的忙闲、Rex 里的格，几头连起来走一遍。"""

    def 开(self, 会话, 标签, 名):
        有 = next((x['id'] for x in self.台.看()['会话'] if x['名'] == 会话), None)
        self.台.直接跑('rex', [*(['window', 'new', '-s', 有, 标签] if 有 else ['new', 会话, '--window', 标签]), '-c', '/', '--json', '--', 'claude', '--name', 名])

    def 登记(self, 名):
        (self.台.家 / 'AI在岗登记').mkdir(exist_ok=True)
        (self.台.家 / 'AI在岗登记' / f'{名}.md').write_text(f'名字：{名}（Claude Code，Opus）\n目录：{self.台.家}\n在做：合并分组\n', encoding='utf-8')

    def 人(self):
        return {p['名']: p for g in json.loads(self.取('/api/board')[2])['组'] for p in g['人']}

    def 等到(self, 成):
        到 = time.monotonic() + 60
        while not 成(人 := self.人()):
            self.assertLess(time.monotonic(), 到, 人)
            time.sleep(.1)
        return 人

    def test_看得出谁在忙_点一下就到_一个字都没往里送(self):
        self.台.规矩(有动静=True, 不让切=True)
        for 标签, 名 in (('甲', '相册-a1'), ('乙', '相册-b2'), ('丙', '别的-c3')):
            self.开('我的会话', 标签, 名)
        self.开('隔壁', '丁', '别的-d4')
        self.台.改克('乙', 态='busy')
        开过 = self.台.动过手()
        for 名 in ('相册-a1', '相册-b2', '没开着的'):
            self.登记(名)
        人 = self.等到(lambda 人: len(人) == 3 and 人['相册-a1']['能去'] and 人['相册-b2']['能去'])
        self.assertEqual({名: (p['状态'], p['忙'], p['能去']) for 名, p in 人.items()},
                         {'相册-a1': ('闲着', False, True), '相册-b2': ('在忙', True, True), '没开着的': ('在岗', None, False)})
        for 名, 标签 in (('相册-b2', '乙'), ('相册-a1', '甲')):
            self.assertEqual(self.发('/api/people/show', {'名': 名}), (200, {'好': True}))
            self.assertEqual(self.台.眼前(), ('我的会话', 标签))
        self.台.规矩(脚本='-1743')
        self.assertIn('在 Rex 里点「我的会话」', self.发('/api/people/show', {'名': '相册-a1'})[1]['话'])
        for 名 in ('没开着的', '别的-c3', '没这个人', '', None, ['x']):            # 不在画面上的，就算真开着也不给去
            码, 回 = self.发('/api/people/show', {'名': 名})
            self.assertEqual((码, '没看见这个窗口' in 回['错']), (409, True), 名)
        self.assertEqual(self.台.动过手(), 开过)


class 冒充的不收(台):
    """总控能在用户电脑上动手：别的网页哪怕只骗进来一句，也等于替用户下命令。"""

    def 都不收(self, 码, 说明, **怎么发):
        for 路, 身 in 五条.items():
            得 = self.发(路, 身, **怎么发)
            self.assertEqual(得[0], 码, (说明, 路, 得))
            self.assertFalse([k for k in self.头 if k.lower().startswith('access-control')], '不放开跨站读取')
        self.assertEqual(self.台.流水('rex'), [], f'{说明}：连 Rex 都不该去碰')

    def test_Host不对(self):
        端口 = self.服务.端口
        for 名 in ('evil.example', f'evil.example:{端口}', '127.0.0.1:1', f'127.0.0.1.evil.example:{端口}'):
            self.都不收(403, 名, Host=名, Origin=f'http://{名}')

    def test_Origin不对_或者没写(self):
        端口 = self.服务.端口
        for 源 in ('https://evil.example', 'null', f'http://127.0.0.1:{端口 + 1}', f'https://127.0.0.1:{端口}', f'http://localhost:{端口}',
                   f'http://127.0.0.1:{端口}.evil'):
            self.都不收(403, 源, Origin=源)
        self.都不收(403, '没写', 去掉=('Origin',))

    def test_口令没带_或者不对_或者是上一回开服务时的(self):
        self.都不收(401, '没带', 去掉=('X-Hioffice-Key',))
        另 = self.起()
        self.assertNotEqual(另.口令, self.服务.口令)
        for 口令 in ('', 'x' * 43, self.服务.口令[:-1], self.服务.口令 + 'x', 另.口令, '\xe9' * 43):
            self.都不收(401, 口令, X_Hioffice_Key=口令)

    def test_别的网站用表单发_浏览器不许它带口令(self):
        for 种 in ('application/x-www-form-urlencoded', 'text/plain', 'multipart/form-data; boundary=x'):
            self.都不收(403, 种, Origin='https://evil.example', Content_Type=种, 去掉=('X-Hioffice-Key',))
            self.都不收(415, f'{种}：就算别的都对，不是 JSON 也不收', Content_Type=种)

    def test_别的网站先问许不许_不答应(self):
        码, _ = self.发('/api/boss/say', b'', 方法='OPTIONS', Origin='https://evil.example', Access_Control_Request_Method='POST',
                       Access_Control_Request_Headers='x-hioffice-key,content-type')
        self.assertGreaterEqual(码, 400)
        self.assertFalse([k for k in self.头 if k.lower().startswith('access-control')])

    def test_别的网站连上推送_也叫不动它(self):
        """读是读不到，可光是连上就算有人在看，会在 Rex 里把总控开出来。"""
        别处 = f'http://127.0.0.1:{self.服务.端口 + 1}'
        没源 = {'去掉': ('Origin',)}
        for 头 in ({'Origin': 'https://evil.example'}, {'Origin': 别处}, {'Origin': 'null'}, {**没源, 'Sec_Fetch_Site': 'cross-site'},
                  {**没源, 'Sec_Fetch_Site': 'same-site'}):
            for 路 in ('/api/events?boss=1', '/api/events?x=1&boss=1', '/api/boss'):
                self.assertEqual(self.发(路, b'', 方法='GET', **头)[0], 403, (路, 头))
        self.assertEqual(self.台.流水('rex'), [])
        for 自己 in ({}, 没源, {**没源, 'Sec_Fetch_Site': 'same-origin'}):
            self.assertEqual(self.发('/api/boss', b'', 方法='GET', **自己)[0], 200, 自己)

    def test_别的网站不能把我们的网页套在自己里面_骗用户点(self):
        self.assertIn("frame-ancestors 'self'", self.取(首页)[1]['Content-Security-Policy'])

    def test_网页里只有我们自己的脚本带着号_每回打开换一个(self):
        号们 = set()
        for 路 in (首页, '/原型/办公楼/office.html') * 2:                       # 后一页又有内联的、又有 importmap 和模块
            _, 头, 页 = self.取(路)
            规 = 头['Content-Security-Policy']
            号 = re.match(r"script-src 'self' 'nonce-([\w-]{16,})'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'$", 规)[1]
            有 = re.findall(r'<script\b[^>]*', 页.decode(), re.I)
            原有 = len(re.findall(r'<script\b', (这里.parents[1] / 路[1:]).read_text(encoding='utf-8'), re.I))
            self.assertEqual(len(有), 原有 + 2, '我们自己插的两句也算')
            self.assertEqual([x for x in 有 if not x.startswith(f'<script nonce="{号}"')], [], 路)
            号们.add(号)
        self.assertEqual(len(号们), 4)

    def test_写的地址用GET打不开_没有的地址和坏的内容不收(self):
        for 路 in 五条:
            self.assertEqual(self.取(路)[0], 404, 路)
        self.assertEqual(self.发('/api/boss/nope', {})[0], 404)
        self.assertEqual(self.发('/api/board', {})[0], 404)
        for 坏 in (b'', b'{', b'[]', b'"x"', b'\xff\xfe'):
            self.assertEqual(self.发('/api/boss/say', 坏)[0], 400, 坏)
        self.assertEqual(self.发('/api/boss/say', {'说': '字' * 70000})[0], 413)
        self.assertEqual(self.发('/api/boss/say', b'', Content_Length='-1')[0], 400)
        self.assertEqual(self.台.流水('rex'), [])

    def test_口令不进日志(self):
        self.都不收(401, '不对', X_Hioffice_Key='wrong-key-wrong-key')
        self.发('/api/boss/call', {})
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(20)
        话 = self.服务.进程.stderr.read().decode() + ''.join(f.read_text(encoding='utf-8') for f in (self.台.家 / '资料').glob('*.*') if f.is_file())
        self.assertNotIn(self.服务.口令, 话)
        self.assertNotIn('wrong-key', 话)


class 只看模式(台):
    参数 = ('--问答台', 'http://127.0.0.1:9', '--只看')

    def test_看得到_什么都交不出去_也不自己开(self):
        听 = 听着(self, self.服务.端口)
        self.assertEqual(听.等到(lambda x: True)['态'], '没开')
        for 路, 身 in 五条.items():
            码, 回 = self.发(路, 身)
            self.assertEqual(码, 403, 路)
            self.assertIn('只看', 回['错'])
        time.sleep(.5)
        self.assertEqual(self.台.动过手(), [])


class 样例模式(台):
    参数 = ()

    def setUp(self):
        self.文件 = None
        super().setUp()

    def 起(self, *多):
        self.文件 = self.台.家 / '快照.json'
        self.文件.write_bytes(样例.read_bytes())
        return super().起('--样例', str(self.文件))

    def test_用假的_不碰Rex_说了有回话(self):
        听 = 听着(self, self.服务.端口)
        头一份 = 听.等到(lambda x: True)
        self.assertEqual((头一份['态'], {len(x) for x in 头一份['件们']}), ('闲', {9}))
        self.assertEqual(self.发('/api/boss/say', {'说': '在吗'})[0], 200)
        听.等到(lambda x: x['件们'][-1]['说'] == '在吗' and x['件们'][-1]['态'] == '在做')
        self.assertTrue(听.等到(lambda x: x['件们'][-1]['态'] == '做完')['件们'][-1]['答'])
        for 路 in ('/api/boss/show', '/api/boss/call', '/api/boss/role', '/api/people/show'):
            self.assertEqual(self.发(路, 五条[路])[0], 200, 路)
        self.assertEqual(self.现()['由谁']['模型'], 'Sonnet')
        self.assertEqual(self.台.流水(), [])

    def test_样例文件里写了总控_就照它摆_不混进快照(self):
        听 = 听着(self, self.服务.端口)
        样 = json.loads(样例.read_text(encoding='utf-8'))
        self.文件.write_text(json.dumps({**样, '总控': {'态': '等准', '等什么': '它想跑一条命令'}}), encoding='utf-8')
        self.assertEqual(听.等到(lambda x: x['态'] == '等准')['等什么'], '它想跑一条命令')
        self.assertEqual(self.发('/api/boss/say', {'说': '在吗'})[0], 409)
        self.assertNotIn('总控', json.loads(self.取('/api/board')[2]))


class 停得干净(台):
    def test_网页连着_话正在送_也退得掉(self):
        听 = 听着(self, self.服务.端口)
        听.等到(lambda x: x['态'] == '闲')
        self.台.规矩(吞字=True)
        for _ in range(3):
            self.发('/api/boss/say', {'说': '在吗'})
        self.服务.进程.send_signal(signal.SIGTERM)
        try:
            self.assertEqual(self.服务.进程.wait(60), 0)
        except subprocess.TimeoutExpired:
            self.fail('一分钟了还没退掉')
        self.assertTrue(self.台.看()['会话'], 'hioffice 关了，总控照样开着')


if __name__ == '__main__':
    unittest.main()
