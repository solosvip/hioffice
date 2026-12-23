"""用户自己的定时任务跑成没有：哪些算他的、怎样算没成、从日志里认出连着哪几回。系统那头是假的。"""
import datetime
import os
import plistlib
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 任务日志  # noqa: E402
import 定时任务  # noqa: E402

天 = datetime.timedelta(days=1)


class 有任务夹(unittest.TestCase):
    def setUp(self):
        临时 = tempfile.TemporaryDirectory()
        self.addCleanup(临时.cleanup)
        self.夹, self.系统 = Path(临时.name), {}
        self.回数, self.开机 = {}, 0
        self.源 = 定时任务.任务源(self.夹, 问=lambda: self.系统, 回数=lambda 号: self.回数.get(号, 1), 开机=lambda: self.开机)

    def 放(self, 号, 在跑=False, 码=0, 日志=None, **单):
        if 日志 is not None:
            单['StandardErrorPath'] = str(self.夹 / f'{号}.log')
            Path(单['StandardErrorPath']).write_text(日志, encoding='utf-8')
        (self.夹 / f'{号}.plist').write_bytes(plistlib.dumps({'Label': 号, 'ProgramArguments': ['/usr/bin/python3', '活.py'], **单}))
        self.系统[号] = (在跑, 码)

    def 看(self):
        self.源.看()
        return {x['号']: x for x in self.源.们}


class 哪些算好着(有任务夹):
    def test_跑成的正开着的算好_没成的没开着的不算(self):
        self.放('a.跑成了')
        self.放('a.正开着', 在跑=True, 码=-15, KeepAlive=True)
        self.放('a.没跑成', 码=1, StartInterval=60)
        self.放('a.该开着', 码=0, KeepAlive=True)
        self.assertEqual({k: v['态'] for k, v in self.看().items()}, {'a.跑成了': '好', 'a.正开着': '好', 'a.没跑成': '没跑成', 'a.该开着': '没开着'})

    def test_别家软件自带的_没装进系统的_写坏的单子都不看(self):
        self.放('b.浏览器更新', 码=1, ProgramArguments=['/Applications/某某.app/Contents/MacOS/更新'])
        self.放('b.自己的', 码=1, Program='/某处/Python.app/Contents/MacOS/Python')        # 开门的解释器在应用里，跑的还是自己的脚本
        self.放('b.关掉的', 码=1)
        del self.系统['b.关掉的']
        (self.夹 / '坏的.plist').write_text('不是单子')
        (self.夹 / '没名字.plist').write_bytes(plistlib.dumps({'ProgramArguments': ['x']}))
        self.assertEqual(list(self.看()), ['b.自己的'])

    def test_系统问不出来是None_不当成都好着(self):
        def 坏():
            raise subprocess.TimeoutExpired('launchctl', 10)
        self.放('a.跑成了')
        self.看()
        self.源.问 = 坏
        self.源.看()
        self.assertIsNone(self.源.们)

    def test_名字去掉前头的网址和用户名(self):
        self.assertEqual([定时任务.叫什么(x, 'me') for x in ('com.me.补刊', 'com.me2.补刊', 'top.别家.同步', '问答台.开机启动', '补刊')],
                         ['补刊', '补刊', '别家.同步', '问答台.开机启动', '补刊'])


class 从哪天起(有任务夹):
    """每周同一天的任务；日志每行开头写时间。"""

    def setUp(self):
        super().setUp()
        self.点 = datetime.datetime.now().replace(microsecond=0) - datetime.timedelta(hours=1)
        self.定 = {'Weekday': self.点.isoweekday() % 7, 'Hour': self.点.hour, 'Minute': self.点.minute}

    def 回(self, 几周前, 收尾):
        开头 = self.点 - 7 * 几周前 * 天
        return f'{开头:%Y-%m-%d %H:%M:%S} 开始看\n{开头 + datetime.timedelta(seconds=5):%Y-%m-%d %H:%M:%S} {收尾}\n'

    def 毫秒(self, 几周前):
        return int((self.点 - 7 * 几周前 * 天).timestamp() * 1000)

    def test_往回数_收尾一样的才算连着没成(self):
        self.放('c.补刊', 码=1, StartCalendarInterval=self.定,
               日志=self.回(3, '没有完成：缺 5 期') + self.回(2, '补好了') + self.回(1, '没有完成：缺 7 期') + self.回(0, '没有完成：缺 14 期'))
        条 = self.看()['c.补刊']
        self.assertEqual((条['话'], 条['几次']), ('没有完成：缺 14 期', [self.毫秒(1), self.毫秒(0)]))

    def test_没日志的_日志是老早写的_按最近那个点算(self):
        self.放('c.没日志', 码=1, StartCalendarInterval=self.定)
        self.放('c.旧日志', 码=1, StartCalendarInterval=[self.定], 日志=self.回(2, '出错了'))
        早 = time.time() - 14 * 86400
        os.utime(self.夹 / 'c.旧日志.log', (早, 早))
        for 条 in self.看().values():
            self.assertEqual((条['话'], 条['动'], [t // 60000 for t in 条['几次']]), ('', None, [self.毫秒(0) // 60000]))

    def test_隔几秒就跑的数不清几回_只给最后一句(self):
        self.放('c.常跑', 码=1, StartInterval=60, 日志='一堆\nValueError: 网断了\n')
        条 = self.看()['c.常跑']
        self.assertEqual((条['几次'], 条['话']), ([], 'ValueError: 网断了'))


class 读日志(unittest.TestCase):
    def 看(self, 字, 现在=None):
        with tempfile.TemporaryDirectory() as 夹:
            路 = Path(夹) / 'a.log'
            路.write_text(字, encoding='utf-8')
            return 任务日志.看(路, 现在 or int(time.time() * 1000))

    def test_写的时间在将来_多半是别的时区_不拿来数(self):
        明天 = datetime.datetime.now() + 天
        self.assertEqual(self.看(f'{明天:%Y-%m-%d %H:%M:%S} 出错了\n'), ('出错了', []))

    def test_空的_太长的_报错带了好几行的(self):
        self.assertEqual(self.看(''), ('', []))
        self.assertEqual(len(self.看('长' * 500)[0]), 任务日志.最长)
        话, 几次 = self.看('[2026-01-05 09:00:00] 开始\nTraceback\nKeyError: 1\n[2026-01-12 09:00:00] 开始\nTraceback\nKeyError: 2\n')
        self.assertEqual((话, len(几次)), ('KeyError: 2', 2))

    def test_几个日志里挑最后写过的_空的不算(self):
        with tempfile.TemporaryDirectory() as 夹:
            甲, 乙, 空 = (Path(夹) / x for x in '甲乙空')
            for f, 字, 早 in ((甲, 'a', 100), (乙, 'b', 50), (空, '', 0)):
                f.write_text(字)
                os.utime(f, (time.time() - 早,) * 2)
            self.assertEqual(任务日志.最新的([str(甲), str(乙), str(空), None, '/没有'])[0], str(乙))
            self.assertEqual(任务日志.最新的([None]), (None, None))



class 上回跑成没有(有任务夹):
    """每天一次、一小时前刚到过点的任务。"""

    def 上回(self, 几分钟前=60, **改):
        点 = datetime.datetime.now().replace(second=0, microsecond=0) - datetime.timedelta(minutes=几分钟前)
        self.放('d.备份', StartCalendarInterval={'Hour': 点.hour, 'Minute': 点.minute}, **改)
        条 = self.看()['d.备份']
        self.assertEqual((条['上'], 条['下'] > time.time() * 1000), (int(点.timestamp() * 1000), True))
        return 条['上回']

    def test_看退出码(self):
        self.assertEqual([self.上回(), self.上回(码=1)], ['好', '坏'])

    def test_正跑着_刚到点还没跑起来_说不准(self):
        self.assertEqual([self.上回(在跑=True), self.上回(几分钟前=0)], [None, None])

    def test_从没跑过的退出码也是0_不当成跑成了(self):
        self.回数 = {'d.备份': 0}
        self.assertIsNone(self.上回())

    def test_到点时关着机_不拿开机后那一回充数(self):
        self.开机 = time.time() - 600
        self.assertIsNone(self.上回())


class 起名(unittest.TestCase):
    def test_用户起了的用他的_没起的用代号(self):
        们 = [{'号': 'com.me.a', '名': 'a'}, {'号': 'com.me.b', '名': 'b'}]
        self.assertEqual(定时任务.取名(们, {'com.me.a': {'名': '收推文', '干什么': '存成笔记'}, 'com.me.b': {'名': '', '干什么': ''}}),
                         [{'号': 'com.me.a', '名': '收推文', '干': '存成笔记'}, {'号': 'com.me.b', '名': 'b', '干': ''}])
        self.assertIsNone(定时任务.取名(None, {}))


if __name__ == '__main__':
    unittest.main()
