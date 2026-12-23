"""「全部检查」那一台（工具/等大家.py）：什么时候算过、什么时候算没过、什么时候接着等。判断错了会把没过的放进主线，所以每一种都写明。"""
import unittest
from importlib.machinery import SourceFileLoader
from pathlib import Path

等大家的 = SourceFileLoader('等大家', str(Path(__file__).resolve().parents[2] / '工具/等大家.py')).load_module()
看, 隔 = 等大家的.看, 等大家的.隔


def 台(名, 步=None, 整台=None, **还有):
    return {'name': 名, 'conclusion': 整台, 'steps': [{'name': '取代码', 'conclusion': 'success'}, {'name': '跑检查', 'conclusion': 步}], **还有}


class 等大家(unittest.TestCase):
    def test_每一台的检查都过了才算过_收尾没完也算(self):
        self.assertEqual(看([台('护栏', 'success', 'success'), 台('走查长河', 'success'), 台('全部检查')], 2), ('过', []))

    def test_有一台还在跑就接着等(self):
        self.assertEqual(看([台('护栏', 'success'), 台('走查长河')], 2), ('等', ['走查长河']))

    def test_有一台没过_不等别的_马上算没过(self):
        self.assertEqual(看([台('护栏', 'failure'), 台('走查长河')], 2), ('没过', ['护栏']))

    def test_没轮到检查就断了_停了_跳过了_都算没过(self):
        for 果 in ('failure', 'cancelled', 'timed_out', 'skipped', 'startup_failure'):
            self.assertEqual(看([{'name': '护栏', 'conclusion': 果, 'steps': []}], 1), ('没过', ['护栏']), 果)

    def test_台数不够就接着等_一台都没有更不能算过(self):
        self.assertEqual(看([台('护栏', 'success'), 台('全部检查')], 2)[0], '等')
        self.assertEqual(看([], 2)[0], '等')
        self.assertEqual(看([台('全部检查', 'success', 'success')], 1)[0], '等')

    def test_只重跑没过的那几台时_不认上一回的老结果(self):
        老 = 台('走查长河', 'failure', 'failure', run_attempt=1)
        self.assertEqual(看([台('护栏', 'success', run_attempt=1), 老], 2, 第几次=2), ('等', ['走查长河']))
        self.assertEqual(看([台('护栏', 'success', run_attempt=1), 台('走查长河', 'success', run_attempt=2)], 2, 第几次=2), ('过', []))

    def test_还有台在排队_问得稀_都开跑了才问得勤(self):
        排队 = {'name': '走查长河', 'conclusion': None, 'steps': []}
        没轮到 = {'name': '走查长河', 'conclusion': None, 'steps': [{'name': '跑检查', 'status': 'queued', 'conclusion': None}]}
        在跑 = {'name': '走查长河', 'conclusion': None, 'steps': [{'name': '跑检查', 'status': 'in_progress', 'conclusion': None}]}
        self.assertEqual([隔([台('护栏', 'success'), 这台, 台('全部检查')], 2) for 这台 in (排队, 没轮到, 在跑)], [4, 4, 1])


if __name__ == '__main__':
    unittest.main()
