"""定时任务的钟点：下一次什么时候、多久一次怎么说（单子写电脑的时间，说的是北京时间）。电脑时区固定成美国西岸，哪台机器跑都一样。"""
import datetime
import os
import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 钟点  # noqa: E402

周二 = datetime.datetime(2026, 12, 22, 8, 0)          # 美国西岸周二早上八点


def 周(几, 时, 刻=0):
    return {'Weekday': 几, 'Hour': 时, 'Minute': 刻}


class 在美国西岸(unittest.TestCase):
    def setUp(self):
        原 = os.environ.get('TZ')
        os.environ['TZ'] = 'America/Los_Angeles'
        time.tzset()

        def 换回():
            os.environ.pop('TZ') if 原 is None else os.environ.update(TZ=原)
            time.tzset()
        self.addCleanup(换回)


class 上一个下一个(在美国西岸):
    def test_今天到点了的算上一个_没到的算下一个(self):
        定 = {'Hour': 10, 'Minute': 30}
        self.assertEqual((钟点.上一个点(定, 周二), 钟点.下一个点(定, 周二)),
                         (datetime.datetime(2026, 12, 21, 10, 30), datetime.datetime(2026, 12, 22, 10, 30)))

    def test_每周_每天_一天几次_每月_每小时的上一个(self):
        for 定, 应 in (({'Weekday': 0, 'Hour': 9, 'Minute': 0}, (12, 20, 9, 0)), ({'Weekday': 7, 'Hour': 9, 'Minute': 0}, (12, 20, 9, 0)),
                     ({'Hour': 10, 'Minute': 30}, (12, 21, 10, 30)), ([{'Hour': 7, 'Minute': 0}, {'Hour': 21, 'Minute': 0}], (12, 22, 7, 0)),
                     ({'Day': 1, 'Hour': 0, 'Minute': 0}, (12, 1, 0, 0)), ({'Minute': 15}, (12, 22, 7, 15))):
            t = 钟点.上一个点(定, 周二)
            self.assertEqual((t.month, t.day, t.hour, t.minute), 应, 定)

    def test_正好到点的那一刻算上一个(self):
        定 = {'Hour': 8, 'Minute': 0}
        self.assertEqual((钟点.上一个点(定, 周二), 钟点.下一个点(定, 周二)), (周二, 周二 + datetime.timedelta(days=1)))

    def test_写了好几个点的挑最近的_周日写0写7都行(self):
        for 日 in (0, 7):
            self.assertEqual(钟点.下一个点([周(日, 9), 周(5, 9)], 周二), datetime.datetime(2026, 12, 25, 9))
            self.assertEqual(钟点.上一个点([周(日, 9), 周(5, 9)], 周二), datetime.datetime(2026, 12, 20, 9))

    def test_永远不会到的日子不卡死(self):
        self.assertIsNone(钟点.下一个点({'Month': 2, 'Day': 31, 'Hour': 1, 'Minute': 0}, 周二))

    def test_一段时间里的点_头算尾不算_重复的只算一次(self):
        定 = [{'Hour': 8, 'Minute': 0}, {'Hour': 8, 'Minute': 0}, {'Hour': 20, 'Minute': 0}]
        self.assertEqual(钟点.段里的(定, 周二, 周二 + datetime.timedelta(days=1)), [周二, 周二.replace(hour=20)])


class 多久一次(在美国西岸):
    def 说(self, **单):
        return 钟点.哪种(单, 周二)

    def test_钟点说成北京时间_跨了天周几跟着变(self):
        self.assertEqual(self.说(StartCalendarInterval={'Hour': 10, 'Minute': 30}), ('定点', '每天 2:30'))
        self.assertEqual(self.说(StartCalendarInterval=周(0, 9)), ('定点', '周一 1:00'))
        self.assertEqual(self.说(StartCalendarInterval=[周(i, 9) for i in range(1, 6)]), ('定点', '周二到周六 1:00'))
        self.assertEqual(self.说(StartCalendarInterval=[周(1, 9), 周(4, 9)]), ('定点', '周二、周五 1:00'))
        self.assertEqual(self.说(StartCalendarInterval=[{'Hour': 20, 'Minute': 0}, {'Hour': 8, 'Minute': 5}]), ('定点', '每天 0:05、12:00'))
        self.assertEqual(self.说(StartCalendarInterval={'Day': 1, 'Hour': 3, 'Minute': 0}), ('定点', '每月 1 号 19:00'))

    def test_每小时跑的不算定点(self):
        self.assertEqual(self.说(StartCalendarInterval={'Minute': 5}), ('常跑', '每小时'))

    def test_不看钟点的(self):
        self.assertEqual([self.说(StartInterval=x)[1] for x in (15, 60, 90, 600, 7200, 86400)], ['每 15 秒', '每 1 分钟', '每 90 秒', '每 10 分钟', '每 2 小时', '每 1 天'])
        self.assertEqual(self.说(KeepAlive=True, RunAtLoad=True), ('一直', '一直开着'))
        self.assertEqual(self.说(WatchPaths=['/某处'], RunAtLoad=True), ('盯着', '文件夹一变就跑'))
        self.assertEqual(self.说(RunAtLoad=True), ('开机', '开机跑一次'))


if __name__ == '__main__':
    unittest.main()
