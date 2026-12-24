"""谁在忙、谁闲着、谁停在那儿等点头。前半份的 Claude Code 是这里摆的，只看怎么认；后半份接假的 claude（假总控工具.py），看问得省不省、钥匙文件有没有打开。"""
import json
import os
import shutil
import sys
import tempfile
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 忙闲 as 忙闲模块  # noqa: E402
import 总控连线  # noqa: E402
from 假总控工具 import 刻, 台面  # noqa: E402
from 忙闲 import 忙闲  # noqa: E402

此 = 1_798_016_400_000                                  # 摆的时候当作「现在」的那一刻
分 = 60_000


class 摆的:
    """照 连Claude 的样子：名单由测试摆，对话记录是真的文件。"""
    末一句 = staticmethod(总控连线.连Claude.末一句)

    def __init__(self, 夹):
        self.夹, self.有, self.坏, self.没装, self.看得出, self.问过 = 夹, [], None, '', True, 0

    def 缺(self):
        return self.没装

    def 动静(self):
        return {} if self.看得出 else None

    def 名单(self, 旧的也行=False):
        self.问过 += 1
        if self.坏:
            raise self.坏.with_traceback(None)                                  # 同一个错再抛一遍，来路会越接越长，看着就不是同一个了
        return self.有

    def 记录(self, 编号):
        f = self.夹 / f'{编号}.jsonl'
        return f if f.exists() else None

    def 说(self, 编号, 几时, 出错=None, 类='unknown', 停在='end_turn', 静了=60):
        self.写(编号, {'type': 'assistant', 'timestamp': 刻(几时), 'message': {'stop_reason': 停在, 'content': [{'type': 'text', 'text': 出错 or '做完了'}]},
                     **({'isApiErrorMessage': True, 'error': 类} if 出错 else {})}, 静了)

    def 写(self, 编号, 条, 静了=60):
        """静了：这份记录多少秒没往下写了。"""
        f = self.夹 / f'{编号}.jsonl'
        with open(f, 'a', encoding='utf-8') as 开:
            开.write(json.dumps(条) + '\n')
        os.utime(f, (time.time() - 静了,) * 2)


class 认得准(unittest.TestCase):
    def setUp(self):
        夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, 夹, True)
        self.克 = 摆的(夹)
        self.忙 = 忙闲(claude=self.克, 格=unittest.mock.Mock(**{'在.return_value': 'block:1'}))

    def 摆(self, 报, 从=此, 等=None, 名='相册-a1', 号=7, 编号='甲', 开于=0):
        self.克.有 = [x for x in self.克.有 if x['name'] != 名 or x['pid'] != 号]
        self.克.有.append({'name': 名, 'pid': 号, 'sessionId': 编号, 'status': 报, 'cwd': '/相册', 'startedAt': 开于, '动于': 从, **({'waitingFor': 等} if 等 else {})})
        self.忙.看()

    def 样(self, 过了=0, 名='相册-a1'):
        这 = self.忙.这会儿(此 + 过了)[名]
        return 这['态'], 这['从'], 这['话'], 这['忙']

    def test_在忙_写从什么时候忙起_住在哪一格_在哪个文件夹(self):
        self.摆('busy', 此 - 12 * 分)
        self.assertEqual(self.忙.这会儿(此), {'相册-a1': {'态': '在忙', '从': 此 - 12 * 分, '话': '', '忙': True, '说完了': False, '格': 'block:1', '夹': '/相册'}})

    def test_停下来等点头_满五秒才算_没满还写在忙_忙了多久接着算(self):
        self.摆('busy', 此 - 12 * 分)
        self.摆('waiting', 此, 'permission prompt')
        for _ in range(3):                                                      # 看几眼都一样
            self.忙.看()
            self.assertEqual(self.样(4999), ('在忙', 此 - 12 * 分, '', True))
        self.assertEqual(self.样(5000), ('等准', 此, '想做一件事，等你准不准', False))

    def test_等什么都说得清_没见过的也有一句(self):
        for 等, 话 in {**忙闲模块.等的, '没见过的': '停下来了，等你点头'}.items():
            self.摆('waiting', 此, 等)
            self.assertEqual(self.样(6000), ('等准', 此, 话, False))
            self.assertNotRegex(话, '[A-Za-z]')

    def test_闲着的停下来问_没满五秒还写闲着_又来一问重新数五秒(self):
        self.摆('idle', 此 - 30 * 分)
        self.摆('waiting', 此, 'input needed')
        self.assertEqual(self.样(3000)[:2], ('闲着', 此 - 30 * 分))
        self.assertEqual(self.样(6000)[0], '等准')
        self.摆('waiting', 此 + 8000, 'permission prompt')                         # 上一问点过了，紧接着又来一问
        self.assertEqual(self.样(9000)[:2], ('在忙', 此 + 8000))
        self.assertEqual(self.样(14000)[:3], ('等准', 此 + 8000, '想做一件事，等你准不准'))

    def test_头一眼就看见它停着_五秒里当它在忙(self):
        self.摆('waiting', 此, 'permission prompt')
        self.assertEqual([self.样(x)[0] for x in (1000, 6000)], ['在忙', '等准'])

    def test_用户自己开着设置那种窗_不算它在等_照开窗以前写(self):
        self.摆('busy', 此 - 12 * 分)
        self.摆('waiting', 此, 'dialog open')
        self.assertEqual(self.样(9 * 分), ('在忙', 此 - 12 * 分, '', True))
        self.摆('idle', 此 - 30 * 分)
        self.摆('waiting', 此, 'dialog open')
        self.忙.看()
        self.assertEqual(self.样(9 * 分), ('闲着', 此 - 30 * 分, '', False))
        self.摆('waiting', 此, 'dialog open', 号=8)                                # 头一眼就开着窗：当它闲着
        self.assertEqual(self.样(9 * 分, '相册-a1')[0], '闲着')

    def test_刚忙完_过五分钟算闲着_对话清空过的也算闲着(self):
        self.克.说('甲', 此 - 2000)
        self.摆('idle', 此)
        self.assertEqual([self.样(x)[0] for x in (0, 4 * 分, 5 * 分)], ['刚忙完', '刚忙完', '闲着'])
        self.摆('idle', 此, 编号='清空了的')
        self.assertEqual(self.样(), ('闲着', 此, '', False))

    def test_最后一句是报错_算停住_说清为什么_接着干了就不算(self):
        self.克.说('甲', 此 - 9000)
        self.克.说('甲', 此, "You've hit your 5-hour limit · resets 3pm (Asia/Shanghai)", 'rate_limit')
        self.摆('idle', 此)
        态, 从, 话, 忙 = self.样(60 * 分)
        self.assertEqual((态, 从, 忙), ('停住', 此, False))
        self.assertRegex(话, '^5 小时的额度用完了，.*15:00 清零$')
        self.摆('busy', 此 + 分)
        self.assertEqual(self.样(2 * 分)[0], '在忙')
        self.克.说('甲', 此 + 3 * 分)
        self.摆('idle', 此 + 3 * 分)
        self.assertEqual(self.样(4 * 分)[0], '刚忙完')

    def test_话说完了只剩后台在跑_二十分钟以内算在忙_再久算闲着_接着干了又算在忙(self):
        """挂着云上检查、开着网站给人试，它都一直报忙；真窗口上量到的。"""
        self.克.说('甲', 此)
        self.摆('busy', 此)
        self.assertEqual(self.样(20 * 分 - 1), ('在忙', 此, '', True))
        self.assertTrue(self.忙.这会儿(此 + 分)['相册-a1']['说完了'])
        self.assertEqual(self.样(20 * 分), ('闲着', 此, '后台还有东西在跑', False))
        self.克.写('甲', {'type': 'user', 'timestamp': 刻(此 + 30 * 分), 'message': {'content': '后台那条跑完了'}})
        self.忙.看()
        self.assertEqual(self.样(60 * 分), ('在忙', 此, '', True))
        self.克.说('甲', 此 + 31 * 分, 停在='tool_use')                              # 手上的活一条跑很久，不是说完了
        self.忙.看()
        self.assertEqual(self.样(90 * 分)[0], '在忙')

    def test_报着忙的_记录还在往下写就不去读_静下来只读一回(self):
        self.克.末一句 = unittest.mock.Mock(side_effect=总控连线.连Claude.末一句)
        self.克.说('甲', 此, 静了=0)
        for _ in range(3):
            self.摆('busy')
        self.assertEqual((self.克.末一句.call_count, self.样(60 * 分)[0]), (0, '在忙'))
        os.utime(self.克.记录('甲'), (time.time() - 60,) * 2)
        for _ in range(3):
            self.忙.看()
        self.assertEqual((self.克.末一句.call_count, self.样(60 * 分)[0]), (1, '闲着'))

    def test_停在报错上_后台还在跑的_自己弹出窗来的_都算停住(self):
        for 报, 等 in (('busy', None), ('waiting', 'dialog open')):
            with self.subTest(报):
                self.摆('busy', 此 - 12 * 分, 编号=报)
                self.克.说(报, 此, "You've hit your 5-hour limit · resets 3pm (Asia/Shanghai)", 'rate_limit')
                self.摆(报, 此 + 1000, 等, 编号=报)
                态, 从, 话, 忙 = self.样(5 * 分)
                self.assertEqual((态, 从, 话[:10], 忙), ('停住', 此, '5 小时的额度用完了', False))

    def test_停了多久照最后一句话算_它报的时刻后来自己动过也不重数_干到一半叫停的照它报的(self):
        self.克.说('甲', 此 - 60 * 分)
        self.摆('idle', 此 - 5 * 分)
        self.assertEqual(self.样()[:2], ('闲着', 此 - 60 * 分))
        self.克.说('甲', 此 - 40 * 分, 停在='tool_use')
        self.克.写('甲', {'type': 'user', 'timestamp': 刻(此 - 分), 'message': {'content': '[Request interrupted by user]'}})
        self.摆('idle', 此 - 分)
        self.assertEqual(self.样()[:2], ('闲着', 此 - 分))

    def test_同一个名字开着两个_认后开的(self):
        self.摆('busy', 号=8, 开于=2000)
        self.摆('idle', 号=7, 开于=1000)
        self.assertEqual(self.样()[0], '在忙')

    def test_刚开还没报的_没名字的_不算(self):
        self.克.有 = [{'name': '相册-a1', 'pid': 7, '动于': 1}, {'pid': 8, 'status': 'busy', '动于': 1}]
        self.忙.看()
        self.assertEqual(self.忙.这会儿(此), {})

    def test_一时没答上来_先用旧的_太久了才退回看不出来(self):
        self.摆('busy')
        for 坏 in (总控连线.不成('没答上来'), KeyError('它回的样子变了')):
            self.克.坏 = 坏
            with unittest.mock.patch.object(忙闲模块, '记') as 记:
                self.忙.看()
                self.忙.看()
            self.assertEqual((记.call_count, self.样()[0]), (1, '在忙'), '一样的错只记一回')
        self.忙.太旧 = -1
        self.忙.看()
        self.assertEqual(self.忙.这会儿(此), {})
        self.克.坏 = None
        self.忙.看()
        self.assertEqual(self.样()[0], '在忙')

    def test_没装的_谁都看不出来_不去问(self):
        self.克.没装 = '没找到 Claude Code'
        self.摆('busy')
        self.assertEqual((self.忙.这会儿(此), self.克.问过), ({}, 0))

    def test_看不出谁有动静的_隔一阵才问一次(self):
        self.克.看得出 = False
        for _ in range(5):
            self.忙.看()
        self.assertEqual(self.克.问过, 1)
        self.忙.瞎问 = 0
        self.忙.看()
        self.assertEqual(self.克.问过, 2)

    def test_对话没长就不重读(self):
        self.克.说('甲', 此)
        self.克.末一句 = unittest.mock.Mock(side_effect=总控连线.连Claude.末一句)
        for _ in range(4):
            self.摆('idle')
        self.assertEqual(self.克.末一句.call_count, 1)
        self.克.说('甲', 此)
        self.摆('idle')
        self.assertEqual(self.克.末一句.call_count, 2)

    def test_切过去_照名字找到他的进程_没这个人就说没看见(self):
        self.摆('busy', 号=42)
        self.忙.切过去('相册-a1')
        self.忙.哪格.切过去.assert_called_once_with(42)
        for 名 in ('没这个人', None):
            with self.assertRaises(总控连线.不成) as 错:
                self.忙.切过去(名)
            self.assertEqual(错.exception.码, 409)

    def test_只为画面上有的人去对住在哪一格(self):
        self.摆('busy', 号=7)
        self.摆('busy', 名='不在画面上', 号=8)
        self.忙.画面上有(['相册-a1', '早关了的'])
        self.assertEqual(self.忙.哪格.要的, {7})


class 问得省(unittest.TestCase):
    """真的那条路：看文件夹里谁有动静，有才去问。"""

    def setUp(self):
        self.台 = 台面(self)
        for 换 in (unittest.mock.patch.dict(os.environ, self.台.环境),
                  unittest.mock.patch.object(总控连线.命令行, '跑', lambda 它, *参, 秒=20: self.台.直接跑(它.程序.name, 参))):
            换.start()
            self.addCleanup(换.stop)
        self.台.规矩(有动静=True)
        for 名 in ('甲', '乙'):
            self.台.直接跑('rex', ['new', 名, '--window', 名, '-c', '/', '--json', '--', 'claude', '--name', 名])
        self.忙 = 忙闲(格=unittest.mock.Mock())

    def 问过(self):
        return len(self.台.流水('claude'))

    def 态(self):
        return {名: 样['态'] for 名, 样 in self.忙.这会儿(此).items()}

    def test_谁都没动静就不再问_有人动了才问(self):
        for _ in range(5):
            self.忙.看()
        self.assertEqual((self.问过(), self.态()), (1, {'甲': '闲着', '乙': '闲着'}))
        self.台.改克('甲', 态='busy')
        for _ in range(3):
            self.忙.看()
        self.assertEqual((self.问过(), self.态()), (2, {'甲': '在忙', '乙': '闲着'}))
        号 = self.台.克('甲')['pid']
        self.台.关掉('甲')
        os.waitpid(号, 0)                                                       # 是这个测试生的，不收一下它就半死不活地留着
        self.忙.看()
        self.assertEqual((self.问过(), self.态()), (3, {'乙': '闲着'}), '关了窗口也算有动静')

    def test_放得太久了也重新问一次(self):
        with unittest.mock.patch.object(总控连线.连Claude, '放多久', 0):
            self.忙.看()
            self.忙.看()
        self.assertEqual(self.问过(), 2)

    def test_要往里送字的那种问法_每回都当场问_问来的大家都用得上(self):
        克 = 总控连线.连Claude()
        克.名单()
        克.名单()
        self.忙.看()
        self.assertEqual(self.问过(), 2)

    def test_钥匙文件一个都没打开过(self):
        夹 = self.台.家 / '.claude' / 'sessions'
        self.台.看()
        们 = list(夹.glob('*.json'))
        self.assertEqual(len(们), 2)
        for f in 们:
            self.assertRaises(PermissionError, f.read_text)                      # 权限关死了，谁打开谁报错
        self.台.改克('甲', 态='busy')
        self.忙.看()
        self.assertEqual(self.态(), {'甲': '在忙', '乙': '闲着'}, '没去打开，照样看得出')


if __name__ == '__main__':
    unittest.main()
