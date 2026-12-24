"""一个窗口、一件事算哪个项目：工作区、放工作区的文件夹、删掉的工作区，都归到主项目，不另占一层楼。"""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from test_来源 import 交, 六点, 问, 底子
import 快照


def git(夹, *参):
    干净 = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
    subprocess.run(['git', '-C', str(夹), '-c', 'user.name=x', '-c', 'user.email=x@x', *参], check=True, capture_output=True, env=干净)


class 归到主项目(底子):
    """真的 git 仓库和工作区，整组只建一次（建一回要起十几次 git），各条测试只看不改：
    项目/  相册、相册-网页、音乐盒、日历 是仓库；菜谱、相册-底片 是平常的文件夹；相册-worktrees、相册-wt、菜谱-wt 是空的
           相册-wt-真数据、要删的 是相册的工作区；分支们/ 里全是相册的，两家的/ 里相册、音乐盒各一个，日历们/ 里还有个 .git 另放在别处的仓库
    桌面   在用户文件夹里，也是相册的工作区"""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.用户夹 = Path(tempfile.mkdtemp()).resolve()
        cls.addClassCleanup(shutil.rmtree, cls.用户夹, ignore_errors=True)
        cls.项目 = cls.用户夹 / '项目'
        for 名 in ('相册', '菜谱', '相册-底片', '相册-worktrees', '相册-wt', '菜谱-wt'):
            (cls.项目 / 名).mkdir(parents=True)
        git(cls.项目 / '相册', 'init', '-q')
        git(cls.项目 / '相册', 'commit', '-q', '--allow-empty', '-m', 'x')
        for 名 in ('相册-网页', '音乐盒', '日历'):
            shutil.copytree(cls.项目 / '相册', cls.项目 / 名)
        (cls.项目 / '相册' / '看板').mkdir()
        for 主, 位 in (('相册', '相册-wt-真数据'), ('相册', '要删的'), ('相册', '分支们/改封面'), ('相册', '分支们/修搜索'), ('相册', '两家的/改标题'),
                    ('音乐盒', '两家的/加歌词'), ('日历', '日历们/改颜色'), ('相册', '../桌面')):
            git(cls.项目 / 主, 'worktree', 'add', '-q', str(cls.项目 / 位))
        git(cls.项目, 'init', '-q', '--separate-git-dir', str(cls.用户夹 / '另放的.git'), '日历们/便签')

    def 登记在(self, 名, 位, 话=''):
        self.写登记(名, f'名字：{名}\n目录：{self.项目 / 位}{话}\n在做：干活\n')

    def 算谁的(self, 位, 话='', 源=None):
        """登记里写着这个目录的窗口，进画面时算哪个项目；没进就是 None。"""
        self.登记在('甲', 位, 话)
        return next((人['项目'] for 人 in (源 or self.源(开跑=False)).料()['登记']), None)

    def 都是(self, *们):
        for 位, 该 in 们:
            self.assertEqual(self.算谁的(位), 该, 位)

    def test_工作区算回主仓库(self):
        self.都是(('相册-wt-真数据', '相册'), ('相册/看板', '相册'))

    def test_专门放工作区的文件夹_也算主项目(self):
        self.assertEqual(self.算谁的('分支们', '/ 下：改封面（PR 1）、修搜索'), '相册')

    def test_文件夹里不止一个仓库_说不准是谁的_还用它自己的名字(self):
        self.都是(('', '项目'), ('两家的', '两家的'), ('日历们', '日历们'))

    def test_工作区删掉了_窗口还开着_留在原来的项目(self):
        self.都是(('相册-wt-删了的', '相册'), ('相册-网页-修菜单', '相册-网页'), ('分支们/也删了的', '相册'), ('相册/草稿/删了的', '相册'), ('便条-wt-删了的', None))

    def test_工作区删掉了_先前认过的_名字一点不像也记得(self):
        源 = self.源(开跑=False)
        self.assertEqual(self.算谁的('要删的', 源=源), '相册')
        git(self.项目 / '相册', 'worktree', 'remove', str(self.项目 / '要删的'))
        self.assertEqual(self.算谁的('要删的', 源=源), '相册')

    def test_窗口开在用户文件夹里_不往桌面下载照片里看(self):          # 看一眼系统就要弹窗问用户
        源 = self.源(开跑=False)
        源.家 = self.用户夹
        self.assertEqual(self.算谁的('..', 源=源), self.用户夹.name, '往「桌面」里看了，就会认成相册的')

    def test_工作区都清空了_按名字认_平常的文件夹不乱认(self):
        self.都是(('相册-worktrees', '相册'), ('相册-wt', '相册'), ('相册-底片', '相册-底片'), ('菜谱-wt', '菜谱-wt'))

    def test_问答台的事写着工作区的名字_也归到主项目(self):
        self.登记在('甲', '相册')
        台 = self.台()
        台.待处理 = [问(名, 项目=名, 窗口='乙') for 名 in ('分支们', '相册-wt-删了的', '相册 样式库', '相册-网页', '相册')]
        台.已提交 = [交('旧的', 项目='相册-worktrees')]
        料 = self.源(台.网址).料()
        self.assertEqual([x['项目'] for x in 料['待处理']], ['相册', '相册', '相册 样式库', '相册-网页', '相册'])
        self.assertEqual([x['项目'] for x in 料['已提交']], ['相册'])

    def test_工作区早先占的那层_归了主项目就空着_别的楼层号不动(self):          # 4 楼空着也不给新来的：号发出去就不收回
        self.登记在('甲', '相册-worktrees')
        self.登记在('乙', '日历')
        原 = {'相册': {'楼': 2, '分类': '没分类'}, '音乐盒': {'楼': 3, '分类': '没分类'}, '相册-worktrees': {'楼': 4, '分类': '没分类'}}
        果 = 快照.合成({**self.源(开跑=False).料(), '楼层表': 原}, 六点)
        self.assertEqual([(g['名'], g['楼']) for g in 果['组']], [('日历', 5), ('相册', 2)], '新来的不占早先那层')
        self.assertEqual({名: {键: 果['楼层表'][名][键] for 键 in ('楼', '分类')} for 名 in 原}, 原)


if __name__ == '__main__':
    unittest.main()
