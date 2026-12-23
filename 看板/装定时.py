"""一件到点的活，在系统的定时里是一份单子（~/Library/LaunchAgents/local.hioffice.timer.<号>.plist）：只写几点、跑哪个脚本、哪一件，不写内容。
hioffice 没开着，系统也照样到点叫它。「定时任务」那一块本来就看这些单子，不用另接。

单子指着资料夹里的 总控/到点 这个小脚本，不指着应用：应用挪了地方、换了 Python，只要重写小脚本，单子不用动；应用删了，由小脚本说清楚去哪里停。

对表：看板开着时隔一阵把账和系统里的对一遍。换了夏令时、换了时区、用户改了钟点，算出来和装着的不一样就重装那一条。三样不碰：
  正在跑的：重装会把它掐断，等它跑完，下一回对表再说。
  用户在「系统设置 → 登录项」里关掉的（单子还在，系统里却没有这一条）：那是他自己关的，只把单子改对，不替他打开。
  不是这份资料夹装的：试用的、另一份 hioffice 的，单子上写的小脚本不在这里。
"""
import os
import plistlib
import re
import shlex
import time
from pathlib import Path

import 几点开工
import 定时任务
import 定时账
from 总控连线 import 不成, 命令行

牌头, 应用 = 'local.hioffice.timer.', 'local.hioffice'
脚本们 = ('/opt/homebrew/bin/python3', '/usr/local/bin/python3', '/usr/bin/python3')      # 和外壳找 Python 的先后一样（Settings.swift）
停在 = '「系统设置 → 通用 → 登录项与扩展」里关掉 hioffice'


小脚本的字 = """#!/bin/sh
# 系统到点就跑它。hioffice 每次打开都会重写，别改
APP=%s
if [ -f "$APP" ]; then
  for PY in %s; do [ -x "$PY" ] && exec "$PY" -B "$APP" %s "$1"; done
fi
echo "$(date '+%%Y-%%m-%%d %%H:%%M:%%S') 找不到 hioffice，这件活没做。重新打开 hioffice 就好；不想要了，去%s"
exit 1
"""


def 小脚本(资料):
    return (Path(资料) / '总控' / '到点').resolve()


def 写小脚本(资料):
    """每次开应用都重写：应用挪了地方，到点的活跟着换过去。"""
    程序, 路 = Path(__file__).resolve().with_name('到点.py'), 小脚本(资料)
    路.parent.mkdir(parents=True, exist_ok=True)
    暂 = 路.with_name('.到点.tmp')
    暂.write_text(小脚本的字 % (shlex.quote(str(程序)), ' '.join(脚本们), shlex.quote(str(路.parent.parent)), 停在), encoding='utf-8')
    暂.chmod(0o700)
    os.replace(暂, 路)


def 单子(活, 资料, 现):
    志 = str(定时账.日志(资料, 活))
    return {'Label': 牌头 + 活['号'], 'ProgramArguments': ['/bin/sh', str(小脚本(资料)), 活['号']], 'AssociatedBundleIdentifiers': 应用,
            'StartCalendarInterval': 几点开工.给系统(几点开工.认(活['每']), 现), 'StandardOutPath': 志, 'StandardErrorPath': 志, 'ProcessType': 'Standard'}


class 系统定时:
    """装、拿掉、对表都要拿着账的锁来叫（定时账.拿着）：不然一边刚装上、账还没记，另一边对表会当成多出来的拿掉。"""
    几次, 隔 = 10, .3                       # 拿掉一条要一会儿才真拿掉，这时候装会被拒：隔一下再来

    def __init__(self, 资料, 夹=None):
        self.资料 = Path(资料).resolve()                      # 服务和命令传进来的写法可能不一样，不统一的话对表会一直以为变了
        self.夹 = Path(夹) if 夹 else Path.home() / 'Library' / 'LaunchAgents'
        self.令, self.域 = 命令行('系统的定时', 'HIOFFICE_LAUNCHCTL', '/bin/launchctl'), f'gui/{os.getuid()}'

    def _文件(self, 号):
        return self.夹 / f'{牌头}{号}.plist'

    def 装着的(self):
        """这份资料夹写下的单子：{号: 单子}。"""
        出 = {}
        for f in self.夹.glob(f'{牌头}*.plist'):
            try:
                单 = plistlib.loads(f.read_bytes())
                我的 = 单['ProgramArguments'][1] == str(小脚本(self.资料))
            except Exception:                                 # noqa: BLE001
                continue                                      # 读不出来的认不出是谁的，不碰
            if 我的:
                出[f.name[len(牌头):-len('.plist')]] = 单
        return 出

    def 名单(self):
        """系统里现在有的：{号: 在不在跑}。"""
        果 = self.令.跑('list')
        if 果.returncode:
            raise 不成('系统没答上来有哪些定时，过一会儿再试')
        return {全[len(牌头):]: 在跑 for 全, (在跑, _) in 定时任务.认名单(果.stdout).items() if 全.startswith(牌头)}

    def _写(self, 活, 现):
        定时账.结果夹(self.资料, 活).mkdir(parents=True, exist_ok=True)      # 日志写在它旁边，文件夹没有的话系统不建，一句都留不下
        self.夹.mkdir(parents=True, exist_ok=True)
        文件 = self._文件(活['号'])
        暂 = 文件.with_name(f'.{文件.name}.tmp')
        暂.write_bytes(plistlib.dumps(单子(活, self.资料, 现)))
        os.replace(暂, 文件)
        return 文件

    def _撤(self, 号, 名单):
        if 号 in 名单:
            self.令.跑('bootout', f'{self.域}/{牌头}{号}')

    def 装(self, 活, 现, 名单=None):
        """写好单子，交给系统。正在跑的不动，返回假。"""
        名单 = self.名单() if 名单 is None else 名单
        if 名单.get(活['号']):
            return False
        self._撤(活['号'], 名单)
        for _ in range(self.几次):
            文件 = self._写(活, 现)
            果 = self.令.跑('bootstrap', self.域, str(文件))
            if not 果.returncode:
                return True
            文件.unlink(missing_ok=True)                      # 没收下就不留单子：单子在、系统里没有，对表会当成用户自己关的；下次开机系统也会自己装上
            time.sleep(self.隔)
        raise 不成(f'系统没收下「{活["名"]}」这条定时：{(果.stderr or 果.stdout).strip()[:200]}')

    def 拿掉(self, 号, 名单=None):
        """正在跑的不动，返回假。"""
        名单 = self.名单() if 名单 is None else 名单
        if 名单.get(号):
            return False
        self._撤(号, 名单)
        self._文件(号).unlink(missing_ok=True)
        return True

    def 现在跑(self, 号):
        果 = self.令.跑('kickstart', f'{self.域}/{牌头}{号}')
        if 果.returncode:
            raise 不成(f'系统没跑起来：{(果.stderr or 果.stdout).strip()[:200]}')

    def 对表(self, 活们, 现):
        """活们：账上在用的。返回改了什么，一样一句；都对得上是空的。一件办不成，不耽误别的。"""
        time.tzset()                                          # 看板开着的时候换了时区，也照新的算
        装着, 出 = self.装着的(), []
        if not 活们 and not 装着:                              # 没用过到点开工的，系统都不去问
            return 出
        名单 = self.名单()
        for 活 in 活们:
            号, 叫 = 活['号'], f'「{活["名"]}」（{活["每"]}）'
            try:
                if 装着.get(号) == 单子(活, self.资料, 现):
                    continue
                if 号 in 装着 and 号 not in 名单:
                    self._写(活, 现)
                    出.append(f'{叫}在系统里关着，只把单子改对了')
                elif self.装(活, 现, 名单):
                    出.append(f'{叫}重新装进系统的定时')
            except (不成, OSError) as e:
                出.append(f'{叫}没对上：{getattr(e, "话", e)}')
        for 号 in sorted(装着.keys() - {x['号'] for x in 活们}):
            try:
                if self.拿掉(号, 名单):
                    出.append(f'账上没有的 {号} 从系统的定时里拿掉了')
            except (不成, OSError) as e:
                出.append(f'{号} 没拿掉：{getattr(e, "话", e)}')
        return 出
