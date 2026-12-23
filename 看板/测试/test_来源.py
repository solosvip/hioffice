"""真数据从哪来：问答台、在岗登记、占用白板读成什么样，楼层表怎么存。问答台是这里自己起的假的。"""
import collections
import contextlib
import datetime
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import unittest.mock
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 来源  # noqa: E402
import 快照  # noqa: E402


class 假问答台:
    """只有看板会读的几个地址。内容随时改；慢、坏 里写上路径就照着慢、照着出错。"""

    def __init__(self, 端口=0):
        self.待处理, self.已提交, self.进度, self.隐藏, self.提醒 = [], [], {}, [], '全部'
        self.额度, self.图标 = [], b'<svg/>'
        self.慢, self.坏, self.请求 = {}, set(), []
        台 = self

        class 处理(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def do_GET(self):
                台.请求.append(self.path)
                网址 = urlsplit(self.path)
                问 = {k: v[0] for k, v in parse_qs(网址.query).items()}
                键 = 网址.path + (f'?{问["项目"]}' if '项目' in 问 else '')
                time.sleep(台.慢.get(键, 0))
                if 键 in 台.坏:
                    return self.send_error(500)
                if 网址.path == '/api/state':
                    已 = 台.已提交
                    数 = collections.Counter(x['项目'] for x in 已)
                    做着 = collections.Counter(x['项目'] for x in 已 if x.get('跟着') and not x.get('结果'))
                    果 = {'待处理': 台.待处理, '已提交': 已[:50], '已提交数': 数, '还在做数': 做着, '进度': list(台.进度), '隐藏': 台.隐藏, '设置': {'提醒': 台.提醒}}
                elif 网址.path == '/api/done':
                    从, 几 = int(问.get('从', 0)), min(int(问.get('条数', 50)), 1000)   # 和真的一样：一次最多给 1000 件
                    果 = {'件': 台.已提交[从:从 + 几], '共': len(台.已提交)}
                elif 网址.path == '/api/progress':
                    果 = 台.进度.get(问.get('项目'))
                elif 网址.path == '/api/quota':
                    果 = {'家': 台.额度}
                elif 网址.path.startswith('/q/'):
                    果 = None
                else:
                    return self.send_error(404)
                内容 = 台.图标 if 网址.path.startswith('/q/') else json.dumps(果, ensure_ascii=False).encode()
                self.send_response(200)
                self.send_header('Content-Length', str(len(内容)))
                self.end_headers()
                try:
                    self.wfile.write(内容)
                except OSError:
                    pass

        class 服务(ThreadingHTTPServer):
            daemon_threads = True

            def handle_error(self, *_):
                pass

        self.服务 = 服务(('127.0.0.1', 端口), 处理)
        self.端口 = self.服务.server_address[1]
        self.网址 = f'http://127.0.0.1:{self.端口}'
        threading.Thread(target=self.服务.serve_forever, kwargs={'poll_interval': 0.05}, daemon=True).start()

    def 关(self):
        self.服务.shutdown()
        self.服务.server_close()


def 问(号, 项目='相册', 窗口='相册-a1', 标题='选哪个', **别的):
    return {'号': 号, '项目': 项目, '窗口': 窗口, '标题': 标题, '时间': '2026-12-22T06:00:00+08:00', '卡住': False, '卡片': [], **别的}


def 交(号, 项目='相册', 结果=None, **别的):
    return {'号': 号, '项目': 项目, '窗口': '相册-a1', '标题': '上线吗', '时间': '2026-12-22T05:00:00+08:00', '状态': '已收到',
            '摘要': '选了「上」', '只告知': False, '高危': False, '结果': 结果, '进程': 1, **别的}


六点 = 1_797_890_400_000   # 2026-12-22 06:00 北京时间


def 等到(条件, 秒=30, 说='等不到'):
    到 = time.time() + 秒
    while time.time() < 到:
        果 = 条件()
        if 果:
            return 果
        time.sleep(0.02)
    raise AssertionError(说)


class 底子(unittest.TestCase):
    def setUp(self):
        self.夹 = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.夹, True)
        for 名 in ('登记', '占用', '资料'):
            (self.夹 / 名).mkdir()

    def 台(self, 端口=0):
        台 = 假问答台(端口)
        self.addCleanup(台.关)
        return 台

    def 源(self, 网址='http://127.0.0.1:9', 开跑=True, **别的):
        源 = 来源.来源(网址, self.夹 / '资料', 登记夹=self.夹 / '登记', 占用夹=self.夹 / '占用', 家=self.夹,
                    状态间隔=0.1, 进度间隔=0.3, 已提交间隔=0.3, **别的)
        self.addCleanup(源.停)
        if 开跑:
            源.开跑()
        return 源

    def 项目夹(self, *路):
        夹 = self.夹.joinpath('项目', *路)
        夹.mkdir(parents=True, exist_ok=True)
        return 夹

    def 写登记(self, 文件, 正文, 几小时前=0):
        f = self.夹 / '登记' / f'{文件}.md'
        f.write_text(正文, encoding='utf-8')
        时 = time.time() - 几小时前 * 3600
        os.utime(f, (时, 时))


class 问答台那一头(底子):
    def test_换成快照要的样子_时间都是毫秒(self):
        台 = self.台()
        台.待处理 = [问('20261222-060000-aaaa', 高危={'改什么': '删库'}), 问('20261222-060000-bbbb', 卡住=True, 版本=3)]
        台.已提交 = [交('1', 结果={'时间': '2026-12-22T06:00:00+08:00', '窗口': '相册-b2', '话': '上好了'}),
                  交('2', 结果={'时间': '2026-12-22T06:00:00+08:00', '没做': '用户改主意了'})]
        台.隐藏, 台.提醒 = ['旧项目'], '静音'
        料 = self.源(台.网址).料()
        self.assertTrue(料['连上'])
        self.assertEqual([(x['号'][-4:], x['时间'], x['卡住'], x['高危'], x['版本']) for x in 料['待处理']],
                         [('aaaa', 六点, False, True, 1), ('bbbb', 六点, True, False, 3)])
        self.assertEqual([x['结果'] for x in 料['已提交']], [{'时间': 六点, '窗口': '相册-b2', '话': '上好了'}, None])   # 没做成的不算做完
        self.assertEqual((料['隐藏'], 料['提醒']), (['旧项目'], '静音'))
        快照.合成(料, 六点)                                                        # 整份料快照认得下

    def test_进度带着整个编码过的项目名_不连推送接口(self):
        台 = self.台()
        台.进度 = {'小 工具&甲': {'段': [{'名': '能用', '说': '', '态': '好了', '件': [{'话': '装得上', '态': '好了', '完': '', '单': ['01', '没这张']}]}],
                            '单': {'01': ['写安装说明', '做完', '2026-12-20']}}}
        源 = self.源(台.网址)
        段 = 等到(lambda: 源.料()['进度'].get('小 工具&甲'))['段']
        self.assertEqual(段[0]['名'], '能用')
        self.assertEqual(段[0]['件'][0]['单'], [{'号': '01', '名': '写安装说明', '态': '做完', '完': '2026-12-20'}])   # 找不到的那张跳过
        self.assertTrue(any(p.startswith('/api/progress?') and '%20' in p and '%26' in p for p in 台.请求), 台.请求[-5:])
        self.assertFalse([p for p in 台.请求 if p.startswith('/api/events')])

    def 老事们(self, 几件=350, **第340件的):
        return [交(str(i), **(第340件的 if i == 339 else {})) for i in range(几件)]   # 新的在前，第 340 件落在最近 300 件之外

    def 做完几件(self, 源):
        return 快照.合成(源.料(), 六点)['今天']['做完']

    def test_刚起来取全部_很早答过今天才做完的也数得到(self):
        台 = self.台()
        台.已提交 = self.老事们(结果={'时间': '2026-12-22T06:00:00+08:00', '话': '好了'})
        源 = self.源(台.网址)
        self.assertEqual((len(源.料()['已提交']), self.做完几件(源)), (350, 1))

    def test_一页装不下就分几次取(self):
        台 = self.台()
        台.已提交 = [交(str(i)) for i in range(1200)]
        self.assertEqual(len(self.源(台.网址).料()['已提交']), 1200)

    def test_平时只取最近300件并进来_不每轮全取(self):
        台 = self.台()
        台.已提交 = self.老事们(400)
        源 = self.源(台.网址)
        台.请求.clear()
        台.已提交 = [交('新来的'), *台.已提交]
        等到(lambda: len(源.料()['已提交']) == 401)
        time.sleep(0.8)                                   # 再兜几轮底
        要过 = [parse_qs(urlsplit(p).query)['条数'][0] for p in 台.请求 if p.startswith('/api/done')]
        self.assertEqual(set(要过), {'300'}, 要过)
        self.assertGreater(len(要过), 1)

    def test_老事后来才写回结果_不用重启也跟上(self):
        台 = self.台()
        台.已提交 = self.老事们(跟着=True)
        源 = self.源(台.网址)
        self.assertEqual(self.做完几件(源), 0)
        台.已提交 = self.老事们(跟着=True, 结果={'时间': '2026-12-22T06:00:00+08:00', '话': '好了'})
        等到(lambda: self.做完几件(源) == 1)

    def test_撤走的老事从手上拿掉(self):
        台 = self.台()
        台.已提交 = self.老事们()
        源 = self.源(台.网址)
        台.已提交 = [x for x in 台.已提交 if x['号'] != '339']      # 被追问、回到「等你处理」的就是这样从列表里没了
        等到(lambda: '339' not in {x['号'] for x in 源.料()['已提交']})
        self.assertEqual(len(源.料()['已提交']), 349)

    def test_断了又连上取全部(self):
        台 = 假问答台()
        台.已提交 = self.老事们()
        端口 = 台.端口
        源 = self.源(台.网址)
        台.关()
        等到(lambda: not 源.料()['连上'])
        台 = self.台(端口)
        台.已提交 = self.老事们(结果={'时间': '2026-12-22T06:00:00+08:00', '话': '好了'})   # 断着的时候写的，件数没变
        等到(lambda: self.做完几件(源) == 1)

    def test_新写的结果几秒内读到(self):
        台 = self.台()
        台.已提交 = [交('1')]
        源 = self.源(台.网址)
        台.已提交 = [交('1', 结果={'时间': '2026-12-22T06:00:00+08:00', '话': '好了'})]
        等到(lambda: 源.料()['已提交'][0]['结果'])

    def test_一件写坏了不连累别的(self):
        台 = self.台()
        台.待处理 = [{'号': '坏的'}, 问('好的')]
        台.已提交 = [交('坏的', 时间='昨天'), 交('好的')]
        料 = self.源(台.网址).料()
        self.assertEqual(([x['号'] for x in 料['待处理']], [x['号'] for x in 料['已提交']]), (['好的'], ['好的']))

    def test_连不上照实说_再连上自己接回来(self):
        台 = 假问答台()
        端口 = 台.端口
        台.关()
        源 = self.源(f'http://127.0.0.1:{端口}')
        self.assertFalse(源.料()['连上'])
        台 = 假问答台(端口)
        台.待处理 = [问('甲')]
        等到(lambda: 源.料()['连上'] and 源.料()['待处理'])
        台.关()
        等到(lambda: not 源.料()['连上'])

    def test_进度很慢_别的照常更新(self):
        台 = self.台()
        台.进度 = {'慢的': {'段': []}, '快的': {'段': []}}
        台.慢 = {'/api/progress?慢的': 1.5}
        开始 = time.time()
        源 = self.源(台.网址)
        self.assertLess(time.time() - 开始, 1, '起步不能等进度')
        等到(lambda: '快的' in 源.料()['进度'], 秒=1)
        台.待处理 = [问('甲')]
        等到(lambda: 源.料()['待处理'], 秒=1)
        self.assertNotIn('慢的', 源.料()['进度'])
        等到(lambda: '慢的' in 源.料()['进度'], 秒=3)

    def test_进度取失败留着上一份_关掉进度就扔掉(self):
        台 = self.台()
        台.进度 = {'甲': {'段': []}}
        源 = self.源(台.网址)
        等到(lambda: '甲' in 源.料()['进度'])
        台.坏 = {'/api/progress?甲'}
        time.sleep(0.8)
        self.assertIn('甲', 源.料()['进度'])
        台.进度 = {}
        等到(lambda: '甲' not in 源.料()['进度'])


class 在岗登记(底子):
    def 登记(self):
        return {p['名']: p for p in self.源(开跑=False).料()['登记']}

    def test_规整的一份(self):
        夹 = self.项目夹('相册')
        self.写登记('相册-a1', f'名字：相册-a1（Claude Code，Sonnet 5.6）\n目录：{夹}（分支 feat/x）\n在做：主控。合并分组\n怎么联系：a\n')
        人 = self.登记()['相册-a1']
        self.assertEqual((人['项目'], 人['工具'], 人['在做']), ('相册', 'Claude Code', '主控。合并分组'))
        self.assertAlmostEqual(人['改时'] / 1000, time.time(), delta=5)

    def test_目录全不在的_说出是哪几个_改好了就不说了(self):
        self.写登记('走丢的', '名字：走丢的\n目录：/没有/这个/地方\n在做：干活\n')
        源 = self.源(开跑=False)
        self.assertEqual(源.料()['没进画面'], ['走丢的'])
        self.写登记('走丢的', f'名字：走丢的\n目录：{self.项目夹("相册")}\n在做：干活\n')
        self.assertEqual(源.料()['没进画面'], [])

    def test_总控自己的登记_不多算一层楼_也不算在岗的组(self):
        for 目录 in (self.项目夹('总控'), '/认不出/的地方'):                       # 它有自己的地方（话筒）；目录写歪了也不当成毛病报
            self.写登记('hioffice-总控', f'名字：hioffice-总控（Claude Code）\n目录：{目录}\n在做：在 hioffice 里陪用户说话\n')
            料 = self.源(开跑=False).料()
            果 = 快照.合成(料, 六点)
            self.assertEqual((料['登记'], 料['没进画面'], 果['组'], 果['楼层表']), ([], [], [], {}))

    def test_毛病从什么时候起_存回去_看板重开了接着算(self):
        self.写登记('走丢的', '名字：走丢的\n目录：/没有/这个/地方\n在做：干活\n')
        源 = self.源(开跑=False)
        源.存回去(快照.合成(源.料(), 1000))
        self.assertEqual(self.源(开跑=False).料()['起时']['自己:登记'], 1000)

    def test_做完要写结果的_问的窗口还在不在_照问答台说的带上(self):
        底 = {'号': 'a', '项目': '相册', '窗口': '相册-a1', '标题': '甲', '时间': '2026-12-20T10:00:00-08:00', '状态': '已收到'}
        self.assertEqual([来源.交一件({**底, **别的})['接着'] for 别的 in ({'窗口在': False}, {'窗口在': True}, {'窗口在': None}, {})], [False, True, None, None])

    def test_写法不规整(self):
        甲, 乙, 空格 = self.项目夹('甲'), self.项目夹('乙'), self.项目夹('带 空格的库')
        self.写登记('没写名字', f'目录: {甲}\n在做: 干活\n')
        self.写登记('没写在做', f'名字：没写在做\n目录：{甲}\n')
        self.写登记('没写目录', '名字：没写目录\n在做：干活\n')
        self.写登记('目录不在', '名字：目录不在\n目录：/没有/这个/地方\n在做：干活\n')
        self.写登记('多个目录', f'名字：多个目录\n目录：/srv/远处（另一台机器）；{self.夹}/没有 、{乙}，还有 {甲}\n在做：干活\n')
        self.写登记('句号隔开', f'名字：句号隔开\n目录：{甲}。别的几个都合并了（等清理）\n在做：干活\n')
        self.写登记('空格路径', f'名字：空格路径\n目录：{空格}\n在做：干活\n')
        self.写登记('说明', f'名字：说明\n目录：{甲}\n在做：这是规矩不是登记\n')
        self.写登记('乱码', '\udcff'.encode('utf-8', 'surrogateescape').decode('latin-1'))
        人 = self.登记()
        self.assertEqual({名: p['项目'] for 名, p in 人.items()}, {'没写名字': '甲', '多个目录': '乙', '句号隔开': '甲', '空格路径': '带 空格的库'})
        self.assertEqual(人['没写名字']['工具'], '')

    def test_目录用分号隔开的照认(self):
        主, 旁 = self.项目夹('甲'), self.项目夹('乙')
        self.写登记('中', f'名字：中\n目录：{主}；甲-wt-list（feat/x，已提交）；甲-wt-set（没提交）\n在做：主控\n')
        self.写登记('英', f'名字：英\n目录：相对的名字;{主};{旁}\n在做：干活\n')
        self.assertEqual({名: p['项目'] for 名, p in self.登记().items()}, {'中': '甲', '英': '甲'})

    def test_自己起文件夹名的工具_里面开的活都归到一层_登记和问用户的事都算(self):
        Flova, CoWe = self.夹 / 'Flova' / 'projects', self.夹 / 'cowe_工作区_某处'
        for 夹 in (Flova / '教我用一下-1a2b3c4d', Flova / '做个片头-0a1b2c3d' / '素材', CoWe / '任务-1' / 'workdir' / '相册'):
            夹.mkdir(parents=True)
        self.写登记('甲', f"名字：甲\n目录：{Flova / '教我用一下-1a2b3c4d'}\n在做：短片\n")
        self.写登记('乙', f"名字：乙\n目录：{Flova / '做个片头-0a1b2c3d' / '素材'}\n在做：片头\n")
        self.写登记('丁', f"名字：丁\n目录：{CoWe / '任务-1' / 'workdir' / '相册'}\n在做：任务\n")
        self.写登记('丙', f"名字：丙\n目录：{self.项目夹('相册')}\n在做：干活\n")
        台 = self.台()
        台.待处理 = [问('1', 项目='教我用一下-1a2b3c4d', 窗口='甲'), 问('2'), 问('5', 项目='workdir', 窗口='丁')]
        台.已提交 = [交('3', 项目='做个片头-0a1b2c3d'), 交('4')]      # 窗口早不在岗了，照文件夹名认
        料 = self.源(台.网址, 归到一层={'Flova': 'Flova/projects', 'CoWe': 'cowe_工作区*'}).料()
        self.assertEqual({p['名']: p['项目'] for p in 料['登记']}, {'甲': 'Flova', '乙': 'Flova', '丁': 'CoWe', '丙': '相册'})
        self.assertEqual([[x['项目'] for x in 料[哪]] for 哪 in ('待处理', '已提交')], [['Flova', '相册', 'CoWe'], ['Flova', '相册']])
        self.assertEqual(sorted(g['名'] for g in 快照.合成(料, 六点)['组']), ['CoWe', 'Flova', '相册'])

    def test_没装这些工具也照常(self):
        self.写登记('丙', f"名字：丙\n目录：{self.项目夹('相册')}\n在做：干活\n")
        台 = self.台()
        台.待处理 = [问('2')]
        料 = self.源(台.网址).料()
        self.assertEqual((料['登记'][0]['项目'], 料['待处理'][0]['项目']), ('相册', '相册'))

    def test_认项目超时_用上回认出的名字_从没认出过的先不进画面(self):
        甲, 乙 = self.项目夹('甲'), self.项目夹('乙')
        源 = self.源(开跑=False)
        self.写登记('老', f'名字：老\n目录：{甲}\n在做：干活\n')
        self.assertEqual([p['项目'] for p in 源.料()['登记']], ['甲'])
        源.认过 = {目录: (名, 时 - 3600) for 目录, (名, 时) in 源.认过.items()}      # 记过的过期了，要重新认
        self.写登记('新', f'名字：新\n目录：{乙}\n在做：干活\n')
        with unittest.mock.patch('来源.subprocess.run', side_effect=subprocess.TimeoutExpired('git', 5)):
            self.assertEqual([(p['名'], p['项目']) for p in 源.料()['登记']], [('老', '甲')])
        self.assertEqual({p['名']: p['项目'] for p in 源.料()['登记']}, {'老': '甲', '新': '乙'})

    def test_等许可_每个窗口的项目夹都看一眼_不让看的记一笔(self):
        甲, 乙 = self.项目夹('甲'), self.项目夹('乙')
        self.写登记('一', f'名字：一\n目录：{甲}\n在做：干活\n')
        self.写登记('二', f'名字：二\n目录：{乙}\n在做：干活\n')
        看过 = []

        def 看(目录):
            看过.append(str(目录))
            if str(目录) == str(乙):
                raise PermissionError(1, 'Operation not permitted')
            return []
        源, 屏 = self.源(开跑=False), io.StringIO()
        with unittest.mock.patch('来源.os.listdir', side_effect=看), contextlib.redirect_stderr(屏):
            源.等许可()
        self.assertEqual(sorted(看过), sorted([str(甲), str(乙)]))
        self.assertIn(str(乙), 屏.getvalue())
        self.assertNotIn(str(甲), 屏.getvalue())

    def test_写了目录却一个都认不出的_日志记一次_改过再记(self):
        夹 = self.项目夹('甲')
        self.写登记('丢了', '名字：丢了\n目录：/没有/这个/地方\n在做：干活\n', 几小时前=2)
        self.写登记('好的', f'名字：好的\n目录：{夹}\n在做：干活\n')
        self.写登记('没写目录', '名字：没写目录\n在做：干活\n')
        源 = self.源(开跑=False)
        with contextlib.redirect_stderr(io.StringIO()) as 话:
            源.料()
            源.料()
        self.assertEqual(len(话.getvalue().splitlines()), 1, 话.getvalue())
        self.assertIn('丢了.md', 话.getvalue())
        self.assertIn('/没有/这个/地方', 话.getvalue())
        self.写登记('丢了', '名字：丢了\n目录：/还是没有\n在做：干活\n')
        with contextlib.redirect_stderr(io.StringIO()) as 话:
            源.料()
        self.assertIn('/还是没有', 话.getvalue())

    def test_一天没更新的不算(self):
        夹 = self.项目夹('甲')
        self.写登记('旧', f'名字：旧\n目录：{夹}\n在做：干活\n', 几小时前=25)
        self.写登记('新', f'名字：新\n目录：{夹}\n在做：干活\n', 几小时前=23)
        self.assertEqual(list(self.登记()), ['新'])

    def test_同名两份只算新的(self):
        夹 = self.项目夹('甲')
        self.写登记('a', f'名字：同一个\n目录：{夹}\n在做：旧的\n', 几小时前=2)
        self.写登记('b', f'名字：同一个\n目录：{夹}\n在做：新的\n')
        self.assertEqual([p['在做'] for p in self.源(开跑=False).料()['登记']], ['新的'])

    def test_工作区文件夹算回主仓库的项目(self):
        主 = self.项目夹('hioffice')
        干净 = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}

        def git(*参):
            subprocess.run(['git', '-C', str(主), '-c', 'user.name=x', '-c', 'user.email=x@x', *参], check=True, capture_output=True, env=干净)

        git('init', '-q')
        git('commit', '-q', '--allow-empty', '-m', 'x')
        旁 = self.夹 / 'hioffice-wt-真数据'
        git('worktree', 'add', '-q', str(旁))
        子 = 主 / '看板'
        子.mkdir()
        self.写登记('旁', f'名字：旁\n目录：{旁}\n在做：干活\n')
        self.写登记('子', f'名字：子\n目录：{子}\n在做：干活\n')
        self.assertEqual({p['项目'] for p in self.登记().values()}, {'hioffice'})


class 占用白板(底子):
    def 占(self, 资源, 名, 几分钟前登记, 分钟, 说明='', 轮到=''):
        时 = lambda 前: (datetime.datetime.now() - datetime.timedelta(minutes=前)).strftime('%Y-%m-%d %H:%M:%S')  # noqa: E731
        多 = f'轮到时间：{时(轮到)}\n' if 轮到 != '' else ''
        (self.夹 / '占用' / f'{资源}--{名}.md').write_text(f'名字：{名}\n资源：{资源}\n说明：{说明}\n登记时间：{时(几分钟前登记)}\n{多}时长分钟：{分钟}\n', encoding='utf-8')

    def test_排第一的是占着的_后面是排队_到点作废的不算(self):
        self.占('相册 全量检查', 'b', 20, 60, '合并前跑一遍')
        self.占('相册 全量检查', 'c', 10, 30)
        self.占('相册 端口 1', '过期', 90, 30)
        self.占('相册 端口 1', '接上', 80, 30)           # 前一个 60 分钟前就到点了，它接着用到 30 分钟前，也过了
        (self.夹 / '占用' / '写坏了--x.md').write_text('时长分钟：很久\n', encoding='utf-8')
        板 = self.源(开跑=False).料()['白板']
        self.assertEqual([(x['资源'], x['谁'], x['说明'], x['排队']) for x in 板], [('相册 全量检查', 'b', '合并前跑一遍', ['c'])])
        self.assertAlmostEqual((板[0]['到'] / 1000 - time.time()) / 60, 40, delta=1)


class 楼层表(底子):
    def 文件(self):
        return self.夹 / '资料' / '楼层表.json'

    def 合(self, 源, *项目):
        料 = 源.料()
        料['登记'] = [{'名': p, '项目': p, '工具': '', '在做': 'x', '改时': 0} for p in 项目]
        果 = 快照.合成(料, 六点)
        源.存回去(果)
        return {名: 位['楼'] for 名, 位 in 果['楼层表'].items()}

    def test_新项目排好存回去_下次还在那一层(self):
        self.合(self.源(开跑=False), 'a', 'b')
        存的 = json.loads(self.文件().read_text(encoding='utf-8'))
        self.assertEqual(存的, {'a': {'楼': 2, '分类': '没分类'}, 'b': {'楼': 3, '分类': '没分类'}})
        self.assertEqual(self.合(self.源(开跑=False), 'c', 'b')['b'], 3)

    def test_用户手改过的照用户的(self):
        源 = self.源(开跑=False)
        self.合(源, 'a')
        self.文件().write_text(json.dumps({'a': {'楼': 9, '分类': '项目开发'}}, ensure_ascii=False), encoding='utf-8')
        self.assertEqual(self.合(源, 'a', 'b'), {'a': 9, 'b': 2})
        self.assertEqual(json.loads(self.文件().read_text(encoding='utf-8'))['a'], {'楼': 9, '分类': '项目开发'})

    def test_文件坏了不覆盖_楼层先稳住_修好后照修好的(self):
        for 坏的 in ('{"a": {"楼": 9,', '[1]', '{"a": {"楼": "nine"}}', '{"a": 9}'):
            self.文件().write_text(坏的, encoding='utf-8')
            源 = self.源(开跑=False)
            self.assertEqual(self.合(源, 'b'), {'b': 2}, 坏的)
            self.assertEqual(self.合(源, 'a', 'b'), {'b': 2, 'a': 3}, 坏的)          # 坏着的时候也不挪来挪去
            self.assertEqual(self.文件().read_text(encoding='utf-8'), 坏的)
        self.文件().write_text('{"a": {"楼": 9}}', encoding='utf-8')
        self.assertEqual(self.合(源, 'a'), {'a': 9})

    def test_好好的表后来坏了_画面里还用坏之前那份(self):
        源 = self.源(开跑=False)
        self.合(源, 'a', 'b')
        self.文件().write_text('{', encoding='utf-8')
        self.assertEqual(self.合(源, 'b'), {'a': 2, 'b': 3})
        self.assertEqual(self.文件().read_text(encoding='utf-8'), '{')


if __name__ == '__main__':
    unittest.main()
