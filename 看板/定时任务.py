"""用户自己的定时任务跑成没有：系统自己记着的那份（~/Library/LaunchAgents 写着有哪些，launchctl list 说上次怎么样），一分钟看一次，只读。

们[]：号（系统里的全名）、名（去掉前头的 com 和用户名）、类和说法（见 钟点.哪种）、定点（每天、每周到点跑的）、态（好 | 没跑成 | 没开着）、在跑；
  定点的另有：点[]（北京时间前六天到今天该跑的每一个点）、上、下（上一个、下一个点）、上回（上一个点跑成没有：好 | 坏，说不准是 None）；
  不好的另有：码（退出码）、话（日志最后一句，没有是空的）、动（日志什么时候写的，没有是 None）、几次[]（连着没成的那几回，只有定点的数得清）
还没看过、这台电脑问不出来，是 None。时间一律毫秒。
别家软件自带的（跑的是某个应用里的程序，比如浏览器更新）不看；写了却没装进系统的是用户自己关掉的，也不看。
"""
import datetime
import getpass
import os
import plistlib
import re
import subprocess
import time
from pathlib import Path

import 任务日志
import 钟点
from 北京时间 import 日, 零点
from 日志 import 记

一会儿 = 3600_000


def 叫什么(号, 我):
    """com.我.每周补刊 → 每周补刊；com.别家.同步 → 别家.同步。"""
    段 = 号.split('.')
    if len(段) > 2 and re.fullmatch(r'com|net|org|top|cn|io|app|local', 段[0]):
        段 = 段[1:]
        if 段[0].startswith(我):
            段 = 段[1:]
    return '.'.join(段)


def 问系统():
    return 认名单(subprocess.run(['launchctl', 'list'], capture_output=True, text=True, timeout=10, check=True).stdout)


def 认名单(出):
    """launchctl list 打出来的字 → {全名: (在不在跑, 退出码)}。"""
    行们 = [行.split('\t') for 行 in 出.splitlines()[1:]]
    return {段[2]: (段[0] != '-', int(段[1])) for 段 in 行们 if len(段) == 3 and re.fullmatch(r'-?\d+', 段[1])}


def 问回数(号):
    """这次装进系统以后跑过几回。从没跑过的，launchctl list 里的退出码也写 0，只有这里分得出来；问不到当 0。"""
    出 = subprocess.run(['launchctl', 'print', f'gui/{os.getuid()}/{号}'], capture_output=True, text=True, timeout=10).stdout
    中 = re.search(r'^\s*runs = (\d+)', 出, re.M)
    return int(中[1]) if 中 else 0


def 问开机():
    """这台电脑什么时候开的机（秒）；问不到当刚开，宁可少记一回。"""
    try:
        出 = subprocess.run(['sysctl', '-n', 'kern.boottime'], capture_output=True, text=True, timeout=10).stdout
        return int(re.search(r'sec = (\d+)', 出)[1])
    except (OSError, subprocess.SubprocessError, TypeError):
        return time.time()


def 取名(们, 名字表):
    """换上用户起的名字（资料夹里的 定时任务名字.json）和一句干什么；没起的照旧用代号。"""
    if 们 is None:
        return None
    return [{**x, '名': 起.get('名') or x['名'], '干': 起.get('干什么') or ''} for x in 们 for 起 in [名字表.get(x['号']) or {}]]


class 任务源:
    def __init__(self, 夹=None, 间隔=60, 问=问系统, 回数=问回数, 开机=问开机):
        self.夹 = Path(夹) if 夹 else Path.home() / 'Library/LaunchAgents'
        self.间隔, self.问, self.回数, self.开机, self.们, self.读到 = 间隔, 问, 回数, 开机, None, None

    def 一直看(self, 停下):
        while not 停下.wait(self.间隔):
            self.看()

    def 看(self):
        现 = datetime.datetime.now()
        try:
            表 = self.问()
        except (OSError, subprocess.SubprocessError) as e:
            if self.读到 is not False:
                记(f'定时任务问不出来：{e}')
            self.们, self.读到 = None, False
            return
        们 = [self._一个(单, *表[单['Label']], 现) for 单 in self._单们() if 单['Label'] in 表]
        self.们, self.读到 = sorted(们, key=lambda x: x['号']), True

    def _单们(self):
        for f in sorted(self.夹.glob('*.plist')):
            try:
                单 = plistlib.loads(f.read_bytes())
                程序 = str((单.get('ProgramArguments') or [单['Program']])[0])     # 两样都写的，Program 可能只是替它开门的解释器
            except Exception:                 # noqa: BLE001  写坏的、只写了一半的单子：系统自己也不会跑它
                continue
            if isinstance(单.get('Label'), str) and '.app/' not in 程序:
                yield 单

    def _一个(self, 单, 在跑, 码, 现):
        定, 一直 = 单.get('StartCalendarInterval'), 单.get('KeepAlive') is True
        类, 说法 = 钟点.哪种(单, 现)
        条 = {'号': 单['Label'], '名': 叫什么(单['Label'], getpass.getuser()), '定点': bool(定), '类': 类, '说法': 说法, '在跑': 在跑}
        if 类 == '定点':
            条.update(self._点们(单['Label'], 定, 在跑, 码, 现))
        if 在跑 or (not 一直 and 码 == 0):       # 正开着的，上一回怎么退的不要紧
            return {**条, '态': '好'}
        现在, 点 = int(现.timestamp() * 1000), 钟点.上一个点(定, 现) if 定 else None
        最早 = 点.timestamp() * 1000 - 60000 if 点 else 现在 - max(一会儿, 2000 * 单['StartInterval']) if 单.get('StartInterval') else 0
        路, 动 = 任务日志.最新的([单.get('StandardErrorPath'), 单.get('StandardOutPath')])
        话, 几次 = 任务日志.看(路, 现在) if 路 and 动 >= 最早 else ('', [])      # 日志比这一回还早，说的不是这一回
        return {**条, '态': '没开着' if 一直 else '没跑成', '码': 码, '话': 话, '动': 动 if 路 and 动 >= 最早 else None,
                '几次': (几次 or [int(点.timestamp() * 1000)]) if 点 else []}

    def _点们(self, 号, 定, 在跑, 码, 现):
        今天 = 零点(int(现.timestamp() * 1000))
        从, 到 = [datetime.datetime.fromtimestamp((今天 + d * 日) / 1000) for d in (-钟点.看几天, 1)]
        上, 下 = 钟点.上一个点(定, 现), 钟点.下一个点(定, 现)
        上回 = None                             # 正跑着、刚到点还没跑起来、关着机错过的，都说不准
        if 上 and not 在跑 and 现 - 上 >= datetime.timedelta(minutes=1) and 上.timestamp() >= self.开机() and (码 or self.回数(号)):
            上回 = '坏' if 码 else '好'
        毫秒 = lambda t: t and int(t.timestamp() * 1000)    # noqa: E731
        return {'点': [毫秒(t) for t in 钟点.段里的(定, 从, 到)], '上': 毫秒(上), '下': 毫秒(下), '上回': 上回}
