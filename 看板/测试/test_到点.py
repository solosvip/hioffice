"""到点自己开工：开窗、看着做完、关窗、记下成没成。Rex、claude 全是假的（假总控工具.py），家目录是临时的；真的 Claude Code 照不照这几样准，见工单 31 的实测。"""
import datetime
import json
import os
import subprocess
import sys
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 到点  # noqa: E402
import 定时账  # noqa: E402
import 总控连线  # noqa: E402
from 假总控工具 import 人说, 台面, 格们  # noqa: E402
from 人手连线 import 连人手  # noqa: E402
from 北京时间 import 北京  # noqa: E402
from 总控送话 import 此刻  # noqa: E402
from 派人测试台 import 派人台  # noqa: E402

单 = '## 做什么\n\n写一份日报\n\n## 能动哪几处\n\n- ~/日报\n\n## 做完写在哪\n\n日报里\n'
窗名 = '定时·写日报'


def 一件(名='写日报', 号='a1b2c3d4', **改):
    return {'号': 号, '名': 名, '每': '每天 20:00', '依据': None, '加于': 1, '停于': 0, '试于': 0, '在做': None, '留着': None, '回们': [], **改}


class 会做到点的:
    """摆一件活、像系统那样叫它一回。self.台 是假 Rex 和假 claude，self.夹 是资料夹。"""

    def 摆(self, *活们, 单=单):
        (self.台.家 / '日报').mkdir(exist_ok=True)
        self.台.规矩(一开就忙=True)
        self.账 = 定时账.定时账(self.夹)
        with self.账.拿着() as 表:
            表['活们'] = list(活们) or [一件()]
            for 活 in 表['活们']:
                定时账.结果夹(self.夹, 活).mkdir(parents=True, exist_ok=True)
                定时账.活单(self.夹, 活).write_text(单, encoding='utf-8')

    def 到点了(self, 号='a1b2c3d4', **拨):
        """在后面跑一回，返回等它跑完、拿结果的那个函数。拨：把哪几样时限拨短。"""
        回, 得 = 到点.一回(self.夹, 号), []
        for k, v in {'看隔': .03, '慢看隔': .03, '空位隔': .03, **拨}.items():
            setattr(回, k, v)
        线 = threading.Thread(target=lambda: 得.append(回.跑()), daemon=True)
        线.start()

        def 跑完():
            线.join(60)
            self.assertTrue(得, '一直没跑完')
            return 得[0]
        return 跑完

    def 等(self, 成, 秒=30):
        到 = time.monotonic() + 秒
        while not (得 := 成()):
            self.assertLess(time.monotonic(), 到, '等不到')
            time.sleep(.02)
        return 得

    def 活(self, 号='a1b2c3d4'):
        return next(x for x in self.账.读()['活们'] if x['号'] == 号)

    def 窗们(self):
        return [格['名'] for _, _, 格 in 格们(self.台.看())]

    def 开出来了(self):
        """等窗口开出来、账上也记着了。它一开就在忙。"""
        def 开了():
            做 = self.活()['在做'] or {}                           # 只读一次：分两次读，会把上一回的格和这一回的文件凑成一对，以为开好了
            return 做.get('格') and 做.get('文件')
        self.等(开了)

    def 写结果(self, 话='写了 3 个项目的日报。', 停=True):
        Path(self.活()['在做']['文件']).write_text(f'正文\n\n## 结果\n\n{话}\n', encoding='utf-8')
        if 停:
            self.台.改克(窗名, 态='idle')

    def 做成一回(self, 话='写了 3 个项目的日报。', **拨):
        跑完 = self.到点了(**拨)
        self.开出来了()
        self.写结果(话)
        return 跑完()


class 台(会做到点的, unittest.TestCase):
    def setUp(self):
        self.台 = 台面(self)
        self.夹 = self.台.家 / '资料'
        直接 = lambda 它, *参, 秒=20: self.台.直接跑(它.程序.name, 参)
        for 换 in (unittest.mock.patch.dict(os.environ, self.台.环境), unittest.mock.patch.object(总控连线.命令行, '跑', 直接)):
            换.start()
            self.addCleanup(换.stop)
        self.摆()


class 做成了(台):
    def test_开窗_做完_关窗_记下那一句(self):
        self.assertEqual(self.做成一回('- **写了 3 个项目的日报**。\n还有别的'), (True, '写了 3 个项目的日报。'))
        活 = self.活()
        self.assertEqual((活['回们'][-1]['成'], 活['回们'][-1]['话'], 活['在做'], 活['留着']), (True, '写了 3 个项目的日报。', None, None))
        self.assertIn('写了 3 个项目', Path(活['回们'][-1]['文件']).read_text(encoding='utf-8'))
        self.assertEqual(self.台.看()['会话'], [], '窗口没关，或者留了个空会话')

    def test_开在总控派的人那个会话里_待在结果夹(self):
        跑完 = self.到点了()
        self.开出来了()
        会话, 标签, 格 = 格们(self.台.看())[0]
        self.assertEqual((会话['名'], 标签['名'], 格['名']), ('hioffice-总控派的人', 窗名, 窗名))
        self.assertEqual(格['claude']['cwd'], str(self.夹 / '总控/到点的活/写日报/结果'), '开在活单旁边的话，它改得了自己的活单')
        self.写结果()
        跑完()

    def test_写好了还在忙_等它停下再关(self):
        跑完 = self.到点了()
        self.开出来了()
        self.写结果(停=False)
        time.sleep(.3)
        self.assertEqual(self.窗们(), [窗名])
        self.台.改克(窗名, 态='idle')
        self.assertTrue(跑完()[0])

    def test_它自己说没做成_算没成_说为什么(self):
        self.assertEqual(self.做成一回('没做成：两个项目的文件夹找不到。'), (False, '两个项目的文件夹找不到。'))
        self.assertEqual(self.窗们(), [], '话都写清楚了，窗口不用留')

    def test_用户在里面说过话_窗口归他_以后也不收(self):
        跑完 = self.到点了()
        self.开出来了()
        self.台.它答(人说('顺便看看昨天的'), 名=窗名)
        self.写结果()
        self.assertTrue(跑完()[0])
        self.assertEqual((self.窗们(), self.活()['留着']), ([窗名], None))

    def test_结果只留最近三十份(self):
        夹 = self.夹 / '总控/到点的活/写日报/结果'
        for i in range(40):
            (夹 / f'2026-01-{i + 1:02d} 2000.md').write_text('旧的')
        (夹 / '用户自己放的.md').write_text('别动')
        self.做成一回()
        们 = sorted(x.name for x in 夹.iterdir())
        self.assertEqual((len(们), 们[0], '用户自己放的.md' in 们), (31, '2026-01-12 2000.md', True))

    def test_一分钟里试两回_各写各的(self):
        self.做成一回('头一回')
        with self.账.拿着() as 表:
            表['活们'][0]['试于'] = 此刻()
        self.assertEqual(self.做成一回('第二回')[1], '第二回')
        self.assertEqual(len(list((self.夹 / '总控/到点的活/写日报/结果').glob('*.md'))), 2)


class 带着什么开(台):
    def 命令(self, 单=单):
        self.摆(单=单)
        跑完 = self.到点了()
        self.开出来了()
        命 = self.台._哪格(self.台.看(), 窗名)['命令']
        self.写结果()
        跑完()
        值 = {x: 命[i + 1] for i, x in enumerate(命[:-1]) if x.startswith('--')}
        return 命, 值, json.loads(Path(值['--settings']).read_text(encoding='utf-8')), Path(值['--append-system-prompt-file']).read_text(encoding='utf-8')

    def test_不读用户的设置_没准过的当场拒_只写得进写明的那几处(self):
        命, 值, 设, _ = self.命令()
        日报, 结果 = str(self.台.家 / '日报'), str(self.夹 / '总控/到点的活/写日报/结果')
        self.assertEqual((值['--setting-sources'], 值['--tools'], '--strict-mcp-config' in 命), ('', 'Bash,Read,Edit,Write', True))
        self.assertEqual(设['permissions']['defaultMode'], 'dontAsk')
        self.assertEqual([x for x in 设['permissions']['allow'] if x != 'Read'], [f'Edit(/{结果}/**)', f'Edit(/{日报}/**)'])
        self.assertEqual(设['sandbox']['filesystem']['allowWrite'], [结果, 日报])
        self.assertEqual([设['sandbox'][x] for x in ('enabled', 'failIfUnavailable', 'allowUnsandboxedCommands')], [True, True, False])
        self.assertNotIn('network', 设['sandbox'], '没人看着的一律不能上网')
        self.assertIn(str(self.夹 / '总控/到点的活/写日报/活单.md'), 命[-1])

    def test_电脑不在北京时区_窗口里的今天和命令也照北京时间(self):
        命, _, 设, _ = self.命令()
        self.assertEqual(设['env'], {'TZ': 'Asia/Shanghai'})
        刻 = datetime.datetime.fromtimestamp(self.活()['回们'][-1]['始'] / 1000, 北京)
        self.assertIn(f'现在是北京时间 {刻.year} 年 {刻.month} 月 {刻.day} 日周{"一二三四五六日"[刻.weekday()]} {刻:%H:%M}，', 命[-1])

    def test_圈里会自己跑的脚本_命令和改文件两条路都写不进(self):
        脚本 = self.台.家 / '日报/bin/钩子.py'
        脚本.parent.mkdir(parents=True)
        脚本.write_text('')
        (self.台.家 / '.claude').mkdir(exist_ok=True)
        (self.台.家 / '.claude/settings.json').write_text(json.dumps({'hooks': {'Stop': [{'hooks': [{'command': f'python3 {脚本}'}]}]}}), encoding='utf-8')
        设 = self.命令()[2]
        self.assertIn(str(脚本.parent), 设['sandbox']['filesystem']['denyWrite'])
        self.assertIn(f'Edit(/{脚本.parent}/**)', 设['permissions']['deny'])
        self.assertIn(f'Edit(/{self.台.家}/日报/.claude/**)', 设['permissions']['deny'], '项目自己的设置里也能加钩子')

    def test_只写结果的_别处一处都不准(self):
        _, _, 设, _ = self.命令(单.replace('- ~/日报', '只写结果'))
        self.assertEqual(设['sandbox']['filesystem']['allowWrite'], [str(self.夹 / '总控/到点的活/写日报/结果')])

    def test_带着用户的全局规则_改了规则下一回带的是新的(self):
        (self.台.家 / 'AGENTS.md').write_text('不夸问题，不顺着我的前提说', encoding='utf-8')
        规则 = self.命令()[3]
        self.assertIn('不夸问题，不顺着我的前提说', 规则)
        self.assertGreater(规则.index('不登记，不写记忆'), 规则.index('不夸问题'), '没人看着那段要压在后面')
        (self.台.家 / 'AGENTS.md').write_text('改成新的一句', encoding='utf-8')
        规则 = self.命令()[3]
        self.assertEqual(('改成新的一句' in 规则, '不夸问题' in 规则), (True, False))

    def test_挑了模型的带上_没挑的用用户自己的默认(self):
        self.assertNotIn('--model', self.命令()[1])
        self.assertEqual(self.命令(单 + '\n## 用哪个模型\n\nHaiku\n')[1]['--model'], 'haiku')


class 没做成(台):
    def 没成(self, 为什么, 留着=True, **拨):
        跑完 = self.到点了(**拨)
        self.assertRegex(跑完()[1], 为什么)
        活 = self.活()
        self.assertEqual((活['回们'][-1]['成'], bool(活['留着']), 活['在做']), (False, 留着, None))

    def 开着没成(self, 为什么, 动, 留着=True, **拨):
        跑完 = self.到点了(**拨)
        self.开出来了()
        动()
        成, 话 = 跑完()
        self.assertFalse(成)
        self.assertRegex(话, 为什么)
        self.assertEqual((bool(self.活()['留着']), self.活()['回们'][-1]['话']), (留着, 话))

    def test_停了好久没写结果_窗口留给用户(self):
        self.开着没成('停了 10 分钟，结果还没写.*hioffice-总控派的人', lambda: self.台.改克(窗名, 态='idle'), 停太久=.1)
        self.assertEqual(self.窗们(), [窗名])

    def test_停在要点头的地方(self):
        self.开着没成('要你点头的地方（permission prompt）', lambda: self.台.改克(窗名, 态='waiting', 等='permission prompt'), 点头要=.1)

    def test_做太久(self):
        self.摆(单=单 + '\n## 最多做几分钟\n\n5\n')
        走 = [0]
        with unittest.mock.patch.object(到点.一回, '钟', staticmethod(lambda: time.monotonic() + 走[0])):
            self.开着没成('5 分钟还没做完', lambda: 走.__setitem__(0, 301))

    def test_额度用完_当场就说_不等十分钟(self):
        def 用完():
            self.台.它答({'type': 'assistant', 'isApiErrorMessage': True, 'message': {'content': [{'type': 'text', 'text': "You've hit your limit"}]}}, 名=窗名)
            self.台.改克(窗名, 态='idle')
        self.开着没成("额度用完了：You've hit your limit", 用完)

    def test_用户把窗口关了(self):
        self.开着没成('窗口被关掉了', lambda: self.台.关掉(窗名), 没影要=.1)

    def test_停在信不信任那一屏(self):
        self.台.规矩(要信任=True)
        self.没成('信不信任这个文件夹', 上名单要=.1)

    def test_一开就退_带上它最后一句(self):
        self.台.规矩(一开就退=True, 屏上='Error: sandbox required but unavailable\n')
        self.没成('自己退了，最后一句是「Error: sandbox required but unavailable」')

    def test_活单写坏了_活单没了_一个窗口都不开(self):
        self.摆(单='## 做什么\n\n写日报\n')
        self.没成('还缺「## 能动哪几处」', 留着=False)
        定时账.活单(self.夹, 一件()).unlink()
        with self.账.拿着() as 表:
            表['活们'][0]['试于'] = 此刻()
        self.没成('活单读不到了', 留着=False)
        self.assertEqual(self.窗们(), [])

    def test_没装Claude(self):
        (self.台.夹 / 'claude').unlink()
        self.没成('没找到 Claude Code', 留着=False)

    def test_上回留下的窗口_这回开工前收掉(self):
        self.开着没成('停了', lambda: self.台.改克(窗名, 态='idle'), 停太久=.1)
        with self.账.拿着() as 表:
            表['活们'][0]['试于'] = 此刻()
        跑完 = self.到点了()
        self.开出来了()
        self.assertEqual(self.窗们(), [窗名], '上回那个还开着')
        self.写结果()
        self.assertTrue(跑完()[0])

    def test_上回留下的_用户在里面说过话就不收(self):
        self.开着没成('停了', lambda: self.台.改克(窗名, 态='idle'), 停太久=.1)
        self.台.它答(人说('你停在哪了'), 名=窗名)
        with self.账.拿着() as 表:
            表['活们'][0]['试于'] = 此刻()
        跑完 = self.到点了()
        self.开出来了()
        self.assertEqual(len(self.窗们()), 2)
        self.写结果()
        跑完()
        self.assertEqual(self.窗们(), [窗名])

    def test_做到一半断了电_下一回收掉那个窗口(self):
        self.开着没成('停了', lambda: self.台.改克(窗名, 态='idle'), 停太久=.1)
        with self.账.拿着() as 表:                                # 改成像是没跑完的样子：在做还记着，没来得及写成留着
            活 = 表['活们'][0]
            活.update(在做={'点': 1, '始': 1, '文件': '', **活['留着']}, 留着=None, 试于=此刻())
        self.assertTrue(self.做成一回()[0])
        self.assertEqual(self.窗们(), [])
        self.assertEqual([(x['成'], x['话'][:7]) for x in self.活()['回们'][-2:-1]], [(False, '做到一半断了，')], '断掉的那一回也要留下话')


class 该不该跑(台):
    def 不跑(self, 活):
        self.摆(活)
        self.assertIsNone(self.到点了()())
        self.assertEqual((self.窗们(), self.活()['在做']), ([], None))

    def test_同一个点做过了_不做第二回(self):
        self.做成一回()
        self.assertIsNone(self.到点了()(), '换夏令时那天，系统一小时后会又叫一次')
        self.assertEqual(self.窗们(), [])

    def test_停掉了的_账上没有的_都不跑(self):
        self.不跑(一件(停于=5))
        self.assertIsNone(self.到点了('ffffffff')())

    def test_用户要现在试_不管这个点做没做过(self):
        self.摆(一件(试于=此刻(), 回们=[{'点': 此刻(), '成': True}]))
        time.sleep(.01)
        self.assertTrue(self.做成一回()[0])
        self.assertEqual(self.活()['试于'], 0, '不清掉的话，下一回到点又当成试')


class 碰上Rex(台):
    def test_没开着_在后面把它打开(self):
        self.台.改状态(Rex开着=False)
        self.assertTrue(self.做成一回(没影要=0)[0])

    def test_叫不起来_一会儿就算没成(self):
        with unittest.mock.patch.object(连人手, '_叫', side_effect=总控连线.Rex没开('Rex 没开着')):
            self.assertRegex(self.到点了(等Rex=.1)()[1], 'Rex 没开着，叫了 1 分钟也没起来')

    def test_做到一半Rex重启_格号换了_照样做完关掉(self):
        跑完 = self.到点了(没影要=.2)
        self.开出来了()
        self.台.Rex重启(换号=True)
        self.写结果()
        self.assertTrue(跑完()[0])
        self.assertEqual(self.窗们(), [])


class 窗口满了(会做到点的, 派人台):
    def test_总控派了四个_等空出来再开(self):
        self.交代好()
        self.开('小青', '小田', '小林', 组长='小禾')
        self.摆()
        跑完 = self.到点了()
        time.sleep(.5)
        self.assertNotIn(窗名, self.窗名们())
        self.台.关掉('首页-小林')
        self.开出来了()
        self.写结果()
        self.assertTrue(跑完()[0])
        self.assertEqual(len(self.窗名们()), 3, '派出去的人不该动')


class 位置(台):
    def test_别的到点的活也算_一直满着就说清楚(self):
        满 = {'点': 1, '始': 此刻(), '编号': '', '格': 'block:别的', '文件': ''}
        self.摆(一件(), *[一件(f'别的{i}', f'0000000{i}', 在做=满) for i in range(4)])
        self.assertRegex(self.到点了(等空位=.2)()[1], '已经开着 4 个窗口')

    def test_断过电留下的在做_不占着位置(self):
        旧 = {'点': 1, '始': 此刻() - 86_400_000, '编号': '', '格': 'block:别的', '文件': ''}
        self.摆(一件(), *[一件(f'别的{i}', f'0000000{i}', 在做=旧) for i in range(4)])
        self.assertTrue(self.做成一回()[0])


class 像系统那样叫(台):
    """起一个真的进程，环境里只有系统给的那几样。"""

    def 叫(self):
        环 = {k: v for k, v in {**self.台.环境, 'PATH': '/usr/bin:/bin'}.items() if not k.startswith('REX_')}
        return subprocess.Popen([sys.executable, '-B', str(Path(到点.__file__).resolve()), str(self.夹), 'a1b2c3d4'], env=环, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, encoding='utf-8')

    def test_做成了退出码是零_没成是一_最后一行说为什么(self):
        程 = self.叫()
        self.开出来了()
        self.写结果()
        self.assertRegex(程.communicate(timeout=40)[0].splitlines()[-1], r'^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d 写了 3 个项目的日报。$')
        self.assertEqual(程.returncode, 0)
        self.assertEqual((self.叫().communicate(timeout=40)[0]), '', '做过了的不出声')
        定时账.活单(self.夹, 一件()).unlink()
        with self.账.拿着() as 表:
            表['活们'][0]['试于'] = 此刻()
        程 = self.叫()
        self.assertRegex(程.communicate(timeout=40)[0].splitlines()[-1], '活单读不到了')
        self.assertEqual(程.returncode, 1)

    def test_电脑要关机_也记下来(self):
        程 = self.叫()
        self.开出来了()
        程.terminate()
        self.assertIn('被叫停了', 程.communicate(timeout=40)[0])
        self.assertEqual((程.returncode, self.活()['回们'][-1]['成']), (1, False))


if __name__ == '__main__':
    unittest.main()
