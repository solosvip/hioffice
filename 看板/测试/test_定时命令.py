"""总控那条 ./定时 命令从头走到尾：起真的服务进程，跑真的命令，系统到点像真的那样叫起 到点.py；Rex、claude、系统的定时都是假的。"""
import os
import subprocess
import sys
import tempfile
import time
import unittest
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import test_派人入口  # noqa: E402
import 假系统定时 as 假  # noqa: E402
import 定时账  # noqa: E402
import 活单  # noqa: E402
from 假总控工具 import 人说, 格们  # noqa: E402

说过 = '以后每天晚上八点帮我写一份日报'


class 台(test_派人入口.台):
    def setUp(self):
        夹 = tempfile.TemporaryDirectory()
        self.addCleanup(夹.cleanup)
        self.系统文件 = Path(夹.name) / '系统.json'
        换 = unittest.mock.patch.dict(os.environ, {'HIOFFICE_LAUNCHCTL': str(假.程序(夹.name))})
        换.start()
        self.addCleanup(换.stop)
        super().setUp()

    def 定(self, *参, 格=None):
        环 = {**os.environ, 'REX_BLOCK': 格 or self.格}
        果 = subprocess.run(['./定时', *参], cwd=self.家, env=环, capture_output=True, encoding='utf-8', timeout=120)
        self.assertEqual(果.stderr, '')
        return 果.returncode, 果.stdout.strip()

    def 说好了(self):
        self.交代好()
        self.台.它答(人说(说过))
        (self.台.家 / 'Documents/日报').mkdir(parents=True)
        (self.家 / '写日报.md').write_text(活单.样子, encoding='utf-8')
        return self.定('加', '--依据', 说过, '--名', '写日报', '--每', '每天 20:00', '--活单', '写日报.md')


class 走得通(台):
    def test_加_到点_开窗做完_看得到_停(self):
        说明 = (self.交代好(), self.定('说明'))[1][1]
        for 字 in ('活单的样子', '只写它要改的，一行一个完整路径', '「只写结果」'):      # 后两样是真的 Claude Code 写错过的
            self.assertIn(字, 说明)
        码, 话 = self.说好了()
        self.assertEqual(码, 0, 话)
        self.assertIn('还没跑过', self.定('看')[1])
        单, = [x['单'] for x in 假.看(self.系统文件)['装着'].values()]
        环 = {k: v for k, v in os.environ.items() if not k.startswith('REX_')}
        程 = subprocess.Popen(单['ProgramArguments'], env=环, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding='utf-8')     # 像系统到点那样叫
        账, 到 = 定时账.定时账(self.家.parent), time.monotonic() + 40
        while not (做 := 账.读()['活们'][0]['在做'] or {}).get('格'):
            self.assertLess(time.monotonic(), 到)
            time.sleep(.05)
        self.assertIn('定时·写日报', [格['名'] for _, _, 格 in 格们(self.台.看())])
        Path(做['文件']).write_text('## 结果\n\n写了 3 个项目的日报。\n', encoding='utf-8')
        self.assertIn('写了 3 个项目的日报。', 程.communicate(timeout=60)[0])
        self.assertEqual(程.returncode, 0)
        self.assertRegex(self.定('看')[1], '做成了：写了 3 个项目的日报。')
        self.assertEqual(self.定('停', '写日报', '--依据', 说过)[0], 0)
        self.assertEqual((假.看(self.系统文件)['装着'], self.格数()), ({}, 1))

    def test_没成的说清楚_退出码是一(self):
        self.assertEqual(self.说好了()[0], 0)
        self.assertRegex(self.定('加', '--依据', '你自己想的一件事情', '--名', '别的', '--每', '每天 9:00', '--活单', '写日报.md')[1], '没跟你说过')
        self.assertEqual(self.定('加', '--依据', 说过, '--名', '别的', '--每', '每天 9:00', '--活单', '没有这份.md')[0], 1)
        self.assertRegex(self.定('停', '写日报', '--依据', 说过, 格='block:别人')[1], '只有总控能用')
        self.assertEqual(len(假.看(self.系统文件)['装着']), 1)


if __name__ == '__main__':
    unittest.main()
