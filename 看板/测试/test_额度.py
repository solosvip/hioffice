"""各家 AI 的额度从问答台读成什么样，图标怎么转。问答台是假的（test_来源.py 里那个）。"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 来源  # noqa: E402
import 额度  # noqa: E402
from test_来源 import 假问答台  # noqa: E402

一家 = {'编号': 'claude', '名': 'Claude', '图标': '/q/Brand-ProviderIcon-claude.svg', '单色': False, '用': 50.7179, '止': 1798099200000,
      '天数': 7, '更新': 1798009536754, '五时': {'用': 35.0, '止': 1798011000000}}


class 读额度(unittest.TestCase):
    def setUp(self):
        self.台 = 假问答台()
        self.addCleanup(self.台.关)
        self.源 = 额度.额度源(self.台.网址)

    def 读(self, *们):
        self.台.额度 = list(们)
        self.源.看()
        return self.源.们

    def test_一家读成看板要的样子_更新去掉零头(self):
        self.assertEqual(self.读(一家), [{**一家, '用': 50.7, '图标': '/api/icon/claude', '更新': 1798009500000}])
        self.assertEqual(self.读({**一家, '更新': 一家['更新'] + 60000})[0]['更新'], 1798009500000)   # 只差一分钟，不算变

    def test_读不到的照原话留着_写坏的一家跳过(self):
        没数 = {'编号': 'codex', '名': 'Codex', '图标': None, '单色': False, '读不到': '没有周额度'}
        坏 = [{**一家, '用': '很多'}, {**一家, '天数': 0}, {'名': '没有编号'}, None]
        self.assertEqual(self.读(*坏, 没数), [没数])

    def test_还没读到过是空_断了留着上一份_图标也还在(self):
        self.台.坏.add('/api/quota')
        self.assertIsNone(self.读(一家))
        self.台.坏.clear()
        有 = self.读(一家)
        self.台.坏 |= {'/api/quota', 一家['图标']}
        self.assertEqual(self.读(), 有)
        self.assertEqual(self.源.图标('claude'), (b'<svg/>', 'image/svg+xml'))

    def test_图标先取到手才写进去_只取一次(self):
        self.台.坏.add(一家['图标'])
        self.assertIsNone(self.读(一家)[0]['图标'])               # 数照给
        self.台.坏.clear()
        for _ in range(3):
            self.assertEqual(self.读(一家)[0]['图标'], '/api/icon/claude')
        self.assertEqual(self.台.请求.count(一家['图标']), 2)       # 坏的那次，加取到的那次

    def test_不是放图标的地方不去取(self):
        for 址 in ('/api/state', '/q/../api/state.svg', 'http://别处/q/a.svg', '/q/a.html', 7):
            self.assertEqual(self.读({**一家, '图标': 址}), [{**一家, '用': 50.7, '图标': None, '更新': 1798009500000}], 址)
        self.assertEqual(set(self.台.请求), {'/api/quota'})
        self.assertIsNone(self.源.图标('claude'))

    def test_跟着料一起交给快照(self):
        self.台.额度 = [一家]
        with tempfile.TemporaryDirectory() as 夹:
            源 = 来源.来源(self.台.网址, 夹, 登记夹=夹)
            self.assertIsNone(源.料()['额度'])
            源.额度.看()
            self.assertEqual(json.loads(json.dumps(源.料()['额度']))[0]['名'], 'Claude')


if __name__ == '__main__':
    unittest.main()
