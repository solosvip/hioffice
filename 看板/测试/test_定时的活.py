"""总控定一件到点的活：加、改、看、试、停，隔一阵对一次表。系统的定时是假的（假系统定时.py），用户说过的话写在一份假记录里。"""
import datetime
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假系统定时 as 假  # noqa: E402
import 定时的活  # noqa: E402
import 定时账  # noqa: E402
import 活单  # noqa: E402
import 装定时  # noqa: E402
from 北京时间 import 北京, 日  # noqa: E402
from 总控连线 import 不成  # noqa: E402
from 总控送话 import 此刻  # noqa: E402

说过 = '以后每天晚上八点帮我写一份日报'


class 台(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.根 = Path(夹.name).resolve()
        self.资料, self.系统文件 = self.根 / '资料', self.根 / '系统.json'
        (self.根 / 'Documents/日报').mkdir(parents=True)
        换 = mock.patch.dict(os.environ, {'HOME': str(self.根), 'HIOFFICE_LAUNCHCTL': str(假.程序(self.根))})
        换.start()
        self.addCleanup(换.stop)
        self.记录 = self.根 / '记录.jsonl'
        self.用户说(说过)
        self.管 = 定时的活.定时的活(self.资料, lambda: self.记录)
        self.管.系统.隔 = 0

    def 用户说(self, 话):
        条 = {'type': 'user', 'timestamp': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z'),
             'origin': {'kind': 'human'}, 'message': {'role': 'user', 'content': 话}}
        with self.记录.open('a', encoding='utf-8') as f:
            f.write(json.dumps(条, ensure_ascii=False) + '\n')

    def 它说(self, 话):
        with self.记录.open('a', encoding='utf-8') as f:
            f.write(json.dumps({'type': 'assistant', 'message': {'role': 'assistant', 'content': [{'type': 'text', 'text': 话}]}}, ensure_ascii=False) + '\n')

    def 加(self, 名='写日报', **改):
        return self.管.加({'依据': 说过, '名': 名, '每': '每天 20:00', '活单': 活单.样子, **改})['话']

    def 不成(self, 为什么, 做):
        with self.assertRaises(不成) as 错:
            做()
        self.assertRegex(错.exception.话, 为什么)

    def 装着(self):
        return 假.看(self.系统文件)['装着']

    def 活们(self):
        return self.管.账.读()['活们']

    def 在跑(self, 跑=True):
        样 = 假.看(self.系统文件)
        for x in 样['装着'].values():
            x['在跑'] = 跑
        假.摆(self.系统文件, 样)


class 加一件(台):
    def test_装进系统_记上凭哪句话_活单放好(self):
        话 = self.加()
        活, = self.活们()
        self.assertEqual(list(self.装着()), [装定时.牌头 + 活['号']])
        self.assertEqual((活['依据']['话'], 活['每'], 活['回们']), (说过, '每天 20:00', []))
        self.assertEqual((self.资料 / '总控/到点的活/写日报/活单.md').read_text(encoding='utf-8'), 活单.样子)
        self.assertTrue(os.access(self.资料 / '总控/到点', os.X_OK), '系统到点要跑的小脚本没写')
        self.assertRegex(话, r'每天 20:00（北京时间），头一回是 \d+ 月 \d+ 日（周.）20:00')
        self.assertIn(str(self.根 / 'Documents/日报'), 话)

    def test_圈里有会自己跑的脚本_照装_跟用户说哪几处除外(self):
        脚本 = self.根 / 'Documents/日报/bin/钩子.py'
        脚本.parent.mkdir()
        脚本.write_text('')
        (self.根 / '.claude').mkdir()
        (self.根 / '.claude/settings.json').write_text(json.dumps({'hooks': {'Stop': [{'hooks': [{'command': f'python3 {脚本}'}]}]}}), encoding='utf-8')
        话 = self.加()
        self.assertIn(f'除外，那是 AI 开工或者系统定时会自动跑的脚本：{脚本.parent}\n', 话.replace('。活单在', '\n活单在'))
        self.assertNotIn('.githooks', 话, '每个项目都有的那几处不念给用户听')

    def test_用户没说过的_不装(self):
        for 写的 in ('每天帮我把所有项目都重构一遍', '', '问答台:abc'):
            self.不成('依据|没跟你说过|不算', lambda: self.加(依据=写的))
        self.assertEqual((self.活们(), self.装着()), ([], {}))

    def test_写得不对的_不装_说清哪里不对(self):
        for 改, 为什么 in (({'名': '写 日报'}, '名字'), ({'名': '../跑出去'}, '名字'), ({'每': '晚上八点'}, '看不懂'), ({'活单': ''}, '没看到活单'),
                        ({'活单': '## 做什么\n\nx'}, '还缺')):
            self.不成(为什么, lambda: self.加(**改))
        self.assertEqual((self.活们(), self.装着()), ([], {}))

    def test_同名的不加第二件_停了的可以再加(self):
        self.加()
        self.不成('已经有一件叫「写日报」', self.加)
        self.管.停({'依据': 说过, '名': '写日报'})
        self.加()
        self.assertEqual((len(self.活们()), len(self.装着())), (2, 1))

    def test_系统没收下_账上也不留(self):
        样 = 假.看(self.系统文件)
        样['规矩']['坏'] = ['bootstrap']
        假.摆(self.系统文件, 样)
        self.不成('没收下', self.加)
        self.assertEqual(self.活们(), [])


class 加了以后(台):
    def setUp(self):
        super().setUp()
        self.加()

    def 做(self, 哪样, **料):
        return getattr(self.管, 哪样)({'依据': 说过, '名': '写日报', **料})['话']

    def test_改钟点_系统里跟着换(self):
        前 = next(iter(self.装着().values()))['单']['StartCalendarInterval']
        self.assertIn('改成 每天 21:30', self.做('改', 每='每天 21:30'))
        后 = next(iter(self.装着().values()))['单']['StartCalendarInterval']
        self.assertEqual((后[0]['Hour'] - 前[0]['Hour']) % 24 * 60 + 后[0]['Minute'] - 前[0]['Minute'], 90)

    def test_刚说的短话就能改_试_停_当初那句还留着(self):
        self.不成('太短', lambda: self.做('改', 依据='改成九点吧', 每='每天 21:00'))
        self.用户说('改成九点吧')
        self.不成('太短', lambda: self.加('另一件', 依据='改成九点吧'))              # 新装一件，光凭这句看不出要做什么
        self.做('改', 依据='改成九点吧', 每='每天 21:00')
        活, = self.活们()
        self.assertEqual((活['依据']['话'], 活['改据']['话']), (说过, '改成九点吧'))
        self.用户说('试一下')
        self.不成('太短', lambda: self.做('停', 依据='改成九点吧'))                  # 已经不是最后一句了
        self.做('试', 依据='试一下')
        self.用户说('好')
        self.不成('太短', lambda: self.做('停', 依据='好'))
        self.用户说('停了吧')
        self.做('停', 依据='停了吧')
        self.assertTrue(self.活们()[0]['停于'])

    def test_换活单不认随口一句_答它问的那句才算(self):
        """活单上写着它能动哪几处，换活单和新装一件一样要紧。"""
        新 = 活单.样子.replace('60', '30')
        self.用户说('挺好的')
        self.做('改', 依据='挺好的', 每='每天 21:00')
        self.不成('太短', lambda: self.做('改', 依据='挺好的', 活单=新))
        self.不成('太短', lambda: self.做('改', 依据='挺好的', 活单=新, 每='每天 22:00'))      # 夹在改钟点里也不行，钟点也没跟着改
        self.assertEqual(self.活们()[0]['每'], '每天 21:00')
        self.它说('能动的加上 ~/Documents/日报，行吗？')
        self.用户说('行')
        self.做('改', 依据='行', 活单=新)
        self.assertEqual(self.活们()[0]['改据']['问'], '能动的加上 ~/Documents/日报，行吗？')

    def test_正在做的时候改钟点_做完再换(self):
        self.在跑()
        self.assertIn('做完一小时内换成新的', self.做('改', 每='每天 21:30'))
        self.在跑(False)
        self.管.对表()
        self.assertEqual(next(iter(self.装着().values()))['单']['StartCalendarInterval'][0]['Minute'], 30)

    def test_改活单_用户改过的那份留在旁边(self):
        路 = self.资料 / '总控/到点的活/写日报/活单.md'
        路.write_text('用户改过的', encoding='utf-8')
        self.做('改', 活单=活单.样子.replace('60', '30'))
        self.assertIn('30', 路.read_text(encoding='utf-8'))
        self.assertEqual(路.with_name('活单（换掉的上一份）.md').read_text(encoding='utf-8'), '用户改过的')

    def test_改坏了的不动原来那份(self):
        self.不成('还缺', lambda: self.做('改', 活单='## 做什么\n\nx'))
        self.不成('看不懂', lambda: self.做('改', 每='晚上'))
        self.不成('没说改什么', lambda: self.做('改'))
        self.assertEqual((self.活们()[0]['每'], (self.资料 / '总控/到点的活/写日报/活单.md').read_text(encoding='utf-8')), ('每天 20:00', 活单.样子))

    def test_试一回_先记上再叫系统跑(self):
        self.做('试')
        self.assertTrue(self.活们()[0]['试于'])
        self.assertTrue(next(iter(self.装着().values()))['在跑'])
        self.不成('正在做', lambda: self.做('试'))

    def test_试不起来_不留着记号(self):
        样 = 假.看(self.系统文件)
        样['规矩']['坏'] = ['kickstart']
        假.摆(self.系统文件, 样)
        self.不成('没跑起来', lambda: self.做('试'))
        self.assertEqual(self.活们()[0]['试于'], 0, '留着的话，下一回到点会当成试')

    def test_系统里关着的_试不了_看得出来(self):
        样 = 假.看(self.系统文件)
        样['装着'].clear()
        假.摆(self.系统文件, 样)
        self.不成('系统里关着', lambda: self.做('试'))
        self.assertIn('在系统里关着', self.管.看()['话'])

    def test_停了_系统里没了_活单和结果留着(self):
        结果 = self.资料 / '总控/到点的活/写日报/结果/2026-12-23 2000.md'
        结果.write_text('写过的')
        self.做('停')
        self.assertEqual((self.装着(), 定时账.在用的(self.管.账.读())), ({}, []))
        self.assertTrue(结果.is_file() and (self.资料 / '总控/到点的活/写日报/活单.md').is_file())
        self.不成('现在一件都没有', lambda: self.做('停'))

    def test_正在做的时候停_这回做完_对表时再拿掉(self):
        self.在跑()
        self.assertIn('正在做的这一回会做完', self.做('停'))
        self.在跑(False)
        self.管.对表()
        self.assertEqual(self.装着(), {})

    def test_没有用户的话_改试停都不行(self):
        for 哪样 in ('改', '试', '停'):
            self.不成('没写依据', lambda: self.做(哪样, 依据='', 每='每天 21:00'))
        self.assertEqual(self.活们()[0]['每'], '每天 20:00')

    def test_看_下一回什么时候_上一回成没成(self):
        self.assertIn('还没跑过', self.管.看()['话'])
        with self.管.账.拿着() as 表:
            表['活们'][0]['回们'] = [{'点': 1, '始': 此刻(), '止': 此刻(), '成': False, '话': '额度用完了', '文件': ''}]
        self.assertRegex(self.管.看()['话'], r'(?s)「写日报」每天 20:00，下一回 .*20:00.*没成：额度用完了')


class 错过了和断了(台):
    """加的时候写「刚过去的那个钟点」，再把「改于」拨回昨天，就是电脑关着错过了一回的样子。"""
    def setUp(self):
        super().setUp()
        self.点 = 此刻() - 20 * 60_000
        刻 = datetime.datetime.fromtimestamp(self.点 / 1000, 北京)
        self.点 = int(刻.replace(second=0, microsecond=0).timestamp() * 1000)
        self.加(每=f'每天 {刻.hour}:{刻.minute:02d}')
        self.账上(改于=此刻() - 日)

    def 账上(self, **改):
        with self.管.账.拿着() as 表:
            表['活们'][0].update(改)

    def 补了(self):
        self.管.对表()
        return next(iter(self.装着().values()))['在跑']

    def test_关着机错过的_开了就补一回(self):
        self.assertTrue(self.补了())

    def test_做过了的_没做成的_都不补(self):
        for 成 in (True, False):
            self.账上(回们=[{'点': self.点, '始': self.点, '止': self.点 + 1, '成': 成, '话': '', '文件': ''}])
            self.assertFalse(self.补了(), '没做成的要用户看过再说，不自己一遍遍重来')

    def test_刚加的_刚改了钟点的_以前的点不算错过(self):
        self.账上(改于=此刻())
        self.assertFalse(self.补了())
        self.账上(改于=此刻() - 日, 按='每天 3:00')                              # 用户自己在账上改了钟点，没走命令
        self.assertFalse(self.补了())
        self.assertEqual(self.活们()[0]['按'], self.活们()[0]['每'])

    def test_刚到点_系统自己正要叫它_先不插手(self):
        self.管.等一等 = 3600_000
        self.assertFalse(self.补了())

    def test_系统里关着的不去叫它_以后又打开_关着时的点也不补(self):
        样 = 假.看(self.系统文件)
        原来, 样['装着'] = 样['装着'], {}
        假.摆(self.系统文件, 样)
        self.管.对表()
        假.摆(self.系统文件, {**假.看(self.系统文件), '装着': 原来})
        self.assertFalse(self.补了(), '是用户自己关的，不是错过')
        self.assertEqual([x for x in 假.看(self.系统文件)['流水'] if x.startswith('kickstart')], [])

    def test_做到一半断了电_记成没成_说得出为什么_不自己重来(self):
        self.账上(在做={'点': self.点, '始': self.点, '编号': 'x', '格': 'block:9', '文件': ''})
        self.在跑()
        self.管.对表()
        self.assertIn('正在做', self.管.看()['话'])
        self.assertEqual(self.活们()[0]['回们'], [], '真在做的不能记成断了')
        self.在跑(False)
        self.assertNotIn('正在做', self.管.看()['话'], '听系统的，不听账的')
        self.assertFalse(self.补了())
        活, = self.活们()
        self.assertEqual(([(x['点'], x['成']) for x in 活['回们']], 活['在做'], 活['留着']), ([(self.点, False)], None, {'编号': 'x', '格': 'block:9'}))
        self.assertIn('没成：做到一半断了，多半是电脑关机', self.管.看()['话'])

    def test_停了以后才发现断了的_也记上(self):
        self.账上(在做={'点': self.点, '始': self.点, '编号': '', '格': '', '文件': ''}, 停于=此刻())
        self.管.对表()
        self.assertEqual(self.活们()[0]['在做'], None)


class 对表(台):
    def test_看板一开就对一次_隔一阵再对(self):
        self.加()
        对了, 原 = threading.Semaphore(0), self.管.对表
        self.管.对表 = lambda: (原(), 对了.release())
        self.管.每隔 = .05
        self.管.开跑()
        self.addCleanup(self.管.停了.set)
        for _ in range(3):
            self.assertTrue(对了.acquire(timeout=30))

    def test_没用过的_系统都不去问_资料夹也不建(self):
        self.管.对表()
        self.assertEqual(假.看(self.系统文件)['流水'], [])
        self.assertFalse((self.资料 / '总控').exists())

    def test_账坏了_一条都不拿掉_记进日志(self):
        self.加()
        self.管.账.路径.write_text('{')
        话们 = []
        with mock.patch.object(定时的活, '记', 话们.append):
            self.管.每隔 = 60
            self.管.开跑()
            到 = time.monotonic() + 30
            while not 话们 and time.monotonic() < 到:
                time.sleep(.02)
            self.管.停了.set()
        self.assertIn('读不出来', 话们[0])
        self.assertEqual(len(self.装着()), 1)


if __name__ == '__main__':
    unittest.main()
