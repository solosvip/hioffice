"""到点的窗口带哪几份规则进去：全局的、写明的那个项目的、里面用 @ 引的。"""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 全局规则  # noqa: E402


class 带规则(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.家 = Path(夹.name).resolve()
        (self.家 / '.claude').mkdir()
        换 = mock.patch.dict(os.environ, {'HOME': str(self.家)})
        换.start()
        self.addCleanup(换.stop)

    def 写(self, 路, 字):
        (self.家 / 路).parent.mkdir(parents=True, exist_ok=True)
        (self.家 / 路).write_text(字, encoding='utf-8')

    def test_两处全局的都带_引的也带_代码里的不算(self):
        self.写('.claude/CLAUDE.md', '甲规则\n@细则/一.md\n`@不算.md`\n```\n@也不算.md\n```\n找 @某人 商量')
        self.写('.claude/细则/一.md', '一规则 见 @二.md。')
        self.写('.claude/细则/二.md', '二规则\n@一.md')
        self.写('AGENTS.md', '乙规则')
        字, 没 = 全局规则.带上()
        self.assertEqual(([字.count(x) for x in ('甲规则', '一规则', '二规则', '乙规则')], 没), ([1, 1, 1, 1], []))

    def test_同一份的两个名字只带一遍(self):
        self.写('AGENTS.md', '乙规则')
        (self.家 / '.claude/CLAUDE.md').symlink_to(self.家 / 'AGENTS.md')
        self.assertEqual(全局规则.带上()[0].count('乙规则'), 1)

    def test_项目的_写明了才带_有CLAUDE就不带AGENTS(self):
        self.写('Documents/官网/AGENTS.md', '项目规则')
        self.assertNotIn('项目规则', 全局规则.带上()[0])
        self.assertIn('项目规则', 全局规则.带上(str(self.家 / 'Documents/官网'))[0])
        self.写('Documents/官网/CLAUDE.md', '另一份')
        字 = 全局规则.带上(str(self.家 / 'Documents/官网'))[0]
        self.assertEqual(('另一份' in 字, '项目规则' in 字), (True, False))

    def test_一份都没有_也有没人看着那段(self):
        字, 没 = 全局规则.带上()
        self.assertEqual(('不登记，不写记忆' in 字, 没), (True, []))

    def test_读不到的写明是哪份_别的照带(self):
        self.写('AGENTS.md', '乙规则\n@没有这份.md')
        字, 没 = 全局规则.带上()
        self.assertEqual(('乙规则' in 字, 没), (True, [str(self.家 / '没有这份.md')]))

    def test_系统弹着窗问准不准_不跟着一直等(self):
        self.写('AGENTS.md', '乙规则')
        os.mkfifo(self.家 / '.claude/堵着.md')                     # 没人往里写，一读就停在那里
        self.写('.claude/CLAUDE.md', '甲规则\n@堵着.md')
        原 = 全局规则._读
        with mock.patch.object(全局规则, '_读', lambda 路: 原(路, .2)):
            字, 没 = 全局规则.带上()
        self.assertEqual(('甲规则' in 字, '乙规则' in 字, len(没)), (True, True, 1))


if __name__ == '__main__':
    unittest.main()
