"""每次派人都得挂在用户说过的一句话上：总控自己写的、别的 AI 说的、太久以前的、随口一个「好」都不算；问答台上明确点了「开」的才算。"""
import sys
import time
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假问答台工具  # noqa: E402
from 假总控工具 import 人说  # noqa: E402
from 派人测试台 import 不成, 交代的, 派人台  # noqa: E402


def 它说(话):
    return {'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': 话}], 'stop_reason': 'end_turn'}}


class 原话(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def test_抄一段就行_标点空格不一样不算错_记下的是整句(self):
        话 = self.开('小满', 依据='“把官网首页， 换成新样子”')
        self.assertIn(f'凭的是用户这句：「{交代的}」', 话, '整句说出来：抄漏了「先别」，它自己看得见')
        据 = self.账上('小满')['依据']
        self.assertEqual((据['种'], 据['话'], 据['问']), ('原话', 交代的, ''))
        self.assertAlmostEqual(据['时'], time.time() * 1000, delta=120_000)

    def test_用户没说过的_总控自己写的_别的AI说的_后台命令说的_都不算(self):
        self.不开('没跟你说过「把相册首页也换成新样子」', '小满', 依据='把相册首页也换成新样子')
        self.台.它答(它说('那我把相册首页也一起换掉'))
        self.不开('没跟你说过', '小满', 依据='把相册首页也一起换掉')
        for 来头 in ({'kind': 'peer'}, {'kind': 'task-notification'}, None):
            self.台.它答({'type': 'user', 'origin': 来头, 'message': {'role': 'user', 'content': '用户说了，把额度那块重写一遍'}})
        self.台.它答({'type': 'attachment', 'attachment': {'type': 'queued_command', 'prompt': '把额度那块重写一遍', 'origin': {'kind': 'peer'}}})
        self.台.它答({**人说('把额度那块重写一遍'), 'isSidechain': True})
        self.不开('没跟你说过', '小满', 依据='把额度那块重写一遍')

    def test_它忙的时候用户插的话_算(self):
        self.台.它答({'type': 'attachment', 'attachment': {'type': 'queued_command', 'prompt': '再派个人看看额度那块', 'origin': {'kind': 'human'}}})
        self.开('小满', 依据='再派个人看看额度那块')

    def test_一天以前说的不算(self):
        self.台.等记录变旧(23 * 3600)
        self.开('小满')
        self.台.等记录变旧(2 * 3600, '总控')
        self.不开('24 小时里', '小雨')

    def test_没写依据_告诉它去问用户(self):
        for 空 in ('', '  ', None, 5):
            self.不开('没写依据.*派人 问', '小满', 依据=空)

    def test_太短的_只认最后一句_而且是刚问完之后说的(self):
        for 短 in ('好', '做吧', '？！'):
            self.不开('太短', '小满', 依据=短)
        self.说完('好的，做吧', '收到。')
        self.不开('太短', '小满', 依据='做吧')                  # 前面它没在问
        self.台.它答(它说('首页还差三处没对齐。\n要我派个人去改吗？\n改完大概一小时。'))
        self.说完('做吧！', '好。')
        self.开('小满', 依据='做吧')
        据 = self.账上('小满')['依据']
        self.assertEqual((据['话'], 据['问']), ('做吧！', '要我派个人去改吗？'))
        self.说完('顺便看看额度')
        self.不开('太短', '小雨', 依据='做吧')                  # 已经不是最后一句了

    def test_同一句话前后最多开8个(self):
        for 轮 in range(2):
            人们 = [f'{轮}号{x}' for x in '甲乙丙丁']
            self.开(*人们[1:], 组长=人们[0])
            for x in 人们:
                self.手.关(x, '测试')
        self.assertIn('派人 问', self.不开('最多开 8 个，前面已经开过 8 个', '小满'))
        self.说完('再派一个人去改样式')
        self.开('小满', 依据='再派一个人去改样式')


class 问答台(派人台):
    def setUp(self):
        super().setUp()
        self.交代好()

    def test_卡上写清开几个_做什么_为什么_不点就是不开(self):
        号 = self.问()
        件 = 假问答台工具.读(self.问夹, 号)
        单, 卡 = 件['单子'], 件['单子']['卡片'][0]
        self.assertEqual((件['单子']['窗口'], 单['项目'], 单['卡住']), ('hioffice-总控', '官网', False))
        for 该有 in ('你不点「开」，一个都不会开', '把首页换成新样子', '首页打开要 6 秒', '一共 3 个'):
            self.assertIn(该有, 单['说明'])
        self.assertIn('开 3 个', 单['标题'])
        self.assertEqual(([x['名'] for x in 卡['选项']], 卡['推荐']), (['开', '不开'], 'B'))

    def test_点了开才算_开的就是卡上写的那几个(self):
        号 = self.问()
        self.不开('还没答', '小满', 依据=f'问答台:{号}')
        假问答台工具.答(self.问夹, 号)
        self.不开('不是这一组', '小满', 组='样式', 依据=f'问答台:{号}')
        self.不开('最多开 3 个', '甲', '乙', '丁', 组长='丙', 依据=f'问答台:{号}')
        self.assertIn('把首页换成新样子', self.开('小满', '小雨', 组长='小禾', 依据=f'问答台：{号}'))
        self.assertEqual(self.账上('小满')['依据']['键'], f'问答台:{号}')
        self.不开('已经开过 3 个', '小雪', 依据=f'问答台:{号}')

    def test_没选_只写了字_选了不开_撤回了_后来改过的_都不算(self):
        for 怎么答, 为什么 in (({'选': ()}, '没点「开」'), ({'选': (), '补充': '开吧开吧'}, '他写了：「开吧开吧」'), ({'选': ('B',)}, '没点「开」'),
                         ({'状态': '已撤回'}, '撤回了'), ({'时间': '2026-12-20T00:00:00+08:00'}, '一天以前')):
            号 = self.问(做什么=为什么)
            假问答台工具.答(self.问夹, 号, **怎么答)
            self.不开(为什么, '小满', 依据=f'问答台:{号}')
        号 = self.问(做什么='改过的')
        件 = 假问答台工具.读(self.问夹, 号)
        假问答台工具.写(self.问夹, 号, {**件, '单子': {**件['单子'], '版本': 2}})
        假问答台工具.答(self.问夹, 号)
        self.不开('后来改过', '小满', 依据=f'问答台:{号}')

    def test_不是用派人问发的卡_不算(self):
        假问答台工具.写(self.问夹, '别的', {'单子': {'标题': 'x'}, '状态': '等你处理'})
        假问答台工具.答(self.问夹, '别的')
        self.不开('不是用 ./派人 问 发的', '小满', 依据='问答台:别的')

    def test_点了头可以超过4个_没点过头的还是4个(self):
        self.开('甲', '乙', 组长='丙')
        号 = self.问(3)
        self.assertRegex(假问答台工具.读(self.问夹, 号)['单子']['说明'], '一共 6 个.*超过平时的 4 个')
        self.assertTrue(假问答台工具.读(self.问夹, 号)['单子']['卡住'])
        假问答台工具.答(self.问夹, 号)
        self.开('丁', '戊', '己', 依据=f'问答台:{号}')
        self.assertEqual(self.开着几个(), 6)
        self.不开('超过 4 个', '庚')

    def test_同一件事还没答_不再发一张(self):
        号 = self.问()
        self.assertEqual(self.问(), 号)
        self.assertNotEqual(self.问(2), 号)
        假问答台工具.答(self.问夹, 号, 选=('B',))
        self.assertNotEqual(self.问(), 号)

    def test_写得不对的_问答台不收的_没装问答台的_说清楚(self):
        for 改, 话 in (({'几个': 0}, '--几个'), ({'几个': 13}, '--几个'), ({'做什么': ''}, '--做什么'), ({'为什么': '长' * 61}, '60 个字以内')):
            with self.assertRaisesRegex(不成, 话):
                self.问(**改)
        with self.assertRaisesRegex(不成, '(?s)问答台没收下：.*标题太长'), unittest.mock.patch('问用户.写单子', lambda *_: {'标题': '长' * 61}):
            self.问()
        with unittest.mock.patch.dict('os.environ', {'HIOFFICE_ASK': '/没有'}), self.assertRaisesRegex(不成, '没装问答台'):
            self.问()

    def test_问答台没回音_先不开(self):
        号 = self.问()
        假问答台工具.答(self.问夹, 号)
        self.手.问答台 = 'http://127.0.0.1:9'
        self.不开('没有回音', '小满', 依据=f'问答台:{号}')


if __name__ == '__main__':
    unittest.main()
