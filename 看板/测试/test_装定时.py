"""到点的活装进系统的定时、拿掉、隔一阵对一次表。系统是假的（假系统定时.py），单子写在临时文件夹里；真装真到点的那回在 GitHub 的 Mac 上走。"""
import datetime
import os
import plistlib
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import 假系统定时 as 假  # noqa: E402
import 定时任务  # noqa: E402
import 定时账  # noqa: E402
import 装定时  # noqa: E402
from 北京时间 import 北京  # noqa: E402
from 总控连线 import 不成  # noqa: E402

夏天, 冬天 = [int(datetime.datetime(2026, 月, 20, 12, tzinfo=北京).timestamp() * 1000) for 月 in (10, 12)]


def 活(名='写日报', 每='每天 20:00', 号='a1b2c3d4', **别的):
    return {'号': 号, '名': 名, '每': 每, '依据': None, '加于': 1, '停于': 0, '试于': 0, '在做': None, '留着': None, '回们': [], **别的}


class 台(unittest.TestCase):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.根 = Path(夹.name).resolve()
        self.资料, self.单子夹 = self.根 / '资料 夹', self.根 / 'LaunchAgents'
        self.系统文件 = self.根 / '系统.json'
        环 = mock.patch.dict(os.environ, {'TZ': 'America/Los_Angeles', 'HIOFFICE_LAUNCHCTL': str(假.程序(self.根))})
        环.start()
        time.tzset()
        self.addCleanup(time.tzset)
        self.addCleanup(环.stop)
        self.系统 = 装定时.系统定时(self.资料, self.单子夹)
        self.系统.隔 = 0

    def 装着(self):
        return 假.看(self.系统文件)['装着']

    def 改系统(self, 改):
        样 = 假.看(self.系统文件)
        改(样)
        假.摆(self.系统文件, 样)

    def 做过(self, 做):
        return [x for x in 假.看(self.系统文件)['流水'] if x.startswith(做)]

    def 钟(self, 号='a1b2c3d4'):
        return self.装着()[装定时.牌头 + 号]['单']['StartCalendarInterval']


class 装和拿掉(台):
    def test_装上去的单子_只写几点和哪一件(self):
        self.assertTrue(self.系统.装(活(), 冬天))
        单 = self.装着()['local.hioffice.timer.a1b2c3d4']['单']
        self.assertEqual(单['ProgramArguments'], ['/bin/sh', str(self.资料 / '总控/到点'), 'a1b2c3d4'])
        self.assertEqual((单['StartCalendarInterval'], 单['AssociatedBundleIdentifiers']), ([{'Hour': 4, 'Minute': 0}], 'local.hioffice'))
        self.assertTrue((self.资料 / '总控/到点的活/写日报/结果').is_dir(), '日志要写的地方没建，系统一句都留不下')
        self.assertEqual(单['StandardOutPath'], str(self.资料 / '总控/到点的活/写日报/日志.txt'))

    def test_定时任务那一块看得见它(self):
        self.系统.装(活(), time.time() * 1000)
        源 = 定时任务.任务源(self.单子夹, 0, 问=lambda: {x: (y['在跑'], y['码']) for x, y in self.装着().items()}, 回数=lambda 号: 0)
        源.看()
        self.assertEqual([(x['号'], x['类'], x['说法']) for x in 源.们], [('local.hioffice.timer.a1b2c3d4', '定点', '每天 20:00')])

    def test_刚拿掉时系统还不收_隔一下再来就收了(self):
        self.改系统(lambda 样: 样['规矩'].update(赖着=3))
        self.assertTrue(self.系统.装(活(), 冬天))
        self.assertEqual(len(self.做过('bootstrap')), 4)

    def test_一直不收_说清楚_单子也不留(self):
        self.改系统(lambda 样: 样['规矩'].update(坏=['bootstrap']))
        with self.assertRaisesRegex(不成, '没收下「写日报」'):
            self.系统.装(活(), 冬天)
        self.assertEqual(list(self.单子夹.iterdir()), [], '留着的话下次开机会自己装上')

    def test_正在跑的不重装也不拿掉(self):
        self.系统.装(活(), 冬天)
        self.系统.现在跑('a1b2c3d4')
        self.assertFalse(self.系统.装(活(每='每天 21:00'), 冬天))
        self.assertFalse(self.系统.拿掉('a1b2c3d4'))
        self.assertEqual((self.做过('bootout'), self.钟()), ([], [{'Hour': 4, 'Minute': 0}]))

    def test_拿掉以后_系统里和单子都没了_再拿一次也不报错(self):
        self.系统.装(活(), 冬天)
        self.assertTrue(self.系统.拿掉('a1b2c3d4'))
        self.assertEqual((self.装着(), list(self.单子夹.iterdir())), ({}, []))
        self.assertTrue(self.系统.拿掉('a1b2c3d4'))

    def test_系统没答上来_不当成一条都没有(self):
        self.改系统(lambda 样: 样['规矩'].update(坏=['list']))
        for 做 in (lambda: self.系统.装(活(), 冬天), lambda: self.系统.拿掉('a1b2c3d4'), lambda: self.系统.对表([活()], 冬天)):
            with self.assertRaisesRegex(不成, '没答上来'):
                做()
        self.assertEqual(self.做过('bootstrap'), [])


class 对表(台):
    def test_都对得上_什么都不动(self):
        self.系统.装(活(), 冬天)
        self.assertEqual(self.系统.对表([活()], 冬天), [])
        self.assertEqual((len(self.做过('bootstrap')), self.做过('bootout')), (1, []))

    def test_资料夹换一种写法传进来_不当成变了(self):
        self.系统.装(活(), 冬天)
        (self.根 / '别名').symlink_to(self.资料)
        self.assertEqual(装定时.系统定时(self.根 / '别名', self.单子夹).对表([活()], 冬天), [])

    def test_换了冬令时_照新的钟点重装(self):
        self.系统.装(活(), 夏天)
        self.assertEqual(self.钟(), [{'Hour': 5, 'Minute': 0}])
        self.assertEqual(len(self.系统.对表([活()], 冬天)), 1)
        self.assertEqual(self.钟(), [{'Hour': 4, 'Minute': 0}])

    def test_看板开着时换了时区_也跟着换(self):
        self.系统.装(活(), 冬天)
        os.environ['TZ'] = 'Asia/Shanghai'
        self.系统.对表([活()], 冬天)
        self.assertEqual(self.钟(), [{'Hour': 20, 'Minute': 0}])

    def test_正在跑的这回不动_跑完了下一回再换(self):
        self.系统.装(活(), 夏天)
        self.系统.现在跑('a1b2c3d4')
        self.assertEqual((self.系统.对表([活()], 冬天), self.钟()), ([], [{'Hour': 5, 'Minute': 0}]))
        self.改系统(lambda 样: 样['装着']['local.hioffice.timer.a1b2c3d4'].update(在跑=False))
        self.系统.对表([活()], 冬天)
        self.assertEqual(self.钟(), [{'Hour': 4, 'Minute': 0}])

    def test_用户在系统设置里关掉的_不替他打开_单子照样改对(self):
        self.系统.装(活(), 夏天)
        self.改系统(lambda 样: 样['装着'].clear())
        self.assertEqual(self.系统.对表([活()], 夏天), [])
        self.assertIn('关着', self.系统.对表([活()], 冬天)[0])
        self.assertEqual((self.装着(), len(self.做过('bootstrap'))), ({}, 1))
        单 = plistlib.loads((self.单子夹 / 'local.hioffice.timer.a1b2c3d4.plist').read_bytes())
        self.assertEqual(单['StartCalendarInterval'], [{'Hour': 4, 'Minute': 0}], '他再打开时，还是换令时前的钟点')

    def test_单子没了的补上_账上没有的拿掉(self):
        self.系统.装(活('旧的', 号='00000000'), 冬天)
        self.assertEqual(len(self.系统.对表([活()], 冬天)), 2)
        self.assertEqual(list(self.装着()), ['local.hioffice.timer.a1b2c3d4'])

    def test_别的资料夹装的_别家的_都不碰(self):
        别 = 装定时.系统定时(self.根 / '试用', self.单子夹)
        别.装(活(号='11111111'), 冬天)
        (self.单子夹 / 'local.hioffice.timer.写坏了.plist').write_text('不是单子')
        (self.单子夹 / 'com.别家.plist').write_text('不是单子')
        self.assertEqual(self.系统.对表([], 冬天), [])
        self.assertEqual((list(self.装着()), len(list(self.单子夹.iterdir()))), (['local.hioffice.timer.11111111'], 3))

    def test_一件写坏了_不耽误别的(self):
        出 = self.系统.对表([活('坏的', '晚上八点', '00000000'), 活()], 冬天)
        self.assertIn('「坏的」（晚上八点）没对上', 出[0])
        self.assertEqual(list(self.装着()), ['local.hioffice.timer.a1b2c3d4'])


class 小脚本(台):
    def 跑(self):
        return subprocess.run(['/bin/sh', str(装定时.小脚本(self.资料)), 'a1b2c3d4'], capture_output=True, encoding='utf-8', timeout=20)

    def test_带着资料夹和哪一件去叫应用里的那份(self):
        应用 = self.根 / "应 用's"
        应用.mkdir()
        (应用 / '到点.py').write_text('import sys; print(sys.argv[1:])')
        with mock.patch.object(装定时, '__file__', str(应用 / '装定时.py')), mock.patch.object(装定时, '脚本们', ('/没有', sys.executable)):
            装定时.写小脚本(self.资料)
        self.assertEqual(self.跑().stdout.strip(), str([str(self.资料), 'a1b2c3d4']))

    def test_应用没了_说清楚去哪里停_算没跑成(self):
        with mock.patch.object(装定时, '__file__', str(self.根 / '没了/装定时.py')):
            装定时.写小脚本(self.资料)
        果 = self.跑()
        self.assertEqual(果.returncode, 1)
        self.assertRegex(果.stdout, r'^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d 找不到 hioffice.*登录项')


class 账(台):
    def test_两边同时加_都留得下(self):
        账们 = [定时账.定时账(self.资料) for _ in range(8)]

        def 加(i):
            with 账们[i].拿着() as 表:
                表['活们'].append(活(号=str(i)))
        线们 = [threading.Thread(target=加, args=(i,)) for i in range(8)]
        for x in 线们:
            x.start()
        for x in 线们:
            x.join()
        self.assertEqual(sorted(x['号'] for x in 账们[0].读()['活们']), [str(i) for i in range(8)])

    def test_中途存过_又改回原样_盘上也是原样(self):
        本 = 定时账.定时账(self.资料)
        with 本.拿着() as 表:
            表['活们'].append(活(号='1'))
        with 本.拿着() as 表:
            表['活们'][0]['试于'] = 5
            本.存(表)
            表['活们'][0]['试于'] = 0
        self.assertEqual(本.读()['活们'][0]['试于'], 0)

    def test_读不出来_不当成一件都没有(self):
        本 = 定时账.定时账(self.资料)
        self.assertEqual(本.读(), {'活们': []})
        for 坏 in ('{', '[]', '{"活们": 3}'):
            本.路径.parent.mkdir(parents=True, exist_ok=True)
            本.路径.write_text(坏)
            with self.assertRaisesRegex(不成, '读不出来'):
                本.读()

    def test_停了的不算在用(self):
        self.assertEqual([x['号'] for x in 定时账.在用的({'活们': [活(号='1', 停于=5), 活(号='2')]})], ['2'])


if __name__ == '__main__':
    unittest.main()
