"""测试一份都不在本机跑（用户 2026-12-23 定）：跑检查.sh 在本机拦下，云上跑.py 叫 GitHub 跑、把没过的说清楚。gh 用假的，不碰真的 GitHub。"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

根 = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(根 / '工具'))
import 云上跑 as 工  # noqa: E402

本机 = {k: v for k, v in os.environ.items() if k != 'GITHUB_ACTIONS'}
假的gh = '''#!/usr/bin/env python3
import json, os, subprocess, sys
话 = sys.argv[1:]
with open(os.environ['记'], 'a', encoding='utf-8') as f:
    f.write(json.dumps(话) + '\\n')
if 话[:2] == ['workflow', 'run']:
    print('https://github.com/a/b/actions/runs/42')
elif 话[:2] == ['api', 'graphql']:
    if '等着又提交' in os.environ and not os.path.exists('又提交了'):   # 头一回来问，还没跑完；这时本机又提交了一笔
        open('又提交了', 'w').close()
        subprocess.run(['git', '-c', 'user.name=a', '-c', 'user.email=a@example.com', 'commit', '-q', '--allow-empty', '-m', '二'], check=True)
        print(os.environ['一轮'].replace('"COMPLETED"', '"IN_PROGRESS"'))
    else:
        print(os.environ['一轮'])
else:
    sys.exit(f'没想到会这么问：{话}')
'''


def 一份(名, 果, 批注=()):
    return {'name': 名, 'status': 'COMPLETED', 'conclusion': 果, 'startedAt': '2026-12-23T00:00:00Z', 'completedAt': '2026-12-23T00:01:34Z',
            'annotations': {'nodes': [{'message': x, 'annotationLevel': 级} for 级, x in 批注]}}


def 一轮(号, *份):
    果 = 'SUCCESS' if all(x['conclusion'] == 'SUCCESS' for x in 份) else 'FAILURE'
    return {'status': 'COMPLETED', 'conclusion': 果, 'workflowRun': {'databaseId': 号, 'url': '网址', 'workflow': {'name': '检查'}}, 'checkRuns': {'nodes': list(份)}}


class 云上跑(unittest.TestCase):
    def setUp(self):
        self.夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.夹)
        self.仓, self.记 = self.夹 / '仓', self.夹 / '记'
        (self.仓 / '工具').mkdir(parents=True)
        (self.仓 / '.github/workflows').mkdir(parents=True)
        for f in ('工具/云上跑.py', '工具/排班.py', '工具/跑检查.sh', '.github/workflows/检查.yml', '.github/workflows/合并后走查.yml'):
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

    def 跑(self, *份, 轮们=(), **另外):
        答 = {'data': {'repository': {'object': {'checkSuites': {'nodes': list(轮们)}}}}}
        境 = {**本机, 'PATH': f"{self.夹 / 'bin'}:{os.environ['PATH']}", '记': str(self.记), '一轮': json.dumps(答), '云上跑_隔几秒': '0', 'PYTHONIOENCODING': 'utf-8', **另外}
        果 = subprocess.run([sys.executable, '-B', '工具/云上跑.py', *份], cwd=self.仓, env=境, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return 果.returncode, 果.stdout.decode('utf-8')

    def test_没推上去_没提交_写错名字_都不开跑(self):
        self.assertIn('先推：git push -u origin fix/a', self.跑('走查长河')[1])
        self.git('push', '-q', 'origin', 'fix/a')
        self.assertIn('不认识的部分：走查长江', self.跑('走查长江')[1])
        self.assertIn('不单叫', self.跑('走查长河', '全部检查')[1])   # 不然只跑一份也报得出「全部检查过了」
        with (self.仓 / '工具/云上跑.py').open('a') as f:
            f.write('\n')
        self.assertIn('先提交', self.跑('走查长河')[1])
        self.assertFalse(self.记.exists())

    def test_只跑写明的那几份_都过了退出码是零_同一个提交上别的轮不掺进来(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', '走查两版', 轮们=[一轮(41, 一份('护栏', 'FAILURE')), 一轮(42, 一份('走查长河', 'SUCCESS'), 一份('走查两版', 'SUCCESS'))])
        self.assertEqual(码, 0, 话)
        self.assertIn('✓ 走查长河  94 秒', 话)
        self.assertNotIn('护栏', 话)
        叫的 = json.loads(self.记.read_text(encoding='utf-8').splitlines()[0])
        self.assertEqual(叫的[3:], ['--ref', 'fix/a', '-f', 'parts=["走查长河", "走查两版"]'])

    def test_有一份没过_说是哪份_把打叉的那行印出来(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 轮们=[一轮(42, 一份('走查长河', 'FAILURE', [('FAILURE', '✗ 窗口窄了顶出去\n✗ 还有一条'), ('WARNING', '别的提醒')]))])
        self.assertEqual(码, 1)
        self.assertIn('    ✗ 窗口窄了顶出去\n    ✗ 还有一条\n', 话)
        self.assertNotIn('别的提醒', 话)
        self.assertIn('没通过：走查长河', 话)

    def test_只看不叫_等PR自己跑的那一轮(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('--看', 轮们=[一轮(7, 一份('走查长河', 'SUCCESS'))])
        self.assertEqual(码, 0, 话)
        self.assertIn('✓ 走查长河', 话)
        self.assertNotIn('"workflow", "run"', self.记.read_text(encoding='utf-8'))


    def test_等的时候本机又提交了_还是问开跑的那个提交(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 轮们=[一轮(42, 一份('走查长河', 'SUCCESS'))], 等着又提交='1')
        self.assertEqual(码, 0, 话)
        问的 = [x for 行 in self.记.read_text(encoding='utf-8').splitlines() for x in json.loads(行) if x.startswith('sha=')]
        self.assertEqual((len(问的), len(set(问的))), (2, 1), 问的)

    def test_一次叫得太多_不闷头叫_说怎么办(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑(*(x for x in 工.有哪些份() if x.startswith('走查') and '内核' not in x))
        self.assertEqual(码, 1)
        self.assertIn('分两回叫', 话)
        self.assertFalse(self.记.exists())


class 本机拦下(unittest.TestCase):
    def test_一份都不跑_告诉怎么叫GitHub跑(self):
        for 份 in ([], ['排队'], ['走查长河', '护栏']):
            果 = subprocess.run(['bash', str(根 / '工具/跑检查.sh'), *份], env=本机, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            话 = 果.stdout.decode('utf-8')
            self.assertEqual(果.returncode, 2, 话)
            self.assertIn(f"python3 工具/云上跑.py {' '.join(份)}", 话)
            self.assertNotIn('通过', 话)


def 小检查那台():
    """「全部检查」那一台不在清单里，它跑哪几份写在流程文件的命令上"""
    return re.search(r'run: bash 工具/跑检查\.sh (规则 .*)', (根 / '.github/workflows/检查.yml').read_text(encoding='utf-8'))[1].split()


class 分到哪台(unittest.TestCase):
    排好的 = [份 for 流程 in ('检查.yml', '合并后走查.yml') for 台 in 工.排了哪几台(流程) for 份 in 台.split()] + 小检查那台()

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
        原来 = 工.排了哪几台
        self.addCleanup(setattr, 工, '排了哪几台', 原来)
        工.排了哪几台 = lambda 文件: ['走查早会:1/2', '走查早会:2/2', '走查长河'] if 文件 == '检查.yml' else ['外壳']
        self.assertEqual(工.分台(['走查早会', '走查长河']), {'只跑几份.yml': ['走查早会:1/2', '走查早会:2/2', '走查长河']})
        self.assertEqual(工.分台(['走查早会:2/2']), {'只跑几份.yml': ['走查早会:2/2']})

    def test_几秒的并一台_走查各一台_Mac的另叫(self):
        self.assertEqual(工.分台(['间距', '走查长河', '令牌', '护栏', '外壳']), {'只跑几份.yml': ['间距 令牌', '走查长河', '护栏'], '合并后走查.yml': ['外壳']})

    def test_只跑几份的那份流程里_绝不冒出全部检查这个名字(self):
        self.assertEqual(工.分台([]), {'检查.yml': []})
        self.assertNotRegex((根 / '.github/workflows/只跑几份.yml').read_text(encoding='utf-8'), r'(?m)^ +name: .*全部检查')


if __name__ == '__main__':
    unittest.main()
