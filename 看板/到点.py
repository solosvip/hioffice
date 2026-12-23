"""系统到点跑的就是它：到点.py <资料夹> <哪一件的号>。开一个窗口把活单交给它，看着它做完，关窗，记下成没成。看板没开着也照样跑。

「定时任务」那一块认退出码和日志：做成了退出码 0；没成是 1，日志最后一行写一句为什么。这一回早就做过的、已经停掉的，不出声，也算 0。
没成的窗口留给用户看，下一回开工前收掉；用户在里面说过话的不收。做完、没成都不叫醒总控：半夜叫醒它也没人看，白花额度。

同一个点不做两回：换夏令时那天，对表改了钟点，系统会在一小时后又叫一次；睡醒补跑也可能碰上。
"""
import contextlib
import datetime
import itertools
import re
import signal
import sys
import time
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import 交代  # noqa: E402
import 依据  # noqa: E402
import 几点开工  # noqa: E402
import 定时账  # noqa: E402
import 开工窗  # noqa: E402
import 活单  # noqa: E402
from 人手 import 人手  # noqa: E402
from 人手连线 import 会话名  # noqa: E402
from 北京时间 import 北京  # noqa: E402
from 总控送话 import 此刻  # noqa: E402
from 总控连线 import Rex没开, 不成, 没回音  # noqa: E402


class 被叫停(BaseException):
    """电脑要关机，系统叫它停。不能是「不成」：看一眼、关窗那几处会把「不成」当成一时问不到，接着做下去，直到被硬掐掉，一句话都没留下。"""


class 一回:
    等空位, 等Rex, 上名单要, 没影要, 点头要, 停太久, 收尾要 = 3600, 60, 60, 20, 60, 600, 300        # 秒
    看隔, 慢看隔, 空位隔 = 3, 15, 20                                                              # 头一分钟看得勤，后面不白占处理器
    留几份 = 30
    钟 = staticmethod(time.monotonic)                         # 睡着的时候它不走：合上盖子过了一夜，不算做了一夜

    def __init__(self, 资料, 号):
        self.资料, self.号, self.从, self.见过 = Path(资料).resolve(), 号, {}, False
        self.账 = 定时账.定时账(self.资料)
        self.人手 = 人手(self.资料, lambda: None, lambda: None)
        self.rex, self.claude = self.人手.rex, self.人手.claude

    def 跑(self):
        """→ (成没成, 一句话)；不该做的回 None。"""
        活 = self._认领()
        if not 活:
            return None
        try:
            话 = self._做(活)
            成 = not 话.startswith('没做成')
            话 = 话 if 成 else re.sub('^没做成[：:，, ]*', '', 话) or '它说没做成，没写为什么'
        except 不成 as e:
            成, 话 = False, e.话
        except 被叫停:
            成, 话 = False, '做到一半被叫停了，多半是电脑要关机'
        except Exception as e:                                # noqa: BLE001  自己写错了也要留下话，不然画面上只剩一个退出码
            traceback.print_exc()
            成, 话 = False, f'hioffice 自己出错了：{type(e).__name__} {e}'
        self._记下(成, 话)
        return 成, 话

    # ── 账 ──

    def _这件(self, 表):
        return next((x for x in 表['活们'] if x['号'] == self.号), None)

    def _认领(self):
        """记上「在做」，返回这件活；停掉了的、这个点做过了的返回空。"""
        with self.账.拿着() as 表:
            活, 现 = self._这件(表), 此刻()
            if not 活 or 活.get('停于'):
                return None
            点 = 现 if 活.get('试于') else 几点开工.上一回(几点开工.认(活['每']), 现)
            if any(x['点'] >= 点 for x in 活['回们']):
                return None
            旧 = 活.get('在做') or 活.get('留着')                  # 在做：上回做到一半电脑断了电，没来得及记
            活.update(试于=0, 留着=旧, 在做={'点': 点, '始': 现, '编号': '', '格': '', '文件': str(self._新文件(活, 现))})
            return dict(活)

    def _新文件(self, 活, 现):
        """这一回的结果写在哪。一分钟里试两回的不能用同一个：上一回写好的会被当成这回的。"""
        刻 = datetime.datetime.fromtimestamp(现 / 1000, 北京).strftime('%Y-%m-%d %H%M')
        们 = (定时账.结果夹(self.资料, 活) / f'{刻}{尾}.md' for 尾 in itertools.chain([''], (f'-{i}' for i in itertools.count(2))))
        return next(x for x in 们 if not x.exists())

    def _改(self, 改):
        with self.账.拿着() as 表:
            改(self._这件(表))

    def _记下(self, 成, 话):
        def 改(活):
            做 = 活['在做']
            活.update(在做=None, 留着={'编号': 做['编号'], '格': 做['格']} if 做['格'] else None)
            活['回们'] = [*活['回们'], {'点': 做['点'], '始': 做['始'], '止': 此刻(), '成': 成, '话': 话,
                                 '文件': 做['文件'] if Path(做['文件']).is_file() else ''}][-self.留几份:]
            for 旧 in sorted(定时账.结果夹(self.资料, 活).glob('????-??-?? ????*.md'))[:-self.留几份]:
                旧.unlink()
        self._改(改)

    def _别的开着几个(self):
        """别的到点的活，这会儿开着窗的。早该做完还记着在做的不算：那是断过电。"""
        return sum(bool((x.get('在做') or {}).get('格')) and 此刻() - x['在做']['始'] < (活单.最长 + 90) * 60_000
                   for x in self.账.读()['活们'] if x['号'] != self.号)

    # ── 做 ──

    def _做(self, 活):
        缺 = self.rex.缺() or self.claude.缺()
        if 缺:
            raise 不成(缺)
        self._叫起Rex()
        self._收旧的(活)
        try:
            单 = 活单.认(定时账.活单(self.资料, 活).read_text(encoding='utf-8'), self.资料)
        except OSError as e:
            raise 不成(f'活单读不到了，它该在 {定时账.活单(self.资料, 活)}') from e
        编号, 命令, 没带上 = 开工窗.备好(活, 单, self.资料, 活['在做']['文件'], self.claude.程序)
        if 没带上:
            说(f'这几份规则没带上，照样开工：{"、".join(没带上)}')
        格 = self._开(活, 编号, 命令)
        话 = self._看着(格, 编号, 活['在做']['文件'], 单['最久'])
        if not self._用户来过(编号):
            with contextlib.suppress(不成):                       # 活做完了，窗没关上不算没成：还记着，下一回收
                self.人手.关定时的(self._现在哪格(活, 格, 编号))
                self._改(lambda 活: 活['在做'].update(格=''))
        else:
            self._改(lambda 活: 活['在做'].update(格=''))          # 用户在里面说着话：归他了，以后也不收
        return 话

    def _叫起Rex(self):
        到 = self.钟() + self.等Rex
        with contextlib.suppress(不成):
            self.rex.会话们()
            return
        while True:
            try:
                self.rex.叫起来()
                break
            except 不成 as e:
                if self.钟() >= 到:
                    raise 不成(f'Rex 没开着，叫了 1 分钟也没起来（{e.话}）') from e
            time.sleep(min(2, self.看隔))
        with contextlib.suppress(不成):
            while self.钟() < 到 and self.rex.刚重启(self.没影要):      # 原来的会话、窗口一样一样慢慢回来，这时候数会数少
                time.sleep(self.看隔)

    def _收旧的(self, 活):
        旧 = 活.get('留着') or {}
        if 旧.get('格') and not self._用户来过(旧['编号']):
            with contextlib.suppress(不成):
                self.人手.关定时的(self._现在哪格(活, 旧['格'], 旧['编号']))
        self._改(lambda 活: 活.update(留着=None))

    def _现在哪格(self, 活, 格, 编号):
        """Rex 重启以后格的号可能换了：照名字找，里面跑的真是这段对话才算，免得关错用户留着的那格。"""
        if self.rex.进程(格) is None:
            号们 = {x.get('pid') for x in self.claude.名单() if x.get('sessionId') == 编号}
            return next((x for x in self.rex.找一格(开工窗.名(活)) if 号们 & (self.rex.进程(x) or {'号们': set()})['号们']), 格)
        return 格

    def _用户来过(self, 编号):
        """带进去的头一句，记录里也写成用户说的，所以要有第二句才算。"""
        return len(依据.用户说过的(self.claude.记录(编号))) > 1

    def _开(self, 活, 编号, 命令):
        开的 = []

        def 记上(格):
            开的.append(格 or next(iter(self.rex.找一格(开工窗.名(活))[-1:]), ''))      # 开成了没说是哪一格的，照名字找
            self._改(lambda 活: 活['在做'].update(编号=编号, 格=开的[0]))
        到 = self.钟() + self.等空位
        try:
            while not self.人手.开定时的(开工窗.名(活), 定时账.结果夹(self.资料, 活), 命令, self._别的开着几个, 记上):
                if self.钟() >= 到:
                    raise 不成(f'已经开着 {self.人手.平时最多} 个窗口，等了一小时也没空出来')
                time.sleep(self.空位隔)
        except 没回音:                                            # 电脑很忙时开得慢，可能其实开成了：照名字找得到就接着看
            记上('')
            if not 开的[0]:
                raise
        return 开的[0]

    # ── 看着 ──

    def _连着(self, 什么, 是=True):
        """「什么」这个样子连着多久了（秒）；这会儿不是就从头算。"""
        if not 是:
            self.从.pop(什么, None)
            return 0
        return self.钟() - self.从.setdefault(什么, self.钟())

    def _看着(self, 格, 编号, 文件, 最久):
        """看到它做完，返回它在结果里写的头一句；没做完就停住了、没了的，抛 不成。"""
        起 = self.钟()
        while True:
            写了 = 交代.结果(文件)
            if self._一眼(格, 编号, bool(写了)) or self._连着('写了', bool(写了)) > self.收尾要:
                return 一句(写了)
            if self.钟() - 起 > 最久 * 60:
                raise 不成(f'{最久} 分钟还没做完{self._去哪看()}')
            time.sleep(self.看隔 if self.钟() - 起 < 60 else self.慢看隔)

    def _一眼(self, 格, 编号, 写了):
        """→ 做完了没有。"""
        try:
            里, 名单 = self.rex.进程(格), self.claude.名单()
        except 不成 as e:                                        # Rex 更新自己时会断一阵，电脑很忙时也会答不上来
            if self._连着('问不到') > self.停太久:
                raise 不成(f'10 分钟问不到它在做什么：{"Rex 没开着" if isinstance(e, Rex没开) else e.话}') from e
            return False
        self._连着('问不到', False)
        条 = next((x for x in 名单 if 里 and x.get('pid') in 里['号们'] or x.get('sessionId') == 编号), None)
        if not 条:
            return self._没影了(格, 里, 写了)
        self._连着('没影', False)
        self.见过 = True
        态 = 条.get('status')
        if 态 == 'idle' and 写了:
            return True
        if 态 in ('idle', 'waiting'):
            self._出毛病了没(编号)
        if self._连着('等点头', 态 == 'waiting') > self.点头要:
            raise 不成(f'停在要你点头的地方（{条.get("waitingFor") or "没说是什么"}）{self._去哪看()}')
        if self._连着('停着', 态 == 'idle') > self.停太久:
            raise 不成(f'停了 10 分钟，结果还没写{self._去哪看()}')
        return False

    def _没影了(self, 格, 里, 写了):
        """名单上没有它：还没开起来、停在信任那一屏、自己退了、窗口被关了，或者 Rex 刚重启、还没接回来。"""
        久 = self._连着('没影')
        if 里 and not 里['活']:
            if 写了:
                return True
            raise 不成(f'Claude Code 自己退了，最后一句是「{self.rex.屏上末一行(格) or "没留话"}」')
        if self.rex.刚重启(self.人手.接回要) and 久 < self.人手.接回要:
            return False
        if 里 and not self.见过:
            if 久 > self.上名单要:
                raise 不成(f'没开起来，多半停在「信不信任这个文件夹」那一屏{self._去哪看()}')
        elif 久 > self.没影要:
            if 写了:
                return True
            raise 不成('Claude Code 自己退了，结果还没写' if 里 else '窗口被关掉了，结果还没写')
        return False

    def _出毛病了没(self, 编号):
        条 = self.claude.末一句(self.claude.记录(编号))
        if 条.get('isApiErrorMessage'):
            话 = ''.join(b.get('text', '') for b in (条.get('message') or {}).get('content') or [] if isinstance(b, dict)).strip()
            raise 不成(f'额度用完了：{话}' if 话.startswith("You've hit your") else f'Claude Code 那边出错了：{话[:200]}')

    @staticmethod
    def _去哪看():
        return f'。窗口还留着，在 Rex 侧栏的「{会话名}」里'


def 一句(写了):
    """「## 结果」下面头一行，去掉记号。"""
    return re.sub(r'\*\*|`|^[-*#>\s]+', '', 写了.splitlines()[0]).strip()[:200]


def 说(话):
    print(f'{time.strftime("%Y-%m-%d %H:%M:%S")} {话}', flush=True)


def 主(参):
    def 停下(*_):
        signal.signal(signal.SIGTERM, signal.SIG_IGN)          # 只听一次，记账的时候别再打断
        raise 被叫停
    signal.signal(signal.SIGTERM, 停下)
    for 口 in (sys.stdout, sys.stderr):
        口.reconfigure(encoding='utf-8', errors='replace')
    try:
        得 = 一回(*参).跑()
    except 不成 as e:                                             # 账读不出来，一句都没法记，只能留在日志里
        得 = False, e.话
    if 得:
        说(得[1].replace('\n', ' '))
    return 0 if 得 is None or 得[0] else 1


if __name__ == '__main__':
    sys.exit(主(sys.argv[1:3]))
