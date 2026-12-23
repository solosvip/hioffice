"""「每天 20:00」这种北京时间，换成这台电脑的钟：跨天、换夏令时、一周几个点。电脑时区固定，哪台机器跑都一样。"""
import datetime
import os
import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 几点开工  # noqa: E402
import 钟点  # noqa: E402
from 北京时间 import 北京  # noqa: E402
from 总控连线 import 不成  # noqa: E402


def 京(年, 月, 日, 时=0, 分=0):
    return int(datetime.datetime(年, 月, 日, 时, 分, tzinfo=北京).timestamp() * 1000)


def 点(时, 分=0, 周=None):
    return {'周': 周, '时': 时, '分': 分}


class 在(unittest.TestCase):
    区 = 'America/Los_Angeles'

    def setUp(self):
        原 = os.environ.get('TZ')
        os.environ['TZ'] = self.区
        time.tzset()

        def 换回():
            os.environ.pop('TZ') if 原 is None else os.environ.update(TZ=原)
            time.tzset()
        self.addCleanup(换回)

    def 装(self, 写的, 现):
        return 几点开工.给系统(几点开工.认(写的), 现)


class 认得出(unittest.TestCase):
    def test_平常几种说法(self):
        for 写的, 应 in (('每天 20:00', [点(20)]), ('每天20:00、8:30', [点(20), 点(8, 30)]), ('每天 9：05', [点(9, 5)]), ('周一 9:00', [点(9, 周=0)]),
                       ('每周日 23:59', [点(23, 59, 6)]), ('周一、周四 9:00', [点(9, 周=0), 点(9, 周=3)]), ('周一和周四 9:00', [点(9, 周=0), 点(9, 周=3)]),
                       ('工作日 9:00', [点(9, 周=i) for i in range(5)]), ('周末 9:00', [点(9, 周=5), 点(9, 周=6)]),
                       ('周一到周三 9:00', [点(9, 周=i) for i in range(3)]), ('周六到周一 9:00', [点(9, 周=5), 点(9, 周=6), 点(9, 周=0)]),
                       ('周一 9:00，周五 18:00', [点(9, 周=0), 点(18, 周=4)])):
            self.assertEqual(几点开工.认(写的), 应, 写的)

    def test_写重了只算一回(self):
        self.assertEqual(几点开工.认('每天 9:00、9:00'), [点(9)])
        self.assertEqual(几点开工.认('每天 9:00，周一 9:00、10:00'), [点(9), 点(10, 周=0)], '每天都有的，周一不再多跑一回')

    def test_看不懂的说清楚怎么写_不猜(self):
        for 写的 in ('', None, '晚上八点', '每天', '20:00', '每天 24:00', '每天 9:60', '每天 9', '每月 1 号 9:00', '一 9:00', '周八 9:00', '每天 9:00 左右', '每小时'):
            with self.assertRaises(不成, msg=写的) as 错:
                几点开工.认(写的)
            self.assertIn('每天 20:00', 错.exception.话)

    def test_一天太多回不收_分在不同天的不算在一起(self):
        几点开工.认('每天 1:00、2:00、3:00、4:00、5:00、6:00')
        几点开工.认('周一到周日 9:00')
        with self.assertRaisesRegex(不成, '一天 7 回太多'):
            几点开工.认('每天 1:00、2:00、3:00、4:00、5:00、6:00，周三 7:00')


class 换成电脑的钟(在):
    def test_冬天差十六小时_周几跟着早一天(self):
        现 = 京(2026, 12, 23, 12)
        self.assertEqual(self.装('每天 20:00', 现), [{'Hour': 4, 'Minute': 0}])
        self.assertEqual(self.装('周一 9:00', 现), [{'Hour': 17, 'Minute': 0, 'Weekday': 0}], '北京周一早上是这里周日下午')
        self.assertEqual(self.装('周一 20:30', 现), [{'Hour': 4, 'Minute': 30, 'Weekday': 1}], '北京周一晚上还是这里的周一')
        self.assertEqual(self.装('周日 9:00', 现), [{'Hour': 17, 'Minute': 0, 'Weekday': 6}])

    def test_一周几个点_每个各换各的(self):
        self.assertEqual(self.装('周一、周五 9:00、20:00', 京(2026, 12, 23)),
                         [{'Hour': 17, 'Minute': 0, 'Weekday': 0}, {'Hour': 4, 'Minute': 0, 'Weekday': 1},
                          {'Hour': 17, 'Minute': 0, 'Weekday': 4}, {'Hour': 4, 'Minute': 0, 'Weekday': 5}])

    def test_换回冬令时那两天_最后一个夏天的点过了就改(self):
        """2026-11-01 凌晨两点拨回一点。北京 20:00：前一天是这里 5 点，当天起是 4 点。"""
        self.assertEqual(self.装('每天 20:00', 京(2026, 10, 31, 19, 59)), [{'Hour': 5, 'Minute': 0}])
        self.assertEqual(self.装('每天 20:00', 京(2026, 10, 31, 20, 0)), [{'Hour': 4, 'Minute': 0}])

    def test_换夏令时那两天(self):
        """2027-03-14 凌晨两点拨到三点。"""
        self.assertEqual(self.装('每天 20:00', 京(2027, 3, 13, 19)), [{'Hour': 4, 'Minute': 0}])
        self.assertEqual(self.装('每天 20:00', 京(2027, 3, 13, 21)), [{'Hour': 5, 'Minute': 0}])

    def test_落在拨没了的那一小时_照真正的那一刻(self):
        """北京 18:30 平时是这里 2:30，换夏令时那天没有 2:30，那一刻是 3:30。"""
        self.assertEqual(self.装('每天 18:30', 京(2027, 3, 14, 0)), [{'Hour': 3, 'Minute': 30}])

    def test_换令时把周几也推过去(self):
        """北京周一 15:30：夏天是这里周一 0:30，冬天是周日 23:30。"""
        self.assertEqual(self.装('周一 15:30', 京(2026, 10, 20)), [{'Hour': 0, 'Minute': 30, 'Weekday': 1}])
        self.assertEqual(self.装('周一 15:30', 京(2026, 10, 27)), [{'Hour': 23, 'Minute': 30, 'Weekday': 0}])

    def test_一周里一半在换令时前一半在后_各照各的(self):
        self.assertEqual(self.装('周六、周日 20:00', 京(2026, 10, 30)), [{'Hour': 5, 'Minute': 0, 'Weekday': 6}, {'Hour': 4, 'Minute': 0, 'Weekday': 0}])

    def test_装进去的点_系统下一回到的就是北京那一刻(self):
        """从头到尾对一遍：一年里每隔几天看一回，照单子算出来的下一回，和照北京时间算的是同一刻。"""
        for 写的 in ('每天 20:00', '每天 16:30', '周一到周五 9:00、18:00', '周日 15:30', '周一 0:00'):
            点们 = 几点开工.认(写的)
            for 天 in range(0, 366, 3):
                现 = 京(2026, 9, 1, 10, 7) + 天 * 86_400_000
                系统的 = 钟点.下一个点(几点开工.给系统(点们, 现), datetime.datetime.fromtimestamp(现 / 1000))
                self.assertEqual(系统的, datetime.datetime.fromtimestamp(几点开工.下一回(点们, 现) / 1000), (写的, 天))


class 在北京(在):
    区 = 'Asia/Shanghai'

    def test_电脑本来就是北京时间_原样(self):
        self.assertEqual(self.装('周一 9:00', 京(2026, 12, 23)), [{'Hour': 9, 'Minute': 0, 'Weekday': 1}])
        self.assertEqual(self.装('周日 0:00', 京(2026, 12, 23)), [{'Hour': 0, 'Minute': 0, 'Weekday': 0}])


class 上一回下一回(在):
    def test_正好到点算上一回(self):
        点们 = 几点开工.认('每天 9:00、20:00')
        self.assertEqual((几点开工.上一回(点们, 京(2026, 12, 23, 20)), 几点开工.下一回(点们, 京(2026, 12, 23, 20))), (京(2026, 12, 23, 20), 京(2026, 12, 24, 9)))

    def test_一周一回的_往前往后都找得到(self):
        点们 = 几点开工.认('周三 9:00')                         # 2026-12-23 是周三
        self.assertEqual((几点开工.上一回(点们, 京(2026, 12, 23, 8)), 几点开工.下一回(点们, 京(2026, 12, 23, 10))), (京(2026, 12, 16, 9), 京(2026, 12, 30, 9)))


if __name__ == '__main__':
    unittest.main()
