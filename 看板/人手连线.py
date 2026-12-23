"""派出去的人住在 Rex 里单独一个会话（用户 2026-12-23 定），和总控分开：「去看」只能指定会话，挤在一起就看不准总控。
里面一组一个标签，标签里一人一格，怎么摆在 排格.py。谁是谁认格的名字：开的时候就定成窗口名，Claude Code 自己改标题盖不掉它。
看一格、关一格用 总控连线.py 里现成的。

三条不能破：都带 --focus=false，用户正看着的那格不能被抢走；用户自己拖过大小的那一屏，不替他改回去；收会话只收叫这个名字的、一格都没有的。
"""
import contextlib
import itertools
import json
import re

import 排格
from 北京时间 import 毫秒
from 总控送话 import 此刻
from 总控连线 import 不成, 模型们, 没这一格, 连Claude, 连Rex

会话名 = 'hioffice-总控派的人'              # 侧栏里看到的就是它。换名字只改这里，总控的守则里也写着（有测试对着）
只读末尾 = 1 << 18
不许改名 = ' '.join(f'Bash(rex {x} rename *)' for x in ('session', 'window', 'block'))


class 连人手(连Rex):
    def 刚重启(self, 秒, 开于=0):
        """Rex 是不是刚起来（开于：比那一刻还晚才起来的才算）。它更新自己时也会重启，会话、格、里面的人是一样一样慢慢回来的，这时看不见的不等于没了。"""
        写的 = str(self._问('server', 'status', '--json').get('started_at'))
        with contextlib.suppress(ValueError):                  # 秒后面补成六位：系统自带的 Python 3.9 只认三位、六位的
            起于 = 毫秒(re.sub(r'\.(\d+)', lambda m: f'.{m[1]:0<6.6}', 写的))
            return 开于 < 起于 and 此刻() - 起于 < 秒 * 1000
        return False

    def 叫起来(self):
        """Rex 没开着就在后面把它打开。平时看一眼不能把它看开了，到点开工的活才用。"""
        self._问('ls', '--json', 顺手开=True)

    def 屏上末一行(self, 格):
        """那一格最后停在哪句话上，没成的时候说给用户听；读不到是空的。"""
        with contextlib.suppress(不成):
            行们 = [x.strip() for x in self._叫('capture', '-b', 格).stdout.splitlines() if x.strip()]
            return 行们[-1][:100] if 行们 else ''
        return ''

    def 会话们(self):
        """装派出去的人的会话，一般就一个。"""
        return [x['session_id'] for x in self._问('ls', '--json').get('sessions', []) if x.get('label') == 会话名]

    def 收空会话(self, 重启要):
        """最后一格关了，标签自己就没了，会话 Rex 却留着：收掉，侧栏里不剩空壳。数的是格，单拎出来、没放在标签里的也算。
        Rex 刚起来 重启要 这么多秒以内的不收：会话先回来，里面的格可能还没有，收掉他们就回不来了。
        它不会「空的才收」，所以看和收得在一把锁里（人手账.py），免得中间正好开进来一个人。"""
        for 会话 in self.会话们():
            if not self.格们(会话) and not self.刚重启(重启要):
                self._叫('session', 'kill', 会话)

    def 开一格(self, 组, 窗名, 命令, 挨着='', 组长格='', 还要=1):
        """挨着：这一组还在的随便哪一格，就拆进它那个标签；没有就新开一个标签。返回新的那一格；开成了却没说是哪一格的回空，下一眼照名字找得回来。"""
        选 = ('--label', 窗名, '--focus=false', '-c', 组['目录'], '--json', '--', *命令)
        if 挨着:
            with contextlib.suppress(没这一格):                     # 刚好没了，或者用户把它从标签里拎走了：另开一个标签，人总得开出来
                哪格, 往哪, 占 = 排格.下一刀(self.排法(挨着)[2], 组长格, 还要)
                return _头一格(self._问('split', '-b', 哪格, f'--split={往哪}', '--ratio', str(占), *选))
        for 会话 in self.会话们():
            with contextlib.suppress(没这一格):                     # 这一眨眼它没了：往下走，开个新的
                得 = self._问('run', '-s', 会话, *选)
                self._起名('window', 得.get('window_id'), 组['名'])
                return _头一格(得)
        得 = self._问('new', 会话名, '--window', 组['名'], '-c', 组['目录'], '--json', '--', *命令)
        格 = _头一格((得.get('initial_windows') or [{}])[0])
        self._起名('block', 格, 窗名)
        return 格

    def _起名(self, 什么, 号, 名):
        """人已经开出来了，名字没起上不算没成。"""
        with contextlib.suppress(不成):
            self._叫(什么, 'rename', 号 or '', 名)

    def 找一格(self, 窗名):
        """记着的那格没了（开到一半看板崩了，或者 Rex 重启以后编号换了）：照格的名字，到每个会话里找。"""
        return [x['block_id'] for x in self._问('block', 'ls', '-A', '--json').get('blocks', []) if x.get('label') == 窗名]

    def 排法(self, 哪):
        """哪：一格，或者一个标签。→ (会话, 标签, 那个标签怎么排的)。浮在上面的格不算；没放在哪个标签里的，当没有这一格。"""
        标签 = 哪 if 哪.startswith('window:') else (self._问('block', 'inspect', 哪, '--json').get('block') or {}).get('window_id')
        得 = self._问('window', 'inspect', 标签, '--json') if 标签 else {}
        树 = next((x['layout'] for x in 得.get('layers') or [] if x.get('kind') == 'tiled' and x.get('layout')), None)
        if not 树:
            raise 没这一格('那一格没放在哪个标签里')
        return 得['session_id'], 标签, 树

    def 匀着(self, 格, 组长格):
        """这一格在哪个标签。那个标签里大小不匀，就是用户自己拖过，回空的：动完也不去调它。"""
        with contextlib.suppress(不成):
            _, 标签, 树 = self.排法(格)
            return '' if 排格.歪的(树, 组长格) else 标签
        return ''

    def 调匀(self, 哪, 组长格):
        """加了人、走了人以后，重新分匀。没调成不耽误正事，大小差一点照样干活。"""
        with contextlib.suppress(不成):
            会话, _, 树 = self.排法(哪)
            for 方向, 前, 后, 占 in 排格.歪的(树, 组长格):
                self._叫('api', 'call', 'session.resize_pane', json.dumps(
                    {'session_id': 会话, 'direction': 方向, 'before_block_id': 前, 'after_block_id': 后, 'ratio': 占}))


def _头一格(得):
    return (得.get('block_ids') or [''])[0]


class 连同事(连Claude):
    def 开他(self, 编号, 名, 模型, 头一句):
        """模型空着就用用户自己的默认。头一句随启动带进去，不往输入框里打。
        不许改名：Rex 开场、压缩以后都会叫每个 Claude Code 给会话起个名，他一照做，下一组就找不到这个会话。只管他这一个窗口，用户的设置不动。
        它后面跟着的都会被当成不许的，所以不能紧挨着头一句。"""
        return [str(self.程序), '--disallowedTools', 不许改名, '--session-id', 编号, '--name', 名, *(['--model', 模型们[模型]] if 模型 else []), 头一句]

    @classmethod
    def 说到(cls, 文件):
        """他上一回开口是哪一刻，照记录里写的；没有是空的。变了，就是他又干过活。
        不看文件什么时候改的：他闲着、用户走开几分钟，Claude Code 自己也会往里补一行小结。"""
        return cls.末一句(文件).get('timestamp') or ''

    @staticmethod
    def 末一句(文件):
        """记录里他最后开口的那一条；没有是空的。"""
        if 文件:
            with 文件.open('rb') as f:
                f.seek(max(0, 文件.stat().st_size - 只读末尾))
                for 行 in reversed(f.read().splitlines()):
                    if b'"assistant"' in 行:
                        with contextlib.suppress(ValueError, AttributeError):      # 开头那行多半是半截的
                            条 = json.loads(行)
                            if 条.get('type') == 'assistant' and not 条.get('isSidechain'):
                                return 条
        return {}

    def 用过(self, 目录):
        """用户在这个文件夹里用过 Claude Code 没有。它给每个文件夹单放一夹记录，夹名里中文都成了横线，会撞，所以再看记录里写的是不是这里。"""
        for 文件 in (self.记录夹 / re.sub(r'[^A-Za-z0-9]', '-', str(目录))).glob('*.jsonl'):
            with 文件.open('rb') as f:
                for 行 in itertools.islice(f, 50):
                    if b'"cwd"' in 行:
                        if _在哪(行) == str(目录):
                            return True
                        break
        return False


def _在哪(行):
    try:
        return json.loads(行).get('cwd')
    except (ValueError, AttributeError):
        return None
