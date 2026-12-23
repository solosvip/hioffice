"""总控那条 ./派人 命令从头走到尾：起真的服务进程，跑真的命令；Rex、claude、问答台是假的。网页、别的窗口、旧口令来的都不收。"""
import json
import os
import signal
import stat
import subprocess
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

这里 = Path(__file__).resolve().parent
sys.path[:0] = [str(这里), str(这里.parent)]
import test_总控服务  # noqa: E402
import 假问答台工具  # noqa: E402
import 总控的家  # noqa: E402
import 派人  # noqa: E402
from 假总控工具 import 人说, 格们  # noqa: E402

五条 = ('open', 'see', 'wait', 'ask', 'close')
交代的 = '把官网首页换成新样子，安排两个人'


class 台(test_总控服务.台):
    多 = ()

    def setUp(self):
        原, 我 = test_总控服务.台面, self
        class 台面(原):                                        # 服务起来之前就要知道问答台在哪、家在哪
            def __init__(自, 测):
                super().__init__(测)
                我.问夹 = 自.家 / '问答台'
                我.问夹.mkdir()
                我.参数 = ('--问答台', 假问答台工具.起接口(测, 我.问夹), *我.多)
                自.环境.update(HIOFFICE_ASK=假问答台工具.__file__, ASK_DESK_HOME=str(我.问夹))
        with unittest.mock.patch.object(test_总控服务, '台面', 台面):
            super().setUp()
        self.家 = self.台.家 / '资料' / '总控'
        self.目录 = self.台.家 / 'web'
        记 = self.台.家 / '.claude' / 'projects' / ''.join(c if c.isalnum() else '-' for c in str(self.目录))
        for 夹 in (self.目录 / '.git', 记):
            夹.mkdir(parents=True)
        (记 / 'x.jsonl').write_text(json.dumps({'cwd': str(self.目录)}) + '\n', encoding='utf-8')

    def 交代好(self):
        self.assertEqual(self.发('/api/boss/call', {})[0], 200)
        self.格 = self.台.看()['会话'][0]['窗'][0]['格'][0]['id']
        self.台.它答(人说(交代的))

    def 文档(self, 窗名, 结果=''):
        路 = self.台.家 / 'AI在岗登记' / '派活' / 'web' / '2026-12-23' / f'{窗名}.md'
        路.parent.mkdir(parents=True, exist_ok=True)
        路.write_text(f'发给：{窗名}\n可以动：src/\n\n## 结果\n{结果}', encoding='utf-8')
        return str(路)

    def 命令(self, *参, 格=None, 喂=None):
        """像总控那样跑它家里的 ./派人。"""
        环 = {**os.environ, 'REX_BLOCK': 格 or self.格, 'CLAUDE_PID': str(os.getpid())}
        果 = subprocess.run(['./派人', *参], cwd=self.家, env=环, input=喂, capture_output=True, encoding='utf-8', timeout=120)
        self.assertEqual(果.stderr, '')
        return 果.returncode, 果.stdout.strip()

    def 盯(self):
        """像 Claude Code 那样，总控一收工就在后台跑起那道钩子。"""
        环 = {**os.environ, 'REX_BLOCK': self.格, 'CLAUDE_PID': str(os.getpid())}
        接 = {'stdin': subprocess.DEVNULL, 'stdout': subprocess.PIPE, 'stderr': subprocess.PIPE, 'encoding': 'utf-8'}
        钩 = subprocess.Popen(['./派人', '守门', '盯着'], cwd=self.家, env=环, **接)
        self.addCleanup(lambda: (钩.kill(), 钩.communicate()))
        return 钩

    def 叫醒(self, 钩):
        """等到它带着话回来。"""
        出, 错 = 钩.communicate(timeout=90)
        self.assertEqual((钩.returncode, 出), (2, ''), 错)
        return 错

    def 开两个(self, **选):
        return self.命令('开', '--依据', '把官网首页换成新样子', '--组', '首页', '--目录', str(self.目录),
                       '--组长', f'小禾={self.文档("首页-小禾")}', '--人', f'小满={self.文档("首页-小满")}', **选)

    def 格数(self):
        """Rex 里一共开着几格，总控自己也算。"""
        return len(格们(self.台.看()))


class 走得通(台):
    def test_说一句_开两个_看得到_交了叫醒总控_关得掉(self):
        self.交代好()
        self.assertIn('--依据', self.命令('说明')[1])
        码, 话 = self.开两个()
        self.assertEqual((码, self.格数()), (0, 3), 话)
        self.assertIn('开了 2 个：首页-小禾（组长）、首页-小满', 话)
        self.assertEqual([x['名'] for x in self.现()['件们'][0]['窗']], ['小禾', '小满'], '网页上看得到派了谁')
        self.assertIn('首页-小满：停了 不到 1 分钟，结果还没写', self.命令('看')[1])
        self.assertEqual(self.命令('关', '小满')[0], 1, '没写结果的关不了，退出码也要说没成')
        self.文档('首页-小满', '做完了')
        self.assertRegex(self.叫醒(self.盯()), '【hioffice 叫你，不是出错】\n首页-小满 停了.*结果写好了')
        self.assertEqual(self.命令('关', '小满'), (0, '关了 首页-小满，他的登记会自己清掉。现在还开着 1 个。'))
        self.assertEqual(self.格数(), 2)
        self.台.改克('首页-小禾', 态='busy')
        self.assertIn('不硬关', self.命令('关', '小禾', '--为什么', '用户说不做了')[1])
        self.assertIn('停下来也留着', self.命令('关', '小禾', '--算了')[1])

    def test_两道钩子也从这条命令进(self):
        self.交代好()
        self.assertEqual(self.命令('守门', '盯着', 喂='{"hook_event_name": "Stop"}'), (0, ''), '没派人就不留在后台')
        码, 话 = self.命令('守门', '动手前', 喂=json.dumps({'tool_name': 'Bash', 'tool_input': {'command': 'claude -p x'}}))
        self.assertEqual((码, json.loads(话)['hookSpecificOutput']['permissionDecision']), (0, 'deny'))
        self.assertEqual(self.命令('守门', '动手前', 喂='不是 JSON'), (0, ''))

    def test_问用户_点了开_叫醒总控_拿事号开(self):
        self.交代好()
        码, 话 = self.命令('问', '--组', '样式', '--目录', str(self.目录), '--几个', '1', '--做什么', '改样式', '--为什么', '你没交代过')
        self.assertEqual((码, '事号 事1' in 话), (0, True), 话)
        开 = ('开', '--依据', '问答台:事1', '--组', '样式', '--目录', str(self.目录), '--人', f'小雨={self.文档("样式-小雨")}')
        self.assertEqual(self.命令(*开), (1, '用户还没答，先别开'))
        假问答台工具.答(self.问夹, '事1')
        self.assertIn(f'./派人 开 --依据 问答台:事1 --组 样式 --目录 {self.目录}', self.叫醒(self.盯()))
        self.assertEqual(self.命令(*开)[0], 0)
        self.assertEqual(self.格数(), 2)


class 接着等(台):
    """后台等着的那一条：hioffice 重开、总控换了、总控退了，各该怎样。"""

    def 后台盯(self, 出, 总控进程):
        """和 盯 一样，在测试自己的进程里跑，看得勤一点，不用真等 15 秒。"""
        for 换 in (unittest.mock.patch.dict(os.environ, {'REX_BLOCK': self.格, 'CLAUDE_PID': str(总控进程)}), unittest.mock.patch.object(派人, '隔', .3)):
            换.start()
            self.addCleanup(换.stop)
        线 = threading.Thread(target=lambda: 出.append(派人.盯(self.家)))
        线.start()
        while not (self.家 / '.派人.盯').exists():
            time.sleep(.02)
        return 线

    def test_等着等着hioffice重开了_接着等(self):
        self.交代好()
        self.开两个()
        出 = []
        线 = self.后台盯(出, os.getpid())
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(60)
        time.sleep(.6)
        self.assertTrue(线.is_alive(), 'hioffice 关了，它接着等')
        self.服务 = self.起()
        self.文档('首页-小满', '做完了')
        线.join(60)
        self.assertIn('首页-小满 停了', 出[0])

    def test_没事一声不出_新起的顶替先来的_总控退了就不等(self):
        self.交代好()
        self.开两个()
        睡 = subprocess.Popen(['/bin/sleep', '600'])               # 当它是总控的进程
        self.addCleanup(lambda: (睡.kill(), 睡.wait()))
        出 = []
        先 = self.后台盯(出, 睡.pid)
        牌 = (self.家 / '.派人.盯').read_text(encoding='utf-8')
        后 = self.后台盯(出, 睡.pid)
        先.join(30)
        self.assertEqual((先.is_alive(), 后.is_alive()), (False, True), '只留最新的一条')
        self.assertNotEqual((self.家 / '.派人.盯').read_text(encoding='utf-8'), 牌)
        睡.kill()
        睡.wait()
        后.join(30)
        self.assertEqual(出, ['', ''])

    def test_hioffice一打开就把那份规矩换成最新的_不等总控重开(self):
        """总控一直开在 Rex 里，用户只升级了 hioffice：不在这时候换，它就一直照老规矩办。"""
        self.交代好()
        (self.家 / 'AGENTS.md').write_text('用户改过的', encoding='utf-8')
        (self.家 / 总控的家.规矩名).write_text('上一版的', encoding='utf-8')
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(60)
        self.服务 = self.起()
        self.assertEqual([(self.家 / x).read_text(encoding='utf-8') for x in ('AGENTS.md', 总控的家.规矩名)], ['用户改过的', 总控的家.规矩])
        self.assertEqual(self.格数(), 1, '总控还是原来那一格，没有重开')

    def test_hioffice没开着_说清楚(self):
        self.交代好()
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(60)
        码, 话 = self.开两个()
        self.assertEqual((码, 话), (1, 'hioffice 没开着，这条命令用不了。请用户打开 hioffice'))


class 冒充的不收(台):
    def 钥(self):
        return json.loads((self.家 / '.派人.json').read_text(encoding='utf-8'))

    def 来(self, 做='see', 格=None, 去掉=(), 身=None, **改):
        料 = {'格': self.格 if 格 is None else 格} if 身 is None else 身
        return self.发(f'/api/crew/{做}', 料, 去掉=('Origin', 'X-Hioffice-Key', *去掉), **{'X_Hioffice_Crew': self.钥()['口令'], **改})

    def test_网页来的_不管带什么都不收(self):
        self.交代好()
        self.assertEqual(self.来()[0], 200)
        口 = self.服务.端口
        for 头 in ({'Origin': f'http://127.0.0.1:{口}'}, {'Origin': 'https://evil.example'}, {'Origin': 'null'}, {'Referer': f'http://127.0.0.1:{口}/'},
                  {'Sec_Fetch_Site': 'same-origin'}, {'Sec_Fetch_Mode': 'no-cors'}):
            for 做 in 五条:
                得 = self.发(f'/api/crew/{做}', {'格': self.格}, 去掉=() if 'Origin' in 头 else ('Origin',), X_Hioffice_Crew=self.钥()['口令'], **头)
                self.assertEqual(得[0], 403, (头, 做))
                self.assertFalse([k for k in self.头 if k.lower().startswith('access-control')])
        self.assertEqual(self.来(Host='evil.example')[0], 403)
        self.assertEqual(self.格数(), 1)

    def test_口令没带_不对_是网页那个_是上一回的_都不收(self):
        self.交代好()
        旧 = self.钥()['口令']
        for 口令 in ('', 'x' * 43, self.服务.口令, 旧[:-1], '\xe9' * 43):
            self.assertEqual(self.来(X_Hioffice_Crew=口令)[0], 401, 口令)
        self.assertEqual(self.来(去掉=('X-Hioffice-Crew',))[0], 401)
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(60)
        self.服务 = self.起()
        self.assertNotEqual(self.钥()['口令'], 旧)
        self.assertEqual((self.来(X_Hioffice_Crew=旧)[0], self.来()[0]), (401, 200))

    def test_派出去的人不能再派人_说不出在哪一格的也不行(self):
        self.交代好()
        self.开两个()
        他 = self.台.克格('首页-小满')
        for 参 in (('看',), ('关', '小禾', '--为什么', 'x')):
            self.assertEqual(self.命令(*参, 格=他), (1, '这条命令只有总控能用。你要人手，跟派你活的说'))
        for 格 in ('', 'block:没有', 5, ['x']):
            self.assertEqual(self.来(格=格)[0], 403, 格)
        self.assertEqual(self.格数(), 3)

    def test_坏的内容不收(self):
        self.交代好()
        for 坏 in (b'', b'{', b'[]', b'"x"', b'\xff\xfe'):
            self.assertEqual(self.来(身=坏)[0], 400, 坏)
        self.assertEqual(self.来(Content_Type='text/plain')[0], 415)
        self.assertEqual(self.来(身={'格': self.格, '依据': '字' * 70000})[0], 413)
        self.assertEqual((self.来('nope')[0], self.取('/api/crew/see')[0]), (404, 404))

    def test_口令只有用户自己读得到_不进网页_不进日志(self):
        self.交代好()
        self.assertEqual([stat.S_IMODE((self.家 / x).stat().st_mode) for x in ('.派人.json', '派人')], [0o600, 0o700])
        口令 = self.钥()['口令']
        self.来(X_Hioffice_Crew='wrong-key-wrong-key')
        self.assertNotIn(口令.encode(), self.取(test_总控服务.首页)[2])
        self.服务.进程.send_signal(signal.SIGTERM)
        self.服务.进程.wait(60)
        话 = self.服务.进程.stderr.read().decode() + (self.台.家 / '资料' / '服务.log').read_text(encoding='utf-8')
        self.assertNotIn(口令, 话)
        self.assertNotIn('wrong-key', 话)


class 只看模式(台):
    多 = ('--只看',)

    def test_派不了人_也不往别人的资料夹里写(self):
        self.assertFalse((self.家 / '.派人.json').exists() or (self.家 / '派人').exists())
        for 做 in 五条:
            self.assertEqual(self.发(f'/api/crew/{做}', {'格': 'x'}, 去掉=('Origin',), X_Hioffice_Crew='x')[0], 401)


class 样例模式(test_总控服务.台):
    参数 = ()

    def 起(self, *多):
        return super().起('--样例', str(test_总控服务.样例))

    def test_没有真的总控_这几条都没有(self):
        for 做 in 五条:
            self.assertEqual(self.发(f'/api/crew/{做}', {'格': 'x'}, 去掉=('Origin',), X_Hioffice_Crew='x')[0], 404)
        self.assertEqual(self.台.流水(), [])


if __name__ == '__main__':
    unittest.main()
