"""「定时任务」那一块画什么：前几天成没成怎么攒、今天的点各是什么样。"""
import datetime
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 班表  # noqa: E402
from 北京时间 import 北京, 日, 零点  # noqa: E402

分, 时 = 60_000, 3600_000
现在 = int(datetime.datetime(2026, 12, 23, 14, 10, tzinfo=北京).timestamp() * 1000)
今天 = 零点(现在)
三点 = 今天 + 3 * 时


def 常跑(号='收推文', **改):
    return {'号': 号, '名': 号, '类': '常跑', '说法': '每 5 分钟', '态': '好', '在跑': False, **改}


def 每天(几点=3, **改):
    点们 = [今天 + 几点 * 时 - i * 日 for i in range(6, -1, -1)]
    上 = max(p for p in 点们 if p <= 现在)
    return {'号': '备份', '名': '备份', '类': '定点', '说法': f'每天 {几点}:00', '态': '好', '在跑': False, '点': 点们, '上': 上, '下': 上 + 日, '上回': '好', **改}


def 算(*任务们, 坏着的=(), 记着=None, 当时=现在):
    return 班表.合成(list(任务们), set(坏着的), 记着 or {}, 当时)


def 头一个(果):
    return 果['们'][0]


class 定点跑的(unittest.TestCase):
    def test_今天跑完的实心_没到点的等着(self):
        self.assertEqual(头一个(算(每天(3)))['点'], [{'时': 三点, '态': '好'}])
        self.assertEqual(头一个(算(每天(18)))['点'], [{'时': 今天 + 18 * 时, '态': '等'}])

    def test_正在跑的写正在跑_说不准的不猜(self):
        self.assertEqual(头一个(算(每天(上回=None, 在跑=True)))['点'][0]['态'], '在跑')
        self.assertEqual(头一个(算(每天(上回=None)))['点'][0]['态'], '没记')

    def test_没记过的日子照实说没记_一天天攒起来(self):
        果 = 算(每天())
        self.assertEqual(头一个(果)['前几天'], ['没记'] * 6)
        明天 = 算(每天(点=[p + 日 for p in 每天()['点']], 上=三点 + 日, 上回='坏', 态='没跑成'), 记着=果['跑过'], 当时=现在 + 日)
        self.assertEqual((头一个(明天)['前几天'], 头一个(明天)['点'][0]['态']), (['没记'] * 5 + ['好'], '坏'))

    def test_日志里认出来的那几回也算_记在它前头那个点上(self):
        果 = 算(每天(态='没跑成', 上回='坏', 几次=[三点 - 2 * 日 + 8000, 三点 + 8000]))
        self.assertEqual(头一个(果)['前几天'], ['没记', '没记', '没记', '没记', '坏', '没记'])

    def test_一周一次的_别的日子不用跑(self):
        周日 = 今天 - 3 * 日 + 9 * 时
        果 = 头一个(算(每天(点=[周日], 上=周日, 下=周日 + 7 * 日, 上回='坏')))
        self.assertEqual((果['前几天'], 果['点'], 果['下']), (['歇', '歇', '歇', '坏', '歇', '歇'], [], 周日 + 7 * 日))

    def test_一天跑两次_有一次没成那天就算没成(self):
        点们 = [今天 - 日 + 3 * 时, 今天 - 日 + 15 * 时, 三点]
        果 = 算(每天(点=点们, 上=三点), 记着={'备份': {str(点们[0]): '好', str(点们[1]): '坏'}})
        self.assertEqual(头一个(果)['前几天'][-1], '坏')


class 不看钟点的(unittest.TestCase):
    def test_那天坏过就算坏_后来好了也不抹掉(self):
        坏时 = 算(常跑(), 坏着的=['收推文'])
        self.assertEqual(头一个(坏时)['今天'], '坏')
        self.assertEqual(头一个(算(常跑(), 记着=坏时['跑过'], 当时=现在 + 时))['今天'], '坏')
        明天 = 头一个(算(常跑(), 记着=坏时['跑过'], 当时=现在 + 日))
        self.assertEqual((明天['今天'], 明天['前几天'][-1]), ('好', '坏'))


class 留多久(unittest.TestCase):
    def test_只留十五天_不在了的任务不留(self):
        记着 = {'收推文': {str(今天 - 16 * 日): '坏', str(今天 - 14 * 日): '好'}, '删掉的': {str(今天): '好'}}
        self.assertEqual(算(常跑(), 记着=记着)['跑过'], {'收推文': {str(今天 - 14 * 日): '好', str(今天): '好'}})

    def test_系统问不出来是None_不当成一个都没有(self):
        self.assertIsNone(班表.合成(None, set(), {}, 现在))


if __name__ == '__main__':
    unittest.main()
