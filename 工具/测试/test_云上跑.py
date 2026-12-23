"""测试一份都不在本机跑（用户 2026-12-23 定）：跑检查.sh 在本机拦下，云上跑.py 叫 GitHub 跑、把没过的说清楚。gh 用假的，不碰真的 GitHub。"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from importlib.machinery import SourceFileLoader
from pathlib import Path

根 = Path(__file__).resolve().parents[2]
工 = SourceFileLoader('云上跑', str(根 / '工具/云上跑.py')).load_module()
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
elif '--allow-escape-sequences' not in 话:
    sys.exit('the response contains terminal escape sequences')
else:
    print('2026-12-23T00:00:00.0Z ✓ 好的一条\\n2026-12-23T00:00:01.0Z \\x1b[31m✗ 窗口窄了顶出去\\x1b[0m')
'''


def 一份(名, 果):
    return {'name': 名, 'databaseId': 7, 'status': 'completed', 'conclusion': 果, 'startedAt': '2026-12-23T00:00:00Z', 'completedAt': '2026-12-23T00:01:34Z'}


class 云上跑(unittest.TestCase):
    def setUp(self):
        self.夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.夹)
        self.仓, self.记 = self.夹 / '仓', self.夹 / '记'
        (self.仓 / '工具').mkdir(parents=True)
        (self.仓 / '.github/workflows').mkdir(parents=True)
        for f in ('工具/云上跑.py', '工具/跑检查.sh', '.github/workflows/检查.yml', '.github/workflows/合并后走查.yml'):
            shutil.copy(根 / f, self.仓 / f)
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
        self.assertIn('    ✗ 窗口窄了顶出去\n', 话)
        self.assertNotIn('好的一条', 话)
        self.assertIn('没通过：走查长河', 话)


class 本机拦下(unittest.TestCase):
    def test_一份都不跑_告诉怎么叫GitHub跑(self):
        for 份 in ([], ['排队'], ['走查长河', '护栏']):
            果 = subprocess.run(['bash', str(根 / '工具/跑检查.sh'), *份], env=本机, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            话 = 果.stdout.decode('utf-8')
            self.assertEqual(果.returncode, 2, 话)
            self.assertIn(f"python3 工具/云上跑.py {' '.join(份)}", 话)
            self.assertNotIn('通过', 话)


class 分到哪台(unittest.TestCase):
    排好的 = [份 for 流程 in ('检查.yml', '合并后走查.yml') for 台 in 工.流程里的(流程) for 份 in 台.split()]

    def test_每一份都有机器跑_没有漏的也没有重的(self):
        第几份 = {}
        for 份 in self.排好的:
            名, _, 第 = 份.partition(':')
            第几份.setdefault(名, []).append(第)
        self.assertEqual(sorted(第几份), sorted(工.有哪些份()))
        for 名, 们 in 第几份.items(): # 分给几台走的，每一份都要在
            self.assertEqual(sorted(们), [''] if len(们) == 1 else [f'{i}/{len(们)}' for i in range(1, len(们) + 1)], 名)

    def test_分给几台走的_那份走查认得自己走哪一段(self):
        写法 = (根 / '工具/跑检查.sh').read_text(encoding='utf-8')
        for 名 in {份.partition(':')[0] for 份 in self.排好的 if ':' in 份}:
            self.assertRegex(写法, rf'(?m)^    {名}\) .*\$share', '不接 $share 的话，每一台都把整份走一遍')

    def test_平时分给几台走的_单叫它也照样分(self):
        原来 = 工.流程里的
        self.addCleanup(setattr, 工, '流程里的', 原来)
        工.流程里的 = lambda 文件: ['走查早会:1/2', '走查早会:2/2', '走查长河'] if 文件 == '检查.yml' else ['外壳']
        self.assertEqual(工.分台(['走查早会', '走查长河']), {'检查.yml': ['走查早会:1/2', '走查早会:2/2', '走查长河']})
        self.assertEqual(工.分台(['走查早会:2/2']), {'检查.yml': ['走查早会:2/2']})

    def test_几秒的并一台_走查各一台_Mac的另叫(self):
        self.assertEqual(工.分台(['间距', '走查长河', '令牌', '护栏', '外壳']), {'检查.yml': ['间距 令牌', '走查长河', '护栏'], '合并后走查.yml': ['外壳']})
        self.assertEqual(工.分台([]), {'检查.yml': []})


if __name__ == '__main__':
    unittest.main()
