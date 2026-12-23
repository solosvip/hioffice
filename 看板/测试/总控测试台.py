"""总控的测试共用的台子：一个总控，连着假 Rex、假 claude（假总控工具.py），绝不碰用户正在用的 Rex，也不开真的 Claude Code。

到点才算数的那几样（开了多久、多久没送到、闲了多久）平时拨得很长，测哪样再把哪样拨到 0：不靠抢时间，机器再忙也不会时好时坏。
"""
import os
import sys
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 总控 as 总控模块  # noqa: E402
import 总控连线  # noqa: E402
from 假总控工具 import 台面  # noqa: E402

快照 = {'时间': 1798016400000, '连上': True, '等你几件': 1, '今天': {'定了': 2, '做完': 3}, '已完成': [], '白板': [], '额度': None, '定时': None,
      '出问题': {'看着': {}, '毛病': []},
      '组': [{'名': '相册', '楼': 3, '现在做': '合并分组', '最后动': 1798016300000, '人': [{'名': '相册-a1', '在做': '合并分组', '状态': '等你', '组长': True}],
             '在等你': [{'号': '甲', '问': '删不删旧图', '谁': '相册-a1', '从': 1798016000000, '急': True, '高危': False}], '总计划': [], '最近': [], '待试': 0},
            {'名': '相册首页', '楼': 2, '现在做': '', '最后动': 0, '人': [], '在等你': [], '总计划': [], '最近': [], '待试': 0}]}


class 台(unittest.TestCase):
    def setUp(self):
        self.台 = 台面(self)
        直接 = lambda 它, *参, 秒=20: self.台.直接跑(它.程序.name, 参)               # 不起进程；起进程的那条路 test_总控服务.py 走
        self.拿过 = []                                        # 把哪个应用拿到过前面
        for 换 in (unittest.mock.patch.dict(os.environ, self.台.环境), unittest.mock.patch.object(总控连线.命令行, '跑', 直接),
                  unittest.mock.patch.object(总控连线, '拿到前面', self.拿过.append), unittest.mock.patch.object(总控连线.连Rex, '等它说', 0)):
            换.start()
            self.addCleanup(换.stop)
        self.推的, self.空的, self.夹, self.快照 = [], [], self.台.家 / '资料', 快照
        self.总 = self.新()

    def 新(self, **多):
        总 = 总控模块.总控(self.夹, lambda x: (self.推的 if x else self.空的).append(x), lambda: self.快照, 'http://127.0.0.1:46200', **多)
        总.每回, 总.跟紧, 总.闲时, 总.开要, 总.让开, 总.送到要, 总.收起后, 总.打完后, 总.静了 = .1, .05, .1, 60, 0, 60, 0, 0, 60
        总.开跑()
        self.addCleanup(总.停)
        return 总

    def 等到(self, 成, 秒=60):
        """机器忙的时候慢一点不算错，所以等得久；平时一下就到。"""
        到 = time.monotonic() + 秒
        while not (得 := 成()):
            if time.monotonic() > 到:
                self.fail(f'等不到；现在是 {self.现()}')
            time.sleep(.05)
        return 得

    def 现(self):
        return self.总.现在(0)

    def 态(self):
        return self.现()['态']

    def 短(self):
        return [(x['说'], x['态'], x['答']) for x in self.现()['件们']]

    def 开好(self):
        self.总.叫它来()
        self.等到(lambda: self.态() == '闲')

    def 说完(self, 话, 答='好'):
        """说一句，等送到，它答完。"""
        self.总.说(话)
        self.等到(lambda: self.短() and self.短()[-1][1] == '在做')
        self.台.答完(答)

    def 开的命令(self):
        """每回开它用的那一整条，从 claude 后面算起。"""
        return [参[参.index('--') + 2:] for 参 in self.台.动过手() if 参[0] == 'new' or 参[:2] == ['window', 'new']]

    def 打过的(self):
        """打进它输入框的每一句；结尾垫着的那个空格去掉。"""
        return [参[-1][:-1] for 参 in self.台.动过手() if 参[0] == 'send']
