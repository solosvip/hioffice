"""总控派出去的人：看着他们做、有事叫总控、关掉、收摊。怎么开、怎么数在 test_人手.py。"""
import sys
import unittest
import uuid
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
from 假总控工具 import 状态, 人说, 格们, 记录文件  # noqa: E402
from 派人测试台 import 不成, 派人台  # noqa: E402


class 看着做完(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()
        self.开('小满', 组长='小禾')
        self.台.改克('首页-小禾', 态='busy')
        self.满 = '首页-小满'

    def 写结果(self, 窗名, 字='做完了，见 PR'):
        self.文档(窗名, 字)

    def test_停着又写了结果_就是交了_只说一回_又忙起来再交再说(self):
        self.assertEqual(self.手.等(), {'话': '', '盯着': True})
        self.写结果(self.满)
        得 = self.手.等()
        self.assertRegex(得['话'], f'^{self.满} .*结果写好了。去看「结果」：.*没问题就 ./派人 关 {self.满}；')
        self.assertEqual((得['盯着'], self.手.等()['话']), (True, ''))
        self.台.改克(self.满, 态='busy')
        self.assertEqual(self.手.等()['话'], '')
        self.台.改克(self.满, 态='idle')
        self.assertIn('结果写好了', self.手.等()['话'])

    def test_两眼之间又干完一轮_没看见他忙_照样再说(self):
        """总控叫他改，他十几秒就改好了；或者总控自己一直忙着，没人来看。不再说的话，总控和用户就一直干等。"""
        self.写结果(self.满)
        self.手.等()
        self.台.答完('改好了', 名=self.满)
        self.assertIn('结果写好了', self.手.等()['话'])
        self.assertEqual(self.手.等()['话'], '')
        self.手.点头要 = 0
        self.台.改克(self.满, 态='waiting', 等='permission prompt')
        self.assertIn('你不能替用户点', self.手.等()['话'])
        self.台.答完('接着做，又要点头了', 名=self.满)
        self.assertIn('你不能替用户点', self.手.等()['话'], '点过头，又停在下一处')

    def test_他闲着时记录里自己多出来的行_不算又干了一轮(self):
        """Claude Code 见用户走开几分钟，会往记录里补一行小结。"""
        self.写结果(self.满)
        self.手.等()
        self.台.它答({'type': 'system', 'subtype': 'away_summary', 'content': '做完了，等验收'}, 名=self.满)
        self.assertEqual(self.手.等()['话'], '')

    def test_忙着的时候写了结果_还不算交(self):
        self.写结果('首页-小禾')
        self.assertEqual(self.手.等()['话'], '')

    def test_停太久没写结果_叫总控去看(self):
        self.assertEqual(self.手.等()['话'], '')
        self.手.停太久 = 0
        self.assertRegex(self.手.等()['话'], f'^{self.满} 停了 .*结果还没写。去看他停在哪：rex capture -b {self.账上("小满")["格"]}')
        self.assertEqual(self.手.等()['话'], '')

    def test_组长停着等组员_不算停太久_组员停下好一阵了才算(self):
        """不这样的话，组员一做就过了 10 分钟，每回都白叫醒总控一次。真机上组长怕误事，索性睡着等，谁的话都收不到。"""
        self.台.改克('首页-小禾', 态='idle')
        self.台.改克(self.满, 态='busy')
        self.手.停太久 = 0
        self.assertEqual(self.手.等()['话'], '')
        self.台.改克(self.满, 态='idle')
        self.写结果(self.满)
        self.assertRegex(self.手.等()['话'], '首页-小禾 停了.*结果还没写')

    def test_组员刚交_组长还没来得及接_先不算他停太久(self):
        self.台.改克('首页-小禾', 态='idle')
        self.写结果(self.满)
        self.放了一阵(11, '小禾')
        self.assertNotIn('小禾', self.手.等()['话'])
        self.手.关('小满')
        self.assertEqual(self.手.等()['话'], '', '刚关掉组员，也给他留够时间')
        self.放了一阵(11)
        self.assertRegex(self.手.等()['话'], '首页-小禾 停了 22 分钟，结果还没写')

    def test_在问答台等用户答的_不算停太久(self):
        self.手.停太久 = 0
        self.快照 = {**self.快照, '组': [{'名': '官网', '人': [], '在等你': [{'谁': self.满}]}]}
        self.assertEqual(self.手.等()['话'], '')
        self.assertIn('在问答台等用户答', self.手.看()['话'])

    def test_停在要用户点头的地方_告诉用户去哪点_不替他点(self):
        self.台.改克(self.满, 态='waiting', 等='permission prompt')
        self.assertEqual(self.手.等()['话'], '', '刚停下，用户可能正要点')
        self.手.点头要 = 0
        self.assertRegex(self.手.等()['话'], '你不能替用户点。告诉用户：去 Rex 侧栏的「hioffice-总控派的人」，标签「首页」，写着「首页-小满」的那一格点')
        self.assertFalse([x for x in self.台.动过手() if x[0] == 'send-key' and self.账上('小满')['格'] in x])

    def test_刚开的算正在开_开了好一阵还不在名单上_多半停在信不信任(self):
        self.台.规矩(要信任=True)
        self.assertIn('小满：正在开', self.手.看()['话'])
        self.手.开要 = self.手.点头要 = 0
        self.assertIn('信不信任这个文件夹', self.手.等()['话'])

    def test_说在忙_记录好久没动_叫总控去看(self):
        self.手.没动静 = 0
        self.assertRegex(self.手.等()['话'], '首页-小禾 在忙.*去看他停在哪')
        self.手.没动静 = 1200
        self.assertEqual(self.手.等()['话'], '')
        self.手.没动静 = 0
        self.assertIn('首页-小禾 在忙', self.手.等()['话'], '动过以后又没动静，再说一回')

    def test_一直问不到_说一回(self):
        self.台.规矩(claude答不上=True)
        self.assertEqual(self.手.等()['话'], '')
        self.手.问不到要 = 0
        self.assertIn('盯不住', self.手.等()['话'])
        self.assertEqual(self.手.等()['话'], '')


class 关得对(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()
        self.开('小满', 组长='小禾')
        self.满 = '首页-小满'

    def 关不了(self, 为什么, *参):
        前 = self.窗名们()
        with self.assertRaises(不成) as 错:
            self.手.关(*参)
        self.assertRegex(错.exception.话, 为什么)
        self.assertEqual(self.窗名们(), 前)

    def test_交了的关得掉_关了就空出位子_不当成用户关的(self):
        self.文档(self.满, '做完了')
        self.assertIn('还开着 1 个', self.手.关('小满')['话'])
        self.assertEqual((self.窗名们(), self.账上('小满')['了结'], self.手.等()['话']), (['首页-小禾'], '总控关的', ''))
        self.关不了('已经不在了：总控关的', '小满')

    def test_没写结果的_说了为什么才关(self):
        self.关不了('写明为什么', self.满)
        self.手.关(self.满, '用户说不做了')
        self.assertEqual(self.账上('小满')['为什么关'], '用户说不做了')

    def test_不要他做了_还在忙的不硬关_他一停就关_再告诉总控(self):
        """真机上试出来：只回一句「现在不能关」，总控就自己写个循环每分钟试一次，那几分钟里用户跟它说话它都没空理。"""
        self.台.改克(self.满, 态='busy')
        self.关不了('在忙.*写明为什么', '小满')
        前 = self.窗名们()
        self.assertRegex(self.手.关('小满', '用户说不做了')['话'], '不硬关。给他发条消息，叫他停下.*你不用等')
        self.assertEqual((self.手.等()['话'], self.窗名们()), ('', 前), '还没停，不动他')
        self.台.改克(self.满, 态='idle')
        得 = self.手.等()
        self.assertEqual(得, {'话': '首页-小满 停了，照你说的关了（用户说不做了）。', '盯着': True})
        self.assertEqual((self.窗名们(), self.账上('小满')['了结'], self.账上('小满')['为什么关']), (['首页-小禾'], '总控关的', '用户说不做了'))
        self.assertEqual(self.手.等()['话'], '')

    def test_说好一停就关的_用户又在里面说了话_不关了(self):
        self.台.改克(self.满, 态='busy')
        self.手.关('小满', '用户说不做了')
        self.台.它答(人说('等等，先别停，把首页改完'), 名=self.满)
        self.台.改克(self.满, 态='idle')
        self.assertRegex(self.手.等()['话'], '没关成：用户在 首页-小满 里说过话')
        self.assertEqual((self.手.等()['话'], self.开着几个()), ('', 2))

    def test_说好一停就关的_看得到_又要他做了收得回(self):
        self.台.改克(self.满, 态='busy')
        self.手.关('小满', '用户说不做了')
        self.assertRegex(self.手.看()['话'], '首页-小满：在忙，.*说好一停就关')
        self.assertIn('停下来也留着', self.手.关('小满', 算了=True)['话'])
        self.台.改克(self.满, 态='idle')
        self.assertEqual((self.手.等()['话'], self.开着几个()), ('', 2))
        self.assertIn('本来就没说要关', self.手.关('小满', 算了=True)['话'])

    def test_说好一停就关的_停的时候已经写了结果_告诉总控在哪看(self):
        self.台.改克(self.满, 态='busy')
        self.手.关('小满', '用户说不做了')
        self.文档(self.满, '其实做完了')
        self.台.改克(self.满, 态='idle')
        self.assertRegex(self.手.等()['话'], f'照你说的关了.*写了东西：.*{self.满}')

    def test_等点头的_问不到的_在等用户答的_都不关(self):
        self.文档(self.满, '做完了')
        self.台.改克(self.满, 态='waiting', 等='permission prompt')
        self.关不了('要用户点头.*请他自己在 Rex 里关', '小满', '急')
        self.台.改克(self.满, 态='idle', 等='')
        self.台.规矩(claude答不上=True)
        self.关不了('问不到', '小满', '急')
        self.台.规矩(claude答不上=False)
        self.文档(self.满)
        self.快照 = {**self.快照, '组': [{'名': '官网', '人': [], '在等你': [{'谁': self.满}]}]}
        self.关不了('等用户答', '小满', '急')

    def test_用户在里面说过话的不关(self):
        self.文档(self.满, '做完了')
        self.台.它答({'type': 'user', 'origin': {'kind': 'peer'}, 'message': {'content': '总控：再改一版'}}, 名=self.满)
        self.台.它答(人说('这里换个颜色'), 名=self.满)
        self.关不了('用户在 首页-小满 里说过话（「这里换个颜色」）', '小满')

    def test_用户在里面清空过对话的不关(self):
        self.文档(self.满, '做完了')
        self.台.改克(self.满, 编号=str(uuid.uuid4()))
        self.关不了('说过话', '小满')

    def test_用户在他框里打了一半字的不关(self):
        self.文档(self.满, '做完了')
        for 半句 in ({'框': '等一下'}, {'框': '', '收起': '等一下'}):
            self.台.改克(self.满, **半句)
            self.关不了('打了一半', '小满')
        self.台.改克(self.满, 收起='')
        self.手.关('小满')

    def test_读不到他的对话记录_说不准用户说过话没有_不关(self):
        self.文档(self.满, '做完了')
        记录文件(self.台.家, self.台.克(self.满)).unlink()
        self.关不了('读不到', '小满')

    def test_两组里都有叫小满的_只写小名不关_写全名关对那一个(self):
        self.开('小满', 组='样式')
        for 窗名 in (self.满, '样式-小满'):
            self.文档(窗名, '做完了')
        self.关不了('有 2 个：首页-小满、样式-小满.*写全名', '小满')
        self.手.关('样式-小满')
        self.assertEqual(self.窗名们(), ['首页-小禾', self.满])

    def test_那一格里已经不是他了_不关那一格(self):
        """他退了，那一格剩下命令行，用户拿来干自己的事；他那段对话用户在别处接着聊，所以名单上还有他。"""
        self.文档(self.满, '做完了')
        with 状态(self.台.夹) as 样:
            格 = self.台._哪格(样, self.满)
            格['只剩命令行'] = True
            样['别人'] = [{'pid': 1, 'sessionId': 格['claude']['编号'], 'name': self.满, 'status': 'idle'}]
        self.关不了('找不到', '小满')

    def test_别人的窗口关不了(self):
        with 状态(self.台.夹) as 样:
            别 = 格们(样)[-1][2]
            样['会话'].append({'id': 'session:用户的', '名': '用户的', '窗': [{'id': 'window:用户的', '名': '官网-a1', '格': [{**别, 'id': 'block:用户的'}]}]})
        for 谁 in ('官网-a1', '总控', 'hioffice-总控', 'block:用户的', '', None):
            self.关不了('没派过', 谁)
        self.assertFalse([x for x in self.台.动过手() if x[:2] == ['block', 'close']])


if __name__ == '__main__':
    unittest.main()
