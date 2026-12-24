"""总控怎么开、怎么认、在做什么、由谁当、怎么带过去看。每一种情形照工单 29 的实测编。"""
import json
import subprocess
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 总控连线  # noqa: E402
from 假总控工具 import 格们, 状态  # noqa: E402
import 总控的家  # noqa: E402
from 总控测试台 import 台  # noqa: E402
from 总控连线 import 不成  # noqa: E402


class 开起来(台):
    def test_头一回开_编号由我们定_家里放一份守则(self):
        self.assertEqual((self.态(), self.现()['等什么'], self.现()['件们'], self.现()['可看']), ('没开', '', [], False))
        self.开好()
        记着 = json.loads((self.夹 / '总控.json').read_text(encoding='utf-8'))
        self.assertEqual(self.开的命令(), [['--session-id', 记着['编号'], '--model', 'opus', '--name', 'hioffice-总控']])
        self.assertEqual((self.台.克()['cwd'], self.台.看()['会话'][0]['名']), (str(self.夹 / '总控'), 'hioffice-总控'))
        self.assertIn('总控', (self.夹 / '总控' / 'AGENTS.md').read_text(encoding='utf-8'))

    def test_开着时再叫_不多开(self):
        self.开好()
        self.总.叫它来()
        self.assertEqual(len(self.开的命令()), 1)

    def test_两下一起叫_只开一个(self):
        线 = [threading.Thread(target=self.总.叫它来) for _ in range(3)]
        for x in 线:
            x.start()
        for x in 线:
            x.join()
        self.assertEqual(len(self.开的命令()), 1)

    def test_关了再叫_接着原来那段_说过的都在(self):
        self.开好()
        self.说完('在吗', '在。')
        编号 = self.台.克()['编号']
        self.台.关掉()
        self.assertEqual((self.态(), self.短()), ('没开', [('在吗', '做完', '在。')]))
        self.开好()
        self.assertEqual(self.开的命令()[-1], ['--resume', 编号, '--model', 'opus', '--name', 'hioffice-总控'])
        self.assertEqual(self.短(), [('在吗', '做完', '在。')])

    def test_一句没说就关了_没有记录可接_从头开(self):
        self.开好()
        旧 = self.台.克()['编号']
        self.台.关掉()
        self.开好()
        self.assertEqual(self.开的命令()[-1][0], '--session-id')
        self.assertNotEqual(self.台.克()['编号'], 旧)

    def test_守则用户改过_不冲掉_hioffice那份每回换成最新的(self):
        家 = self.夹 / '总控'
        家.mkdir(parents=True)
        for 名, 字 in (('AGENTS.md', '我改过的'), (总控的家.规矩名, '老的、改坏了的')):
            (家 / 名).write_text(字, encoding='utf-8')
        self.开好()
        self.assertEqual([(家 / 名).read_text(encoding='utf-8') for 名 in ('AGENTS.md', 总控的家.规矩名)], ['我改过的', 总控的家.规矩])

    def test_刚开的几秒算正在开(self):
        self.台.规矩(开要几秒=600)
        self.总.叫它来()
        self.assertEqual(self.态(), '正在开')
        with self.assertRaises(不成) as 错:
            self.总.说('在吗')
        self.assertIn('正在开', 错.exception.话)
        self.台.规矩(开要几秒=0)
        self.assertEqual(self.态(), '闲')

    def test_停在信不信任_等你点_程序不按(self):
        self.台.规矩(要信任=True)
        self.总.叫它来()
        self.assertEqual(self.态(), '正在开')
        self.总.开要 = 0
        self.assertEqual(self.态(), '等准')
        # 头一项是「No, exit」，得说清选哪个；窄窗口里折成两行，这一项不从中间断开
        self.assertRegex(self.现()['等什么'], '信不信任.*选「Yes,\u00a0I\u00a0trust\u00a0this\u00a0folder」')
        with self.assertRaises(不成):
            self.总.说('在吗')
        self.assertEqual([参[0] for 参 in self.台.动过手()], ['new'])
        self.台.规矩(要信任=False)
        self.assertEqual(self.态(), '闲')

    def test_接旧的那段时停在一问_说的不是信不信任(self):
        self.开好()
        self.说完('在吗')
        self.台.关掉()
        self.台.规矩(要信任=True)
        self.总.叫它来()
        self.总.开要 = 0
        self.assertEqual(self.态(), '等准')
        self.assertIn('摘要', self.现()['等什么'])

    def test_一开就退了_说清楚_再叫时收掉那格死的(self):
        self.台.规矩(一开就退=True)
        self.总.叫它来()
        self.assertEqual(self.态(), '没开')
        self.assertIn('一开就退', self.现()['等什么'])
        self.assertTrue(self.现()['可看'], '它退了，那一格还留着最后说的话')
        self.台.规矩(一开就退=False)
        self.开好()
        self.assertTrue(self.现()['可看'])
        会话 = self.台.看()['会话']
        self.assertEqual((len(会话), len(会话[0]['窗'])), (1, 1), '还在原来那个会话里，死的那格收掉了')

    def test_原来那段接不上_再叫就换一段新的_不会永远开不了(self):
        """用户在 Rex 里 /resume 到别的项目的对话以后，在它自己家里就接不上那一段了。"""
        self.开好()
        self.说完('在吗')
        旧 = self.台.克()['编号']
        self.台.关掉()
        self.台.规矩(接不上=True)
        self.assertEqual(self.总.叫它来(), {})
        self.assertIn('一开就退', self.现()['等什么'])
        self.assertIn('新的', self.总.叫它来()['话'])
        self.assertEqual((self.态(), self.开的命令()[-1][0]), ('闲', '--session-id'))
        self.assertNotEqual(self.台.克()['编号'], 旧)

    def test_缺哪个说哪个(self):
        for 名, 叫 in (('claude', 'Claude Code'), ('rex', 'Rex')):
            (self.台.夹 / 名).rename(self.台.夹 / f'{名}.收起')
            总 = self.新()
            现 = 总.现在(0)
            self.assertEqual(现['态'], '没开')
            self.assertIn(叫, 现['等什么'])
            with self.assertRaises(不成) as 错:
                总.叫它来()
            self.assertIn(str(self.台.夹 / 名), 错.exception.话)
            (self.台.夹 / f'{名}.收起').rename(self.台.夹 / 名)
        self.assertEqual(self.台.动过手(), [])

    def test_Rex没开着_自己不去开_用户叫才开(self):
        self.台.改状态(Rex开着=False)
        self.assertEqual((self.态(), self.现()['等什么']), ('没开', 'Rex 没开着'))
        with self.总.有人看():
            self.等到(lambda: len(self.台.流水('rex')) > 3)
            self.assertFalse(self.台.看()['Rex开着'])
            self.台.改状态(Rex开着=True)
            self.等到(lambda: self.推的[-1]['态'] == '闲')          # 用户后来自己开了 Rex，这时再把总控叫来
        self.台.关掉()
        self.台.改状态(Rex开着=False)
        self.开好()

    def test_服务重开_接上原来那个_不另开(self):
        self.开好()
        self.总.停()
        self.总 = self.新()
        self.assertEqual(self.态(), '闲')
        self.说完('还在吗')
        self.assertEqual(len(self.开的命令()), 1)

    def test_记着的丢了_照名字找回来(self):
        self.开好()
        self.说完('在吗')
        self.总.停()
        (self.夹 / '总控.json').write_text('{坏了', encoding='utf-8')
        self.总 = self.新()
        self.assertEqual((self.态(), self.短()), ('闲', [('在吗', '做完', '好')]))
        self.总.叫它来()
        self.assertEqual(len(self.开的命令()), 1)

    def test_同名的会话里跑着别处的_不认(self):
        self.开好()
        self.台.改克(cwd='/别的/项目')
        (self.夹 / '总控.json').unlink()
        self.assertEqual(self.新().现在(0)['态'], '没开')

    def test_只看模式接得上_但不往资料夹里写(self):
        self.开好()
        (self.夹 / '总控.json').unlink()
        self.assertEqual(self.新(只看=True).现在(0)['态'], '闲')
        self.assertFalse((self.夹 / '总控.json').exists())

    def test_资料写坏了_从头记_不卡住(self):
        self.夹.mkdir()
        (self.夹 / '总控.json').write_text('{"编号": 5, "格": ["x"], "开的时候": "昨天", "由谁": "Opus", "多的": 1}', encoding='utf-8')
        self.总 = self.新()
        self.assertEqual((self.态(), self.现()['由谁']['模型']), ('没开', 'Opus'))
        self.开好()

    def test_同一段话在别的窗口开着_不再开一份(self):
        self.开好()
        self.说完('在吗')
        编号 = self.台.克()['编号']
        self.台.关掉()
        self.台.改状态(别人=[{'pid': 999999, 'cwd': '/x', 'sessionId': 编号, 'status': 'idle'}])
        with self.assertRaises(不成) as 错:
            self.总.叫它来()
        self.assertEqual(错.exception.码, 409)
        self.assertEqual(len(self.开的命令()), 1)

    def test_头一个来看的网页把它叫来_只叫一回_只看模式不叫(self):
        看的 = self.新(只看=True)
        with 看的.有人看():
            self.等到(lambda: self.推的)
            time.sleep(.3)
        self.assertEqual(self.台.动过手(), [])
        with self.总.有人看():
            self.等到(lambda: self.推的 and self.推的[-1]['态'] == '闲')
        self.台.关掉()
        with self.总.有人看():
            self.等到(lambda: self.推的[-1]['态'] == '没开')
            time.sleep(.5)
        self.assertEqual(len(self.开的命令()), 1, '用户自己关掉的，不替他再开')


class 在做什么(台):
    def test_忙闲等准照它报的(self):
        self.开好()
        for 态, 等, 该, 话 in (('busy', '', '忙', ''), ('waiting', 'permission prompt', '等准', '准不准'), ('waiting', '没见过的', '等准', '等你'),
                             ('没见过的', '', '等准', '认不出'), ('idle', '', '闲', '')):
            self.台.改克(态=态, 等=等)
            现 = self.现()
            self.assertEqual(现['态'], 该)
            self.assertIn(话, 现['等什么'])

    def test_别的窗口在忙_和它没关系(self):
        self.台.改状态(别人=[{'pid': 999999, 'cwd': str(self.夹 / '总控'), 'sessionId': 'x', 'status': 'busy'}])
        self.开好()
        self.assertEqual(self.态(), '闲')

    def test_用户在Rex里清空了对话_换到新的记录(self):
        self.开好()
        self.说完('旧的')
        新号 = '11111111-2222-3333-4444-555555555555'
        self.台.改克(编号=新号)
        self.assertEqual((self.态(), self.短()), ('闲', []))
        self.说完('新的')
        self.台.关掉()
        self.开好()
        self.assertEqual(self.开的命令()[-1][:2], ['--resume', 新号])

    def test_送话以前当场问它在做什么_不用手上那份旧名单(self):
        """它弹出一问、那份状态文件还没来得及动的这一眨眼：照手上的旧名单送，回车就成了替用户点。"""
        self.台.规矩(有动静=True)
        self.开好()
        self.台.规矩(有动静=False)
        self.台.改克(态='waiting', 等='permission prompt')
        with self.assertRaises(不成):
            self.总.说('在吗')
        self.assertEqual(self.打过的(), [])

    def test_一时问不出来_不当成关了_也不送话(self):
        self.开好()
        self.台.规矩(claude答不上=True)
        self.assertEqual(self.态(), '闲')
        with self.assertRaises(不成):
            self.总.说('在吗')
        self.assertEqual(self.打过的(), [])

    def test_只是一回没答上来_再问一回_照样送(self):
        self.开好()
        self.台.规矩(claude答不上=1)
        self.总.说('在吗')
        self.等到(lambda: self.短() == [('在吗', '在做', '')])

    def test_正在看一眼时又来一个网页_不用陪着等(self):
        看 = self.总.有人看()
        with self.总.锁:
            线 = threading.Thread(target=看.__enter__)
            线.start()
            线.join(20)
            self.assertFalse(线.is_alive())
        看.__exit__(None, None, None)

    def test_它退了_那一格只剩命令行_是没开(self):
        self.开好()
        with unittest.mock.patch.object(self.总.claude, '名单', return_value=[]):
            self.assertEqual(self.态(), '闲', '进程还在，只是名单里一时没有它')
            with 状态(self.台.夹) as 样:
                格们(样)[-1][2]['前头'] = 'zsh'
            self.总.开要 = 0
            self.assertEqual(self.态(), '没开')

    def test_没人看就不问_有人看也不连着问(self):
        self.开好()
        self.总.闲时, self.总.每回 = .4, .05
        前 = self.问了几回()
        time.sleep(.5)
        self.assertEqual(self.问了几回(), 前)
        self.assertGreater(self.隔多久问(), .2, '闲着时隔一会儿才问一次')
        self.assertEqual(self.空的, [None], '走的时候擦掉，下一个来看的不会先看到旧的')
        time.sleep(1)
        前 = self.问了几回()
        time.sleep(1)
        self.assertEqual(self.问了几回(), 前, '网页关了就不问了')

    def 问了几回(self):
        return len(self.台.流水('claude'))

    def 隔多久问(self):
        """有网页看着，连问三回，挨得最近的两回隔多久。"""
        前 = self.问了几回()
        with self.总.有人看():
            self.等到(lambda: self.问了几回() >= 前 + 3)
        时 = [x[2] for x in self.台.流水('claude')[前:]]
        return min(后 - 先 for 先, 后 in zip(时, 时[1:]))

    def test_停在等你点_头一会儿盯紧_久了松一点(self):
        self.开好()
        self.台.改克(态='waiting', 等='permission prompt')
        self.assertEqual(self.态(), '等准')
        self.总.闲时, self.总.每回 = 3, .05
        self.assertLess(self.隔多久问(), 1)
        self.总.盯紧 = 0
        self.assertGreater(self.隔多久问(), .9)

    def test_有人看着_一有新话就推_没变不推(self):
        self.开好()
        with self.总.有人看():
            self.说完('在吗', '在。')
            self.等到(lambda: self.推的 and self.推的[-1]['件们'] and self.推的[-1]['件们'][-1]['答'] == '在。')


class 由谁当(台):
    def test_换模型_下次开时生效_照样接着原来那段(self):
        现 = self.现()
        self.assertEqual(现['由谁'], {'工具': 'Claude Code', '模型': 'Opus', '下次': False})
        self.assertEqual([x['工具'] for x in 现['能选'] if not x['说']], ['Claude Code'])
        self.开好()
        self.说完('在吗')
        self.assertIn('下次', self.总.换('Claude Code', 'Sonnet')['话'])
        self.assertEqual(self.现()['由谁'], {'工具': 'Claude Code', '模型': 'Sonnet', '下次': True})
        self.assertEqual((self.总.换('Claude Code', 'Opus')['话'], self.现()['由谁']['下次']), ('还是由 Opus 当', False))
        self.总.换('Claude Code', 'Sonnet')
        self.台.关掉()
        self.开好()
        self.assertEqual(self.开的命令()[-1][0::2], ['--resume', '--model', '--name'])
        self.assertEqual(self.开的命令()[-1][3], 'sonnet')
        self.assertEqual(self.现()['由谁']['下次'], False)
        self.assertEqual(self.新().现在(0)['由谁']['模型'], 'Sonnet', '记在资料夹里，重开还在')

    def test_还没接的如实说_没有的不收(self):
        with self.assertRaises(不成) as 错:
            self.总.换('Codex', 'GPT Terra')
        self.assertIn('还没接', 错.exception.话)
        for 坏 in (('Claude Code', 'opus; rm'), ('Claude Code', None), ('没这个', 'Opus'), (None, None), (['x'], {})):
            with self.assertRaises(不成) as 错:
                self.总.换(*坏)
            self.assertEqual(错.exception.码, 400)
        self.assertEqual(self.现()['由谁']['模型'], 'Opus')


@unittest.skipUnless(Path('/usr/bin/osascript').exists(), '系统脚本只有 Mac 上有')
class 系统脚本真跑(unittest.TestCase):
    def test_系统脚本真跑一遍_编号对得上按编号_对不上按名字_翻完看停在哪(self):
        """只在脚本引擎里跑，Rex 换成假的，不给任何应用发东西。跟不跟：假 Rex 听不听话；看不看得出：问它停在哪答不答。"""
        换成假的 = """let 到, 现 = {id: 'mac/session:AAA', name: '别处'};
            const 有 = {'mac/session:AAA': '别处', 'mac/session:BBB': 'hioffice-总控'};
            run = ([会话, 跟不跟, 看不看得出]) => {
              const 说 = 翻({
                sessions: {id: () => Object.keys(有), byId: (x) => ({编号: x})},
                show: (x) => { 到 = x.编号 ? '编号 ' + x.编号 : '名字 ' + x;
                  if (跟不跟 === '跟') 现 = x.编号 ? {id: x.编号, name: 有[x.编号]} : {id: 'mac/session:BBB', name: x}; },
                get currentSession() { if (看不看得出 === '不') throw Error('没有'); return {id: () => 现.id, name: () => 现.name}; },
              }, 会话, 'hioffice-总控');
              return 到 + '｜' + 说;
            };"""
        for 参, 该 in ((('bbb', '跟', '看'), '编号 mac/session:BBB｜'), (('没有的', '跟', '看'), '名字 hioffice-总控｜'), (('bbb', '不跟', '不'), '编号 mac/session:BBB｜'),
                     (('bbb', '不跟', '看'), '编号 mac/session:BBB｜要去 mac/session:BBB，停在 mac/session:AAA'),
                     (('没有的', '不跟', '看'), '名字 hioffice-总控｜要去 hioffice-总控，停在 别处')):
            果 = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', 总控连线.翻到, '-e', 换成假的, *参], capture_output=True, encoding='utf-8', timeout=60)
            self.assertEqual((果.stdout.strip(), 果.stderr), (该, ''), 参)

    def test_系统脚本走真的那条路_到得了找应用那一步(self):
        """系统叫 run 时自己会多塞一个参数，真点一回「去看」才发现它把应用顶掉了。指着一个不可能有的进程号跑：该说找不到应用，不该是脚本自己写错。"""
        with unittest.mock.patch.dict('os.environ', HIOFFICE_OSASCRIPT='/usr/bin/osascript'), unittest.mock.patch.object(总控连线, '记') as 记:
            脚本 = 总控连线.连系统脚本()
            for 做 in (lambda: 脚本.翻到(999999, 'session:aaa', 'hioffice-总控'),
                      lambda: 脚本.走(999999, 'session:aaa', 'hioffice-总控', 'client.tab.next', 2)):
                self.assertEqual(做(), '没切成')
                self.assertIn('Error', 记.call_args[0][0])
                self.assertNotRegex(记.call_args[0][0], 'TypeError|ReferenceError|SyntaxError')

    def test_走几步以前看还在不在那个会话里_不在就一步不走_问不出照走(self):
        """同样只在脚本引擎里跑。起：走之前窗口停在哪个会话；中途：走了一步以后用户点到别处去。"""
        换成假的 = """run = ([起, 中途, 几]) => {
              let 现 = 起, 走了 = 0;
              const 说 = 走({
                sessions: {id: () => ['mac/session:AAA', 'mac/session:BBB']},
                get currentSession() { if (现 === '问不出') throw Error('没有'); return {id: () => 现, name: () => '别处'}; },
                perform: () => { 走了++; if (中途) 现 = 中途; },
              }, 'bbb', 'hioffice-总控', 'client.tab.next', Number(几));
              return 走了 + '｜' + 说;
            };"""
        甲, 乙 = 'mac/session:AAA', 'mac/session:BBB'
        for 参, 该 in (((乙, '', '3'), '3｜'), ((甲, '', '3'), f'0｜要在 bbb 里走，停在 {甲}'), ((乙, 甲, '3'), f'1｜要在 bbb 里走，停在 {甲}'),
                     (('问不出', '', '2'), '2｜')):
            果 = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', 总控连线.走几步, '-e', 换成假的, *参], capture_output=True, encoding='utf-8', timeout=60)
            self.assertEqual((果.stdout.strip(), 果.stderr), (该, ''), 参)


class 去看(台):
    def 看的(self):
        return [参 for _, 参, _ in self.台.流水('rex') if 参[0] == 'focus' or 'session.select' in 参]

    def test_切到它那一格(self):
        self.开好()
        self.assertEqual(self.总.去看(), {})
        会 = self.台.看()['会话'][0]
        self.assertEqual(self.看的(), [['-C', 'client:app', 'do', 'session.select', f'session_id={会["id"]}', f'window_id={会["窗"][0]["id"]}'],
                                     ['focus', '-s', 会['id'], 会['窗'][0]['格'][0]['id']]])

    def test_Rex的遥控关着_改走系统脚本_到了就不用说什么(self):
        self.开好()
        self.台.规矩(不让切=True)
        self.assertEqual(self.总.去看(), {})
        会 = self.台.看()['会话'][0]
        self.assertEqual(self.看的()[-1], ['focus', '-s', 会['id'], 会['窗'][0]['格'][0]['id']])
        self.assertEqual(self.台.看()['翻到过'], [['999999', 会['id'].split(':')[1], 'hioffice-总控']], '本来就停在它那个标签上，不用再翻')

    def test_系统不许_命令出错_没报错可没翻到_都把Rex拿到前面_写清自己点哪里(self):
        self.开好()
        self.台.规矩(不让切=True)
        for 号, 有 in (('-1743', '自动化'), ('-1708', '没翻到'), ('要去 A，停在 B', '没翻到')):
            self.台.规矩(脚本=号)
            self.拿过.clear()
            话 = self.总.去看()['话']
            self.assertIn('在 Rex 里点「hioffice-总控」', 话)
            self.assertIn(有, 话)
            self.assertEqual(self.拿过, [999999])

    def test_开着几份Rex_只动最近连上的那份_一份没开就说没开(self):
        self.开好()
        一份 = lambda 号, 时, 样='app', 路='unix': {'client_id': f'client:{号}', 'info': {'kind': 样}, 'connected_at': f'2026-12-{时}T03:36:12-08:00',
                                            'connection_state': 'connected', 'principal': {'transport': 路, 'pid': 号}}
        self.台.规矩(不让切=True, 脚本='-1743')
        self.台.改状态(客户端=[一份(1, '01'), 一份(2, '20'), 一份(3, '22', 样='cli'), 一份(4, '23', 路='tcp')])
        self.总.去看()
        self.assertEqual(self.拿过, [2])
        self.台.改状态(客户端=[一份(3, '22', 样='cli')])
        self.assertIn('打开 Rex，点「hioffice-总控」', self.总.去看()['话'])
        self.assertEqual(self.拿过, [2])

    def 弹着窗(self, 做):
        """系统弹着「许不许」的时候：叫系统脚本的那一下换成 做()，别的照旧。"""
        def 跑(它, *参, 秒=20):
            if 它.程序.name == 'osascript':
                做()
            return self.台.直接跑(它.程序.name, 参)
        return unittest.mock.patch.object(总控连线.命令行, '跑', 跑)

    def test_系统正问着许不许_又点一下_不再叠一个窗(self):
        self.开好()
        self.台.规矩(不让切=True)
        问着了, 点了, 头一下 = threading.Event(), threading.Event(), []
        with self.弹着窗(lambda: (问着了.set(), 点了.wait(60))), unittest.mock.patch.object(总控连线.连Rex, '等前一下', .1):
            线 = threading.Thread(target=lambda: 头一下.append(self.总.去看()))
            线.start()
            self.assertTrue(问着了.wait(60))
            话 = self.总.去看()['话']
            self.assertIn('点「允许」', 话)
            self.assertIn('也可能只是上一下还没翻完', 话)
            点了.set()
            线.join(60)
        self.assertEqual((头一下, len(self.台.看()['翻到过']), self.拿过), ([{}], 1, []))

    def test_弹着的窗没人理_不一直等_之后还能再点(self):
        def 没人理():
            raise 总控连线.没回音('系统脚本 60 秒没有回音')
        self.开好()
        self.台.规矩(不让切=True)
        with self.弹着窗(没人理):
            self.assertIn('点「允许」', self.总.去看()['话'])
        self.assertEqual(self.拿过, [], '窗还弹着，不把 Rex 盖上去')
        self.assertEqual(self.总.去看(), {})

    def test_一开就退的那格也能去看_没有的说没开(self):
        with self.assertRaises(不成):
            self.总.去看()
        self.台.规矩(一开就退=True)
        self.总.叫它来()
        self.assertEqual(self.总.去看(), {})


if __name__ == '__main__':
    unittest.main()
