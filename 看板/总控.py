"""总控：一直开在 Rex 里的一个 Claude Code，用户在网页上跟它说话。这里管它开没开、在做什么、把话打进它的输入框；它答的从它自己的记录里读。
为什么这么定见 ADR-0007 和工单 29。两个命令行怎么叫见 总控连线.py，它的家和守则见 总控的家.py，记录怎么认见 对话记录.py，送话的账见 总控送话.py，
它派出去的人见 人手.py。

态：闲、忙 能送话；正在开、等准、没开 一律不送。等准是它停在要用户点的地方，程序绝不替用户点，只带过去看。
锁有三把，先拿前面的，不反过来：手，往 Rex 里动手（开、打字）；眼，去问它在做什么，一问常要一两秒；锁，记一笔、算一份样子，拿着它的时候不去问谁。
"""
import contextlib
import os
import re
import threading
import time
import traceback
import uuid
from pathlib import Path

import 总控的家
from 人手 import 人手
from 对话记录 import 留, 记录本
from 总控送话 import 去原话, 此刻, 洗, 账, 验号
from 总控连线 import Rex没开, 不成, 会话名, 模型们, 编号样, 连Claude, 连Rex, 没这一格
from 日志 import 记

默认由谁 = {'工具': 'Claude Code', '模型': 'Opus'}
能选 = [{'工具': 'Claude Code', '模型们': list(模型们), '说': ''}, {'工具': 'Codex', '模型们': ['GPT Terra', 'GPT Luna'], '说': '还没接'}]
等的 = {'permission prompt': '它想做一件要你点头的事，准不准去 Rex 里点', 'worker request': '它派出去的人在等你点头，准不准去 Rex 里点'}
信不信任 = '在问你信不信任它的文件夹。去 Rex 里选「Yes,\u00a0I\u00a0trust\u00a0this\u00a0folder」'       # 头一项是「No, exit」，直接回车它就退了。\u00a0 是不折行的空格
接哪种 = '多半在问你原来那段是全接上、还是只接摘要，去 Rex 里点'       # 接很长的旧对话时 Claude Code 会先问这一句
做一半 = '做到一半它被关掉了，没答完。'
没看到 = '它还没看到这句就被关掉了。要它做，再说一遍。'
没留话 = '它停下来了，没留下回答。'
一开就退 = '它一开就退了，点「去看」看它最后说了什么'
没到 = {'没窗口': f'Rex 的窗口没开着。打开 Rex，点「{会话名}」',
      '没许': f'你没许 hioffice 带你过去，在 Rex 里点「{会话名}」。想一点就到：系统设置 > 隐私与安全性 > 自动化，打开 hioffice 下面的 Rex',
      '在问': '系统在问许不许 hioffice 控制 Rex，点「允许」。点完没翻过去的话，再点一次「去看」',
      '没切成': f'Rex 没翻到它那一格，在 Rex 里点「{会话名}」'}


def 活着(进程号):
    try:
        os.kill(进程号 or 0, 0)
    except OSError as e:
        return isinstance(e, PermissionError)
    return bool(进程号)


class 总控:
    每回, 闲时, 盯紧 = 1, 10, 60   # 秒。有网页开着时隔多久看一回；它闲着时隔多久才问；忙着、等你点时头多久盯紧
    跟紧 = .3                   # 隔多久看一眼它的记录长了没有（只看文件多大，不问谁）
    开要, 让开 = 8, 2            # 刚开的这几秒名单上还没有它，算正在开；刚关掉的这几秒还没退干净
    收起后, 打完后 = .3, .15      # 三步之间等多久，在真的上面试过能成的
    送到要 = 10                 # 这么久记录里还没有，就是没送到
    静了 = 10                  # 一直看到它闲着、记录也没动，这么久了那句还没答完：不会再有下文

    def __init__(self, 资料, 推, 取快照, 网址, 只看=False, 问答台=''):
        self.家, self.推, self.取快照, self.网址, self.只看 = (Path(资料) / '总控').resolve(), 推, 取快照, 网址, 只看
        self.rex, self.claude, self.表 = 连Rex(), 连Claude(), 总控的家.总控表(Path(资料) / '总控.json')
        self.手, self.眼, self.锁, self.停了 = threading.Lock(), threading.Lock(), threading.RLock(), threading.Event()
        self.有话 = threading.Condition(self.锁)                 # 有话要送了，或者要停了
        self.数着, self.来了 = threading.Lock(), threading.Event()   # 几个网页在看；来了：有人看，或者要停了
        self.态, self.等什么, self.准, self.开不了 = '没开', '', False, ''
        self.看于, self.动于, self.变于, self.上印 = float('-inf'), 0, 0, None
        self.进程号, self.起, self.见过, self.退了 = None, self.表.表.get('开的时候') or 0, False, False
        self.本, self.文件, self.手上, self.没完 = 记录本(), None, 账(), False        # 没完：有话还没答完
        self.人手 = 人手(资料, self._记录, 取快照, 问答台)
        self.看的, self.自己开过, self.推过的, self.错过 = 0, False, None, set()        # 推过的：上回推的时候记录多长；没推过、没人看是 None
        self.线 = [threading.Thread(target=x, daemon=True) for x in (self._盯着, self._跟着, self._送着)]

    def 开跑(self):
        for x in self.线:
            x.start()

    def 停(self):
        """hioffice 退了，总控照样开着。正打到一半的那句等它打完。"""
        self.停了.set()
        self.来了.set()
        self.人手.停()
        if self.锁.acquire(timeout=1):
            self.有话.notify_all()
            self.锁.release()
        到 = time.monotonic() + 3
        for x in self.线:
            if x.is_alive():
                x.join(max(0, 到 - time.monotonic()))

    # ── 看它怎样了 ──

    def 现在(self, 至多旧=1):
        self._看一眼(至多旧)
        return self._样子()

    @contextlib.contextmanager
    def 有人看(self):
        """有网页开着看总控。最后一个走了就不再问 Rex 和 Claude Code。"""
        with self.数着:
            self.看的 += 1
            self.来了.set()
        try:
            yield
        finally:
            with self.数着:
                self.看的 -= 1
                if not self.看的 and not self.停了.is_set():
                    self.来了.clear()
            with self.锁:
                if not self.看的:
                    self.推(None)                              # 不留旧的：下一个来看的先等一份新的
                    self.推过的 = None

    def _报(self):
        with self.锁:
            if self.看的:
                self.推过的 = self._印()                        # 先记下多长再读：读的时候又长了，下一回还会推
                self.推(self._样子())

    def _等人来(self):
        self.来了.wait()
        return not self.停了.is_set()

    @contextlib.contextmanager
    def _错了接着来(self):
        """一轮出错不能让画面从此不动；一样的错只记一回。"""
        try:
            yield
        except Exception:                                     # noqa: BLE001
            错 = traceback.format_exc()
            if 错 not in self.错过:
                self.错过.add(错)
                记(错)

    def _盯着(self):
        while self._等人来():
            with self._错了接着来():
                self._看一眼(self._该隔())
                self._自己开()
                self._报()
                if not self.只看:
                    self.人手.收摊()
            self.停了.wait(self.每回)

    def _跟着(self):
        """它的记录一长就先推一份，不等问完它在做什么：那一问平常一两秒，电脑很忙时有过二十秒，答好的话就一直干等着。"""
        while self._等人来():
            with self._错了接着来(), self.锁:
                if self.推过的 and self._印() != self.推过的:
                    self._报()
            self.停了.wait(self.跟紧)

    def _该隔(self):
        """记录长了、进程没了就是有动静，马上问。没动静时，闲着、没开着的隔久一点；忙着、等你点的头一分钟每回都问，之后松一点：
        问一次要烧五分之一秒的 CPU，它停在那儿等你一整夜，不能也问一整夜。有话没答完的也每回都问：刚收到话那一瞬，它还报着闲。"""
        with self.锁:
            if not self.准 or self._印() != self.上印:
                return 0
            if self.态 in ('闲', '没开') and not self.没完:
                return self.闲时
            return 0 if time.monotonic() - self.变于 < self.盯紧 else self.闲时 / 3

    def _自己开(self):
        """应用打开后头一回有人看、它又没开着，就把它叫来。一次为限：之后再没开着就是用户自己关的，不替他开。"""
        if self.自己开过 or self.只看 or not self.准 or self.开不了 or self.停了.is_set():
            return
        self.自己开过 = True
        if self.态 == '没开':
            try:
                self.叫它来(自己来的=True)
            except 不成 as e:
                记(f'总控没开成：{e.话}')

    def _印(self):
        """不用问谁就看得到的动静。"""
        文件 = self._记录()
        try:
            大 = 文件.stat().st_size if 文件 else 0
        except OSError:
            大 = 0
        return 大, 活着(self.进程号)

    def _看一眼(self, 至多旧=0):
        with self.眼:
            if time.monotonic() - self.看于 < 至多旧:
                return
            没看过, 准, 开不了 = self.上印 is None, True, self.claude.缺() or self.rex.缺()
            try:
                态, 等什么 = ('没开', 开不了) if 开不了 else self._问()
            except Rex没开 as e:
                态, 等什么, 开不了 = '没开', e.话, e.话
            except 不成 as e:                                  # 一时问不出来：不当成关了，也不送话
                准, 态, 等什么 = False, '等准' if 没看过 else self.态, f'这会儿问不到它在做什么（{e.话}）'
            with self.锁:
                前态, self.准, self.开不了, self.态, self.等什么 = self.态, 准, 开不了, 态, 等什么
                self.看于, 印 = time.monotonic(), self._印()
                if 印 != self.上印 or 态 != 前态:
                    self.变于 = self.看于
                if 印 != self.上印 or 态 != '闲':
                    self.动于, self.上印 = self.看于, 印

    def _问(self):
        """(态, 等什么)。照我们那一格里的进程号去名单上认它，不照文件夹认：用户自己也能在那个文件夹里开别的窗口。"""
        里 = self._那一格()
        self.退了 = bool(里) and not 里['活']
        if not 里 or self.退了:
            return '没开', 一开就退 if self.退了 else ''
        条 = next((x for x in self.claude.名单() if x.get('pid') in 里['号们']), None)
        if 条:
            return self._它报的(条)
        if 里['是它'] and self.见过:
            raise 不成('名单上一时没有它')
        if 此刻() - (self.表.表.get('开的时候') or 0) < self.开要 * 1000:
            return '正在开', ''
        return ('等准', 接哪种 if self.表.表.get('接着') else 信不信任) if 里['是它'] else ('没开', '')

    def _它报的(self, 条):
        self.见过, self.进程号, self.起 = True, 条['pid'], 条.get('startedAt') or self.起
        编号 = str(条.get('sessionId'))
        if 编号样.fullmatch(编号) and 编号 != self.表.表.get('编号'):         # 用户在 Rex 里 /clear、/resume 了：跟着换过去
            self._记下(编号=编号)
        态, 等 = 条.get('status'), 条.get('waitingFor')
        if 态 == 'waiting':
            return '等准', 等的.get(等) or f'它停在一处等你（{等 or "没说等什么"}），去 Rex 里看'
        if not 态:
            return '正在开', ''
        return {'idle': ('闲', ''), 'busy': ('忙', '')}.get(态) or ('等准', f'认不出它在做什么（{态}），去 Rex 里看')

    def _那一格(self):
        格 = self.表.表.get('格')
        里 = self.rex.进程(格) if 格 else None
        if 里 is None:
            格, 里 = self._找回来()
            self._记下(格=格)
        return 里

    def _找回来(self):
        """记着的那格没了（资料丢了、用户挪了）：名字是我们起的会话里，正开在它家的那一个才认。"""
        for 会话 in self.rex.会话们():
            for 格 in self.rex.格们(会话):
                里 = self.rex.进程(格)
                if 里 and 里['活'] and 里['是它'] and os.path.realpath(里['在哪']) == str(self.家):
                    return 格, 里
        return '', None

    def 是它那一格(self, 格):
        """派人的命令是不是它那一格发的。和记着的对不上，再看一眼：Rex 重启以后格的号可能换了。"""
        if 格 != self.表.表.get('格'):
            self._看一眼()
        return bool(格) and 格 == self.表.表.get('格')

    def _记下(self, **改):
        with self.锁:
            新 = {**self.表.表, **改}
            if self.只看:                                     # 只看时资料夹是别人的，只记在手上
                self.表.表 = 新
            else:
                self.表.存(新)

    # ── 给网页的样子 ──

    def _样子(self):
        with self.锁:
            定, 件们 = self._由谁(), self._件们()
            下次 = self.态 != '没开' and (self.表.表.get('开时由谁') or 定) != 定
            return {'态': self._照记录(件们), '等什么': self.等什么, '可看': self.态 != '没开' or self.退了, '由谁': {**定, '下次': 下次}, '能选': 能选, '件们': 件们}

    def _照记录(self, 件们):
        """闲还是忙，记录里看得出来就照记录：它是当场读的，问来的是上一回的。话都答完了它还要收一会儿工，名单上照样写着忙，
        照写的话，答都出来了画面还是「在想」；刚收到一句时反过来，名单上还写着闲。"""
        if self.态 == '忙' and 件们 and not self.没完:
            return '闲'
        return '忙' if self.态 == '闲' and any(件['态'] == '在做' for 件 in 件们) else self.态

    def _记录(self):
        编号 = self.表.表.get('编号')
        if self.文件 is None or self.文件.stem != 编号:
            self.文件 = self.claude.记录(编号)
        return self.文件

    def _件们(self):
        文件 = self._记录()
        件们 = self.本.读(文件) if 文件 else []
        self.手上.对上(件们, self.表.表.get('编号'))
        for 件 in 件们:
            if 件['态'] != '做完':
                self._没下文的(件)
            件['说'] = 去原话(件['说'])
        出 = self.手上.并进(件们)[-留:]
        self.没完 = any(件['态'] in ('排着', '在做') for 件 in 出)
        认 = self._认组名()
        for 件 in 出:
            件.update(提=list(dict.fromkeys(认.findall(件['答']))) if 认 and 件['态'] == '做完' and not 件.get('并') else [], 窗=[])
        self.人手.摆上(出)
        return 出

    def _没下文的(self, 件):
        """记录停在半路：它被关掉了，或者早就停下来了。照实写完，不让画面一直转着。
        有新动静还没看过一眼的，先不下结论：它闲了很久，你刚说一句，手里还是说这句之前的「闲着、没动静」。"""
        关了 = self.态 == '没开' or 件['几时'] < self.起
        if not 关了 and (self.态 != '闲' or self._印() != self.上印 or self.看于 - self.动于 < self.静了):
            return
        if 件['态'] == '在做':
            件.update(态='做完', 答=做一半 if 关了 else 没留话)
        else:
            件.update(态='没送到', 答=没看到 if 关了 else 没留话)

    def _认组名(self):
        """长名字先认，免得「相册首页」认成「相册」；英文名字要整个对上。"""
        名们 = sorted((g['名'] for g in (self.取快照() or {}).get('组', []) if g['名']), key=len, reverse=True)
        return re.compile('|'.join(rf'(?<![A-Za-z0-9]){re.escape(x)}(?![A-Za-z0-9])' if x.isascii() else re.escape(x) for x in 名们)) if 名们 else None

    # ── 叫它来、去看、由谁当 ──

    def 叫它来(self, 自己来的=False):
        """没开着就在 Rex 里开一个，说过话的接着原来那段。自己来的：不是用户点的，那就不把没开着的 Rex 也叫起来。"""
        with self.手:
            self._看一眼()
            if not self.准:
                raise 不成(self.等什么)
            if self.态 != '没开':
                return {}
            if self.开不了 and (self.claude.缺() or self.rex.缺() or 自己来的):
                raise 不成(self.开不了)
            话 = self._开一个(自己来的)
            self._看一眼()
        self._报()
        return {'话': 话} if 话 else {}

    def _开一个(self, 自己来的):
        旧, 编号, 由谁 = self.表.表.get('格'), self.表.表.get('编号'), self._由谁()
        接不上 = self.退了 and bool(self.表.表.get('接着'))              # 上回接着开的，一开就退了：再接一回也是退，换一段新的
        接着 = bool(self.claude.记录(编号)) and not 接不上
        if 接着:
            self._别处没开着(编号)
        编号 = 编号 if 接着 else str(uuid.uuid4())                 # 一句没说过的没有记录可接，拿旧编号也接不上
        try:
            会话 = next(iter(self.rex.会话们()), '')
        except Rex没开:
            会话 = ''
        总控的家.备好(self.家)
        self._写看板()
        格 = self.rex.开(self.claude.命令(编号, 由谁['模型'], 接着), self.家, 会话, 顺手开=not 自己来的)
        with self.眼, self.锁:                                 # 正问着的那一回先问完：它看到的是开之前，晚一步记就把这一格抹掉了
            self.见过, self.起, self.进程号 = False, 此刻(), None
            self._记下(编号=编号, 格=格, 开的时候=self.起, 接着=接着, 由谁=由谁, 开时由谁=由谁)
        self._收掉死的(旧)
        return '原来那段接不上了，给你开了一段新的' if 接不上 else ''

    def _别处没开着(self, 编号):
        """同一段话两个窗口一起开，记录会搅在一起。刚关掉的那个要一会儿才退干净，等等它。"""
        到 = time.monotonic() + self.让开
        while any(x.get('sessionId') == 编号 for x in self.claude.名单()):
            if time.monotonic() >= 到:
                raise 不成('跟总控的这段话正在别的窗口里开着，先关掉那边，再叫它来', 409)
            self.停了.wait(.3)

    def _收掉死的(self, 格):
        """只收我们自己开的、已经退了的那一格；用户拿它做别的了就不动。"""
        try:
            里 = self.rex.进程(格) if 格 else None
            if 里 and not 里['活']:
                self.rex.关(格)
        except 不成 as e:
            记(f'总控上回退掉的那一格没收掉：{e.话}')

    def 去看(self):
        self._看一眼(1)
        格 = self.表.表.get('格')
        if not 格:
            raise 不成('总控没开着，没有可看的', 409)
        try:
            怎样 = self.rex.切到(格)
        except 没这一格 as e:
            raise 不成('总控没开着，没有可看的', 409) from e
        return {'话': 没到[怎样]} if 怎样 else {}

    def _由谁(self):
        定 = self.表.表.get('由谁') or {}
        return 定 if 定.get('工具') == 默认由谁['工具'] and 定.get('模型') in 模型们 else 默认由谁

    def 换(self, 工具, 模型):
        """记下由谁当，下次开它时生效。说过的话不丢：接的是同一段。"""
        有 = next((x for x in 能选 if x['工具'] == 工具 and 模型 in x['模型们']), None)
        if not 有:
            raise 不成('没有这个工具或模型', 400)
        if 有['说']:
            raise 不成(f'{工具} 当总控{有["说"]}，现在只能选 Claude Code', 400)
        新 = {'工具': 工具, '模型': 模型}
        with self.锁:
            self._记下(由谁=新)
            还是 = self.态 != '没开' and self.表.表.get('开时由谁') == 新
        self._报()
        return {'话': f'还是由 {模型} 当' if 还是 else f'记下了，下次开它时换成 {模型}，说过的话都还在'}

    # ── 送话 ──

    def 说(self, 字, 号='', 替=''):
        """收下一句。现在就送不了的当场拒，说清为什么；收下了的排着，一次送一句。同一个号又来一遍的（网页没等到回话）不再收。"""
        说, 号 = 洗(字), 验号(号)
        收过 = lambda: 号 and self.手上.有(号)
        with self.锁:
            if 收过():
                return {}
        self._要能送()
        with self.有话:
            if not 收过():                                     # 刚才问的那一会儿，同一个号可能又来了一遍
                self.手上.收下(说, 号, 替)
                self.有话.notify_all()
        self._报()
        return {}

    def _要能送(self, 至多旧=0):
        self._看一眼(至多旧)
        if not self.准:                                        # 一时没答上来的，再问一回
            self._看一眼()
        with self.锁:
            准, 态, 等什么 = self.准, self.态, self.等什么
        if not 准:
            raise 不成(f'{等什么}，先不送，过几秒再说一遍')
        if 态 not in ('闲', '忙'):
            没 = {'没开': '总控没开着，先叫它来', '正在开': '总控正在开，过几秒再说'}.get(态) or f'{等什么}。点完再说'
            raise 不成(没, 409)

    def _送着(self):
        while True:
            with self.有话:
                self.有话.wait_for(lambda: self.停了.is_set() or self.手上.下一句())
                if self.停了.is_set():
                    return
                件 = self.手上.下一句()
            为什么 = ''
            try:
                self._送(件)
            except 不成 as e:
                为什么 = f'{e.话}。'
            except Exception:                                 # noqa: BLE001  出了岔子也要说一声，不能让它一直排着
                记(traceback.format_exc())
                为什么 = 'hioffice 自己出错了，这句没送成，日志里记着。'
            with self.锁:
                if 为什么:
                    self.手上.没成(件, 为什么)
            self._报()

    def _送(self, 件):
        with self.手:
            self._要能送(至多旧=.5)
            self._写看板()
            格 = self.表.表.get('格')
            self._腾出框(格)
            with self.锁:
                self.手上.动手(件)
            self.rex.打(格, 件['字'])
            time.sleep(self.打完后)
            try:
                self._要能送()
            except 不成 as e:                                  # 打字这一会儿它弹出了一问：这时候按回车，就成了替用户点
                raise 不成(f'字打进它的输入框了，没按回车：{e.话}') from e
            self.rex.按(格, 'enter')
        起 = time.monotonic()
        while time.monotonic() - 起 < self.送到要:
            with self.锁:
                self._件们()
                if 件 not in self.手上.们:
                    return
            if self.停了.wait(.2):
                return
        raise 不成('没送到：它的记录里一直没有这一句。去 Rex 里看看它的输入框，要它做就再说一遍')

    def _腾出框(self, 格):
        """用户在框里打了一半的先收起来（ctrl+s），送完 Claude Code 自己放回框里。空框不能按：用户自己收着半句的话，那一下是把它放回来，
        会和这句粘在一起发出去。认不出框里有没有字的，当有。"""
        头, 有字, 收着 = self.rex.框(格) or ('❯', True, False)
        if 有字 and 收着:                                       # 它只收得下一句，再收，先收着的那句就没了
            raise 不成('它的输入框里有你打了一半的字，另外还收着一句，再收会丢一句。去 Rex 里发掉或清掉一句，再说一遍')
        if 有字 or 头 == '!':                                   # 空着停在命令模式：退出来，不然这句会当成命令跑
            self.rex.按(格, 'ctrl+s' if 有字 else 'backspace')
            time.sleep(self.收起后)

    def _写看板(self):
        try:
            总控的家.写看板(self.家, self.取快照(), self.网址)
        except Exception:                                     # noqa: BLE001  没写成就用上回那份，它看得出是什么时候的；话照样要送
            记(f'给总控看的看板没写成：{traceback.format_exc()}')
