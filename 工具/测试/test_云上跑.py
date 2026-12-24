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
if os.environ.get('嫌谁', '没有') in ' '.join(话):              # GitHub 说问得太多了：头几回不让问
    次 = len(open('嫌过').read()) if os.path.exists('嫌过') else 0
    if 次 < int(os.environ['嫌几回']):
        open('嫌过', 'a').write('x')
        sys.exit(os.environ.get('怎么说', 'gh: API rate limit already exceeded for user ID 1.'))
if 话[:2] == ['workflow', 'run']:
    print('https://github.com/a/b/actions/runs/42')
elif 话[:2] == ['api', 'graphql']:
    答 = json.loads(os.environ['一轮'])                         # 和真的一样：问一轮不带批注，要批注得拿那一台的号单问
    份们 = {份['id']: 份.pop('annotations') for 轮 in 答['data']['repository']['object']['checkSuites']['nodes'] if 轮 for 份 in 轮['checkRuns']['nodes'] if 份}
    问谁 = [x[3:] for x in 话 if x.startswith('id=')]
    if 问谁:
        print(json.dumps({'data': {'node': {'annotations': 份们[问谁[0]]}}}))
    elif '等着又提交' in os.environ and not os.path.exists('又提交了'):   # 头一回来问，还没跑完；这时本机又提交了一笔
        open('又提交了', 'w').close()
        subprocess.run(['git', '-c', 'user.name=a', '-c', 'user.email=a@example.com', 'commit', '-q', '--allow-empty', '-m', '二'], check=True)
        print(json.dumps(答).replace('"COMPLETED"', '"IN_PROGRESS"'))
    else:
        print(json.dumps(答))
else:
    sys.exit(f'没想到会这么问：{话}')
'''


def 一份(名, 果, 批注=()):
    return {'id': f'号-{名}', 'name': 名, 'status': 'COMPLETED', 'conclusion': 果, 'startedAt': '2026-12-23T00:00:00Z', 'completedAt': '2026-12-23T00:01:34Z',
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
        境 = {**本机, 'PATH': f"{self.夹 / 'bin'}:{os.environ['PATH']}", '记': str(self.记), '一轮': json.dumps(答),
             '云上跑_隔几秒': '0', '云上跑_歇几秒': '0', 'PYTHONIOENCODING': 'utf-8', **另外}
        果 = subprocess.run([sys.executable, '-B', '工具/云上跑.py', *份], cwd=self.仓, env=境, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return 果.returncode, 果.stdout.decode('utf-8')

    def 问过的(self):
        return [' '.join(json.loads(行)) for 行 in self.记.read_text(encoding='utf-8').splitlines()]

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
        码, 话 = self.跑('走查长河', '走查极简', 轮们=[一轮(41, 一份('护栏', 'FAILURE')), 一轮(42, 一份('走查长河', 'SUCCESS'), 一份('走查极简', 'SUCCESS'))])
        self.assertEqual(码, 0, 话)
        self.assertIn('✓ 走查长河  94 秒', 话)
        self.assertNotIn('护栏', 话)
        叫的 = json.loads(self.记.read_text(encoding='utf-8').splitlines()[0])
        self.assertEqual(叫的[3:], ['--ref', 'fix/a', '-f', 'parts=["走查长河", "走查极简"]'])

    def test_有一份没过_说是哪份_把打叉的那行印出来(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 轮们=[一轮(42, 一份('走查长河', 'FAILURE', [('FAILURE', '✗ 窗口窄了顶出去\n✗ 还有一条'), ('WARNING', '别的提醒')]))])
        self.assertEqual(码, 1)
        self.assertIn('    ✗ 窗口窄了顶出去\n    ✗ 还有一条\n', 话)
        self.assertNotIn('别的提醒', 话)
        self.assertIn('没通过：走查长河', 话)

    def test_平时问不带批注_只单问没过的那一台(self):
        self.git('push', '-q', 'origin', 'fix/a')
        self.跑('走查长河', '走查极简', 轮们=[一轮(42, 一份('走查长河', 'SUCCESS'), 一份('走查极简', 'FAILURE', [('FAILURE', '✗ 歪了')]))])
        带批注的 = [x for x in self.问过的() if 'annotations' in x]
        self.assertEqual(len(带批注的), 1, '带着批注问一轮，一次要 5 点，十几个窗口一起问就问光了')
        self.assertIn('id=号-走查极简', 带批注的[0])

    def test_GitHub说问得太多_歇一会儿接着等_只说一回(self):
        self.git('push', '-q', 'origin', 'fix/a')
        for 嫌谁 in ('workflow run', 'graphql'):
            码, 话 = self.跑('走查长河', 轮们=[一轮(42, 一份('走查长河', 'SUCCESS'))], 嫌谁=嫌谁, 嫌几回='3')
            self.assertEqual((码, 话.count('歇一会儿接着等')), (0, 1), 话)
            self.assertIn('全部通过', 话)
            (self.仓 / '嫌过').unlink()

    def test_名单里夹着空的一格_跳过它_接着等(self):
        """2026-12-23 真碰上过：刚叫起来就摔了，看着像没过，其实 GitHub 上还在跑。"""
        self.git('push', '-q', 'origin', 'fix/a')
        轮 = 一轮(42, 一份('走查长河', 'SUCCESS'))
        轮['checkRuns']['nodes'].insert(0, None)
        码, 话 = self.跑('走查长河', 轮们=[None, 轮])
        self.assertEqual((码, '✓ 走查长河' in 话, '全部通过' in 话), (0, True, True), 话)

    def test_一直问不到_说不知道过没过和到哪看_退出码是二(self):
        self.git('push', '-q', 'origin', 'fix/a')
        一直嫌 = {'嫌几回': '99', '云上跑_最多歇': '0'}
        码, 话 = self.跑('走查长河', 嫌谁='graphql', **一直嫌)
        self.assertEqual(码, 2, 话)
        self.assertIn('不知道过没过', 话)
        self.assertIn('https://github.com/a/b/actions/runs/42', 话)
        self.assertNotIn('没通过', 话)
        码, 话 = self.跑('走查长河', 嫌谁='workflow run', **一直嫌)
        self.assertEqual(码, 2, 话)
        self.assertIn('没叫成', 话)

    def test_知道没过_只是问不到打叉的那几行_还是算没过(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 轮们=[一轮(42, 一份('走查长河', 'FAILURE'))], 嫌谁='id=', 嫌几回='99', 云上跑_最多歇='0')
        self.assertEqual(码, 1, 话)
        self.assertIn('没通过：走查长河', 话)

    def test_别的错_马上停_不接着问(self):
        self.git('push', '-q', 'origin', 'fix/a')
        码, 话 = self.跑('走查长河', 嫌谁='graphql', 嫌几回='99', 怎么说='gh: Bad credentials (HTTP 401)')
        self.assertEqual(码, 1, 话)
        self.assertIn('Bad credentials', 话)
        self.assertEqual(len([x for x in self.问过的() if 'graphql' in x]), 1)

    def test_只等着的时候问不到_说得出这个提交的检查在哪一页(self):
        原来 = 工.问
        self.addCleanup(setattr, 工, '问', 原来)
        for 远 in ('https://github.com/a/b.git', 'git@github.com:a/b.git', 'https://github.com/a/b'):
            工.问 = lambda *话: 远
            self.assertEqual(工.网页('abc'), 'https://github.com/a/b/commit/abc/checks')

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


只单叫的 = {   # 不进每轮的，写明为什么；别的份一份都不许漏排
    '走查比样式': '拿这条分支和主线比样子，有意改了样子就一定列得出差别，只在收拾样式、说好画面不变时叫',
}


class 分到哪台(unittest.TestCase):
    排好的 = [份 for 流程 in ('检查.yml', '合并后走查.yml') for 台 in 工.排了哪几台(流程) for 份 in 台.split()] + 小检查那台()

    def test_每一份都有机器跑_没有漏的也没有重的(self):
        第几份 = {}
        for 份 in self.排好的:
            名, _, 第 = 份.partition(':')
            第几份.setdefault(名, []).append(第)
        self.assertEqual(sorted(第几份), sorted(set(工.有哪些份()) - set(只单叫的)))
        self.assertLessEqual(set(只单叫的), set(工.有哪些份()), '名单里留着已经删掉的份')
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

    def test_平时分几段走的_单叫名字_每一段都叫到(self):
        段们 = [份 for 台 in 工.排了哪几台('检查.yml') for 份 in 台.split() if ':' in 份]
        self.assertTrue(段们)
        for 名 in {段.partition(':')[0] for 段 in 段们}:   # 有的段排在一台的后半截，漏了它也会报全部通过
            叫到 = [份 for 台 in 工.分台([名])['只跑几份.yml'] for 份 in 台.split()]
            self.assertEqual(sorted(叫到), sorted(段 for 段 in 段们 if 段.startswith(f'{名}:')))

    def test_几秒的并一台_走查各一台_Mac的另叫(self):
        self.assertEqual(工.分台(['间距', '走查长河', '令牌', '护栏', '外壳']), {'只跑几份.yml': ['间距 令牌', '走查长河', '护栏'], '合并后走查.yml': ['外壳']})

    def test_只跑几份的那份流程里_绝不冒出全部检查这个名字(self):
        self.assertEqual(工.分台([]), {'检查.yml': []})
        self.assertNotRegex((根 / '.github/workflows/只跑几份.yml').read_text(encoding='utf-8'), r'(?m)^ +name: .*全部检查')


if __name__ == '__main__':
    unittest.main()
