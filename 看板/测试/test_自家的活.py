"""总控定的活在「定时任务」和「出问题」里是什么样：从装进系统、系统报退出码，一直走到画面要的那份。系统是假的，账是真的那本。"""
import datetime
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假系统定时 as 假  # noqa: E402
import 定时任务  # noqa: E402
import 定时账  # noqa: E402
import 来源  # noqa: E402
import 快照  # noqa: E402
import 活单  # noqa: E402
import 自家的活  # noqa: E402
import 装定时  # noqa: E402
from 北京时间 import 日, 零点  # noqa: E402
from 总控送话 import 此刻  # noqa: E402

说过 = '以后每天晚上八点帮我写一份日报'
全名 = 装定时.牌头 + 'a1b2c3d4'


class 台(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.根 = Path(夹.name).resolve()
        self.资料 = self.根 / '资料'
        (self.根 / 'Documents/日报').mkdir(parents=True)
        换 = mock.patch.dict(os.environ, {'HOME': str(self.根), 'HIOFFICE_LAUNCHCTL': str(假.程序(self.根))})
        换.start()
        self.addCleanup(换.stop)
        self.活 = {'号': 'a1b2c3d4', '名': '写日报', '每': '每天 0:00', '依据': {'话': 说过, '时': 5}, '加于': 1, '停于': 0, '试于': 0,
                  '在做': None, '留着': None, '回们': []}
        系统 = 装定时.系统定时(self.资料)
        系统.装(self.活, 此刻())
        定时账.活单(self.资料, self.活).write_text(活单.样子, encoding='utf-8')
        self.账 = 定时账.定时账(self.资料)
        self.记账()

    def 记账(self, *回们):
        """回们：（几天前的零点那一班, 成没成, 说了什么）。"""
        今天 = 零点(此刻())
        with self.账.拿着() as 表:
            self.活['回们'] = [{'点': 今天 - 前 * 日, '始': 今天 - 前 * 日, '止': 今天 - 前 * 日 + 1000, '成': 成, '话': 话, '文件': ''} for 前, 成, 话 in 回们]
            表['活们'] = [self.活]

    def 源(self, 码=0, 在跑=False):
        源 = 来源.来源('http://127.0.0.1:9', self.资料, 登记夹=self.根 / '登记', 占用夹=self.根 / '占用', 家=self.根)
        self.addCleanup(源.停)
        源.任务.问 = lambda: 定时任务.认名单(f'PID\tStatus\tLabel\n{77 if 在跑 else "-"}\t{码}\t{全名}\n')
        源.任务.回数 = lambda 号: 1
        源.任务.开机 = lambda: 0
        源.任务.看()
        return 源

    def 画面(self, **系统):
        self.份 = 快照.合成(self.源(**系统).料(), 此刻())
        一样, = self.份['定时']['们']
        return 一样

    def 日志(self, 话, 早=0):
        """到点.py 往日志里写的那句；早：几秒以前写的。"""
        路 = 定时账.日志(self.资料, self.活)
        刻 = datetime.datetime.now() - datetime.timedelta(seconds=早)
        路.write_text(f'{刻:%Y-%m-%d %H:%M:%S} {话}\n', encoding='utf-8')
        os.utime(路, (刻.timestamp(), 刻.timestamp()))


class 平常(台):
    def test_名字_干什么_用户的原话_都从账和活单来(self):
        样 = self.画面()
        self.assertEqual((样['名'], 样['干'], 样['自家']['说过'], 样['自家']['后来']), ('写日报', 活单.认(活单.样子, self.资料)['干'], 说过, None))
        self.assertTrue(样['干'])
        self.assertEqual(样['自家']['夹'], str(self.资料 / '总控/到点的活/写日报'))
        self.assertEqual((样['自家']['回们'], 样['话']), ([], ''))

    def test_后来改过的_两句都给_只答了一个行的带上问他的那句(self):
        with 定时账.定时账(self.资料).拿着() as 表:
            表['活们'][0].update(改据={'话': '行', '时': 9, '问': '改成每天九点，行吗？'})
        家 = self.画面()['自家']
        self.assertEqual((家['说过'], 家['后来']), (说过, {'话': '改成每天九点，行吗？——行', '时': 9}))

    def test_不用用户去填名字(self):
        源 = self.源()
        源.存回去(快照.合成(源.料(), 此刻()))
        self.assertFalse((self.资料 / '定时任务名字.json').exists())

    def test_成了也说一句_最近五回新的在前(self):
        self.记账(*[(前, True, f'{前} 天前写好了') for 前 in range(6, -1, -1)])
        样 = self.画面()
        self.assertEqual((样['态'], 样['话']), ('好', '0 天前写好了'))
        self.assertEqual([x['话'] for x in 样['自家']['回们']], [f'{i} 天前写好了' for i in range(5)])
        self.assertNotIn('定时任务', [x['类'] for x in self.份['出问题']['毛病']])

    def test_看板没开着的那几天_照账填上(self):
        self.记账((5, True, ''), (4, False, '额度用完了'), (3, True, ''), (1, True, ''), (0, True, ''))
        self.assertEqual(self.画面()['前几天'], ['没记', '好', '坏', '好', '没记', '好'])

    def test_改过钟点的_前几天还认得(self):
        self.记账((2, False, 'x'), (1, True, ''))
        with self.账.拿着() as 表:
            for 回 in 表['活们'][0]['回们']:
                回['点'] += 3600_000 * 5                                     # 那时候定的是早上五点
        self.assertEqual(self.画面()['前几天'][-2:], ['坏', '好'])


class 没成的(台):
    def 毛病(self):
        return [x for x in self.份['出问题']['毛病'] if x['类'] == '定时任务']

    def test_连着没成几回_为什么_都写得出(self):
        self.记账((3, True, ''), (2, False, '额度用完了'), (1, False, 'Rex 没开着'), (0, False, 'Rex 没开着'))
        self.日志('Rex 没开着', 早=(此刻() - 零点(此刻())) / 1000)
        样 = self.画面(码=1)
        self.assertEqual((样['态'], 样['话']), ('没跑成', 'Rex 没开着'))
        坏, = self.毛病()
        self.assertEqual((坏['名'], 坏['话'], len(坏['几次'])), ('写日报', 'Rex 没开着', 3))

    def test_电脑重开过_系统忘了_账上记着没成_照样报(self):
        self.记账((0, False, 'Rex 没开着'))
        self.assertEqual(self.画面(码=0)['态'], '没跑成')
        self.assertEqual([x['话'] for x in self.毛病()], ['Rex 没开着'])

    def test_这会儿正在重做_先不算没成(self):
        self.记账((0, False, 'Rex 没开着'))
        self.assertEqual(self.画面(在跑=True)['态'], '好')
        self.assertEqual(self.毛病(), [])

    def test_没跑到记账那一步_听系统日志的(self):
        self.记账((1, True, '写好了'))
        self.日志('找不到 hioffice，这件活没做')
        样 = self.画面(码=1)
        self.assertEqual((样['态'], 样['话']), ('没跑成', '找不到 hioffice，这件活没做'))


class 账和活单坏了(台):
    def test_活单改坏了_当时就说哪里不对(self):
        定时账.活单(self.资料, self.活).write_text('## 做什么\n\n写日报\n', encoding='utf-8')
        self.assertIn('能动哪几处', self.画面()['自家']['单错'])
        定时账.活单(self.资料, self.活).unlink()
        self.assertEqual(self.画面()['自家']['单错'], '活单读不到了')

    def test_账坏了_少写了一样_照系统说的画_不是整块没了(self):
        self.活.pop('依据')
        self.记账()
        self.assertEqual(self.画面()['号'], 全名)
        self.账.路径.write_text('{')
        self.assertNotIn('自家', self.画面())

    def test_不是总控定的_一个字都不动(self):
        们 = [{'号': 'com.me.save', '名': '收推文'}]
        self.assertIs(自家的活.对上(们, self.资料), 们)
        self.assertIsNone(自家的活.对上(None, self.资料))


if __name__ == '__main__':
    unittest.main()
