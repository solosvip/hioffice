"""一组人开在一屏里（用户 2026-12-23 定）：派出去的人都在「hioffice-总控派的人」那个会话里，和总控分开；一组一个标签，
组长在左边占大格，组员在右边。一组都没了，那个会话也不留。Rex 是假的，拆屏的脾气照真的演。"""
import sys
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 人手连线  # noqa: E402
import 总控的家  # noqa: E402
from 假总控工具 import 格们, 状态  # noqa: E402
from 派人测试台 import 派人台  # noqa: E402

三分 = round(1 / 3, 3)
总控的, 派的 = 'hioffice-总控', 'hioffice-总控派的人'


class 排格台(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()
        self.手.平时最多 = 12

    def 排(self, 组='首页'):
        """那个标签里每个人占哪块：{ 人名: (左, 上, 宽, 高) }，整页是 0 0 1 1。"""
        窗 = next(w for _, w, _ in 格们(self.台.看()) if w['名'] == 组)
        名 = {g['id']: g['名'].split('-')[-1] for g in 窗['格']}
        出 = {}
        def 走(点):
            if 'split' in 点:
                走(点['split']['before'])
                走(点['split']['after'])
            else:
                出[名[点['block_id']]] = tuple(round(x, 3) for x in 点['rect'])
        走(self.手.rex.排法(窗['id'])[2])
        return 出

    def 拖(self, 占, 标签='首页'):
        """用户自己把最外面那条边线拖到别处。"""
        with 状态(self.台.夹) as 样:
            next(w for _, w, _ in 格们(样) if w['名'] == 标签)['排']['split']['ratio'] = 占

    def 关(self, *谁们):
        for x in 谁们:
            self.手.关(x, '测试')


class 怎么摆(排格台):
    def test_一个人就是整页(self):
        self.开('甲')
        self.assertEqual(self.排(), {'甲': (0, 0, 1, 1)})

    def test_两个人_组长在左边占大格(self):
        self.开('甲', 组长='长')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), '甲': (.55, 0, .45, 1)})

    def test_两三个组员_在右边上下平分(self):
        self.开('甲', '乙', 组长='长')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), '甲': (.55, 0, .45, .5), '乙': (.55, .5, .45, .5)})
        self.开('丙', '丁', '戊', 组长='头', 组='样式')
        self.assertEqual(self.排('样式'), {'头': (0, 0, .55, 1), **{x: (.55, round(i / 3, 3), .45, 三分) for i, x in enumerate('丙丁戊')}})

    def test_四个组员_两行两列(self):
        self.开(*'甲乙丙丁', 组长='长')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), '甲': (.55, 0, .225, .5), '乙': (.775, 0, .225, .5),
                                    '丙': (.55, .5, .225, .5), '丁': (.775, .5, .225, .5)})

    def test_再多_还是两列_往下加(self):
        self.开(*'甲乙丙丁戊', 组长='长')
        列 = lambda 左, 们: {x: (左, round(i / len(们), 3), .225, round(1 / len(们), 3)) for i, x in enumerate(们)}
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), **列(.55, '甲丙戊'), **列(.775, '乙丁')})
        self.开('己')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), **列(.55, '甲丙戊'), **列(.775, '乙丁己')})

    def test_和总控分开_单独一个会话_一组一个标签_不抢用户正看着的那格(self):
        self.开('甲', '乙', 组长='长')
        self.开('丙', 组='样式')
        self.assertEqual(self.会话们(), [(总控的, ['总控']), (派的, ['首页', '样式'])])
        self.assertEqual(self.窗名们(), ['首页-长', '首页-甲', '首页-乙', '样式-丙'], '格的名字就是窗口名')
        开的 = [x for x in self.台.动过手() if x[0] in ('run', 'split')]
        self.assertEqual((len(开的), all('--focus=false' in x for x in 开的)), (3, True))

    def test_规矩里告诉总控人在哪_说的就是真开的那个会话(self):
        self.assertIn(f'「{人手连线.会话名}」', 总控的家.规矩)


class 后来加人(排格台):
    def test_拆进原来的标签_重新分匀(self):
        self.开('甲', 组长='长')
        self.开('乙')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), '甲': (.55, 0, .45, .5), '乙': (.55, .5, .45, .5)})
        self.开('丙')
        self.assertEqual([self.排()[x] for x in '甲乙丙'], [(.55, round(i / 3, 3), .45, 三分) for i in range(3)])

    def test_已经排成一列三个的_第四个并排放_不叠成四层(self):
        self.开('甲', '乙', '丙', 组长='长')
        self.开('丁')
        self.assertEqual({x: self.排()[x] for x in '甲乙'}, {'甲': (.55, 0, .45, 三分), '乙': (.55, 三分, .45, 三分)})
        self.assertEqual([self.排()[x][2:] for x in '丙丁'], [(.225, 三分)] * 2)

    def test_只有一个人的组_再来的在他右边(self):
        self.开('甲')
        self.开('乙')
        self.assertEqual(self.排(), {'甲': (0, 0, .55, 1), '乙': (.55, 0, .45, 1)})

    def test_组长那格先关了_照样加得进去(self):
        self.开('甲', '乙', 组长='长')
        self.台.关掉('首页-长')
        self.开('丙')
        self.assertEqual(self.排(), {x: (0, round(i / 3, 3), 1, 三分) for i, x in enumerate('甲乙丙')})

    def test_用户自己拖过大小的_不替他改回来(self):
        self.开('甲', 组长='长')
        self.拖(.7)
        self.开('乙')
        self.assertEqual(self.排(), {'长': (0, 0, .7, 1), '甲': (.7, 0, .3, .5), '乙': (.7, .5, .3, .5)})

    def test_用户把那个标签挪到自己的会话里了_跟过去(self):
        self.开('甲', 组长='长')
        self.挪走()
        self.开('乙')
        self.assertEqual(self.会话们(), [(总控的, ['总控']), (派的, []), ('用户的', ['首页'])])
        self.手.收摊()
        self.assertEqual(self.会话们(), [(总控的, ['总控']), ('用户的', ['首页'])], '挪空了的那个不留着')

    def test_挨着的那格被拎出去了_或者刚好没了_另开一个标签(self):
        self.开('甲')
        真问 = self.手.rex._问
        def 没放着(*参, **选):
            return {'session_id': 'x', 'block': {'block_id': 参[2]}} if 参[:2] == ('block', 'inspect') else 真问(*参, **选)
        with unittest.mock.patch.object(self.手.rex, '_问', 没放着):
            self.assertIn('开了 1 个', self.开('乙'))
        self.assertEqual(self.会话们()[1], (派的, ['首页', '首页']))

    def test_正要开进去_那个会话刚好没了_另开一个(self):
        with unittest.mock.patch.object(self.手.rex, '会话们', lambda: ['session:刚没的']):
            self.assertIn('开了 1 个', self.开('甲'))
        self.assertEqual((self.会话们()[1], self.窗名们()), ((派的, ['首页']), ['首页-甲']))


class 关一格(排格台):
    def test_关掉中间的_剩下的重新分匀(self):
        self.开('甲', '乙', '丙', 组长='长')
        self.关('乙')
        self.assertEqual(self.排(), {'长': (0, 0, .55, 1), '甲': (.55, 0, .45, .5), '丙': (.55, .5, .45, .5)})
        self.关('长')
        self.assertEqual(self.排(), {'甲': (0, 0, 1, .5), '丙': (0, .5, 1, .5)})

    def test_用户自己拖过大小的_关了一个也不动别的(self):
        self.开('甲', '乙', 组长='长')
        self.拖(.7)
        self.关('甲')
        self.assertEqual(self.排(), {'长': (0, 0, .7, 1), '乙': (.7, 0, .3, 1)})

    def test_调边线没成_不耽误关(self):
        self.开('甲', '乙', '丙', 组长='长')
        self.台.规矩(不让调=True)
        self.关('乙')
        self.assertEqual(self.窗名们(), ['首页-长', '首页-甲', '首页-丙'])


class 收空壳(排格台):
    """最后一格关了，标签自己就没了，会话 Rex 却留着。只收空的，只收叫这个名字的。"""

    def test_一个个都关了_那个会话跟着没_总控的不动(self):
        self.开('甲', 组长='长')
        self.关('甲', '长')
        self.assertEqual(self.会话们(), [(总控的, ['总控'])])
        self.assertEqual(self.手.等(), {'话': '', '盯着': False})
        self.开('乙', 组长='头')
        self.assertEqual(self.排(), {'头': (0, 0, .55, 1), '乙': (.55, 0, .45, 1)}, '同名的小组再开一回，是新的一屏')

    def test_还有别的组在_不收(self):
        self.开('甲')
        self.开('乙', 组='样式')
        self.关('甲')
        self.assertEqual(self.会话们(), [(总控的, ['总控']), (派的, ['样式'])])

    def test_用户自己关的_也收(self):
        self.开('甲')
        self.台.关掉('首页-甲')
        self.assertIn('多半是用户自己关的', self.手.等()['话'])
        self.assertEqual(self.会话们(), [(总控的, ['总控'])])

    def test_总控没开着_没人来问_看板自己隔一阵看一眼(self):
        self.手.收摊隔 = 0
        self.开('甲')
        self.台.关掉('首页-甲')
        with self.总.有人看():
            self.等到(lambda: self.会话们() == [(总控的, ['总控'])])

    def test_里面还有用户自己的标签_不收_等他也关了(self):
        self.开('甲')
        他的 = {'id': 'block:用户的', '名': 'zsh', '死了': False, '命令': []}
        with 状态(self.台.夹) as 样:
            样['会话'][1]['窗'].append({'id': 'window:用户的', '名': '我的', '格': [他的], '排': {'block_id': 他的['id']}})
        self.关('甲')
        self.手.收摊()
        self.assertEqual(self.会话们()[1:], [(派的, ['我的'])])
        self.台.关掉('我的')
        self.手.收摊隔 = 0
        self.手.收摊()
        self.assertEqual(self.会话们()[1:], [])

    def test_那一屏里还有用户自己拆的格_不动它(self):
        self.开('甲', 组长='长')
        with 状态(self.台.夹) as 样:
            窗, 他的 = 样['会话'][1]['窗'][0], {'id': 'block:用户的', '名': 'zsh', '死了': False, '命令': []}
            窗['格'].append(他的)
            窗['排'] = {'split': {'direction': 'vertical', 'ratio': .5, 'before': 窗['排'], 'after': {'block_id': 'block:用户的'}}}
        self.关('甲', '长')
        self.assertEqual((self.会话们()[1:], self.窗名们()), ([(派的, ['首页'])], ['zsh']))

    def test_单拎出来没放在标签里的格_也算有人(self):
        self.开('甲')
        with 状态(self.台.夹) as 样:
            样['会话'][1]['单拎'] = [{'id': 'block:用户的', '名': 'zsh', '死了': False, '命令': []}]
        self.关('甲')
        self.assertEqual(self.会话们()[1:], [(派的, [])])

    def test_别的会话空着也不碰_总控自己的也是(self):
        self.开('甲')
        with 状态(self.台.夹) as 样:
            样['会话'].append({'id': 'session:用户的', '名': '写作', '窗': []})
        self.台.关掉('总控')
        self.关('甲')
        self.assertEqual(self.会话们(), [(总控的, []), ('写作', [])])

    def test_没收成_不耽误关_下回再收(self):
        self.开('甲')
        self.台.规矩(不让收=True)
        self.assertIn('关了 首页-甲', self.手.关('甲', '测试')['话'])
        self.assertEqual(self.会话们()[1:], [(派的, [])])
        self.台.规矩(不让收=False)
        self.手.收摊()
        self.assertEqual(self.会话们()[1:], [])

    def test_正有命令在开人_这一眼不看_免得把刚开进去的带走(self):
        self.开('甲')
        self.台.关掉('首页-甲')
        with self.手.账.拿着():
            self.手.收摊()
        self.assertEqual(self.会话们()[1:], [(派的, [])])

    def test_只看的时候不收(self):
        with unittest.mock.patch.object(self.手, '收摊') as 收, self.总.有人看():
            self.总.只看, 从 = True, len(self.推的)
            self.等到(lambda: len(self.推的) > 从 + 2)
            收.reset_mock()
            从 = len(self.推的)
            self.等到(lambda: len(self.推的) > 从 + 2)
            self.assertFalse(收.called)
            self.总.只看 = False
            self.等到(lambda: 收.called)


class 总控来了又走(排格台):
    def test_总控关了人还在_再叫它来_回到原来的会话_不认错人(self):
        self.开('甲', 组长='长')
        self.台.关掉('总控')
        self.assertEqual(self.现()['态'], '没开')
        self.总.叫它来()
        self.assertEqual(self.会话们(), [(总控的, ['总控']), (派的, ['首页'])])
        self.assertEqual((self.总.表.表['格'], self.开着几个()), (self.台.克格('总控'), 2))

    def test_总控没开着_人照样开得出来_它的空会话不动(self):
        self.台.关掉('总控')
        self.开('甲', 组长='长')
        self.assertEqual(self.会话们(), [(总控的, []), (派的, ['首页'])])

    def test_一个会话都没有_只开人的那个(self):
        self.台.关掉('总控')
        self.台.改状态(会话=[])
        self.开('甲', 组长='长')
        self.assertEqual((self.会话们(), self.窗名们()), ([(派的, ['首页'])], ['首页-长', '首页-甲']))


if __name__ == '__main__':
    unittest.main()
