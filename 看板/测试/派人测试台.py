"""派人的测试共用的台子：总控开着、用户交代过一句，有一个用过 Claude Code 的项目。Rex、claude、问答台全是假的，家目录是临时的。"""
import os
import re
import sys
import time
import unittest.mock
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import 假问答台工具  # noqa: E402
from 假总控工具 import 格们, 状态  # noqa: E402
from 总控测试台 import 台  # noqa: E402
from 总控连线 import 不成  # noqa: E402

交代的 = '把官网首页换成新样子，安排几个人一起做，小禾当组长'


class 派人台(台):
    def setUp(self):
        self.问答台 = ''
        super().setUp()

    def 新(self, **多):
        if not self.问答台:
            self.问夹 = self.台.家 / '问答台'
            self.问夹.mkdir()
            self.问答台 = 假问答台工具.起接口(self, self.问夹)
            换 = unittest.mock.patch.dict(os.environ, {'HIOFFICE_ASK': 假问答台工具.__file__, 'ASK_DESK_HOME': str(self.问夹)})
            换.start()
            self.addCleanup(换.stop)
            self.目录 = self.项目('官网')
        return super().新(问答台=self.问答台, **多)

    def 交代好(self, 话=交代的, 答='好，我来安排。'):
        self.开好()
        self.说完(话, 答)

    @property
    def 手(self):
        return self.总.人手

    def 项目(self, 名, 用过=True):
        """一个项目主目录；用过：它的记录夹里有一份写着在这儿开过的。"""
        夹 = self.台.家 / 名
        (夹 / '.git').mkdir(parents=True)
        if 用过:
            记 = self.台.家 / '.claude' / 'projects' / ''.join(c if c.isascii() and c.isalnum() else '-' for c in str(夹))
            记.mkdir(parents=True, exist_ok=True)
            (记 / f'{名}.jsonl').write_text('{"type":"mode"}\n{"type":"user","cwd":"%s"}\n' % 夹, encoding='utf-8')
        return 夹

    def 文档(self, 窗名, 结果='', 文='发给：{}\n可以动：src/\n要做什么：换样子\n\n## 结果\n'):
        路 = self.台.家 / 'AI在岗登记' / '派活' / '官网' / '2026-12-23' / f'0600-{窗名}-换样子.md'
        路.parent.mkdir(parents=True, exist_ok=True)
        路.write_text(文.format(窗名) + 结果, encoding='utf-8')
        return str(路)

    def 单(self, *人, 组='首页', 组长='', 依据=交代的, **改):
        """总控写来的那几样；人写名字就行，文档都替它写好。"""
        一 = lambda 叫: {'叫': 叫, '文档': self.文档(f'{组}-{叫}')}
        return {'依据': 依据, '组': 组, '目录': str(self.目录), '组长': 一(组长) if isinstance(组长, str) and 组长 else 组长 or None, '人们': [一(x) for x in 人], **改}

    def 开(self, *人, **选):
        return self.手.开(self.单(*人, **选))['话']

    def 不开(self, 为什么, *人, **选):
        """拒了，话里说清了为什么，而且真的一个窗口都没多开。"""
        前 = len(self.窗名们())
        with self.assertRaises(不成) as 错:
            self.开(*人, **选)
        self.assertRegex(错.exception.话, 为什么)
        self.assertEqual(len(self.窗名们()), 前)
        return 错.exception.话

    def 问(self, 几个=3, 组='首页', **改):
        """在问答台问用户开不开，返回事号。"""
        得 = self.手.问({'组': 组, '目录': str(self.目录), '开几个': 几个, '做什么': '把首页换成新样子', '为什么': '首页打开要 6 秒', **改})
        return re.search(r'事号 ([\w-]+)', 得['话'])[1]

    def 等到话(self, 秒=30):
        """像盯着的那道钩子那样一眼一眼看，直到有话要告诉总控。"""
        到 = time.monotonic() + 秒
        while time.monotonic() < 到:
            话 = self.手.等()['话']
            if 话:
                return 话
            time.sleep(.05)
        return self.fail('一直没有话')

    def 放了一阵(self, 分, *谁):
        """当他们上回有动静、走掉，都是这么多分钟以前的事；不写谁就是每个人。"""
        with self.手.账.拿着() as 表:
            for x in 表['窗们']:
                if not 谁 or x['叫'] in 谁:
                    x['动于'], x['了结于'] = x['动于'] - 分 * 60_000, x['了结于'] - 分 * 60_000
                    文件 = self.手.claude.记录(x['编号'])
                    旧 = 文件.stat().st_mtime - 分 * 60
                    os.utime(文件, (旧, 旧))

    def 会话们(self):
        """Rex 侧栏里有哪几个会话，各有哪几个标签：[(会话名, [标签名…])]。"""
        return [(会['名'], [w['名'] for w in 会['窗']]) for 会 in self.台.看()['会话']]

    def 挪走(self, 标签='首页'):
        """用户把那一组的标签挪进自己的会话里。"""
        with 状态(self.台.夹) as 样:
            会, 窗 = next((s, w) for s, w, _ in 格们(样) if w['名'] == 标签)
            会['窗'].remove(窗)
            样['会话'].append({'id': 'session:用户的', '名': '用户的', '窗': [窗]})

    def 窗名们(self):
        """Rex 里现在有哪几格，总控自己那页不算。格的名字就是窗口名。"""
        return [格['名'] for _, 窗, 格 in 格们(self.台.看()) if 窗['名'] != '总控']

    def 开着几个(self):
        return int(self.手.看()['话'].split()[1])

    def 账上(self, 名):
        return next(x for x in reversed(self.手.账.读()['窗们']) if 名 in (x['名'], x['叫']))
