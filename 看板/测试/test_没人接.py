"""「没人接」从问答台读来到报出来，整条走一遍。规矩本身（满十分钟才报、中间有人接过就从头数）在 test_出问题.py。"""
import copy
import json
import time
import unittest
import unittest.mock

from test_来源 import 交, 底子, 快照, 来源, 等到
import 日记
import 造样例

分 = 60_000


def 此刻():
    return int(time.time() * 1000)


class 没人接(底子):
    def setUp(self):
        super().setUp()
        self.问答台, self.起时 = self.台(), self.夹 / '资料' / '毛病从什么时候起.json'
        self.问答台.已提交 = [交('新的'), 交('很早的', 窗口在=False)]

    def test_头一回看到过了十分钟就报_没过不报(self):
        for 几分前, 报 in ((11, ['很早的']), (9, [])):
            self.起时.write_text(json.dumps({'事:很早的': 此刻() - 几分前 * 分}), encoding='utf-8')
            毛病 = 快照.合成(self.源(self.问答台.网址).料(), 此刻())['出问题']['毛病']
            self.assertEqual([x['事号'] for x in 毛病 if x['种'] == '没人接'], 报, f'{几分前} 分钟前')

    def test_平时只重读最近的_很早的事没重读到_读到的时间不跟着变(self):     # 跟着变的话，只读过一回也当成看了十分钟
        with unittest.mock.patch.object(来源, '最近件数', 1):
            源 = self.源(self.问答台.网址)
            读到 = lambda: {x['号']: x['读到'] for x in 源.已提交}     # noqa: E731
            头一回 = 读到()
            等到(lambda: 读到()['新的'] > 头一回['新的'])
            self.assertEqual(读到()['很早的'], 头一回['很早的'])

    def test_只是又读了一遍_推给网页的一个字不变(self):                      # 变了的话，网页每半分钟白刷一次
        又读 = copy.deepcopy(造样例.料)
        for x in 又读['已提交']:
            x['读到'] += 分 // 2
        for 合成 in (快照.合成, 日记.合成):
            self.assertEqual(合成(又读, 造样例.现在), 合成(造样例.料, 造样例.现在))

    def test_看板重开时已提交的事还没读到_记着的时间不丢(self):              # 电脑忙的时候重开，头一回多半读不到
        源 = self.源(self.问答台.网址)
        源.存回去(快照.合成(源.料(), 1000))
        self.问答台.坏.add('/api/done')
        又开 = self.源(self.问答台.网址)
        又开.存回去(快照.合成(又开.料(), 2000))
        self.assertEqual(self.源(开跑=False).料()['起时'], {'事:很早的': 1000})


if __name__ == '__main__':
    unittest.main()
