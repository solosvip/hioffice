"""停住的人为什么停下：Claude Code 记下的英文原话 → 一句大白话。原话是这台电脑上真见过的，或照官方的报错对照表写的。"""
import datetime
import sys
import unittest
import zoneinfo
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from 为什么停 import 为什么停  # noqa: E402

洛 = zoneinfo.ZoneInfo('America/Los_Angeles')
分 = 60_000


def 洛城(月, 日, 时, 分=0, 年=2026):
    return int(datetime.datetime(年, 月, 日, 时, 分, tzinfo=洛).timestamp() * 1000)


class 额度用完(unittest.TestCase):
    def 说(self, 原话, 几时, 过了=0):
        return 为什么停('rate_limit', 原话, 几时, 几时 + 过了 * 分)

    def test_写清哪份额度_几点清零_钟点是北京时间(self):
        话, 几时 = "You've hit your 5-hour limit · resets 10:40am (America/Los_Angeles)", 洛城(12, 23, 9, 10)
        self.assertEqual(self.说(话, 几时), '5 小时的额度用完了，02:40 清零')
        self.assertEqual(self.说(话, 几时, 89), '5 小时的额度用完了，02:40 清零')
        self.assertEqual(self.说(话, 几时, 90), '5 小时的额度已经清零，还停着，跟它说声继续')

    def test_不是今天清零的_写明天或者几号(self):
        self.assertEqual(self.说("You've hit your 5-hour limit · resets 8:40am (America/Los_Angeles)", 洛城(12, 23, 7, 50)), '5 小时的额度用完了，明天 00:40 清零')
        周 = "You've hit your weekly limit · resets Dec 10 at 12am (America/Los_Angeles)"
        self.assertEqual(self.说(周, 洛城(12, 7, 10)), '这一周的额度用完了，12 月 10 日 16:00 清零')
        self.assertEqual(self.说(周, 洛城(12, 7, 10), 3 * 24 * 60), '这一周的额度已经清零，还停着，跟它说声继续')

    def test_夜里说的早上清零_跨年清零_都算得对(self):
        self.assertEqual(self.说('limit reached · resets 1:40am (America/Los_Angeles)', 洛城(12, 23, 23, 50)), '额度用完了，17:40 清零')
        跨年 = "You've hit your weekly limit · resets Jan 2 at 9am (America/Los_Angeles)"
        self.assertEqual(self.说(跨年, 洛城(12, 30, 10)), '这一周的额度用完了，1 月 3 日 01:00 清零')

    def test_清零那一分钟里又被拒的_算已经清零_不说成明天(self):
        """原话只写到分钟；到点自动接着干、那边还没放行，就是这样。说成明天，画面上会挂一整天。"""
        话 = "You've hit your 5-hour limit · resets 10:40am (America/Los_Angeles)"
        周 = "You've hit your weekly limit · resets Dec 10 at 12am (America/Los_Angeles)"
        self.assertEqual(self.说(话, 洛城(12, 23, 10, 40) + 3000), '5 小时的额度已经清零，还停着，跟它说声继续')
        self.assertEqual(self.说(周, 洛城(12, 10, 0) + 3000), '这一周的额度已经清零，还停着，跟它说声继续')
        self.assertEqual(self.说(话, 洛城(12, 23, 10, 51)), '5 小时的额度用完了，明天 02:40 清零')

    def test_单算一种模型的额度_写明是哪种(self):
        三点 = 'resets 3pm (Asia/Shanghai)'
        for 名 in ('Opus', 'Sonnet', 'Fable'):
            self.assertEqual(self.说(f"You've hit your {名} limit · {三点}", 洛城(12, 23, 9)), f'{名} 的额度用完了，15:00 清零')
        self.assertEqual(self.说(f"You've hit your session limit · {三点}", 洛城(12, 23, 9)), '5 小时的额度用完了，15:00 清零')

    def test_认不出几点清零_就只说用完了_过多久都不说已经清零(self):
        for 话 in ("You've hit your limit", 'resets soon', 'resets 3pm (Nowhere/Nope)', 'resets Feb 31 at 3pm (Asia/Shanghai)',
                  'resets 13:99pm (Asia/Shanghai)', ''):
            self.assertEqual(self.说(话, 洛城(12, 23, 9), 99999), '额度用完了', 话)


class 别的原因(unittest.TestCase):
    def test_每种都换成大白话(self):
        for 类, 原话, 该 in (
                ('unknown', 'API Error: Connection dropped (ECONNRESET). Try again.', '网断过，做到一半停下了'),
                ('server_error', 'API Error: Connection lost mid-response. Your response may be incomplete.', '网断过，做到一半停下了'),
                ('unknown', "Can't reach the API server (ENOTFOUND)", '网断过，做到一半停下了'),
                ('unknown', 'Your computer went to sleep mid-response', '电脑睡着过，做到一半停下了'),
                ('authentication_failed', 'Login expired', '登录到期了，要你去它那儿重新登录'),
                ('unknown', 'Not logged in · Please run /login', '登录到期了，要你去它那儿重新登录'),
                ('account_on_hold', 'Your account is on hold', '账号登不上了，去它那儿看看怎么说'),
                ('billing_error', "You're out of usage credits", '要另外付费的额度没了'),
                ('invalid_request', "Claude's safeguards flagged this message", '说的话被 Claude 的安全检查拦下了'),
                ('invalid_request', 'Prompt is too long', '聊得太长，装不下了'),
                ('overloaded', 'API Error: 529 Overloaded', 'Claude 那边出了毛病，做到一半停下了'),
                ('server_error', 'API Error: 500 Internal server error', 'Claude 那边出了毛病，做到一半停下了')):
            self.assertEqual(为什么停(类, 原话, 0, 0), 该, 原话)

    def test_认不出的也说得出是出错停下的_不把英文摆出来(self):
        for 类, 原话 in (('unknown', ''), ('没见过的类', 'Something new happened'), ('invalid_request', 'an image in the conversation could not be processed')):
            self.assertEqual(为什么停(类, 原话, 0, 0), '出错停下了，去看看它最后说了什么')


if __name__ == '__main__':
    unittest.main()
