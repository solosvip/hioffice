"""总控派出去的人：开得起来、数得准、满了不开。看着他们做、关掉在 test_人手看着.py。Rex 和 claude 是假的（假总控工具.py）。"""
import sys
import threading
import unittest
import unittest.mock
import uuid
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 总控连线  # noqa: E402
from 假总控工具 import 状态, 人说, 格们  # noqa: E402
from 派人测试台 import 不成, 派人台  # noqa: E402


class 开得起来(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def 命令(self, 名):
        """那一格是拿什么命令开的；最后一个参数是带进去的头一句。"""
        return self.台._哪格(self.台.看(), 名)['命令']

    def test_开两个_头一句带进去(self):
        话 = self.开('小满', 组长='小禾')
        self.assertIn('开了 2 个：首页-小禾（组长）、首页-小满', 话)
        self.assertIn('还能开 2 个', 话)
        self.assertIn('「hioffice-总控派的人」，标签「首页」', 话)
        令 = self.命令('首页-小满')
        self.assertEqual((令[1:-1:2], 令[6]), (['--disallowedTools', '--session-id', '--name'], '首页-小满'), '模型、权限都用用户自己的默认，不另外写')
        self.assertEqual(self.台.克('首页-小满')['cwd'], str(self.目录))
        for 该有 in ('【派活】', '首页-小满', '组长是 首页-小禾', self.账上('小满')['文档'], '登记'):
            self.assertIn(该有, 令[-1])
        self.assertIn('在做」开头写「主控', self.命令('首页-小禾')[-1])

    def test_点名了模型才写_没有的模型和别家的照实说(self):
        self.开('小满', 模型='Haiku')
        令 = self.命令('首页-小满')
        self.assertEqual(令[令.index('--model') + 1], 'haiku')

    def test_不许他给会话_标签_格改名(self):
        """Rex 开场会叫每个 Claude Code 给会话起个名，真机上组长照做了：下一组找不到这个会话，空了也收不掉。"""
        self.开('小满')
        令 = self.命令('首页-小满')
        哪 = 令.index('--disallowedTools')
        self.assertEqual(令[哪 + 1], 'Bash(rex session rename *) Bash(rex window rename *) Bash(rex block rename *)')
        self.assertEqual(令[哪 + 2], '--session-id', '它会把后面跟着的都当成不许的，头一句不能紧挨着')
        self.assertIn('都不改名', 令[-1])
        self.不开('还没接', '小雨', 模型='GPT Terra')

    def test_同一组接着加人_组长不变(self):
        self.开('小满', 组长='小禾')
        self.开('小雨')
        self.assertIn('组长是 首页-小禾', self.命令('首页-小雨')[-1])
        self.不开('组长是 首页-小禾', 组长='小雪')
        self.目录 = self.项目('相册')
        self.不开('换个组名', '小雪')

    def test_几个人没说谁当组长_不开_只有一个人的就是他(self):
        self.不开('谁当组长', '小满', '小雨')
        self.assertIn('首页-小满（组长）', self.开('小满'))

    def test_项目里已经有主控的_小组的组长不写主控_不顶他(self):
        """看板照登记里「主控」两个字认组长，一重开就挑登记最晚的：真机上试出来，新组长把用户的主控顶下去了。"""
        人 = {'名': '官网-a1', '组长': True, '主控': True, '在做': '改首页'}
        self.快照 = {**self.快照, '组': [{'名': '官网', '人': [人], '在等你': []}]}
        self.assertIn('官网 的组长还是 官网-a1', self.开('小满', 组长='小禾'))
        self.assertRegex(self.命令('首页-小禾')[-1], '在做」开头写「首页的组长」.*官网-a1，你别写「主控」')
        self.assertNotIn('主控', self.命令('首页-小满')[-1])
        self.assertNotIn('组长还是', self.开('小雨'), '往组里加人，不用再说一遍')

    def test_项目里有人但没有主控_小组的组长写主控(self):
        self.快照 = {**self.快照, '组': [{'名': '官网', '人': [{'名': '官网-a1', '组长': True, '在做': '看看日志'}], '在等你': []}]}
        self.assertNotIn('组长还是', self.开('小满'))
        self.assertIn('在做」开头写「主控」', self.命令('首页-小满')[-1])

    def test_重名的不开_同一条命令跑两遍也只开一回(self):
        self.开('小满')
        self.不开('已经有了', '小满')
        (self.台.家 / 'AI在岗登记' / '首页-小雨.md').write_text('名字：首页-小雨', encoding='utf-8')
        self.不开('已经有了', '小雨')
        self.台.改状态(别人=[{'pid': 1, 'sessionId': 'x', 'name': '首页-小雪', 'status': 'idle'}])
        self.不开('已经有了', '小雪')

    def test_开到第二个没成_后面的不开了_说清楚_没开成的不占数(self):
        真开, 次 = self.手.rex.开一格, []
        def 开(*参, **选):
            次.append(参)
            if len(次) == 2:
                raise 不成('Rex 没照做，原话记在日志里')
            return 真开(*参, **选)
        with unittest.mock.patch.object(self.手.rex, '开一格', 开):
            得 = self.手.开(self.单('小满', '小雨', 组长='小禾'))
        self.assertFalse(得['成'])
        self.assertRegex(得['话'], r'^没开全：Rex 没照做.*\n开了 1 个：首页-小禾')
        self.assertEqual((len(次), self.窗名们(), self.开着几个()), (2, ['首页-小禾'], 1))
        self.assertEqual(self.手.等()['话'], '', '当场说过了，不再说一遍')


class 活要交代清楚(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def test_文档不在派活文件夹_缺几样_已经做完的_都不开(self):
        外 = self.台.家 / '随便.md'
        外.write_text('发给：首页-小满\n可以动：src/\n## 结果\n', encoding='utf-8')
        self.不开('不在派活文件夹', 人们=[{'叫': '小满', '文档': str(外)}])
        self.不开('不在派活文件夹', 人们=[{'叫': '小满', '文档': str(外) + '没有'}])
        for 文, 缺 in (('可以动：src/\n## 结果\n', '发给：首页-小满'), ('发给：{}\n## 结果\n', '可以动'), ('发给：{}\n可以动：src/\n', '## 结果')):
            self.不开(缺, 人们=[{'叫': '小满', '文档': self.文档('首页-小满', 文=文)}])
        self.不开('做过的活', 人们=[{'叫': '小满', '文档': self.文档('首页-小满', '做完了')}])

    def test_一人一份文档_一人一个名字_名字里没有怪字(self):
        份 = self.文档('首页-小满', 文='发给：{} 首页-小雨\n可以动：src/\n## 结果\n')
        self.不开('一人一份', 组长={'叫': '小满', '文档': 份}, 人们=[{'叫': '小雨', '文档': 份}])
        self.不开('一个名字', 组长={'叫': '小满', '文档': 份}, 人们=[{'叫': '小满', '文档': self.文档('首页-小满')}])
        for 坏 in ('', '小 满', '../小满', '-小满', '小满;ls', '字' * 21, None):
            self.不开('不行', 人们=[{'叫': 坏, '文档': 份}])
        self.不开('没说开谁')

    def test_只开在用户用过的项目主目录(self):
        区 = self.台.家 / '官网-wt-换样子'
        区.mkdir()
        (区 / '.git').write_text('gitdir: x', encoding='utf-8')
        self.不开('是个工作区', '小满', 目录=str(区))
        self.不开('自己开一次', '小满', 目录=str(self.项目('没用过的', 用过=False)))
        self.不开('没有这个文件夹', '小满', 目录=str(self.台.家 / '没有'))
        self.不开('没有这个文件夹', '小满', 目录='官网')

    def test_名字撞了记录夹的_看记录里写的是不是这里(self):
        """记录夹的名字里中文都成了横线：「官网」用过，不等于一样长的「相册」也用过。"""
        self.不开('自己开一次', '小满', 目录=str(self.项目('相册', 用过=False)))


class 数得准(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def test_满4个就不开_一次要的不够位也一个都不开(self):
        self.开('甲', '乙', 组长='丙')
        self.不开('现在开着 3 个，再开 2 个就超过 4 个', '丁', '戊')
        self.开('丁')
        self.assertIn('派人 问', self.不开('超过 4 个', '戊'))

    def test_用户自己开的窗口不算(self):
        self.台.改状态(别人=[{'pid': i, 'sessionId': f'x{i}', 'name': f'官网-{i}', 'status': 'busy'} for i in range(9)])
        self.开('甲', '乙', '丁', 组长='丙')
        self.assertEqual(self.开着几个(), 4)

    def test_用户关掉一个_不算了_能再开_等的时候说一回(self):
        self.开('甲', '乙', '丁', 组长='丙')
        self.台.关掉('首页-乙')
        self.assertEqual(self.开着几个(), 3)
        self.assertEqual(self.账上('乙')['了结'], '窗口关了')
        self.assertRegex(self.手.等()['话'], '首页-乙 没了：窗口关了，不是你关的，多半是用户自己关的。别自己重开，先问用户')
        self.assertEqual(self.手.等()['话'], '')
        self.开('戊')
        self.不开('超过 4 个', '己')

    def test_他自己退了_不算(self):
        self.开('甲', 组长='丙')
        with 状态(self.台.夹) as 样:
            self.台._哪格(样, '首页-甲')['死了'] = True
        self.assertEqual((self.开着几个(), self.账上('甲')['了结']), (1, '自己退了'))

    def test_用户在里面清空了对话_换到新的一段_照算(self):
        self.开('甲')
        新 = str(uuid.uuid4())
        self.台.改克('首页-甲', 编号=新)
        self.assertEqual((self.开着几个(), self.账上('甲')['编号']), (1, 新))

    def test_用户把他挪到别的会话_照算(self):
        self.开('甲')
        self.挪走()
        self.assertEqual(self.开着几个(), 1)

    def test_Rex重启_接着原来那段回来的照算_格的编号变没变都一样(self):
        self.开('甲', 组长='丙')
        for 怎么 in ({}, {'换号': True}, {'换号': True, '丢名': True}):
            self.台.Rex重启(**怎么)
            self.assertEqual(self.开着几个(), 2, 怎么)
        self.assertEqual(self.手.等()['话'], '')

    def test_Rex重启_没接回来的_先等等_等不到就不算(self):
        self.开('甲', 组长='丙')
        self.台.Rex重启(接回=False)
        self.assertEqual(self.开着几个(), 2, '刚重启，可能还在接')
        with 状态(self.台.夹) as 样:
            self.台._哪格(样, '首页-甲')['只剩命令行'] = False
        self.手.换了要 = 0
        self.assertEqual(self.开着几个(), 2, '几十个窗口一起接，不止要二十秒')
        self.手.接回要 = 0
        self.assertEqual(self.开着几个(), 1, '甲 接回来了，丙 没有')
        self.assertEqual((self.账上('丙')['了结'], self.账上('甲')['换于']), ('自己退了', 0))

    def test_Rex重启_会话先回来_格还没有_不当成都走了_也不收那个会话(self):
        """Rex 自己更新时就会重启。当成走了，就会多开出人来，回来的那几个也没人盯；这时把「空」会话收掉，他们就回不来了。"""
        self.开('甲', '乙', 组长='丙')
        self.台.Rex重启(格在=False)
        self.不开('超过 4 个', '丁', '戊')
        self.手.收摊隔 = 0
        self.手.收摊()
        self.assertNotIn('session', [x[0] for x in self.台.动过手()])
        self.台.都回来了()
        self.assertEqual((self.开着几个(), self.手.等()['话']), (3, ''))

    def test_当他走了_其实回来得晚_重新算上_跟总控说一声(self):
        self.开('甲', 组长='丙')
        self.台.Rex重启(格在=False)
        self.手.接回要 = 0
        self.assertIn('首页-甲 没了', self.手.等()['话'])
        self.台.都回来了()
        self.assertEqual(self.开着几个(), 2)
        self.assertIn('首页-甲 又回来了', self.手.等()['话'])
        self.assertEqual(self.手.等()['话'], '')
        self.台.关掉('首页-甲')
        self.assertIn('首页-甲 没了', self.手.等()['话'], '这回真走了，照样说')

    def test_走了的_用户在自己的格里接着那段聊_不算回来(self):
        self.开('甲', 组长='丙')
        self.台.关掉('首页-甲')
        self.assertEqual(self.开着几个(), 1)
        self.台.改状态(别人=[{'pid': 1, 'sessionId': self.账上('甲')['编号'], 'name': '官网-a1', 'status': 'idle'}])
        self.assertEqual(self.开着几个(), 1)

    def test_看板重开_接得上(self):
        self.开('甲', '乙', 组长='丙')
        self.总.停()
        self.总 = self.新()
        self.assertEqual(self.开着几个(), 3)
        self.不开('超过 4 个', '丁', '戊')

    def test_开到一半看板崩了_先记过账_重开以后照名字找回来(self):
        真开 = self.手.rex.开一格
        def 开了就崩(*参, **选):
            self.assertEqual([x['格'] for x in self.手.账.读()['窗们']], ['', ''], '还没开就先记上了')
            真开(*参, **选)
            raise KeyboardInterrupt
        with unittest.mock.patch.object(self.手.rex, '开一格', 开了就崩), self.assertRaises(KeyboardInterrupt):
            self.开('甲', 组长='丙')
        self.总.停()
        self.总 = self.新()
        self.assertEqual(self.开着几个(), 2, '丙 找回来了；甲 还不知道开没开，先占着')
        self.assertEqual(self.账上('丙')['格'], self.台.克格('首页-丙'), '照格的名字找回来，标签叫什么不管')
        self.手.冒出来要 = 0
        self.assertEqual((self.开着几个(), self.账上('甲')['了结']), (1, '没开成'))

    def test_Rex超时_说不准开没开成_先占着(self):
        def 超时(*_, **__):
            raise 不成('Rex 20 秒没有回音') from 总控连线.subprocess.TimeoutExpired('rex', 20)
        with unittest.mock.patch.object(self.手.rex, '开一格', 超时):
            self.assertIn('过一分钟', self.手.开(self.单('甲', 组长='丙'))['话'])
        self.assertEqual(self.开着几个(), 1, '丙 说不准，占着；甲 根本没去开')

    def test_一时问不到_当还活着_先不开(self):
        self.开('甲')
        self.台.规矩(claude答不上=True)
        self.不开('数不准', '乙')
        self.assertIn('开着 1 个', self.手.看()['话'])
        self.台.规矩(claude答不上=False)
        self.台.改状态(Rex开着=False)
        self.不开('数不准', '乙')
        self.assertEqual(self.账上('甲')['了结'], '')
        self.台.改状态(Rex开着=True)
        self.开('乙')

    def test_两条命令一起来_一个一个来_不会多开(self):
        料们, 成 = [self.单('甲', '乙', 组长='丙'), self.单('丁', '戊', 组='样式', 组长='己')], []
        def 去(料):
            try:
                成.append(self.手.开(料))
            except 不成 as e:
                self.assertIn('超过 4 个', e.话)
        线 = [threading.Thread(target=去, args=(x,)) for x in 料们]
        [x.start() for x in 线]
        [x.join() for x in 线]
        self.assertEqual((len(成), len(self.窗名们())), (1, 3))

    def test_账坏了_不当成没人_先不开(self):
        self.开('甲')
        self.手.账.路径.write_text('{坏', encoding='utf-8')
        self.不开('账读不出来', '乙')
        self.assertEqual(self.现()['态'], '闲', '总控照样能说话')

    def test_用户把账删了_从头记(self):
        self.开('甲')
        self.手.账.路径.unlink()
        self.开('乙', 组='样式')
        self.assertEqual(self.开着几个(), 1)


class 不卡住别人(派人台):
    def test_认是不是总控那一格_要问的时候手里不拿着锁(self):
        """问一次常要一两秒。拿着「锁」去问，这一两秒画面推不出来；别人正问着、等着拿「锁」记一笔的话，两边就互相等死了。"""
        self.开好()
        真看, 拿着 = self.总._看一眼, []

        def 看(*参):
            if threading.current_thread() is threading.main_thread():       # 后台盯着的那条线也在看，不管它
                拿着.append(self.总.锁._is_owned())
            return 真看(*参)
        with unittest.mock.patch.object(self.总, '_看一眼', 看):
            self.assertFalse(self.总.是它那一格('block:别人的'))
            self.assertTrue(self.总.是它那一格(self.总.表.表['格']))
        self.assertEqual(拿着, [False], '对得上的不用问；对不上的问一回，问的时候没拿着锁')


class 画面上看得到(派人台):
    def test_派了谁_摆在用户说的那句话下面(self):
        self.交代好()
        self.说完('顺便看看额度', '还剩一半。')
        self.开('小满', 组长='小禾')
        件们 = self.现()['件们']
        self.assertEqual([[x['名'] for x in 件['窗']] for 件 in 件们], [['小禾', '小满'], []])
        self.assertEqual(件们[0]['窗'][1], {'名': '小满', '全名': '首页-小满', '项目': '官网'})
        self.台.关掉('首页-小满')
        self.开着几个()
        self.assertEqual(len(self.现()['件们'][0]['窗']), 2, '做完关了，派过谁照样看得到')


if __name__ == '__main__':
    unittest.main()
