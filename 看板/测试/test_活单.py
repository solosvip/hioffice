"""活单怎么认、哪几处不许写。"""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 活单  # noqa: E402
from 总控连线 import 不成  # noqa: E402


class 台(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.家 = Path(夹.name).resolve() / '家'
        self.资料 = self.家 / 'Library/Application Support/hioffice'
        for x in (self.资料, self.家 / 'Documents/日报', self.家 / 'Documents/官网/.claude', self.家 / '.claude', self.家 / 'Library/Mobile Documents/笔记/日报'):
            x.mkdir(parents=True)
        换 = mock.patch.dict(os.environ, {'HOME': str(self.家)})
        换.start()
        self.addCleanup(换.stop)


class 认活单(台):
    def 认(self, **节):
        全 = {'做什么': '写日报', '能动哪几处': '- ~/Documents/日报', '做完写在哪': '日报里', **{k: v for k, v in 节.items()}}
        return 活单.认('# 写日报\n\n' + '\n'.join(f'## {k}\n\n{v}\n' for k, v in 全.items() if v is not None), self.资料)

    def 不认(self, 为什么, **节):
        with self.assertRaises(不成) as 错:
            self.认(**节)
        self.assertRegex(错.exception.话, 为什么)

    def test_给总控看的样子自己认得(self):
        得 = 活单.认(活单.样子, self.资料)
        self.assertEqual(得, {'干': '看今天每个项目的提交，写一份日报：每个项目做成了什么，用大白话，一件一句', '项目': '', '能写': [str(self.家 / 'Documents/日报')], '上网': False, '最久': 60, '模型': ''})

    def test_没写的照平常的来(self):
        self.assertEqual(self.认(), {'干': '写日报', '项目': '', '能写': [str(self.家 / 'Documents/日报')], '上网': False, '最久': 60, '模型': ''})

    def test_写全了的(self):
        得 = self.认(在哪个项目='- ~/Documents/官网', 能动哪几处='只写结果', 能不能上网查资料='能，只查官网', 最多做几分钟='90 分钟', 用哪个模型='sonnet')
        self.assertEqual(得, {'干': '写日报', '项目': str(self.家 / 'Documents/官网'), '能写': [], '上网': True, '最久': 90, '模型': 'Sonnet'})

    def test_缺的一次说全(self):
        self.不认('「## 能动哪几处」、「## 做完写在哪」', 能动哪几处=None, 做完写在哪='')

    def test_写不明白的不猜(self):
        self.不认('一处一行', 能动哪几处='日报那个文件夹')
        self.不认('不是完整路径', 能动哪几处='- Documents/日报')
        self.不认('找不到', 能动哪几处='- ~/Documents/没有')
        self.不认('多准出去几处', 能动哪几处='- ~/Documents/*')
        self.不认('找不到', 在哪个项目='~/Documents/没有')
        self.不认('写「能」或者「不能」', 能不能上网查资料='看情况')
        self.不认('5 到 240', 最多做几分钟='一会儿')
        self.不认('5 到 240', 最多做几分钟='600')
        self.不认('Haiku', 用哪个模型='GPT')

    def test_太大的_会放大权限的_都不收(self):
        (self.家 / 'Documents/绕路').symlink_to(self.家 / '.claude')
        for 写的, 为什么 in (('/', '太大'), ('~', '太大'), (str(self.家.parent), '太大'), ('~/Library', '账和活单'), ('~/.claude', '藏着的'), ('/usr/local', '系统的地方'),
                          ('~/Library/Application Support/hioffice', '账和活单'), ('~/Documents/官网/.claude', '藏着的'), ('~/Documents/绕路', '藏着的')):
            self.不认(为什么, 能动哪几处=f'- {写的}')
        (self.家 / 'Library/LaunchAgents').mkdir()
        self.不认('系统和各个应用', 能动哪几处='- ~/Library/LaunchAgents')

    def test_iCloud里的笔记可以写(self):
        self.assertEqual(self.认(能动哪几处='- ~/Library/Mobile Documents/笔记/日报')['能写'], [str(self.家 / 'Library/Mobile Documents/笔记/日报')])


if __name__ == '__main__':
    unittest.main()
