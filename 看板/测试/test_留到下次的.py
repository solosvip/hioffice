"""定时任务要留到下次的两张表走一整圈：读系统 → 合成快照 → 存进资料夹 → 看板重开再读回来。系统那头是假的。"""
import json
import plistlib
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 快照  # noqa: E402
import 来源  # noqa: E402

六点 = 1_797_890_400_000   # 2026-12-22 06:00 北京时间


class 走一整圈(unittest.TestCase):
    def setUp(self):
        临时 = tempfile.TemporaryDirectory()
        self.addCleanup(临时.cleanup)
        self.夹 = Path(临时.name)
        夹 = self.夹 / 'Library/LaunchAgents'
        夹.mkdir(parents=True)
        (夹 / 'a.plist').write_bytes(plistlib.dumps({'Label': 'com.me.save', 'ProgramArguments': ['/usr/bin/python3', '活.py'], 'StartInterval': 300}))

    def 源(self):
        """新开一个看板；假的家里有一个每五分钟跑的任务，系统说它跑得好好的。"""
        源 = 来源.来源('http://127.0.0.1:9', self.夹 / '资料', 登记夹=self.夹 / '登记', 占用夹=self.夹 / '占用', 家=self.夹)
        self.addCleanup(源.停)
        源.任务.问 = lambda: {'com.me.save': (False, 0)}
        源.任务.看()
        return 源

    def test_定时任务每天成没成_存回去_看板重开了接着攒(self):
        源 = self.源()
        源.存回去(快照.合成(源.料(), 六点))
        明天 = 快照.合成(self.源().料(), 六点 + 86400_000)
        self.assertEqual(明天['定时']['们'][0]['前几天'], ['没记'] * 5 + ['好'])

    def test_名字表_新任务先占个空位_用户写了名字两块都用它(self):
        源, 表 = self.源(), self.夹 / '资料/定时任务名字.json'
        源.存回去(快照.合成(源.料(), 六点))
        self.assertEqual(json.loads(表.read_text(encoding='utf-8')), {'com.me.save': {'名': '', '干什么': ''}})
        表.write_text(json.dumps({'com.me.save': {'名': '收推文', '干什么': '存成笔记'}}), encoding='utf-8')
        源.任务.问 = lambda: {'com.me.save': (False, 1)}
        源.任务.看()
        for 当时 in (六点, 六点 + 1200_000):                                                 # 坏满十分钟才报
            果 = 快照.合成(源.料(), 当时)
            源.存回去(果)
        self.assertEqual((果['定时']['们'][0]['名'], 果['定时']['们'][0]['干'], 果['出问题']['毛病'][0]['名']), ('收推文', '存成笔记', '收推文'))
        self.assertEqual(json.loads(表.read_text(encoding='utf-8'))['com.me.save']['名'], '收推文')

    def test_名字表写坏了_先用代号_不往上写(self):
        源, 表 = self.源(), self.夹 / '资料/定时任务名字.json'
        表.parent.mkdir(exist_ok=True)
        表.write_text('{"com.me.save": {"名": "收推文"', encoding='utf-8')
        果 = 快照.合成(源.料(), 六点)
        源.存回去(果)
        self.assertEqual((果['定时']['们'][0]['名'], 表.read_text(encoding='utf-8')), ('me.save', '{"com.me.save": {"名": "收推文"'))


if __name__ == '__main__':
    unittest.main()
