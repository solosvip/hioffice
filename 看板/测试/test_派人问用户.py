"""在问答台问了用户开不开以后：他一答、先问了一句，就有话告诉总控；答之前一直有人在那头等着。问答台是假的（假问答台工具.py）。"""
import os
import sys
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假问答台工具  # noqa: E402
from 派人测试台 import 派人台  # noqa: E402


class 等他答(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def test_点了开_告诉总控照哪条命令开_只说一回(self):
        号 = self.问()
        self.assertEqual(self.手.等(), {'话': '', '盯着': True})
        self.assertIn('他还没答：「首页」开 3 个', self.手.看()['话'])
        假问答台工具.答(self.问夹, 号)
        话 = self.等到话()
        for 该有 in ('用户点了「开」', f'./派人 开 --依据 问答台:{号} --组 首页 --目录 {self.目录}', '用户答了：'):
            self.assertIn(该有, 话)
        self.assertEqual(假问答台工具.读(self.问夹, 号)['状态'], '已收到', '网页上写得出 AI 收到了')
        self.assertEqual(self.手.等(), {'话': '', '盯着': False})
        self.assertNotIn('还没答', self.手.看()['话'])
        self.开('小满', '小雨', 组长='小禾', 依据=f'问答台:{号}')

    def test_没点开_撤回了_也说一声(self):
        for 怎么答, 该说 in (({'选': ('B',)}, '没点「开」：一个都不开'), ({'选': (), '补充': '再想想'}, '没点「开」'), ({'状态': '已撤回'}, '不作数')):
            假问答台工具.答(self.问夹, self.问(做什么=该说), **怎么答)
            self.assertIn(该说, self.等到话())
            self.assertFalse(self.手.等()['盯着'])

    def test_他先问了一句_原话递过去_接着等他答(self):
        号 = self.问()
        假问答台工具.先问(self.问夹, 号, '这三个都要用 Opus 吗')
        self.assertRegex(self.等到话(), '(?s)这三个都要用 Opus 吗.*--不等')
        self.assertEqual(self.手.等(), {'话': '', '盯着': True}, '同一句只递一回')
        假问答台工具.答(self.问夹, 号)
        self.assertIn('用户点了「开」', self.等到话())

    def test_看板重开_接着等_关着的时候答的也收得到(self):
        一, 二 = self.问(), self.问(组='样式')
        等着的 = [x.pid for _, x in self.手.回音.们.values()]
        self.总.停()
        for 号 in 等着的:
            with self.assertRaises(ProcessLookupError, msg='hioffice 退了，不留着没人管的进程在那头抢回答'):
                os.kill(号, 0)
        假问答台工具.答(self.问夹, 一)
        self.总 = self.新()
        self.assertIn('「首页」', self.等到话())
        self.assertTrue(self.手.等()['盯着'])
        假问答台工具.答(self.问夹, 二)
        self.assertIn('「样式」', self.等到话())

    def test_回答被别的AI领走了_照样说得出点没点开(self):
        号 = self.问()
        假问答台工具.答(self.问夹, 号, 状态='已收到')
        self.assertRegex(self.等到话(), '(?s)用户点了「开」.*领走了；要看内容用：看')

    def test_问答台一时坏了_不乱叫_好了接着等(self):
        号 = self.问()
        self.手.回音.停()
        with unittest.mock.patch.dict(os.environ, {'HIOFFICE_ASK': '/没有这个文件'}):
            for _ in range(3):
                self.assertEqual(self.手.等(), {'话': '', '盯着': True})
                [x.wait() for _, x in self.手.回音.们.values()]
        假问答台工具.答(self.问夹, 号)
        真的, self.手.问答台 = self.手.问答台, 'http://127.0.0.1:9'
        for _ in range(3):
            self.assertEqual(self.手.等(), {'话': '', '盯着': True}, '网页那头没回音，说不准点没点开')
            [x.wait() for _, x in self.手.回音.们.values()]
        self.手.问答台 = 真的
        self.assertIn('用户点了「开」', self.等到话())

    def test_那件事整个没了_不再等(self):
        号 = self.问()
        self.手.回音.停()
        (self.问夹 / f'{号}.json').unlink()
        while self.手.等()['盯着']:
            [x.wait() for _, x in self.手.回音.们.values()]
        self.assertEqual(self.手.账.读()['问过'][0]['答了'], '没了')


if __name__ == '__main__':
    unittest.main()
