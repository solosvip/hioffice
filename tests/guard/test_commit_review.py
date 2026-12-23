"""提交前拷问：在临时仓库里真的提交，看 git 那道关口问不问、放不放。

防的问题：AI 提交前不自检（靠自觉的环节实测会衰减到 0）；换个写法就绕过去（循环里、脚本里、-a、--no-verify、
同一条命令连着执行两遍）；拿空话、照抄的问题、上一次的回答蒙混。
同时不能误拦：没有新写东西的提交、git 自己合出来的内容。
"""
import json
import os
import shutil
import sys
import unittest
from pathlib import Path

from .helpers import REMINDER, REVIEW_FOLDER, TempRepo, answer_review, bash, make_temp_dir, run_hook


class CommitReviewTest(unittest.TestCase):
    def setUp(self):
        self.temp = make_temp_dir('guard-commit-review-')
        self.repo = TempRepo(os.path.join(self.temp, 'repo'), files={'src/a.py': 100, 'src/old.py': 40}, commit=False)
        self.repo.put('.gitignore', ['/项目测试文件/'])
        self.repo.git('config', 'core.hooksPath', '.githooks')
        self.repo.git('add', '-A')
        self.repo.git('commit', '-q', '-m', '起点')  # 仓库的第一次提交：钩子开着，也不问
        self.repo.git('switch', '-q', '-c', 'feat/x')

    def tearDown(self):
        shutil.rmtree(self.temp, ignore_errors=True)

    def head(self, cwd=None):
        return self.repo.git('rev-parse', 'HEAD', cwd=cwd).strip()

    def commit(self, *args, cwd=None):
        return self.repo.run(['git', 'commit', '-q', *(args or ['-m', '改了 a'])], cwd=cwd)

    def change(self, lines, rel='src/a.py'):
        self.repo.write(rel, lines)
        self.repo.git('add', rel)

    def answer(self, changed=None):
        answer_review(self.repo.dir, changed)

    def folder(self):
        """主目录里收拷问的地方"""
        return Path(self.repo.dir) / REVIEW_FOLDER

    def sheet(self):
        """正在问的那份 问题.md"""
        return (self.folder() / '正在问' / '问题.md').read_text(encoding='utf-8')

    def assertRefused(self, result, must_have, case, before=None):
        self.assertNotEqual(result.returncode, 0, f'{case}：应当拦下')
        for text in ['提交前拷问', *must_have, REMINDER]:
            self.assertIn(text, result.stderr, case)
        if before:
            self.assertEqual(self.head(), before, f'{case}：一个提交都不该多出来')

    def assertPassed(self, result, case):
        self.assertEqual(result.returncode, 0, f'{case}：应当放行，实际：\n{result.stderr}')

    def test_asks_until_every_question_is_answered(self):
        self.change(101)
        before = self.head()
        first = self.commit()
        self.assertRefused(first, ['src/a.py：100 → 101 行', '\n1. ', '\n6. ', '不搭界', '不能只答', '## 题号', '回答.md', '问题.md'], '头一次', before)
        self.assertNotIn('\n7. ', first.stderr, '没改界面文件时不出现界面那一问')
        # 2026-12-23 实战：AI 在一批里把同一条提交连发两遍，第二遍一条没答也放行了
        self.assertRefused(self.commit(), ['还没答全', '\n1. ', '\n6. '], '一条没答就再来一遍', before)
        self.answer({3: None, 5: '有'})
        partly = self.commit()
        self.assertRefused(partly, ['还没答全', '\n3. ', '\n5. '], '只答了一部分', before)
        self.assertNotIn('\n1. ', partly.stderr, '答好的不再列一遍')
        self.answer()
        self.assertPassed(self.commit(), '答全了')
        self.assertNotEqual(self.head(), before, '真的提交进去了')

    def test_answered_sheet_is_kept_for_the_user(self):
        self.change(101)
        self.commit('-m', '改了 a：多几行/换个写法')
        self.answer({5: '对应 test_a 那一条'})
        passed = self.commit('-m', '改了 a：多几行/换个写法')
        self.assertPassed(passed, '答全了')
        sheets = list(self.folder().rglob('*.md'))
        self.assertEqual(len(sheets), 1, '收成一份；问题和回答两个草稿不留着')
        self.assertIn(str(sheets[0]), passed.stderr, '放行时说清收在哪')
        self.assertIn('只说要紧的', passed.stderr)
        self.assertRegex(sheets[0].name, r'^\d{4} 改了 a：多几行 换个写法\.md$', '文件名是几点几分加提交标题，斜杠这类不能用的符号换成空格')
        text = sheets[0].read_text(encoding='utf-8')
        for words in ['# 改了 a：多几行/换个写法', '分支 feat/x', 'src/a.py：100 → 101 行', '## 5. 新功能和修的 bug', '对应 test_a 那一条']:
            self.assertIn(words, text)
        self.assertFalse((self.folder() / '正在问').exists(), '空了的「正在问」文件夹顺手收掉')
        self.assertEqual(self.repo.git('status', '--porcelain'), '', '这些都不进 git')

    def test_every_way_of_committing_is_asked(self):
        python = 'import subprocess, sys; sys.exit(subprocess.run(["git", "commit", "-q", "-m", "x"]).returncode)'
        ways = {
            '写在循环和判断里': ['sh', '-c', 'for i in 1; do if true; then git add src/a.py; git commit -q -m x || exit 1; fi; done'],
            '写在脚本里': ['sh', '-c', f"git add src/a.py; {sys.executable} -c '{python}'"],
            '暂存和提交写在一条命令里': ['sh', '-c', 'git add -A && git commit -q -m x'],
            '不暂存直接 -a': ['git', 'commit', '-q', '-am', 'x'],
            '只提交一个文件': ['git', 'commit', '-q', '-m', 'x', 'src/a.py'],
            '跳过提交前检查': ['git', 'commit', '-q', '--no-verify', '-am', 'x'],
            '补进上一个提交': ['git', 'commit', '-q', '-a', '--amend', '--no-edit'],
        }
        before = self.head()
        for number, (case, command) in enumerate(ways.items(), start=1):
            with self.subTest(case=case):
                self.repo.write('src/a.py', 100 + number)
                self.assertRefused(self.repo.run(command), [f'src/a.py：100 → {100 + number} 行'], case, before)
        self.answer()
        self.assertPassed(self.commit('-a', '--amend', '--no-edit'), '答全了')

    def test_only_what_is_really_committed_counts(self):
        self.change(101)
        self.repo.write('src/old.py', 41)
        alone = self.commit('-m', '只提交 old', 'src/old.py')
        self.assertRefused(alone, ['src/old.py：40 → 41 行'], '提交时写了路径')
        self.assertNotIn('src/a.py', alone.stderr, '暂存着但这次不提交的，不算')

    def test_answers_that_do_not_count(self):
        self.change(101)
        self.change(41, 'src/old.py')
        self.commit()
        fourth = next(line for line in self.sheet().splitlines() if line.startswith('4. '))
        same = '没有问题，都检查过了'
        for case, changed, must_have, must_not in [
            ('太短', {2: '没有。', 4: '已检查过！！！'}, ['\n2. ', '\n4. ', '太短'], '\n3. '),
            ('写成一样', {3: same, 6: same}, ['\n6. ', '和第 3 条写成一样'], '\n3. '),
            ('照抄问题', {4: fourth}, ['\n4. ', '太短'], '\n3. '),
            ('第 1 问漏了一个文件', {1: 'a.py 管示例，只加了几行'}, ['\n1. ', '没点到名：src/old.py'], '\n2. '),
        ]:
            with self.subTest(case=case):
                self.answer(changed)
                result = self.commit()
                self.assertRefused(result, ['还没答全', *must_have], case)
                self.assertNotIn(must_not, result.stderr, f'{case}：别的都答好了，不该一起报')
        self.answer({1: 'a.py 管示例，old 管旧的'})
        self.assertPassed(self.commit(), '都改好了；文件名写不写后缀都算')

    def test_changed_content_is_asked_again(self):
        self.change(101)
        self.commit()
        self.answer()
        os.utime(self.folder() / '正在问' / '回答.md', (1, 1))  # 问之前就写着的
        self.assertRefused(self.commit(), ['这次问之前写的，不算'], '拿以前的回答蒙混')
        self.answer()
        self.change(102)
        self.assertRefused(self.commit(), ['先停一下', 'src/a.py：100 → 102 行'], '答完又改了内容')
        self.answer()
        self.assertPassed(self.commit(), '照新内容答过')

    def test_nothing_new_is_not_asked(self):
        self.assertPassed(self.commit('--amend', '-m', '只换说明'), '只改提交说明')
        self.assertPassed(self.commit('--allow-empty', '-m', '空的提交'), '什么都没改')
        self.assertFalse(self.folder().exists())

    def test_ui_files_deletions_and_project_questions(self):
        path = Path(self.repo.dir) / 'scripts' / 'guard' / 'guard.json'
        raw = json.loads(path.read_text(encoding='utf-8'))
        raw['commit_questions'] = {'说明': '测试用', '值': ['本项目自己的一问？']}
        path.write_text(json.dumps(raw, ensure_ascii=False), encoding='utf-8')
        self.change(30, 'web/page.css')
        self.repo.git('rm', '-q', 'src/old.py')
        result = self.commit()
        self.assertRefused(result, ['web/page.css（新文件）：30 行', 'src/old.py（已删除）', '\n7. 本项目自己的一问？', '\n8. ', 'DESIGN.md 的令牌'],
                           '改了界面文件')
        raw.update(ui_question={'说明': '测试用', '值': '本项目的界面问法？'}, ui_paths={'说明': '测试用', '值': ['src/draw/']})
        path.write_text(json.dumps(raw, ensure_ascii=False), encoding='utf-8')
        self.repo.git('reset', '-q')
        self.change(12, 'src/draw/shape.py')
        result = self.commit()
        self.assertRefused(result, ['\n8. 本项目的界面问法？'], '界面目录里的改动，按项目自己的问法多问一句')
        self.assertNotIn('DESIGN.md 的令牌', result.stderr, '项目换了问法，就不再问默认那句')

    def test_many_files_are_named_by_folder(self):
        for number in range(40):
            self.repo.write(f'lib/many/f{number}.py', 3)
        self.repo.git('add', 'lib')
        result = self.commit()
        self.assertRefused(result, ['lib/many/f0.py', '还有 10 个'], '文件多')
        self.assertEqual(self.sheet().count('lib/many/'), 40, '全部的在问题.md 里')
        self.answer({1: '这一批都是同一类示例'})
        self.assertRefused(self.commit(), ['没点到名', '等 40 个'], '一个文件夹都没说')
        self.answer({1: 'many 文件夹里都是同一类示例'})
        self.assertPassed(self.commit(), '文件多的时候，说到文件夹就行')

    def test_worktree_is_asked_and_kept_in_the_main_folder(self):
        worktree = os.path.join(self.temp, 'wt')
        self.repo.git('worktree', 'add', '-q', '-b', 'wt-1', worktree)
        Path(worktree, 'src/a.py').write_text('# 另开目录\n' * 120, encoding='utf-8')
        self.assertRefused(self.commit('-am', 'x', cwd=worktree), ['src/a.py：100 → 120 行', worktree], '在 worktree 里提交')
        self.assertFalse(self.folder().exists(), '各问各的，不占主目录的')
        answer_review(worktree)
        self.assertPassed(self.commit('-am', 'x', cwd=worktree), '答全了')
        self.assertEqual(len(list(self.folder().rglob('*.md'))), 1, '收在主目录，worktree 清掉了也还在')
        self.assertFalse(Path(worktree, '项目测试文件').exists(), 'worktree 里不留空文件夹')
        self.assertIn('｜提交前拷问｜拷问｜', self.repo.read_log(), '触发日志也记在主目录')

    def test_kept_in_the_worktree_when_the_main_folder_cannot_be_written(self):
        """有的 AI 关在沙箱里，只写得了自己的工作区：答过的不能丢，也不能因为收不起来就提交不了"""
        worktree = os.path.join(self.temp, 'wt')
        self.repo.git('worktree', 'add', '-q', '-b', 'wt-1', worktree)
        Path(worktree, 'src/a.py').write_text('# 另开目录\n' * 120, encoding='utf-8')
        self.repo.put('项目测试文件', ['这里占着一个同名的文件，建不出文件夹'])
        self.commit('-am', 'x', cwd=worktree)
        answer_review(worktree)
        self.assertPassed(self.commit('-am', 'x', cwd=worktree), '答全了')
        self.assertEqual(len(list((Path(worktree) / REVIEW_FOLDER).rglob('*.md'))), 1)

    def test_trigger_log(self):
        self.change(101)
        self.commit()
        self.commit()
        self.answer()
        self.commit()
        lines = self.repo.read_log().strip().split('\n')
        self.assertEqual(len(lines), 2, '每次拦下记一行，放行不记')
        for line, event in zip(lines, ['拷问', '没答全']):
            self.assertRegex(line, r'^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}｜提交前拷问｜' + event + '｜.+$')

    def test_old_session_hook_entry_does_nothing(self):
        """换到 git 这道关口以前就开着的 AI 窗口，每条命令前还会照旧配置叫一声这个文件：要安安静静放过去"""
        self.change(101)
        result = run_hook(self.repo.dir, 'hook_commit_review.py', bash('git commit -m x'))
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, '', ''))


class GitMadeContentTest(unittest.TestCase):
    """git 自己合出来的内容，早在原来那个提交里问过了：照原样提交不问，手工改过的只问改过的"""

    def setUp(self):
        self.temp = make_temp_dir('guard-commit-review-made-')
        self.repo = TempRepo(os.path.join(self.temp, 'repo'), files={'src/a.py': 100, 'src/b.py': 30})
        self.repo.put('.git/info/exclude', ['/项目测试文件/'])
        self.repo.git('switch', '-q', '-c', 'feat/side')
        self.step('src/side.py', 5)
        self.step('src/side2.py', 6)
        self.repo.git('switch', '-q', '-c', 'feat/x', 'main')
        self.step('src/b.py', 31)

    def tearDown(self):
        shutil.rmtree(self.temp, ignore_errors=True)

    def step(self, rel, lines, prefix=None, message=None):
        """搭场景：绕开钩子提交一步"""
        self.repo.write(rel, lines, prefix)
        self.repo.git('add', rel)
        self.repo.free_git('commit', '-q', '-m', message or f'改 {rel}')

    def hooked(self, *args):
        """带着钩子执行；要开编辑器的地方一律照原样存"""
        return self.repo.run(['git', '-c', 'core.hooksPath=.githooks', *args], env_extra={'GIT_EDITOR': 'true', 'GIT_SEQUENCE_EDITOR': 'true'})

    def clash(self):
        """两边都改 a.py 的开头：合起来一定撞车；旁边那条分支另外两个文件不会撞"""
        self.step('src/a.py', 100, prefix='# 这边改的')
        self.repo.git('switch', '-q', 'feat/side')
        self.step('src/a.py', 100, prefix='# 旁边改的')
        self.repo.git('switch', '-q', 'feat/x')

    def assertQuiet(self, result, case):
        self.assertEqual(result.returncode, 0, f'{case}：应当放行，实际：\n{result.stdout}{result.stderr}')
        self.assertNotIn('提交前拷问', result.stderr, case)

    def test_clean_merge_pick_rebase_and_revert(self):
        self.assertQuiet(self.hooked('cherry-pick', 'feat/side~1', 'feat/side'), '连着摘两个')
        self.assertQuiet(self.hooked('revert', '--no-edit', 'HEAD~1'), '退回')
        self.repo.git('reset', '-q', '--hard', 'HEAD~3')
        self.assertQuiet(self.hooked('rebase', '-q', 'feat/side'), '变基')
        self.repo.git('reset', '-q', '--hard', 'ORIG_HEAD')
        self.assertQuiet(self.hooked('merge', '-q', '--no-edit', 'feat/side'), '合并')

    def test_rebase_that_folds_in_a_fixup(self):
        self.step('src/c.py', 7)
        self.step('src/c.py', 8, message='fixup! 改 src/c.py')
        self.assertQuiet(self.hooked('rebase', '-q', '-i', '--autosquash', 'feat/side'), '变基时把补丁并进去')
        self.assertEqual(self.repo.git('log', '-1', '--format=%s').strip(), '改 src/c.py')

    def test_only_hand_resolved_files_are_asked(self):
        self.clash()
        start = self.repo.git('rev-parse', 'HEAD').strip()
        for case, begin, finish in [
            ('合并', ['merge', 'feat/side'], ['commit', '-q', '--no-edit']),
            ('摘取', ['cherry-pick', 'feat/side'], ['cherry-pick', '--continue']),
            ('变基', ['rebase', 'feat/side'], ['rebase', '--continue']),
        ]:
            with self.subTest(case=case):
                self.assertNotEqual(self.hooked(*begin).returncode, 0, f'{case}：应当撞车')
                self.repo.write('src/a.py', 100, prefix=f'# {case}时两边都留')
                self.repo.git('add', 'src/a.py')
                asked = self.hooked(*finish)
                self.assertNotEqual(asked.returncode, 0, f'{case}：手工改过的要问')
                self.assertIn('提交前拷问', asked.stderr)
                self.assertIn('src/a.py', asked.stderr)
                self.assertNotIn('src/side.py', asked.stderr, f'{case}：git 自己合进来的不问')
                self.hooked(begin[0], '--abort')
                self.repo.git('reset', '-q', '--hard', start)

    def test_slipping_new_work_into_a_merge_is_asked(self):
        self.hooked('merge', '--no-commit', '--no-ff', 'feat/side')
        self.repo.write('src/extra.py', 9)
        self.repo.git('add', 'src/extra.py')
        result = self.hooked('commit', '-q', '--no-edit')
        self.assertNotEqual(result.returncode, 0, '合并时夹带的新东西要问')
        self.assertIn('src/extra.py（新文件）：9 行', result.stderr)
        self.assertNotIn('src/side.py', result.stderr)


if __name__ == '__main__':
    unittest.main()
