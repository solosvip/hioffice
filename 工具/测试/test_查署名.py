"""查署名.py：仓库是公开的，提交上带着真邮箱就拦下。临时造一个空仓库试，不碰这台电脑的 git 设置。"""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

脚本 = Path(__file__).resolve().parents[1] / '查署名.py'
藏的, 真的 = '1+a@users.noreply.github.com', 'a@example.com'


class 查署名(unittest.TestCase):
    def setUp(self):
        self.夹 = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.夹)
        subprocess.run(['git', 'init', '-q', self.夹], check=True)
        for k, v in (('user.name', 'a'), ('user.email', 真的)):
            subprocess.run(['git', 'config', k, v], cwd=self.夹, check=True)

    def 查(self, *前面, **环境):
        境 = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
        别名 = f'alias.cha=!"{sys.executable}" -B "{脚本}"'  # 照真的提交那样由 git 叫起来，-c 带的设置才传得进去
        果 = subprocess.run(['git', *前面, '-c', 别名, 'cha'], cwd=self.夹, env={**境, **环境, 'PYTHONIOENCODING': 'utf-8'}, capture_output=True)
        return 果.returncode, 果.stderr.decode('utf-8')

    def test_仓库里记着真邮箱_不带别的就拦下_说清怎么改(self):
        码, 话 = self.查()
        self.assertEqual(码, 1)
        self.assertIn('作者、提交人写的是真邮箱', 话)
        self.assertIn('git -c user.email=', 话)

    def test_临时带上隐藏邮箱就放行(self):
        self.assertEqual(self.查('-c', f'user.email={藏的}'), (0, ''))
        self.assertEqual(self.查(GIT_AUTHOR_EMAIL=藏的, GIT_COMMITTER_EMAIL=藏的), (0, ''))

    def test_只换了一半也拦下(self):
        码, 话 = self.查(GIT_AUTHOR_EMAIL=藏的)
        self.assertEqual(码, 1)
        self.assertIn('】提交人写的是真邮箱', 话)


if __name__ == '__main__':
    unittest.main()
