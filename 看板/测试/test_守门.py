"""总控家里的规矩：开 AI 窗口只有 ./派人 这一条路，命令换个写法也认得出；派出去的人有事，钩子带着话把总控叫醒，没事一声不出。"""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 守门  # noqa: E402
import 派人  # noqa: E402
from 派人测试台 import 派人台  # noqa: E402


class 动手前(unittest.TestCase):
    def test_开AI窗口的各种写法都拦(self):
        for 令 in ('claude', 'claude -p "写首页"', '/Users/x/.local/bin/claude --name y', 'cd /tmp && claude -p x', 'echo x | claude -p', 'codex exec "x"',
                  'nohup claude -p x > /dev/null 2>&1 &', 'timeout 60 claude -p x', 'A=1 B="2 3" claude', 'env -i A=1 claude', "sh -c 'claude -p x'",
                  'bash -lc "cd /tmp; codex exec x"', 'x=$(claude -p hi); echo $x', 'echo "$(claude -p hi)"', 'echo `codex exec x`', 'eval "claude -p x"',
                  'nohup \\\n  claude -p x', '(claude -p x)', 'if true; then claude; fi', 'ls | xargs -I{} claude -p {}',
                  'find . -name x -exec claude -p {} \\;',
                  'env -u CLAUDECODE claude -p "x"', 'env -u A -C /tmp codex exec x', 'timeout -s KILL 60 claude -p x',
                  'gtimeout 5 claude', 'sudo -u me claude', 'exec -a x claude', 'ls | xargs -I % claude -p %', 'caffeinate -s claude',
                  'npx @anthropic-ai/claude-code -p x', "tmux new -d 'claude -p x'", 'osascript -e \'tell app "Terminal" to do script "claude"\'',
                  'C=claude; $C -p x', 'C=/x/bin/claude && "${C}" -p x', 'export C=codex\n$C exec x', 'C="claude -p"; $C x', 'C=claude; timeout 5 $C -p x',
                  'C=claude; echo "$("$C" -p hi)"', 'B=/x/bin; C=$B/claude; nohup "$C" -p x &', "C=claude; sh -c '$C -p x'",
                  "bash <<'EOF'\ncd /tmp\nclaude -p x\nEOF", 'cat x | bash -s <<EOF\ncodex exec x\nEOF', "echo it's; claude -p x", '\\claude -p x'):
            self.assertEqual(守门.犯规(令), 守门.走这条, 令)

    def test_在Rex里动手的都拦_只看的不拦(self):
        for 令 in ('rex new x', 'rex window new -s a b -- claude', 'rex run ls', 'rex split', 'rex -S unix:///x send -b block:1 -- hi', 'rex send-key enter',
                  'rex block close block:1', 'rex session rename x', 'rex kill x', 'rex do session.select', 'rex api call x', "sh -c 'rex new x'",
                  '/Applications/Rex.app/Contents/MacOS/rex new x', 'rex server stop', 'rex block call -b block:1 write',
                  'REX="/A B/MacOS/rex"; "$REX" run ls', 'REX=/x/rex\n"$REX" send -b block:1 -- hi',
                  'rex new x -- df -h', 'rex send -b block:1 -- ls -h', 'rex run -- claude --help'):
            self.assertEqual(守门.犯规(令), 守门.只许看, 令)
        for 令 in ('rex', 'rex ls', 'rex new --help', 'rex whoami --json', 'rex window ls -s x', 'rex capture -b block:1',
                  'rex capture -b block:1 --lines 50 | tail -20', 'REX="/A B/MacOS/rex"; "$REX" --autostart=false capture -b block:1'):
            self.assertEqual(守门.犯规(令), '', 令)

    def test_平常的命令不误伤(self):
        for 令 in ('./派人 开 --依据 "用 claude 把首页重写" --组 首页', './派人 看', 'ls ~/.claude/projects', 'cat ~/.claude/CLAUDE.md', 'grep -rn claude docs',
                  'command -v claude && echo 有', 'rex send --help', 'which claude codex', 'git log --author=claude', 'echo "claude 在忙"',
                  'cat > 笔记.md <<EOF\nclaude 在忙\ncodex 没接\nEOF', '# claude\nls', 'cat x > claude',
                  'python3 -c "print(1)"', 'for x in claude codex; do echo $x; done', 'echo $((1 + 2))', 'bash 跑检查.sh', '',
                  'git commit -m "it\'s ok"', 'C=claude; echo $C', 'X=ls; $X ~/.claude', "C='$C'; $C", '$C -p x', 'C=claude ls'):
            self.assertEqual(守门.犯规(令), '', 令)

    def 建家(self):
        资料 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, 资料)
        (资料 / '总控').mkdir()
        return 资料 / '总控'

    def test_往系统里装定时的都拦_只看的_光是提到的不拦(self):
        for 令 in ('crontab 新的.txt', 'crontab -e', 'crontab -r', '(crontab -l; echo "0 8 * * * x") | crontab -',
                  'at 20:00 < 活.sh', 'echo x | at now + 1 hour', 'batch', 'atrm 3',
                  'launchctl load ~/Library/LaunchAgents/a.plist', 'launchctl bootstrap gui/501 a.plist',
                  '/bin/launchctl bootout gui/501/a', 'sudo launchctl enable gui/501/a',
                  "sh -c 'launchctl unload a.plist'", 'launchctl kickstart -k gui/501/local.hioffice.timer.0a1b2c3d'):
            self.assertEqual(守门.犯规(令), 守门.走定时, 令)
        for 令 in ('crontab -l', 'crontab -l | grep 日报', 'at -l', 'atq', 'launchctl', 'launchctl list | grep hioffice', 'launchctl print gui/501/a',
                  'man at', '看一眼 at 的说明',
                  'grep crontab -r docs', 'grep -rn launchctl 看板', 'echo "at 20:00 crontab -e"', 'git log --author=at', 'cat at',
                  'launchctl kickstart gui/501/com.me.补刊',
                  './定时 加 --依据 "每天 at 20:00 用 crontab 那样跑" --名 写日报 --每 "每天 20:00" --活单 写日报.md'):
            self.assertEqual(守门.犯规(令), '', 令)

    def test_它自己带的定时_重复的拦_只响一次的提醒放行(self):
        """真的 Claude Code 试出来的：用户说「每天八点」，它顺手就用了自带的，窗口一关就没了。"""
        for 料 in ({'cron': '0 20 * * *', 'prompt': '写日报'}, {'cron': '0 20 * * *', 'prompt': '写日报', 'recurring': True}):
            出 = 守门.动手前({'tool_name': 'CronCreate', 'tool_input': 料})
            self.assertEqual(出['hookSpecificOutput']['permissionDecisionReason'], 守门.走定时)
        self.assertIsNone(守门.动手前({'tool_name': 'CronCreate', 'tool_input': {'cron': '0 20 24 12 *', 'prompt': '提醒他开会', 'recurring': False}}))

    def test_装好的活单和结果不直接改_自己家里别的随便写(self):
        家 = self.建家()
        (家 / '绕').symlink_to(家)
        def 为什么(样, 路, 在=家):
            出 = 守门.动手前({'tool_name': 样, 'tool_input': {'file_path': str(路)}, 'cwd': str(在)}, 家)
            return 出 and 出['hookSpecificOutput']['permissionDecisionReason']
        for 路 in (家 / '到点的活/写日报/活单.md', '到点的活/写日报/结果/1.md', 家 / '绕/到点的活/新的/活单.md', 家 / '项目/../到点的活/写日报/活单.md'):
            for 样 in ('Write', 'Edit'):
                self.assertEqual(为什么(样, 路), 守门.不直接改, 路)
        self.assertEqual(为什么('Edit', '写日报/活单.md', 家 / '到点的活'), 守门.不直接改)
        for 路 in (家 / '写日报.md', '写日报.md', 家 / '到点的活.md', '/别处/到点的活/x.md'):
            self.assertIsNone(为什么('Write', 路), 路)
        self.assertIsNone(为什么('Read', 家 / '到点的活/写日报/活单.md'), '看是随便看的')

    def test_从钩子跑的那条命令走一遍_认得出是谁的家(self):
        家 = self.建家()
        料, 出 = {'tool_name': 'Write', 'tool_input': {'file_path': str(家 / '到点的活/写日报/活单.md')}}, io.StringIO()
        with unittest.mock.patch('sys.stdin', io.StringIO(json.dumps(料))), contextlib.redirect_stdout(出):
            self.assertEqual(派人.主(家, ['守门', '动手前']), 0)
        self.assertEqual(json.loads(出.getvalue())['hookSpecificOutput']['permissionDecisionReason'], 守门.不直接改)

    def test_回的话是Claude_Code认的样子(self):
        出 = 守门.动手前({'tool_name': 'Bash', 'tool_input': {'command': 'claude -p x'}})['hookSpecificOutput']
        self.assertEqual((出['hookEventName'], 出['permissionDecision'], 出['permissionDecisionReason']), ('PreToolUse', 'deny', 守门.走这条))
        self.assertIsNone(守门.动手前({'tool_name': 'Bash', 'tool_input': {'command': 'ls'}}))
        self.assertIsNone(守门.动手前({}))

    def test_子代理_工作流也拦_名字像的别的工具不拦(self):
        for 样 in ('Agent', 'Task', 'Workflow'):
            出 = 守门.动手前({'tool_name': 样, 'tool_input': {'prompt': 'x', 'command': 'ls'}})['hookSpecificOutput']
            self.assertEqual((出['permissionDecision'], 出['permissionDecisionReason']), ('deny', 守门.不另起), 样)
        for 样 in ('TaskStop', 'Read', 'Write'):
            self.assertIsNone(守门.动手前({'tool_name': 样, 'tool_input': {}}), 样)


class 写进家里(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.家 = Path(夹.name) / '有 空格' / '总控'
        self.文件 = self.家 / '.claude' / 'settings.json'

    def 表(self):
        return json.loads(self.文件.read_text(encoding='utf-8'))

    def test_钩子都在_写几遍都是一份(self):
        守门.写规矩(self.家)
        头一遍 = self.表()
        守门.写规矩(self.家)
        self.assertEqual(self.表(), 头一遍)
        self.assertEqual(头一遍['hooks']['PreToolUse'][0]['matcher'], 'Bash|Agent|Task|Workflow|Write|Edit|CronCreate')
        钩们 = [头一遍['hooks'][x][0]['hooks'][0] for x in ('PreToolUse', 'Stop', 'SessionStart')]
        self.assertEqual([x['command'] for x in 钩们], [f"'{self.家}/派人' 守门 {x}" for x in ('动手前', '盯着', '盯着')])
        for x in 钩们[1:]:
            self.assertTrue(x['asyncRewake'], '不写这个，它就在前台等，总控一直收不了工')
            self.assertGreater(x['timeout'], 86400, '不写多久，Claude Code 十分钟就把它掐了')

    def test_不写拒绝清单_不然总控连正门都不敢走(self):
        """真机上出过：自动模式把拒绝清单列给总控看，还说被挡的事不许换个脚本去做。它就把 ./派人 也当成绕过，停下来问用户准不准开。也不替用户放行。"""
        守门.写规矩(self.家)
        self.assertEqual(list(self.表()), ['hooks'])

    def test_用户自己加的留着_坏了的换一份(self):
        self.文件.parent.mkdir(parents=True)
        他的 = {'matcher': 'Bash', 'hooks': [{'type': 'command', 'command': '他自己的'}]}
        用户的 = {'model': 'opus', 'permissions': {'deny': ['WebFetch'], 'allow': ['Bash(ls *)']}, 'hooks': {'PreToolUse': [他的]}}
        self.文件.write_text(json.dumps(用户的), encoding='utf-8')
        守门.写规矩(self.家)
        守门.写规矩(self.家)
        表 = self.表()
        self.assertEqual((表['model'], 表['permissions']), ('opus', 用户的['permissions']))
        self.assertEqual((表['hooks']['PreToolUse'][0], len(表['hooks']['PreToolUse'])), (他的, 2))
        坏们 = ('{坏', '[]', '{"hooks": 3}', '{"hooks": {"Stop": 5}}')
        with unittest.mock.patch.object(守门, '记') as 记:
            for 坏 in 坏们:
                self.文件.write_text(坏, encoding='utf-8')
                守门.写规矩(self.家)
                self.assertEqual([len(self.表()['hooks'][x]) for x in ('PreToolUse', 'Stop', 'SessionStart')], [1, 1, 1], 坏)
        留着 = [self.文件.with_name(f'settings.坏了的{n}.json').read_text(encoding='utf-8') for n in ('', 2, 3, 4)]
        self.assertEqual((留着, 记.call_count), (list(坏们), 4), '坏了的那份留在旁边，后来又坏的不盖掉早先的；日志里各记一句')
        守门.写规矩(self.家)
        self.assertEqual(len(list(self.文件.parent.iterdir())), 5, '没坏就不留')


class 盯着(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()
        self.问过几回 = 0
        环 = {'REX_BLOCK': self.台.克格('总控'), 'CLAUDE_PID': str(os.getpid())}
        for 换 in (unittest.mock.patch.object(派人, '递', self.递), unittest.mock.patch.object(派人, '隔', .03), unittest.mock.patch.dict(os.environ, 环)):
            换.start()
            self.addCleanup(换.stop)

    def 递(self, 家, 做, 料=None):
        self.assertEqual((家, 做), (self.总.家, 'wait'))
        self.问过几回 += 1
        return self.手.等()

    def 收工(self):
        """→ (退出码, 叫醒它的话)"""
        错 = io.StringIO()
        with unittest.mock.patch('sys.stdin', io.StringIO('{"hook_event_name": "Stop"}')), contextlib.redirect_stderr(错):
            码 = 派人.主(self.总.家, ['守门', '盯着'])
        return 码, 错.getvalue()

    def test_没派人_不留在后台_也不去问谁(self):
        self.assertEqual((self.收工(), self.问过几回), ((0, ''), 0))

    def test_有人交了_带着话叫醒_说明不是出错(self):
        self.开('小满')
        self.文档('首页-小满', '做完了')
        码, 话 = self.收工()
        self.assertEqual(码, 2)
        self.assertRegex(话, '^【hioffice 叫你，不是出错】\n首页-小满 .*结果写好了')

    def test_人都关了就收工_不白叫一次(self):
        self.开('小满')
        关 = threading.Timer(.3, lambda: self.手.关('小满', '测试'))
        关.start()
        self.addCleanup(关.join)
        self.assertEqual(self.收工(), (0, ''))
        self.assertGreater(self.问过几回, 1)

    def test_不是总控那一格的_不管(self):
        """用户自己在总控的家里开一个 Claude Code，这道钩子一样会跑。"""
        self.开('小满')
        self.文档('首页-小满', '做完了')
        with unittest.mock.patch.dict(os.environ, {'REX_BLOCK': 'block:用户自己开的'}):
            self.assertEqual((self.收工(), self.问过几回), ((0, ''), 0))

    def test_总控刚开起来_它在哪一格还没记下_等一等(self):
        self.开('小满')
        self.文档('首页-小满', '做完了')
        文件 = self.总.家.parent / '总控.json'
        原 = 文件.read_text(encoding='utf-8')
        文件.write_text('{}', encoding='utf-8')
        写回 = threading.Timer(.005, lambda: 文件.write_text(原, encoding='utf-8'))
        写回.start()
        self.addCleanup(写回.join)
        with unittest.mock.patch.object(派人, '隔', 1):
            self.assertEqual(self.收工()[0], 2)


if __name__ == '__main__':
    unittest.main()
