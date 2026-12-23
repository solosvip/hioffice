"""走查分段（原型/办公楼/测试/分段.mjs）：几段真的同时走；有一段抛错、一条都没查，算没过，别的照走；分给几台机器时不漏不重。"""
import subprocess
import tempfile
import unittest
from pathlib import Path

根 = Path(__file__).resolve().parents[2]


def 走(段们, *参数):
    """照「段们」写一份走查跑一遍 → (退出码, 印了什么)"""
    with tempfile.TemporaryDirectory() as 夹:
        件 = Path(夹) / '走.mjs'
        件.write_text(f"import {{ 分段走 }} from '{(根 / '原型/办公楼/测试/分段.mjs').as_uri()}';\n{段们}", encoding='utf-8')
        果 = subprocess.run(['node', str(件), *参数], capture_output=True, text=True, timeout=30)
        return 果.returncode, 果.stdout + 果.stderr


五段 = 'await 分段走({ 甲: (t) => t.check(1, "甲"), 乙: (t) => t.check(1, "乙"), 丙: (t) => t.check(1, "丙"), 丁: (t) => t.check(1, "丁"), 戊: (t) => t.check(1, "戊") });'


class 分段走(unittest.TestCase):
    def test_几段同时走_后面那段不做完前面那段走不完(self):
        码, 话 = 走('''let 好; const 等 = new Promise((x) => { 好 = x; });
            await 分段走({ 前: async (t) => { await 等; t.check(true, '等到了'); }, 后: async (t) => { t.check(true, '放行'); 好(); } });''')
        self.assertEqual(码, 0, 话)
        self.assertIn('全部 2 条通过', 话)

    def test_一段抛错算没过_别的照走_说清是哪段(self):
        码, 话 = 走('await 分段走({ 坏的: () => { throw new Error("半路断了"); }, 好的: (t) => t.check(true, "照走") });')
        self.assertEqual(码, 1)
        self.assertIn('✗ 这一段没走完  · Error: 半路断了', 话)
        self.assertIn('✓ 照走', 话)

    def test_有一条不对就算没过(self):
        码, 话 = 走('await 分段走({ 甲: (t) => { t.check(true, "对的"); t.check(false, "不对的", "量到 3"); } });')
        self.assertEqual(码, 1)
        self.assertIn('✗ 不对的  · 量到 3', 话)
        self.assertIn('1 条没通过，1 条通过', 话)

    def test_一条都没查的不算过(self):
        码, 话 = 走('await 分段走({ 空的: () => {} });')
        self.assertEqual(码, 1)
        self.assertIn('一条都没查', 话)

    def test_分给两台_不漏不重(self):
        一, 二 = (走(五段, f'--第={几}/2')[1] for 几 in (1, 2))
        for 段 in '甲乙丙丁戊':
            self.assertEqual((f'✓ {段}' in 一) + (f'✓ {段}' in 二), 1, 段)

    def test_写错了哪一段_第几份_当场说(self):
        for 参数, 说 in [('--段=甲,没有', '没有这几段：没有'), ('--第=3/2', '看不懂'), ('--第=一半', '看不懂')]:
            码, 话 = 走(五段, 参数)
            self.assertEqual(码, 1, 参数)
            self.assertIn(说, 话)


if __name__ == '__main__':
    unittest.main()
