"""把话送给总控：三步先后、什么时候不送、排着、没送到、没做完就被关了。每一种情形照工单 29 的实测编。"""
import json
import sys
import time
import unittest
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
        self.总.说('谁在等我？')
        self.等到(lambda: self.短() == [('谁在等我？', '在做', '')])
        self.assertEqual(self.手(), [['send-key', '-b', self.格, 'ctrl+s'], ['send', '-b', self.格, '--', '谁在等我？'], ['send-key', '-b', self.格, 'enter']])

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

    def test_打字那一会儿它弹出一问_不按回车_不然就成了替你点(self):
        self.台.规矩(打字就弹=True)
        self.总.说('在吗')
        self.等到(lambda: self.短()[0][1] == '没送到')
        self.assertEqual([参[0] for 参 in self.手()], ['send-key', 'send'])
        self.assertIn('没按回车', self.短()[0][2])

    def test_反斜杠结尾_照样发出去(self):
        self.总.说('路径是 C:\\')
        self.等到(lambda: self.短() == [('路径是 C:\\', '在做', '')])

    def test_它在忙_自己排着_轮到了接着做(self):
        self.总.说('第一句')
        self.等到(lambda: self.短() == [('第一句', '在做', '')])
        self.台.改克(态='busy')
        self.总.说('第二句')
        self.等到(lambda: self.短() == [('第一句', '在做', ''), ('第二句', '排着', '')] and len(self.手()) == 6)
        self.assertEqual(len(self.总.手上), 0, '已经在它那里排着了，不归我们管')

    def test_前一句没送完_后一句在我们这儿排着(self):
        self.台.规矩(吞字=True)
        self.总.说('第一句')
        self.总.说('第二句')
        self.等到(lambda: len(self.手()) == 3)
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
        self.等到(lambda: len(self.手()) == 3)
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

    def test_答里说到的组_长名字先认(self):
        self.开好()
        self.说完('谁卡住了', '相册首页没人动，相册在等你。')
        self.assertEqual(self.现()['件们'][0]['提'], ['相册首页', '相册'])
        self.assertEqual(self.现()['件们'][0]['窗'], [])


if __name__ == '__main__':
    unittest.main()
