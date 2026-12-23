"""给总控看的那份看板：和真快照同一个样子的样例（造样例.py 生成的）喂进去，用得上的都在，画面才用的不带。"""
import json
import re
import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

这里 = Path(__file__).resolve().parent
sys.path.insert(0, str(这里.parent))
import 总控的家  # noqa: E402
from 总控的家 import 写看板, 备好, 规矩, 给它看  # noqa: E402

样例 = json.loads((这里 / '样例快照.json').read_text(encoding='utf-8'))


class 守则分两份(unittest.TestCase):
    def test_用户那份里单独一行接着hioffice那份_指的文件真的在(self):
        """这行没写对，总控就不知道怎么派人，也不会报错。Claude Code 认的写法：@ 前面是行首或空格，路径到空格为止，放在反引号里的不算。"""
        with tempfile.TemporaryDirectory() as 夹:
            备好(Path(夹))
            文 = (Path(夹) / 'AGENTS.md').read_text(encoding='utf-8')
            指的 = re.findall(r'(?m)^@(\S+)$', 文)
            self.assertEqual(len(指的), 1)
            self.assertIn('./派人', (Path(夹) / 指的[0]).read_text(encoding='utf-8'))
            self.assertNotIn('./派人', 文, '跟着程序走的不写进用户那份：写下就再也不更新了')
            self.assertNotRegex(规矩, r'(^|\s)@\S', '那份里没有别的 @，免得又去读别的文件')

    def test_守则叫AGENTS_家里不写CLAUDE_不然用户的全局规则读不到(self):
        """别「顺手」改回 CLAUDE.md：Claude Code 看到一份 CLAUDE.md，就不读任何 AGENTS.md，用户的 ~/AGENTS.md 被挤掉，还不报错。"""
        with tempfile.TemporaryDirectory() as 夹, unittest.mock.patch.object(总控的家, '记') as 记:
            备好(Path(夹))
            self.assertEqual(sorted(x.name for x in Path(夹).iterdir()), ['.claude', 'AGENTS.md', 总控的家.规矩名])
            self.assertEqual(([x for x in Path(夹).rglob('*') if x.name.startswith('CLAUDE')], 记.call_count), ([], 0))

    def test_家里或上层有人放了CLAUDE_日志里记一句_不删它(self):
        with tempfile.TemporaryDirectory() as 夹, unittest.mock.patch.object(总控的家, '记') as 记, \
                unittest.mock.patch.object(Path, 'home', return_value=Path(夹)):
            家 = Path(夹) / '资料' / '总控'
            总说明 = Path(夹) / '.claude' / 'CLAUDE.md'
            放的 = [家 / 'CLAUDE.md', 家 / '.claude' / 'CLAUDE.md', 家.parent / 'CLAUDE.local.md']
            总说明.parent.mkdir()
            总说明.write_text('给 Claude Code 的总说明', encoding='utf-8')
            备好(家)
            self.assertEqual(记.call_count, 0, '用户自己的 ~/.claude/CLAUDE.md 不挡')
            for x in 放的:
                x.write_text('别人放的', encoding='utf-8')
            备好(家)
            self.assertEqual((记.call_count, [str(x) in 记.call_args[0][0] for x in [*放的, 总说明]]), (1, [True, True, True, False]))
            self.assertEqual({x.read_text(encoding='utf-8') for x in 放的}, {'别人放的'})


class 给总控看的看板(unittest.TestCase):
    def setUp(self):
        self.看 = 给它看(样例, 'http://127.0.0.1:46200')
        self.文 = json.dumps(self.看, ensure_ascii=False)

    def test_规矩里说有的几样都在(self):
        for 名 in ('在等用户', '各组', '额度', '定时脚本', '出问题'):
            self.assertIn(名, 规矩)
            self.assertTrue(self.看[名], 名)
        self.assertIn('定时任务', 规矩)
        self.assertEqual([x['组'] for x in self.看['各组']], [g['名'] for g in 样例['组']])
        self.assertEqual(len(self.看['在等用户']), sum(len(g['在等你']) for g in 样例['组']))
        self.assertIn('http://127.0.0.1:46200/api/board', self.看['怎么取最新的'])

    def test_时间写成北京的几号几点_不留一长串数(self):
        self.assertRegex(self.看['什么时候的'], r'^\d\d-\d\d \d\d:\d\d$')
        self.assertEqual(re.findall(r'\d{12,}', self.文), [])

    def test_今天跑了没有_按钟点跑的说得出几点成没成(self):
        们 = {x['名']: x for x in self.看['定时脚本']}
        self.assertEqual(们['备份照片']['今天该跑的'], ['03:00 好'])
        self.assertEqual((们['收推文']['今天'], '今天该跑的' in 们['收推文']), ('好', False))
        self.assertEqual(们['每周补刊']['前几天'], ['歇', '歇', '歇', '歇', '坏', '歇'])

    def test_总控定的算定时任务_别的算定时脚本_活单写坏了也知道(self):
        日报 = {'名': '写日报', '干': '写日报', '态': '好', '话': '写了 3 个项目的日报', '自家': {'说过': '每天写', '说于': 1, '夹': '/x', '单错': '找不到日报那个文件夹', '回们': []}}
        看 = 给它看({**样例, '定时': {'们': [日报, {'名': '补刊', '态': '好'}]}}, '')
        self.assertEqual(看['定时任务'], [{'名': '写日报', '干': '写日报', '态': '好', '话': '写了 3 个项目的日报', '活单写坏了': '找不到日报那个文件夹'}])
        self.assertEqual([x['名'] for x in 看['定时脚本']], ['补刊'])
        for 字 in ('- 定时任务：', '- 定时脚本：', '「活单写坏了」', './定时 说明'):
            self.assertIn(字, 规矩)

    def test_坏了什么_说得出是谁_哪个窗口_几点清零(self):
        没人接 = next(x for x in self.看['出问题'] if x['种'] == '没人接')
        self.assertEqual((没人接['窗口'], 没人接['答'], 没人接['急']), ('读书笔记-k1', '选了「网页」', False))
        满了 = {'类': 'AI 额度', '种': '用完了', '名': 'Claude', '急': True, '从': 1798016000000, '止': 1798095600000, '编号': 'claude', '图标': '/x'}
        看 = 给它看({**样例, '出问题': {'毛病': [满了]}}, '')
        self.assertEqual(看['出问题'], [{'类': 'AI 额度', '种': '用完了', '名': 'Claude', '急': True, '从': '12-23 16:53', '止': '12-24 15:00'}])

    def test_急的在前_一样急的等得久的在前(self):
        急 = [x['急'] for x in self.看['在等用户']]
        self.assertEqual(急, sorted(急, reverse=True))
        for 哪 in (True, False):
            从 = [x['从'] for x in self.看['在等用户'] if x['急'] is 哪]
            self.assertEqual(从, sorted(从))

    def test_比整份快照短一截_省额度(self):
        self.assertLess(len(self.文), len(json.dumps(样例, ensure_ascii=False)) * .7)

    def test_写成一条一行_不丢东西_也没有长到读的时候会被截断的行(self):
        with tempfile.TemporaryDirectory() as 夹:
            写看板(Path(夹), 样例, 'http://127.0.0.1:46200')
            写的 = (Path(夹) / '看板.json').read_text(encoding='utf-8')
            self.assertEqual([x.name for x in Path(夹).iterdir()], ['看板.json'], '旁边不留半份')
        self.assertEqual(json.loads(写的), self.看)
        self.assertLess(max(map(len, 写的.splitlines())), 1000)
        一项一行 = json.dumps(self.看, ensure_ascii=False, indent=2)
        self.assertLess(len(写的), len(一项一行) * .75)
        self.assertLess(len(写的.splitlines()), len(一项一行.splitlines()) / 4)        # 它读的时候每一行还要带个行号

    def test_还没读到数_如实说(self):
        self.assertIn('还没读到', 给它看(None, 'http://127.0.0.1:1')['说明'])


if __name__ == '__main__':
    unittest.main()
