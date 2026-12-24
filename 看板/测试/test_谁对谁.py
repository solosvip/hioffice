"""画面上的人和 Claude Code 报的窗口怎么对上：照登记的文件名、写的名字，或者照文件夹。假问答台、临时登记夹用 test_来源.py 的。"""
import sys
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 快照  # noqa: E402
from test_来源 import 六点, 底子, 问  # noqa: E402


class 谁对谁(底子):
    def 源开着(self, *窗口们, **选):
        """窗口们：(Claude Code 报的窗口名, 在哪个文件夹)。"""
        源 = self.源(开跑=False, **选)
        源.忙闲.这会儿 = lambda _: {名: {'态': '在忙', '从': 1, '话': '', '忙': True, '格': f'block:{名}', '夹': str(夹)} for 名, 夹 in 窗口们}
        源.忙闲.画面上有, 源.忙闲.切过去 = unittest.mock.Mock(), unittest.mock.Mock(return_value={})
        return 源

    def test_登记的文件名_写的名字_对得上哪样都行_两样都在认文件名(self):
        夹 = self.项目夹('相册')
        for 文件, 名 in (('相册-a1', '老名字'), ('随手起的', '相册-b2'), ('相册-c3', '相册-b2'), ('没开着', '没开着')):
            self.写登记(文件, f'名字：{名}（Claude Code，Opus）\n目录：{夹}\n在做：干活\n', 几小时前=1 if 文件 == '相册-c3' else 0)
        源 = self.源开着(('相册-a1', 夹), ('相册-b2', 夹), ('相册-c3', 夹))
        self.assertEqual({名: 样['格'] for 名, 样 in 源.料()['忙闲'].items()}, {'老名字': 'block:相册-a1', '相册-b2': 'block:相册-b2'})
        self.assertEqual(sorted(源.忙闲.画面上有.call_args[0][0]), ['相册-a1', '相册-b2'], '没站在画面里的不用管')
        源.切过去('老名字')
        源.忙闲.切过去.assert_called_once_with('相册-a1')

    def test_没登记_有事问用户的_也对得上(self):
        台 = self.台()
        台.待处理 = [问('1', 窗口='相册-z9'), 问('2', 窗口='早关了的')]
        源 = self.源开着(('相册-z9', '/'))
        源.问答台 = 台.网址
        源._看状态(超时=5)
        self.assertEqual(list(源.料()['忙闲']), ['相册-z9'])
        人 = {p['名']: (p['状态'], p['忙'], p['能去']) for g in 快照.合成(源.料(), 六点)['组'] for p in g['人']}
        self.assertEqual(人, {'相册-z9': ('等你', True, True), '早关了的': ('等你', None, False)})

    def test_一件活一个文件夹的工具_登记写的是任务名_照文件夹认(self):
        甲, 乙 = (self.夹 / 'cowe_工作区' / 号 / 'workdir' for 号 in ('任务-1', '任务-2'))
        for 夹 in (甲 / '相册', 乙):
            夹.mkdir(parents=True)
        self.写登记('任务-1', f'名字：任务-1（Claude Code，CoWe）\n目录：{甲 / "相册"}\n在做：干活\n')
        self.写登记('任务-2', f'名字：任务-2（Claude Code，CoWe）\n目录：{乙}\n在做：干活\n')
        self.写登记('相册-c3', f'名字：相册-c3（Codex）\n目录：{self.项目夹("相册")}\n在做：干活\n')
        源 = self.源开着(('随便叫的', self.夹), ('workdir-1a', 甲), ('也在相册里的', self.项目夹('相册')), 归到一层={'CoWe': 'cowe_工作区*'})
        self.assertEqual({名: 样['格'] for 名, 样 in 源.料()['忙闲'].items()}, {'任务-1': 'block:workdir-1a'}, '别的项目里同一个文件夹开着好几个窗口，不照文件夹猜')

        大夹 = ('总的', self.夹 / 'cowe_工作区')                                      # 开在放所有活的大文件夹上：谁的活都在它里面，不能都算它的
        源 = self.源开着(大夹, ('外面一层', 甲.parent), ('先开的', 甲), ('后开的', 甲), 归到一层={'CoWe': 'cowe_工作区*'})
        self.assertEqual({名: 样['格'] for 名, 样 in 源.料()['忙闲'].items()}, {'任务-1': 'block:后开的'}, '认离得最近的，一样近的认后开的')

    def test_两个项目各有一个同名的_分不清就都当看不出来(self):
        for 文件, 项目 in (('相册-a1', '相册'), ('音乐盒-f6', '音乐盒')):
            self.写登记(文件, f'名字：主控（Claude Code）\n目录：{self.项目夹(项目)}\n在做：干活\n')
        源 = self.源开着(('相册-a1', self.项目夹('相册')), ('音乐盒-f6', self.项目夹('音乐盒')))
        料 = 源.料()
        self.assertEqual((料['忙闲'], len(料['登记'])), ({}, 2))


if __name__ == '__main__':
    unittest.main()
