"""每个窗口住在 Rex 的哪一格、点一下翻不翻得准。Rex 是假的（假总控工具.py、假标签.py），窗口的脾气照真机量过的编。"""
import os
import signal
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假标签  # noqa: E402
import 哪一格 as 哪一格模块  # noqa: E402
import 总控连线  # noqa: E402
from 假总控工具 import 台面, 状态, 睡着的  # noqa: E402
from 哪一格 import 哪一格  # noqa: E402


class 底子(unittest.TestCase):
    """两个会话：「我的」四个标签，丙那个标签分左右两格，叫丙左、丙右；「隔壁」一个标签。用户眼前停在「隔壁」。"""

    def setUp(self):
        self.台, self.拿过 = 台面(self), []
        for 换 in (unittest.mock.patch.dict(os.environ, self.台.环境),
                  unittest.mock.patch.object(总控连线.命令行, '跑', lambda 它, *参, 秒=20: self.台.直接跑(它.程序.name, 参)),
                  unittest.mock.patch.object(总控连线, '拿到前面', self.拿过.append), unittest.mock.patch.object(总控连线.连Rex, '等它说', 0)):
            换.start()
            self.addCleanup(换.stop)
        self.号 = {}
        for 会, 标签 in (('我的', '甲'), ('我的', '乙'), ('我的', '丙'), ('我的', '丁'), ('隔壁', '戊')):
            self.开(会, 标签)
        左 = self.台.克格('丙')
        self.rex('split', '-b', 左, '--split=right', '--ratio', '50', '-c', '/', '--label', '丙右', '--json', '--', 'claude', '--name', '丙右')
        self.rex('block', 'rename', 左, '丙左')
        self.号.update(丙左=self.号.pop('丙'), 丙右=self.台.克('丙右')['pid'])
        self.台.规矩(不让切=True)                                                # 「让别的程序遥控」平时是关着的
        self.站在('隔壁', '戊')
        self.哪 = 哪一格()
        self.哪.要的 = set(self.号.values())
        self.手脚 = len(self.台.动过手())

    def rex(self, *参):
        果 = self.台.直接跑('rex', 参)
        self.assertEqual(果.returncode, 0, 果.stderr)

    def 会(self, 名):
        return next(x for x in self.台.看()['会话'] if x['名'] == 名)

    def 开(self, 会, 标签):
        有 = [x['id'] for x in self.台.看()['会话'] if x['名'] == 会]
        self.rex(*(['window', 'new', '-s', 有[0], 标签] if 有 else ['new', 会, '--window', 标签]), '-c', '/', '--json', '--', 'claude', '--name', 标签)
        self.号[标签] = self.台.克(标签)['pid']

    def 站在(self, 会, 标签):
        """用户自己在 Rex 里点到这个标签。"""
        with 状态(self.台.夹) as 样:
            那 = next(x for x in 样['会话'] if x['名'] == 会)
            假标签.选(样, 那, next(w['id'] for w in 那['窗'] if w['名'] == 标签))

    def 去(self, 名):
        return self.哪.切过去(self.号[名])

    def 脚本里(self):
        """系统脚本做过的每一下：翻到哪个会话，或者哪个动作走几步。"""
        return [参[-2:] for _, 参, _ in self.台.流水('osascript')]

    def 过了(self, 秒):
        """把钟往后拨。"""
        真的 = time.monotonic
        return unittest.mock.patch.object(time, 'monotonic', lambda: 真的() + 秒)

    def 等(self, 成):
        到 = time.monotonic() + 60
        while not 成():
            self.assertLess(time.monotonic(), 到, '等不到')
            time.sleep(.01)

    def tearDown(self):
        self.assertEqual(len(self.台.动过手()), self.手脚, '只翻过去看，一个字都不许往里送')


class 住在哪(底子):
    def test_每个进程对到它那一格_不在Rex里的问两遍才记下_记下就不再问(self):
        self.哪.要的 |= {os.getpid()}
        self.哪.对()
        self.assertEqual({名: self.哪.在(号) for 名, 号 in self.号.items()}, {名: self.台.克格(名) for 名 in self.号})
        self.assertIsNone(self.哪.在(os.getpid()))
        几 = len(self.台.流水())
        for _ in range(3):
            self.哪.对()
        self.assertEqual(len(self.台.流水()), 几, '没有新来的就不去问 Rex')
        with self.过了(31):
            self.哪.对()
        self.assertGreater(len(self.台.流水()), 几, '没找着的隔一阵再问一遍')
        几 = len(self.台.流水())
        with self.过了(62):
            self.哪.对()
        self.assertEqual(len(self.台.流水()), 几, '两遍都没有，记下了')

    def test_刚开的头一遍没认出来_隔一阵再问一遍就认上了(self):
        真的, 乙, 问过 = 总控连线.连Rex.进程, self.台.克格('乙'), []

        def 进程(它, 格):
            里 = 真的(它, 格)
            if 格 != 乙 or 问过:
                return 里
            问过.append(格)
            return {**里, '号们': set()}
        with unittest.mock.patch.object(总控连线.连Rex, '进程', 进程):
            self.哪.对()
            self.assertIsNone(self.哪.在(self.号['乙']))
            with self.过了(31):
                self.哪.对()
        self.assertEqual(self.哪.在(self.号['乙']), 乙)

    def test_要退出了_排着没问的不再问(self):
        停, 问过, 真的 = threading.Event(), [], 总控连线.连Rex.进程

        def 进程(它, 格):
            问过.append(格)
            停.set()
            return 真的(它, 格)
        self.哪.每回, self.哪.同时 = 0, 1
        with unittest.mock.patch.object(总控连线.连Rex, '进程', 进程):
            self.哪.一直对(停)
        self.assertEqual(len(问过), 1)
        self.哪.停下, self.哪.等到 = threading.Event(), 0
        self.哪.对()
        self.assertEqual(self.哪.在(self.号['乙']), self.台.克格('乙'), '没问到的不能当成不在 Rex 里')

    def test_又开了一个_重新对(self):
        self.哪.对()
        self.手脚 += 1
        self.开('隔壁', '己')
        self.哪.要的 |= {self.号['己']}
        self.哪.对()
        self.assertEqual(self.哪.在(self.号['己']), self.台.克格('己'))

    def test_哪一格没回音_先不下结论_过一阵再问(self):
        真的, 哑的 = 总控连线.连Rex.进程, self.台.克格('乙')

        def 进程(它, 格):
            if 格 == 哑的:
                raise 总控连线.没回音('20 秒没有回音')
            return 真的(它, 格)
        with unittest.mock.patch.object(总控连线.连Rex, '进程', 进程):
            self.哪.对()
            self.assertEqual((self.哪.在(self.号['甲']), self.哪.在(self.号['乙'])), (self.台.克格('甲'), None))
            几 = len(self.台.流水())
            self.哪.对()
            self.assertEqual(len(self.台.流水()), 几, '不追着问')
        self.哪.等到 = 0
        self.哪.对()
        self.assertEqual(self.哪.在(self.号['乙']), 哑的)

    def test_不是终端的格问不出进程_不算没回音(self):
        真的, 图 = 总控连线.连Rex.进程, self.台.克格('戊')

        def 进程(它, 格):
            if 格 == 图:
                raise 总控连线.不成('Rex 没照做，原话记在日志里')
            return 真的(它, 格)
        with unittest.mock.patch.object(总控连线.连Rex, '进程', 进程):
            self.哪.对()
            几 = len(self.台.流水())
            self.哪.等到 = 0
            self.哪.对()
            self.assertEqual(len(self.台.流水()), 几)

    def test_Rex没开着_没装_回的话变了样_都不出错(self):
        self.台.改状态(Rex开着=False)
        self.哪.对()
        self.assertIsNone(self.哪.在(self.号['甲']))
        self.台.改状态(Rex开着=True)
        self.哪.等到 = 0
        with unittest.mock.patch.object(总控连线.连Rex, '所有格', lambda _: [{'没有编号': 1}]), unittest.mock.patch.object(哪一格模块, '记') as 记:
            self.哪.对()
        self.assertIn('KeyError', 记.call_args[0][0])
        (self.台.夹 / 'rex').rename(self.台.夹 / '收起')
        self.哪.等到 = 0
        self.哪.对()
        self.assertIsNone(self.哪.在(self.号['甲']))


class 翻过去(底子):
    def test_从别的会话翻来_哪个标签都翻得准(self):
        for 名 in ('丁', '甲', '丙左', '乙'):
            self.站在('隔壁', '戊')
            self.assertEqual(self.去(名), {})
            self.assertEqual(self.台.眼前(), ('我的', 名[0]))

    def test_Rex记着停在他那个标签_窗口其实停在别处_不上当(self):
        """命令行里 focus 一下，服务就记成停在那儿了，用户眼前的窗口却没动。"""
        self.站在('我的', '甲')
        self.站在('隔壁', '戊')
        self.rex('focus', '-s', self.会('我的')['id'], self.台.克格('丁'))
        self.assertEqual(self.去('丁'), {})
        self.assertEqual(self.台.眼前(), ('我的', '丁'))

    def test_本来就在这个会话里_往前往后都算得准_正好在的不翻(self):
        self.站在('我的', '乙')
        for 名, 步 in (('丁', ['client.tab.next', '2']), ('甲', ['client.tab.previous', '3']), ('甲', None)):
            前 = len(self.脚本里())
            self.assertEqual(self.去(名), {})
            self.assertEqual(self.台.眼前(), ('我的', 名))
            self.assertEqual(self.脚本里()[前 + 1:], [步] if 步 else [])

    def test_左右两格的_标签翻到以后_定在他那一格(self):
        for 名 in ('丙右', '丙左'):
            self.assertEqual(self.去(名), {})
            self.assertEqual(self.台.眼前(), ('我的', '丙'))
            self.assertEqual(self.台.流水('rex')[-1][1], ['focus', '-s', self.会('我的')['id'], self.台.克格(名)])

    def 走完点一下(self, *点们):
        """每走完一趟，用户紧接着自己点到「我的」里的下一个标签；点完了就不再捣乱。"""
        真的, 剩 = 总控连线.连系统脚本.走, list(点们)

        def 走(它, *参):
            怎样 = 真的(它, *参)
            if 剩:
                self.站在('我的', 剩.pop(0))
            return 怎样
        return unittest.mock.patch.object(总控连线.连系统脚本, '走', 走)

    def test_翻的时候用户自己也在点_停在哪照新的再算(self):
        with self.走完点一下('乙'):
            self.assertEqual(self.去('丁'), {})
        self.assertEqual(self.台.眼前(), ('我的', '丁'))

    def test_第三趟才到_也算到了(self):
        with self.走完点一下('乙', '甲'):
            self.assertEqual(self.去('丁'), {})
        self.assertEqual(self.台.眼前(), ('我的', '丁'))
        self.assertEqual(self.脚本里()[1:], [['client.tab.next', '3'], ['client.tab.next', '2'], ['client.tab.next', '3']])

    def test_走了可记录一直不变_照实说_不照原步数再走_也不把记录改脏(self):
        走过 = []
        with unittest.mock.patch.object(总控连线.连系统脚本, '走', lambda *参: 走过.append(参[-2:]) or ''), \
                unittest.mock.patch.object(总控连线.连Rex, '最多等', .05):
            self.assertIn('没翻到它那一格，在 Rex 里点「我的」', self.去('丁')['话'])
        self.assertEqual((走过, self.拿过), ([('client.tab.next', 3)], [999999]))
        self.assertEqual([参 for _, 参, _ in self.台.流水('rex') if 参[0] == 'focus'], [], '没翻到就不能让服务记成翻到了')

    def test_记录晚到_走完等它报上来_不照原步数再走一遍(self):
        self.台.规矩(晚几眼=4)
        self.assertEqual(self.去('丁'), {})
        self.assertEqual(self.台.眼前(), ('我的', '丁'))
        self.assertEqual(self.脚本里()[1:], [['client.tab.next', '3']])

    def test_记录晚到_头一眼看着像到了_不上当(self):
        self.站在('我的', '甲')
        self.站在('隔壁', '戊')
        self.rex('focus', '-s', self.会('我的')['id'], self.台.克格('丁'))       # 服务记成丁，窗口其实停在甲
        self.台.规矩(晚几眼=2)
        self.assertEqual(self.去('丁'), {})
        self.assertEqual(self.台.眼前(), ('我的', '丁'))

    def test_翻着翻着用户点到别的会话去了_一步都不走_照实说(self):
        真的 = 总控连线.连系统脚本.走

        def 走(它, *参):
            self.站在('隔壁', '戊')
            return 真的(它, *参)
        with unittest.mock.patch.object(总控连线.连系统脚本, '走', 走):
            self.assertIn('没翻到它那一格，在 Rex 里点「我的」', self.去('丁')['话'])
        self.assertEqual(self.台.眼前(), ('隔壁', '戊'))

    def test_连着点三个人_停在最后点的那个_中间那下不翻也不报错(self):
        问着, 放行, 结果 = threading.Event(), threading.Event(), {}
        真的 = 总控连线.连系统脚本.翻到

        def 翻到(它, *参):
            问着.set()
            放行.wait(60)
            return 真的(它, *参)

        def 点(名):
            线 = threading.Thread(target=lambda: 结果.update({名: self.去(名)}))
            线.start()
            return 线

        def 认过():
            return sum(参[:2] == ['block', 'inspect'] for _, 参, _ in self.台.流水('rex'))
        self.哪.对()
        with unittest.mock.patch.object(总控连线.连系统脚本, '翻到', 翻到), unittest.mock.patch.object(总控连线.连Rex, '等前一下', 60):
            线们 = [点('丁')]
            self.assertTrue(问着.wait(60))
            for 几, 名 in enumerate(('乙', '甲'), 2):
                线们.append(点(名))
                self.等(lambda: 认过() == 几)
            放行.set()
            for 线 in 线们:
                线.join(60)
        self.assertEqual(结果, {'丁': {}, '乙': {}, '甲': {}})
        self.assertEqual(self.台.眼前(), ('我的', '甲'))
        self.assertEqual([参[-1] for _, 参, _ in self.台.流水('rex') if 参[0] == 'focus'], [self.台.克格('丁'), self.台.克格('甲')])

    def test_遥控开着的_一步就到_不走系统脚本(self):
        self.台.规矩(不让切=False)
        self.assertEqual(self.去('丙右'), {})
        self.assertEqual((self.台.眼前(), self.脚本里(), self.拿过), (('我的', '丙'), [], [999999]))

    def test_没翻成的_说的是他那个会话的名字(self):
        for 坏, 该 in (('-1743', '你没许 hioffice 带你过去，在 Rex 里点「我的」'), ('-1708', '在 Rex 里点「我的」')):
            self.台.规矩(脚本=坏)
            self.assertIn(该, self.去('乙')['话'])
        self.台.改状态(客户端=[])
        self.assertIn('打开 Rex，点「我的」', self.去('乙')['话'])
        with 状态(self.台.夹) as 样:
            next(x for x in 样['会话'] if x['名'] == '我的')['名'] = None
        self.assertIn('没起名字的那个会话', self.去('乙')['话'])

    def test_他那一格挪到别的会话去了_照新地方翻(self):
        self.哪.对()
        with 状态(self.台.夹) as 样:
            我的, 隔壁 = 样['会话']
            隔壁['窗'].append(我的['窗'].pop(1))
        self.assertEqual(self.去('乙'), {})
        self.assertEqual(self.台.眼前(), ('隔壁', '乙'))

    def test_单拎出来_不在哪个标签里的_翻到会话就算到了(self):
        self.哪.对()
        在 = {'session_id': self.会('我的')['id'], 'block': {'block_id': self.台.克格('乙')}}
        真的 = 总控连线.连Rex._问
        with unittest.mock.patch.object(总控连线.连Rex, '_问', lambda 它, *参, **选: 在 if 参[:2] == ('block', 'inspect') else 真的(它, *参, **选)):
            self.assertEqual(self.去('乙'), {})
        self.assertEqual(self.台.眼前()[0], '我的')

    def test_窗口关掉重开_进程换了_点的时候重新对(self):
        self.哪.对()
        旧格 = self.台.克格('乙')
        self.台.Rex重启(换号=True)
        for 名 in self.号:
            self.号[名] = self.台.克(名)['pid']
        self.assertEqual(self.去('乙'), {})
        self.assertEqual(self.台.眼前(), ('我的', '乙'))
        self.assertNotEqual(self.哪.在(self.号['乙']), 旧格)

    def test_那一格还在_里面换了别的进程_不往那儿翻(self):
        self.哪.对()
        旧 = self.号['乙']
        self.台.改克('乙', pid=睡着的())                  # 他退了，同一格里又开了一个
        os.kill(旧, signal.SIGKILL)
        with self.assertRaises(总控连线.不成) as 错:
            self.哪.切过去(旧)
        self.assertEqual((错.exception.码, 错.exception.话), (409, 哪一格模块.关了))
        self.assertEqual((self.台.眼前(), self.脚本里()), (('隔壁', '戊'), []))

    def test_他关掉了_或者本来就不在Rex里_说清楚_哪儿都不翻(self):
        self.哪.对()
        self.台.关掉('乙')
        for 号 in (self.号['乙'], os.getpid()):
            with self.assertRaises(总控连线.不成) as 错:
                self.哪.切过去(号)
            self.assertEqual((错.exception.码, 错.exception.话), (409, 哪一格模块.关了))
        self.assertEqual((self.台.眼前(), self.脚本里()), (('隔壁', '戊'), []))


if __name__ == '__main__':
    unittest.main()
