"""查署名.py：仓库是公开的，提交上带着真邮箱就拦下。临时造仓库试，不碰这台电脑的 git 设置。

提交之前查一遍管不住 git 自己出的提交（合并、挑提交、改基、撤销都不走那道关），所以推之前再查一遍。
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

脚本 = Path(__file__).resolve().parents[1] / '查署名.py'
根 = 脚本.parents[1]
藏的, 真的, 网页合并的 = '1+a@users.noreply.github.com', 'a@example.com', 'noreply@github.com'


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


def 干净环境(**另加):
    境 = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
    return {**境, 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1', 'PYTHONIOENCODING': 'utf-8', **另加}


def 叫(命令, 夹, 输入=None, **环境):
    return subprocess.run(命令, cwd=夹, env=干净环境(**环境), input=输入, capture_output=True, text=True, encoding='utf-8')


class 推之前查署名(unittest.TestCase):
    """护栏照项目里真的那份接上（.githooks、scripts/guard、guard.json），真的推一次：脚本写对了但没接上，也算漏。"""

    def setUp(self):
        夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, 夹, ignore_errors=True)
        self.远端, self.仓 = 夹 / '远端.git', 夹 / '仓'
        for 命令 in (['git', 'init', '-q', '--bare', str(self.远端)], ['git', 'init', '-q', str(self.仓)]):
            self.assertEqual(叫(命令, 夹).returncode, 0)
        for 件 in ('scripts/guard', '.githooks'):
            shutil.copytree(根 / 件, self.仓 / 件, ignore=shutil.ignore_patterns('__pycache__'))
        (self.仓 / '工具').mkdir()
        shutil.copy2(脚本, self.仓 / '工具')
        for k, v in (('user.name', 'a'), ('user.email', 真的)):
            self.做('config', k, v)
        self.做('symbolic-ref', 'HEAD', 'refs/heads/main')
        self.写一笔('早.txt', '主线最早那一笔', 邮=真的)  # 早就在远端、署着真邮箱的旧提交
        self.写一笔('后.txt', '后来的')
        self.做('remote', 'add', 'origin', str(self.远端))
        self.做('push', '-q', 'origin', 'main')
        self.做('config', 'core.hooksPath', '.githooks')

    def 做(self, *参, **环境):
        果 = 叫(['git', *参], self.仓, **环境)
        self.assertEqual(果.returncode, 0, f'git {" ".join(参)}：{果.stderr}')
        return 果.stdout.strip()

    def 写一笔(self, 名, 话, 邮=藏的, **环境):
        (self.仓 / 名).write_text(话 + '\n', encoding='utf-8')
        self.做('add', 名)
        self.做('-c', 'core.hooksPath=/dev/null', '-c', f'user.email={邮}', 'commit', '-q', '-m', 话, **环境)

    def 推(self, *参):
        return 叫(['git', 'push', 'origin', *参], self.仓)

    def 推得出去(self, *参):
        果 = self.推(*参)
        self.assertEqual(果.returncode, 0, f'git push origin {" ".join(参)} 不该拦：{果.stderr}')

    def 推不出去(self, 名, 种='heads'):
        果 = self.推(名)
        self.assertNotEqual(果.returncode, 0, f'{名} 应当推不出去')
        self.assertIn('【署名】', 果.stderr)
        self.assertIn(名, 果.stderr)
        self.assertNotIn(真的, 果.stdout + 果.stderr, '报错里不能把那个邮箱打出来')
        self.assertEqual(self.做('ls-remote', 'origin', f'refs/{种}/{名}'), '', '远端一点都没收到')
        return 果.stderr

    def 造(self, 法):
        """在 feat/<法> 上让 git 自己出一个提交（署的是仓库里记着的真邮箱），回它的号"""
        self.做('switch', '-q', '-c', f'side/{法}', 'main')
        self.写一笔(f'别处-{法}.txt', f'别处的活 {法}')
        self.做('switch', '-q', '-c', f'feat/{法}', 'main')
        self.写一笔(f'这边-{法}.txt', f'分支上的活 {法}')
        self.做(*{'merge': ['merge', '-q', '--no-ff', '-m', '合并别处', f'side/{法}'], 'cherry-pick': ['cherry-pick', f'side/{法}'],
                  'rebase': ['rebase', '-q', f'side/{法}'], 'revert': ['revert', '--no-edit', 'HEAD']}[法])
        return self.做('rev-parse', 'HEAD')

    def test_合并_挑提交_改基_撤销_署真邮箱的都推不出去(self):
        for 法 in ('merge', 'cherry-pick', 'rebase', 'revert'):
            with self.subTest(法):
                号 = self.造(法)
                self.assertIn(号[:7], self.推不出去(f'feat/{法}'), '说清是哪个提交')

    def test_隐藏邮箱的推得出去_网页上合并的提交人也算(self):
        self.做('switch', '-q', '-c', 'feat/ok', 'main')
        self.写一笔('好.txt', '照规矩来的')
        self.写一笔('网.txt', '网页上合的', GIT_COMMITTER_EMAIL=网页合并的)
        self.推得出去('feat/ok')

    def test_远端早就有的不拦_新分支_标签_删分支_直接推网址都不误拦(self):
        self.推得出去('main:refs/heads/feat/same')
        self.推得出去('--delete', 'feat/same')
        self.做('switch', '-q', '-c', 'feat/new', 'main')
        self.写一笔('新.txt', '新的')
        self.推得出去('feat/new')
        self.做('tag', 'v1')
        self.推得出去('v1')
        self.做('-c', f'user.email={藏的}', 'tag', '-a', '-m', '发一版', 'v2')
        self.推得出去('v2')
        果 = 叫(['git', 'push', str(self.远端), 'feat/new:refs/heads/feat/by-url'], self.仓)
        self.assertEqual(果.returncode, 0, 果.stderr)

    def test_附注标签的打标签人写着真邮箱_推不出去(self):
        self.做('tag', '-a', '-m', '发一版', 'v9', 'main')
        self.推不出去('v9', 'tags')

    def test_照报错里给的那条命令改_合并提交也改得了_内容日期说明都不动(self):
        self.造('merge')
        self.写一笔('上.txt', '合完又写了一笔')  # 坏的压在中间：改它，后面的跟着接上
        话 = self.推不出去('feat/merge')
        命令 = re.search(r'python3 (工具/查署名\.py --改 \S+)', 话)[1]
        看 = ('log', '--topo-order', '--format=%T|%ad|%cd|%an|%B', 'main..feat/merge')
        前, 几个爹 = self.做(*看), self.做('log', '--topo-order', '--format=%p', 'main..feat/merge')
        果 = 叫([sys.executable, '-B', *命令.split()], self.仓)
        self.assertEqual(果.returncode, 0, 果.stderr)
        self.assertEqual(self.做(*看), 前)
        后爹 = self.做('log', '--topo-order', '--format=%p', 'main..feat/merge')
        self.assertEqual([len(x.split()) for x in 后爹.split('\n')], [len(x.split()) for x in 几个爹.split('\n')])
        self.推得出去('feat/merge')

    def test_一次推很多个提交_叫_git_的次数不跟着涨(self):
        self.做('switch', '-q', '-c', 'feat/many', 'main')
        for i in range(30):
            self.写一笔(f'{i}.txt', f'第 {i} 笔')
        记 = self.仓.parent / 'trace'
        行 = f'refs/heads/feat/many {self.做("rev-parse", "HEAD")} refs/heads/feat/many {"0" * 40}\n'
        果 = 叫([sys.executable, '-B', '工具/查署名.py', '--推', 'origin', str(self.远端)], self.仓, 输入=行, GIT_TRACE2_EVENT=str(记))
        self.assertEqual(果.returncode, 0, 果.stderr)
        self.assertLessEqual(记.read_text(encoding='utf-8').count('"event":"start"'), 3)


if __name__ == '__main__':
    unittest.main()
