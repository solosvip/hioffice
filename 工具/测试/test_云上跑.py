"""测试不在本机跑（用户 2026-12-23 定）：跑检查.sh 在本机拦下重的，云上跑.py 叫 GitHub 跑、把没过的说清楚。gh 用假的，不碰真的 GitHub。"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

根 = Path(__file__).resolve().parents[2]
本机 = {k: v for k, v in os.environ.items() if k != 'GITHUB_ACTIONS'}
假的gh = '''#!/usr/bin/env python3
import json, os, sys
话 = sys.argv[1:]
with open(os.environ['记'], 'a', encoding='utf-8') as f:
    f.write(json.dumps(话) + '\\n')
if 话[:2] == ['workflow', 'run']:
    print('https://github.com/a/b/actions/runs/42')
elif 话[:2] == ['run', 'view']:
    print(os.environ['一轮'])
else:
    print('2026-12-23T00:00:00.0Z ✓ 好的一条\\n2026-12-23T00:00:01.0Z ✗ 窗口窄了顶出去')
'''


def 一份(名, 果):
    return {'name': 名, 'databaseId': 7, 'status': 'completed', 'conclusion': 果, 'startedAt': '2026-12-23T00:00:00Z', 'completedAt': '2026-12-23T00:01:34Z'}


class 云上跑(unittest.TestCase):
    def setUp(self):
        self.夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.夹)
        self.仓, self.记 = self.夹 / '仓', self.夹 / '记'
        (self.仓 / '工具').mkdir(parents=True)
        for f in ('云上跑.py', '跑检查.sh'):
            shutil.copy(根 / '工具' / f, self.仓 / '工具' / f)
        (self.夹 / 'bin').mkdir()
        (self.夹 / 'bin/gh').write_text(假的gh, encoding='utf-8')
        (self.夹 / 'bin/gh').chmod(0o755)
        self.git('init', '-q', '-b', 'fix/a', '.')
        self.git('add', '.')
        self.git('commit', '-q', '-m', '一')
        subprocess.run(['git', 'init', '-q', '--bare', str(self.夹 / '远')], check=True)
        self.git('remote', 'add', 'origin', str(self.夹 / '远'))

    def git(self, *话):
        subprocess.run(['git', '-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'core.hooksPath=/dev/null', *话], cwd=self.仓, check=True)

    def 跑(self, *份, 一轮=()):
        轮 = {'status': 'completed', 'conclusion': 'success' if all(x['conclusion'] == 'success' for x in 一轮) else 'failure', 'url': '网址', 'jobs': list(一轮)}
        境 = {**本机, 'PATH': f"{self.夹 / 'bin'}:{os.environ['PATH']}", '记': str(self.记), '一轮': json.dumps(轮), '云上跑_隔几秒': '0', 'PYTHONIOENCODING': 'utf-8'}
        果 = subprocess.run([sys.executable, '-B', '工具/云上跑.py', *份], cwd=self.仓, env=境, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return 果.returncode, 果.stdout.decode('utf-8')

    def test_没推上去_没提交_写错名字_都不开跑(self):
        self.assertIn('先推：git push -u origin fix/a', self.跑('走查长河')[1])
        self.git('push', '-q', 'origin', 'fix/a')
        self.assertIn('不认识的部分：走查长江', self.跑('走查长江')[1])
        with (self.仓 / '工具/云上跑.py').open('a') as f:
            f.write('\n')
        self.assertIn('先提交', self.跑('走查长河')[1])
        self.assertFalse(self.记.exists())

    def test_只跑写明的那几份_都过了退出码是零(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', '走查两版', 一轮=[一份('走查长河', 'success'), 一份('走查两版', 'success')])
        self.assertEqual(码, 0, 话)
        self.assertIn('✓ 走查长河  94 秒', 话)
        叫的 = json.loads(self.记.read_text(encoding='utf-8').splitlines()[0])
        self.assertEqual(叫的[3:], ['--ref', 'fix/a', '-f', 'parts=["走查长河", "走查两版"]'])

    def test_有一份没过_说是哪份_把打叉的那行印出来(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 一轮=[一份('走查长河', 'failure')])
        self.assertEqual(码, 1)
        self.assertIn('✗ 窗口窄了顶出去', 话)
        self.assertNotIn('好的一条', 话)
        self.assertIn('没通过：走查长河', 话)


class 本机拦下(unittest.TestCase):
    def 跑(self, *份):
        果 = subprocess.run(['zsh', str(根 / '工具/跑检查.sh'), *份], env=本机, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return 果.returncode, 果.stdout.decode('utf-8')

    def test_重的一份都不跑_告诉怎么叫GitHub跑(self):
        for 份 in ('走查长河', '走查内核', '护栏', '看板', '外壳'):
            码, 话 = self.跑('排队', 份)
            self.assertEqual(码, 2, 话)
            self.assertIn(f'python3 工具/云上跑.py {份}', 话)
            self.assertNotIn('━━', 话)

    def test_几秒的照常跑(self):
        self.assertEqual(self.跑('排队')[0], 0)


if __name__ == '__main__':
    unittest.main()
