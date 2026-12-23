"""会自己跑起来的脚本认得全不全：没人看着的窗口改得了它们，就等于在沙箱外面跑代码。家目录是临时的。"""
import json
import os
import plistlib
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 自动跑的  # noqa: E402


class 台(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.家 = Path(夹.name).resolve() / '家'
        self.家.mkdir()
        换 = mock.patch.dict(os.environ, {'HOME': str(self.家)})
        换.start()
        self.addCleanup(换.stop)

    def 放(self, 路, 字='x'):
        路 = self.家 / 路
        路.parent.mkdir(parents=True, exist_ok=True)
        路.write_text(字 if isinstance(字, str) else json.dumps(字, ensure_ascii=False), encoding='utf-8')
        return 路

    def 钩子(self, *命令们, 在='.claude/settings.json', 哪样='Stop'):
        self.放(在, {'hooks': {哪样: [{'hooks': [{'type': 'command', 'command': x} for x in 命令们]}]}})

    def 扣掉(self, *圈们):
        """圈里写不得的，去掉每个项目都有的那几处，写成离家目录多远。"""
        出 = [str(Path(x).relative_to(self.家)) for x in 自动跑的.查([self.家 / y for y in 圈们])['扣掉']]
        return [x for x in 出 if not any(x.endswith('/' + y) for y in 自动跑的.项目里的几处)]


class 钩子脚本(台):
    def test_脚本在的整个文件夹都扣掉_别处照样能写(self):
        for x in ('memory/bin/登记.py', 'memory/bin/共用.py', 'memory/笔记.md'):
            self.放(x)
        self.钩子(f'/usr/bin/python3 -B {self.家}/memory/bin/登记.py --cli claude')
        self.assertEqual(self.扣掉('memory'), ['memory/bin'])

    def test_几种写法都认得(self):
        套一层 = "/bin/sh -c '[ -x \"$HOME/圈/{0}/a.sh\" ] && \"$HOME/圈/{0}/a.sh\"; exit 0'"
        for i, 写法 in enumerate(('$HOME/圈/{0}/a.sh', '"${{HOME}}/圈/{0}/a.sh" --x', '~/圈/{0}/a.sh', 套一层, f"'{self.家}/圈/{{0}}/a.sh'")):
            with self.subTest(写法):
                名 = f'夹 {i}' if 写法[0] == "'" else f'夹{i}'                  # 路径里带空格的，命令里要加引号
                self.放(f'圈/{名}/a.sh')
                self.钩子(写法.format(名))
                self.assertEqual(self.扣掉('圈'), [f'圈/{名}'])

    def test_Codex的_状态栏的_项目自己的_也算(self):
        for x in ('圈/甲/a.sh', '圈/乙/b.sh', '圈/丙/c.sh', '圈/丁/d.sh'):
            self.放(x)
        self.放('.codex/hooks.json', {'hooks': {'Stop': [{'hooks': [{'command': '~/圈/甲/a.sh'}]}]}})
        self.放('.claude/settings.json', {'statusLine': {'type': 'command', 'command': '~/圈/乙/b.sh'}})
        self.钩子('python3 "$CLAUDE_PROJECT_DIR/丙/c.sh"', 'python3 丁/d.sh', 在='圈/.claude/settings.json')
        self.assertEqual(self.扣掉('圈'), ['圈/丁', '圈/丙', '圈/乙', '圈/甲'])

    def test_外接工具也是一开工就跑的(self):
        for x in ('圈/甲/a.py', '圈/乙/b.py', '圈/丙/c.js', '圈/丁/d.md'):
            self.放(x)
        self.放('.claude.json', {'projects': {'/x': {'mcpServers': {'甲': {'command': 'python3', 'args': ['-B', f'{self.家}/圈/甲/a.py']}}}}})
        self.放('.codex/config.toml', f'[mcp_servers.乙]\ncommand = "python3"\nargs = ["{self.家}/圈/乙/b.py"]\n[projects."{self.家}/圈/丁"]\n')
        self.放('圈/.mcp.json', {'mcpServers': {'丙': {'command': 'node', 'args': ['丙/c.js']}}})
        self.assertEqual(self.扣掉('圈'), ['圈/丙', '圈/乙', '圈/甲'])

    def test_圈在项目里面_项目的钩子也认得(self):
        self.放('官网/.git/HEAD')
        self.放('官网/内容/钩/a.sh')
        self.钩子('$CLAUDE_PROJECT_DIR/内容/钩/a.sh', 在='官网/.claude/settings.json')
        self.assertEqual(self.扣掉('官网/内容'), ['官网/内容/钩'])

    def test_是快捷方式的_两头都扣(self):
        真 = self.放('圈/真的/a.sh')
        (self.家 / '圈/快捷').mkdir()
        (self.家 / '圈/快捷/a.sh').symlink_to(真)
        self.钩子('~/圈/快捷/a.sh')
        self.assertEqual(self.扣掉('圈'), ['圈/快捷', '圈/真的'])

    def test_脚本直接搁在文稿里_只扣它自己_不然文稿里哪都写不了(self):
        self.放('Documents/a.sh')
        self.放('Documents/日报/1.md')
        self.钩子('~/Documents/a.sh')
        self.assertEqual(自动跑的.查([self.家 / 'Documents/日报'])['不行'], [])
        self.assertEqual(self.扣掉('Documents'), ['Documents/a.sh'])

    def test_设置写坏了_没有这份设置_当没有(self):
        self.放('圈/a.sh')
        self.放('.claude/settings.json', '{')
        self.assertEqual(self.扣掉('圈'), [])
        self.钩子("echo '没配上的引号 ~/圈/a.sh")
        self.assertEqual(自动跑的.查([self.家 / '圈'])['不行'], [str(self.家 / '圈')])


class 别的会自己跑的(台):
    def test_系统定时要跑的_只扣那一份(self):
        self.放('工具/收推文.py')
        self.放('工具/数据.json')
        单 = self.放('Library/LaunchAgents/a.plist')
        单.write_bytes(plistlib.dumps({'Label': 'a', 'ProgramArguments': ['/usr/bin/python3', str(self.家 / '工具/收推文.py')]}))
        self.放('Library/LaunchAgents/坏的.plist', '<')
        长 = self.放('Library/LaunchAgents/长.plist')
        长.write_bytes(plistlib.dumps({'Label': 'b', 'ProgramArguments': ['/bin/sh', '-c', 'echo ' + '长' * 2000]}))
        self.assertEqual(self.扣掉('工具'), ['工具/收推文.py'])

    def test_项目放钩子和设置的几处_现在没有也扣(self):
        (self.家 / '官网').mkdir()
        得 = 自动跑的.查([self.家 / '官网'])['扣掉']
        self.assertEqual(得, sorted(str(self.家 / '官网' / x) for x in 自动跑的.项目里的几处))

    def test_整个圈都在里面的_说不行(self):
        self.放('memory/bin/登记.py')
        self.放('memory/bin/库/x.py')
        self.钩子('~/memory/bin/登记.py')
        for 圈 in ('memory/bin', 'memory/bin/库', 'memory/bin/登记.py'):
            self.assertEqual(自动跑的.查([self.家 / 圈])['不行'], [str(self.家 / 圈)])


class 数项目(台):
    def test_往下两层_藏着的和自己不算_工作区也算(self):
        for x in ('活/.git/HEAD', '活/甲/.git/HEAD', '活/组/乙/.git', '活/组/深/丙/.git/HEAD', '活/.藏/丁/.git/HEAD', '活/甲/里头/.git/HEAD'):
            self.放(x)
        self.assertEqual([x.name for x in 自动跑的.里面的项目(self.家 / '活')], ['甲', '乙'])
        self.assertEqual(自动跑的.里面的项目(self.家 / '没有这个'), [])


if __name__ == '__main__':
    unittest.main()
