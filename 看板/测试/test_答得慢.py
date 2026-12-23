"""问答台答得慢和真断了分得清：电脑一忙它答一次要好几秒，那时不能说「连不上」；真断了、卡死了要很快照实说（断了的那条在 test_来源.py）。"""
import time
import unittest

from test_来源 import 底子, 等到, 问


class 答得慢(底子):
    忙 = {'平时等': 0.2, '忙时等': 2}      # 平时、机器忙的时候各等它多久；真用时是 5 秒、30 秒

    def test_答得慢不是断开_手上的先用着_答上来了照样换新的(self):
        台 = self.台()
        台.待处理 = [问('甲')]
        源 = self.源(台.网址, **self.忙)
        台.慢 = {'/api/state': 0.6}                      # 比平时等的久，人还在
        台.待处理 = [问('甲'), 问('乙')]
        到, 看到 = time.time() + 1.5, set()
        while time.time() < 到:
            料 = 源.料()
            看到.add((料['连上'], len(料['待处理'])))
            time.sleep(0.02)
        self.assertEqual(看到, {(True, 1), (True, 2)}, '一直连着，先是旧的一件，答上来了变成两件')

    def test_刚打开就碰上它答得慢_多等一会儿就接上(self):
        台 = self.台()
        台.待处理, 台.慢 = [问('甲')], {'/api/state': 0.6}
        源 = self.源(台.网址, 开跑=False, **self.忙)
        源._看状态()                                      # 第一次没等到，手上什么都没有，不能说连着
        self.assertFalse(源.料()['连上'])
        源._看状态()
        self.assertEqual((源.料()['连上'], len(源.料()['待处理'])), (True, 1))

    def test_卡死了_最轻的地址也没回音_很快照实说(self):
        台 = self.台()
        源 = self.源(台.网址, **self.忙)
        self.assertTrue(源.料()['连上'])
        台.慢 = {'/api/state': 9, '/__ask_desk__': 9}
        等到(lambda: not 源.料()['连上'], 秒=1.5)

    def test_人在但一直答不上来_太久了也照实说(self):
        台 = self.台()
        源 = self.源(台.网址, 平时等=0.1, 忙时等=0.2, 最久=0.8)
        台.慢 = {'/api/state': 9}
        time.sleep(0.4)
        self.assertTrue(源.料()['连上'], '才一会儿，先不下结论')
        等到(lambda: not 源.料()['连上'], 秒=1.5)


if __name__ == '__main__':
    unittest.main()
