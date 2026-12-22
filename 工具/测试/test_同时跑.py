"""同时跑.py 自己的测试：拆开跑以后，该报的一条都不能漏。"""
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path

脚本 = Path(__file__).resolve().parents[1] / '同时跑.py'

过的 = '''
import unittest
class 甲(unittest.TestCase):
    def test_一(self): pass
    def test_二(self): pass
class 乙(unittest.TestCase):
    def test_三(self): pass
'''


class 同时跑(unittest.TestCase):
    def 跑(self, *参数, **文件们):
        with tempfile.TemporaryDirectory() as 夹:
            for 名, 文 in 文件们.items():
                (Path(夹) / f'{名}.py').write_text(textwrap.dedent(文), encoding='utf-8')
            果 = subprocess.run([sys.executable, '-B', str(脚本), 夹, *参数], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return 果.returncode, 果.stdout.decode('utf-8')

    def test_都过了_条数一条不少_一个类一份(self):
        码, 话 = self.跑(test_a=过的, test_b=过的)
        self.assertEqual(码, 0, 话)
        self.assertIn('6 条，拆成 4 份', 话)

    def test_一条一份_条数一样_坏的照样报(self):
        码, 话 = self.跑('--一条一份', test_a=过的, test_b='import 没有这个模块\n')
        self.assertEqual(码, 1)
        self.assertIn('拆成 4 份', 话)
        self.assertIn('没有这个模块', 话)
        self.assertEqual(self.跑('--一条一份', test_a=过的)[0], 0)

    def test_有一条没过_整个算没过_说清是哪条(self):
        码, 话 = self.跑(test_a=过的, test_b='''
            import unittest
            class 丙(unittest.TestCase):
                def test_坏的(self): self.assertEqual(1, 2)
        ''')
        self.assertEqual(码, 1)
        self.assertIn('没通过：test_b.丙', 话)
        self.assertIn('test_坏的', 话)

    def test_文件坏了读不进来_也算没过(self):
        码, 话 = self.跑(test_a=过的, test_b='import 没有这个模块\n')
        self.assertEqual(码, 1)
        self.assertIn('没有这个模块', 话)

    def test_一条测试都没找到_不当作过了(self):
        self.assertEqual(self.跑(别的=过的)[0], 1)


if __name__ == '__main__':
    unittest.main()
