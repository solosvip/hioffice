"""把话送给总控：三步先后、什么时候不送、排着、没送到、没做完就被关了。每一种情形照工单 29 的实测编。"""
import json
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
from 假总控工具 import 人说  # noqa: E402
from 总控测试台 import 台  # noqa: E402
from 总控连线 import 不成  # noqa: E402


class 送话(台):
    def setUp(self):
        super().setUp()
        self.开好()
        self.格 = self.台.看()['会话'][0]['窗'][0]['格'][0]['id']

    def 手(self):
        return self.台.动过手()[1:]                       # 第一条是开它

    def test_先收起框里的半句_再打字_再回车_每条都写明哪一格(self):
        self.台.改克(框='我打了一半的')
        self.总.说('谁在等我？')
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.assertEqual(self.手(), [['send-key', '-b', self.格, 'ctrl+s'], ['send', '-b', self.格, '--', '谁在等我？ '], ['send-key', '-b', self.格, 'enter']])

    def test_用户自己收着半句_框是空的_不粘在一起_送完那半句回到框里(self):
        """2026-12-23 真机试出来的：空框里按 ctrl+s 是把收着的放回来，接着打的字就粘在它后面发出去了。框里那句灰的提示不是用户打的字。"""
        self.台.改克(收起='我收着的半句')
        self.总.说('谁在等我？')
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.assertEqual([参[-1] for 参 in self.手()], ['谁在等我？ ', 'enter'])
        self.assertEqual((self.台.克()['框'], self.台.克()['收起']), ('我收着的半句', ''))

    def test_框里有半句_另外还收着一句_不送_两句都还在(self):
        """它只收得下一句：再按 ctrl+s，用户原来收着的那句就没了。"""
        self.台.改克(框='后打的\n两行', 收起='先收着的')
        self.总.说('谁在等我？')
        self.等到(lambda: [x[1] for x in self.短()] == ['没送到'])
        self.assertIn('另外还收着一句', self.短()[0][2])
        self.assertEqual((self.手(), self.台.克()['框'], self.台.克()['收起']), ([], '后打的\n两行', '先收着的'))

    def test_框停在命令模式_先退出来_这句不当成命令跑(self):
        self.台.改克(头='!')
        self.总.说('谁在等我？')
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.台.改克(头='!', 框='ls 打了一半')                  # 命令打了一半的，照样先收起来
        self.台.答完('好')
        self.总.说('今天做成了什么？')
        self.等到(lambda: self.短()[-1] == ('今天做成了什么？', '在做', ''))

    def test_认不出框里有没有字_就当有(self):
        """Claude Code 换了样子，照原来的办法送，不因为看不懂就送不了。"""
        for 屏 in ('$ 一个空的命令行', '─' * 60 + '\n怪样子的框\n' + '─' * 60):
            self.台.规矩(屏上=屏)
            前 = len(self.手())
            self.总.说('谁在等我？')
            self.等到(lambda: len(self.手()) == 前 + 3)
            self.assertEqual(self.手()[前][-1], 'ctrl+s')
            self.台.答完('好')

    def test_用户打了一半的话_不粘在一起_送完还在框里(self):
        self.台.改克(框='我打了一半的')
        self.总.说('谁在等我？')
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.assertEqual(self.台.克()['框'], '我打了一半的')

    def test_等准_没开_一律不送_说为什么(self):
        self.台.改克(态='waiting', 等='permission prompt')
        with self.assertRaises(不成) as 错:
            self.总.说('1')
        self.assertEqual(错.exception.码, 409)
        self.assertIn('Rex', 错.exception.话)
        self.台.关掉()
        with self.assertRaises(不成) as 错:
            self.总.说('在吗')
        self.assertIn('没开', 错.exception.话)
        self.assertEqual((self.手(), self.现()['件们']), ([], []))

    def test_会被当成命令和选项的开头_加原话_画面上不带(self):
        for 话 in ('/clear', '  /clear', '!ls', '#记一下', '1', '3 个人', '?', '&后台'):
            self.总.说(话)
            self.等到(lambda: self.短() and self.短()[-1][0] == 话.strip() and self.短()[-1][1] == '在做')
            self.assertEqual(self.打过的()[-1], '（原话）' + 话.strip())
        for 话 in ('看一下\n/clear 是什么', '@CLAUDE.md 写了什么', '- 第一条\n- 第二条', '--help 是什么意思'):
            self.总.说(话)
            self.等到(lambda: self.短()[-1][:2] == (话, '在做'))
            self.assertEqual(self.打过的()[-1], 话)

    def test_结尾是一个艾特或斜杠开头的词_照样发得出去_不会变成在单子里选中(self):
        for 话 in ('看一下 @README.md', '两边都试试 /clear', '发到 #hioffice'):
            self.总.说(话)
            self.等到(lambda: self.短()[-1][:2] == (话, '在做'))
            self.台.答完('好')

    def test_网页给的号_从排着到做完都不换(self):
        self.台.改克(态='busy')
        self.总.说('谁在等我？', '页-1a2b3c4d')
        号们 = lambda: [(x['号'], x['态']) for x in self.现()['件们']]
        self.等到(lambda: 号们() == [('页-1a2b3c4d', '排着')] and not len(self.总.手上))         # 已经在它自己的队里了
        self.台.改克(态='idle')
        self.台.它答(人说('谁在等我？'))
        self.等到(lambda: 号们() == [('页-1a2b3c4d', '在做')])
        self.台.答完('没人等你')
        self.assertEqual(号们(), [('页-1a2b3c4d', '做完')])

    def test_同一个号又来一遍_只算一次(self):
        self.总.说('谁在等我？', '页-1a2b3c4d')
        self.assertEqual(self.总.说('谁在等我？', '页-1a2b3c4d'), {})
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.总.说('谁在等我？', '页-1a2b3c4d')
        self.assertEqual((len(self.短()), len(self.打过的())), (1, 1))

    def test_号写得不像样的_不收(self):
        for 号 in ('短', '有 空格的号', 'x' * 65, '<img src=x>', 7):
            with self.assertRaises(不成) as 错:
                self.总.说('在吗', 号)
            self.assertEqual(错.exception.码, 400, 号)

    def test_再说一遍_顶掉没送到的那条_不留两条一样的(self):
        self.总.送到要 = .2
        self.台.规矩(吞字=True)
        self.总.说('谁在等我？', '页-1a2b3c4d')
        self.等到(lambda: [x['态'] for x in self.现()['件们']] == ['没送到'])
        self.台.规矩(吞字=False)
        self.总.送到要 = 30
        self.总.说('谁在等我？', '页-5e6f7a8b', 替='页-1a2b3c4d')
        self.等到(lambda: [(x['号'], x['态']) for x in self.现()['件们']] == [('页-5e6f7a8b', '在做')])

    def test_打字那一会儿它弹出一问_不按回车_不然就成了替你点(self):
        self.台.规矩(打字就弹=True)
        self.总.说('在吗')
        self.等到(lambda: self.短()[0][1] == '没送到')
        self.assertEqual([参[0] for 参 in self.手()], ['send'])
        self.assertIn('没按回车', self.短()[0][2])

    def test_反斜杠结尾_照样发出去(self):
        self.总.说('路径是 C:\\')
        self.等到(lambda: self.短() == [('路径是 C:\\', '在做', '')])

    def test_它在忙_自己排着_轮到了接着做(self):
        self.总.说('第一句')
        self.等到(lambda: self.短() == [('第一句', '在做', '')])
        self.台.改克(态='busy')
        self.总.说('第二句')
        # 手上空了：读到它的记录里有这句，才算在它那里排着了、不归我们管。它打完字到记录读进来隔着一下，所以一起等
        self.等到(lambda: self.短() == [('第一句', '在做', ''), ('第二句', '排着', '')] and len(self.手()) == 4 and not len(self.总.手上))

    def test_前一句没送完_后一句在我们这儿排着(self):
        self.台.规矩(吞字=True)
        self.总.说('第一句')
        self.总.说('第二句')
        self.等到(lambda: len(self.手()) == 2)
        self.assertEqual([x[:2] for x in self.短()], [('第一句', '排着'), ('第二句', '排着')])
        self.assertEqual(self.打过的(), ['第一句'])
        self.总.送到要 = 0
        self.等到(lambda: self.打过的() == ['第一句', '第二句'])

    def test_没送到_说清楚_不自己重送(self):
        self.台.规矩(吞字=True)
        self.总.送到要 = .3
        self.总.说('在吗')
        self.等到(lambda: self.短()[0][1] == '没送到')
        self.assertIn('Rex', self.短()[0][2])
        time.sleep(.3)
        self.assertEqual(self.打过的(), ['在吗'])

    def test_报了没送到_后来还是到了_不留两句(self):
        self.台.规矩(吞字=True)
        self.总.送到要 = 0
        self.总.说('在吗')
        self.等到(lambda: self.短()[0][1] == '没送到')
        self.台.它答(人说('在吗'))
        self.台.答完('在。')
        self.assertEqual(self.短(), [('在吗', '做完', '在。')])

    def test_轮到时它停在要你点的地方_不送(self):
        self.台.规矩(吞字=True)
        self.总.说('第一句')
        self.总.说('第二句')
        self.等到(lambda: len(self.手()) == 2)
        self.台.改克(态='waiting', 等='permission prompt')
        self.总.送到要 = 0
        self.等到(lambda: self.短()[-1][1] == '没送到')
        self.assertEqual(self.打过的(), ['第一句'])

    def test_看板写不成_话照样送(self):
        self.快照 = {'组': [{'名': '相册'}]}                     # 看板改了样子，给它看的那份跟不上
        self.总.说('在吗')
        self.等到(lambda: self.短() == [('在吗', '在做', '')])

    def test_同一句说两遍_是两件(self):
        self.说完('在吗', '在。')
        self.等到(lambda: self.短()[-1][1] == '做完')
        self.说完('在吗', '还在。')
        self.assertEqual(self.短(), [('在吗', '做完', '在。'), ('在吗', '做完', '还在。')])

    def test_刚说过一样的话_后一句没送到_不当成送到了(self):
        self.说完('在吗', '在。')
        self.台.规矩(吞字=True)
        self.总.送到要 = 0
        self.总.说('在吗')
        self.等到(lambda: self.短()[-1][1] == '没送到')
        self.assertEqual([x[:2] for x in self.短()], [('在吗', '做完'), ('在吗', '没送到')])

    def test_同一句同时来两遍_只收一遍(self):
        """网页没等到回话又发了一遍：两遍都在等「它能不能收」，号是一样的。"""
        齐, 真的 = threading.Barrier(2, timeout=60), self.总._要能送

        def 一起(*参, **选):
            if threading.current_thread().name == '同一句':
                齐.wait()
            return 真的(*参, **选)
        with unittest.mock.patch.object(self.总, '_要能送', 一起):
            线 = [threading.Thread(target=self.总.说, args=('在吗', '页-1234'), name='同一句') for _ in range(2)]
            for x in 线:
                x.start()
            for x in 线:
                x.join(60)
            self.等到(lambda: self.短() == [('在吗', '在做', '')] and not self.总.手上)
        self.assertEqual(self.打过的(), ['在吗'])

    def test_以前说过一样的话_不当成这回送到了(self):
        self.说完('在吗', '在。')
        self.总.停()
        self.台.等记录变旧()
        self.总 = self.新()
        self.台.规矩(吞字=True)
        self.总.送到要 = 0
        self.总.说('在吗')
        self.等到(lambda: self.短()[-1][1] == '没送到')
        self.assertEqual([x[:2] for x in self.短()], [('在吗', '做完'), ('在吗', '没送到')])

    def test_字的规矩(self):
        self.总.说('甲\x1b[31m\x07\r\n乙\t丙\x00\ud800')
        self.等到(lambda: self.打过的())
        self.assertEqual(self.打过的(), ['甲[31m\n乙 丙'])
        for 坏 in ('', '  \n ', '字' * 4001, None, 3, ['x']):
            with self.assertRaises(不成) as 错:
                self.总.说(坏)
            self.assertEqual(错.exception.码, 400)
        self.总.说('字' * 4000)
        self.等到(lambda: len(self.短()) == 2 and self.短()[-1][1] == '在做')

    def test_送之前把看板写成最新的_它自己家里看得到(self):
        (self.夹 / '总控' / '看板.json').unlink()                # 开它时写的那份，当是旧的
        self.总.说('谁在等我？')
        self.等到(lambda: self.打过的())
        看板 = json.loads((self.夹 / '总控' / '看板.json').read_text(encoding='utf-8'))
        self.assertEqual(看板['什么时候的'], '12-23 17:00')
        self.assertEqual(看板['在等用户'], [{'组': '相册', '问': '删不删旧图', '谁': '相册-a1', '急': True, '高危': False, '从': '12-23 16:53'}])


class 没做完的(台):
    def test_做到一半被关了_不再写着在做_排着的写没送到(self):
        self.开好()
        self.总.说('写长文')
        self.等到(lambda: self.短() == [('写长文', '在做', '')])
        self.台.改克(态='busy')
        self.总.说('再来一句')
        self.等到(lambda: len(self.短()) == 2 and not self.总.手上)
        self.台.关掉()
        该 = [('写长文', '做完'), ('再来一句', '没送到')]
        self.assertEqual([x[:2] for x in self.短()], 该)
        self.assertTrue(all(x[2] for x in self.短()), '为什么要写出来')
        time.sleep(.05)
        self.开好()
        self.assertEqual([x[:2] for x in self.短()], 该, '接上以后，关掉之前那两件也还是这样')

    def test_它闲着了_记录里却没有收尾那行_过一会儿算做完(self):
        self.开好()
        self.总.说('在吗')
        self.等到(lambda: self.短() == [('在吗', '在做', '')])
        self.总.静了 = 0
        self.等到(lambda: self.短()[0][1] == '做完')

    def test_闲了很久再说一句_刚收到时它还报着闲_中间不说它没留下回答(self):
        self.开好()
        self.总.闲时 = 60                                      # 平时闲着，很久才问一回
        with self.总.锁:
            self.总.动于 -= 999                                # 它早就闲着、没动静了
        with self.总.有人看():
            self.总.说('在吗')
            self.等到(lambda: self.推的 and [x['态'] for x in self.推的[-1]['件们']] == ['在做'])
            self.台.改克(态='busy')                              # 真的它收到话以后，名单上晚一点才报忙；这时记录里一行都没多
            self.等到(lambda: self.推的[-1]['态'] == '忙', 20)
            self.台.答完('在。')
            self.等到(lambda: self.推的[-1]['件们'][-1]['答'] == '在。')
        self.assertEqual({x['答'] for 份 in self.推的 for x in 份['件们']}, {'', '在。'})

    def 问着不回(self):
        """去问它在做什么，问到了却迟迟不回来（真机上有过二十秒）。返回 (问着了, 放行) 两个信号；放行以后的都照常回。"""
        问着了, 放行, 真的 = threading.Event(), threading.Event(), self.总.claude.名单

        def 慢(*_):
            得 = 真的()
            问着了.set()
            放行.wait(60)
            return 得
        换 = unittest.mock.patch.object(self.总.claude, '名单', 慢)
        换.start()
        self.addCleanup(换.stop)
        self.addCleanup(放行.set)
        return 问着了, 放行

    def 又问过(self):
        """从现在起完整地又问过一回。"""
        此 = time.monotonic()
        前 = self.台.流水('claude')
        self.等到(lambda: len(self.台.流水('claude')) >= len(前) + 2 and self.总.看于 > 此)

    def test_答好了先推_不等问完它在做什么_画面不跳回在想(self):
        self.开好()
        with self.总.有人看():
            self.总.说('在吗')
            self.等到(lambda: self.推的 and [x['态'] for x in self.推的[-1]['件们']] == ['在做'])
            self.台.改克(态='busy')
            问着了, 放行 = self.问着不回()
            self.assertTrue(问着了.wait(60))
            self.台.答完('在。')
            self.等到(lambda: self.推的[-1]['件们'][-1]['答'] == '在。', 20)       # 那一问还没回来
            从 = len(self.推的) - 1
            放行.set()
            self.又问过()                                         # 答完了它还在收工，名单上照样写着忙
            self.assertEqual(self.总.态, '忙')
            self.台.改克(态='idle')
            self.又问过()
        self.assertEqual({(份['态'], 份['件们'][-1]['态']) for 份 in self.推的[从:]}, {('闲', '做完')})

    def test_刚收到就先推_那一问回来的还是闲_也不说它没留下回答(self):
        self.开好()
        with self.总.锁:
            self.总.动于 -= 999                                # 它早就闲着、没动静了
        with self.总.有人看():
            self.等到(lambda: self.推的)
            问着了, 放行 = self.问着不回()
            self.assertTrue(问着了.wait(60))                     # 这一问看到的是说话之前：闲着
            self.台.它答(人说('在吗'))                             # 用户在 Rex 里直接说的
            self.等到(lambda: [x['态'] for x in self.推的[-1]['件们']] == ['在做'], 20)
            self.assertEqual(self.推的[-1]['态'], '忙', '话已经到它手里了，不写「在听」')
            放行.set()
            self.又问过()
            self.台.答完('在。')
            self.等到(lambda: self.推的[-1]['件们'][-1]['答'] == '在。')
        self.assertEqual({x['答'] for 份 in self.推的 for x in 份['件们']}, {'', '在。'})

    def test_答里说到的组_长名字先认(self):
        self.开好()
        self.说完('谁卡住了', '相册首页没人动，相册在等你。')
        self.assertEqual(self.现()['件们'][0]['提'], ['相册首页', '相册'])
        self.assertEqual(self.现()['件们'][0]['窗'], [])

    def test_几句一起答的_前面那句不认组名(self):
        self.开好()
        self.快照 = {**self.快照, '组': [{**self.快照['组'][0], '名': '下面'}]}       # 那句「和下面那句一起答了」里正好有它
        self.总.说('谁卡住了')
        self.等到(lambda: self.短() and self.短()[-1][1] == '在做')
        self.台.它答({'type': 'attachment', 'attachment': {'type': 'queued_command', 'prompt': '额度够吗', 'origin': {'kind': 'human'}}})
        self.台.答完('下面没人动，额度够。')
        self.等到(lambda: self.短()[-1][1] == '做完')
        self.assertEqual([(x['说'], x['并'], x['提']) for x in self.现()['件们']], [('谁卡住了', True, []), ('额度够吗', False, ['下面'])])


if __name__ == '__main__':
    unittest.main()
