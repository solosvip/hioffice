"""每个 AI 这会儿在忙、刚忙完、闲着、停住，还是停在终端里等用户点头。只认 Claude Code 的窗口；别的工具看不出来，画面上照旧写「在岗」。

它自己只报忙、闲、等着三样（怎么问得省，见 总控连线.py 的 名单）。有两样要看他对话里最后一句才认得准：
  停住：停在一句报错上。为什么停见 为什么停.py。
  后台还有东西在跑：话说完了，开的命令还没跑完，它也报忙。多半在等检查，跑完自己接着干，先照旧算在忙；等得太久就算闲着，不然找不到能派活的人。
住在 Rex 哪一格、怎么翻过去，见 哪一格.py。
"""
import threading
import time
import traceback

from 为什么停 import 为什么停
from 北京时间 import 毫秒
from 哪一格 import 哪一格
from 总控连线 import 不成, 连Claude
from 日志 import 记

刚停 = 5 * 60_000                                     # 停下不到这么久算「刚忙完」，多半有话要给用户看
等后台 = 20 * 60_000                                   # 话说完了、后台还在跑，这么久以内算在忙：这台电脑上 1316 回里 94% 在这以内接着干了（2026-12-23 量的）
后台 = '后台还有东西在跑'
静了 = 10                                              # 秒。报着忙的，记录这么久没往下写才去读：正干着的一直在写，读了也没用
点头要 = 5_000                                         # 停下来等点头，满这么久才算：用户就守在那个窗口前的，点一下就过去了，画面不跟着闪
自己开的 = 'dialog open'                                # 用户在它那儿开着设置、换模型这类窗，它也报「等着」。不是它在问，照开窗以前那样写
报的 = ('busy', 'idle', 'waiting')                       # 别的（刚开、还没报的）当看不出来
等的 = {'permission prompt': '想做一件事，等你准不准', 'sandbox request': '想连网，等你准不准', 'worker request': '它派出去的人等你点头',
      'input needed': '问了你一句，等你回', 'goal proposal': '定了一个目标，等你点头'}
没说过 = (0, '', '', False)                                # 还没开过口，或者说不准


class 忙闲:
    太旧, 瞎问 = 60, 10                                # 秒。这么久没问出来，手上的就不当真了，画面退回「在岗」；看不出谁有动静时，隔这么久才问一次

    def __init__(self, 每回=2, claude=None, 格=None):
        self.每回, self.claude, self.哪格 = 每回, claude or 连Claude(), 格 or 哪一格()
        self.们, self.看于, self.问于, self.末, self.错过 = {}, time.monotonic(), float('-inf'), {}, ''

    def 一直看(self, 停下):
        threading.Thread(target=self.哪格.一直对, args=(停下,), daemon=True).start()        # 对一遍格要一秒多，不能拖住看忙闲
        while not 停下.wait(self.每回):
            self.看()

    def 看(self):
        """看一眼每个人怎样了。没答上来就先用旧的。"""
        if self.claude.动静() is None and time.monotonic() - self.问于 < self.瞎问:
            return
        self.问于 = time.monotonic()
        try:
            名单 = [] if self.claude.缺() else self.claude.名单(旧的也行=True)
            人们 = sorted((x for x in 名单 if x.get('name') and x.get('status') in 报的), key=lambda x: x.get('startedAt') or 0)
            self.们 = {x['name']: self._一个(x) for x in 人们}                # 同名的，后开的盖住先开的
        except Exception as e:                       # noqa: BLE001  没答上来，或者它回的样子变了：都不能让画面从此不动
            话 = e.话 if isinstance(e, 不成) else traceback.format_exc()
            if 话 != self.错过:                         # 一样的错只记一回
                记(f'没问出来谁在忙：{话}')
            self.错过 = 话
            if time.monotonic() - self.看于 > self.太旧:
                self.们 = {}
            return
        self.末 = {k: v for k, v in self.末.items() if k in {x.get('sessionId') for x in 人们}}
        self.看于, self.错过 = time.monotonic(), ''

    def _一个(self, x):
        """先：停下来以前那样；头一眼就看见它停着的，当它原来在忙。"""
        人 = {'号': x['pid'], '夹': x.get('cwd'), '报': x['status'], '等': x.get('waitingFor'), '从': x['动于'] or x.get('startedAt') or 0, '末': 没说过}
        上 = self.们.get(x['name'])
        if 上 and 上['号'] == 人['号'] and 上['报'] == 'waiting':
            上 = 上['先'] if 上['从'] == 人['从'] else None                    # 又停下来等另一样了：刚才那样不算数
        先 = 上 if 上 and 上['号'] == 人['号'] else None
        if 人['等'] == 自己开的:
            人['报'], 人['末'] = 'idle', self._末句(x.get('sessionId'))
            停在错上 = 人['末'][1] and 人['末'][3]                                # 它干到一半出了错、自己弹出窗来的，不是用户开的
            return 先 if 先 and not 停在错上 else 人
        if 人['报'] == 'waiting':
            人['先'] = 先 or {**人, '报': 'busy'}
        else:
            人['末'] = self._末句(x.get('sessionId'), 人['报'] == 'busy')
        return 人

    def _末句(self, 编号, 正忙=False):
        """他最后开口那一条：(几时, 出错的类, 出错的原话, 就停在这一句上)，没出错的类是空的。记录没长就不重读；正忙的，记录还在往下写也不读。"""
        文件, 上回大, 得 = self.末.get(编号) or (None, -1, 没说过)
        文件 = 文件 or self.claude.记录(编号)
        try:
            样 = 文件.stat() if 文件 else None
            if 正忙 and 样 and time.time() - 样.st_mtime < 静了:
                self.末[编号] = 文件, 上回大, 得
                return 没说过
            大 = 样.st_size if 样 else -1
            if 大 != 上回大:
                得 = _认(self.claude.末一句(文件))
        except OSError:                              # 刚好被清掉了
            文件, 大, 得 = None, -1, 没说过
        self.末[编号] = 文件, 大, 得
        return 得

    def 这会儿(self, 现在):
        """{窗口名: {态, 从, 话, 忙, 说完了, 格, 夹}}：夹是他在哪个文件夹里干活，别的都是 快照.合成 要的。隔一会儿自己会变的（刚忙完、额度清零）照现在算。"""
        return {名: {**_怎样(人, 现在), '格': self.哪格.在(人['号']), '夹': 人['夹']} for 名, 人 in self.们.items()}

    def 画面上有(self, 名们):
        """画面上有的才点得到，只为他们去对住在哪一格：几十格对一遍要一秒多的 CPU。"""
        们 = self.们                                 # 看忙闲的那条线随时会换上新的一份
        self.哪格.要的 = {们[名]['号'] for 名 in 名们 if 名 in 们}

    def 切过去(self, 名):
        人 = self.们.get(名)
        if not 人:
            raise 不成('没看见这个窗口，可能刚关掉', 409)
        return self.哪格.切过去(人['号'])


def _认(条):
    if not 条.get('timestamp'):
        return 没说过
    说, 错 = 条.get('message') or {}, bool(条.get('isApiErrorMessage'))
    停在这 = not 条.get('后来') and (错 or 说.get('stop_reason') == 'end_turn')
    写的 = 说.get('content') or '' if 错 else ''
    话 = 写的 if isinstance(写的, str) else ''.join(b.get('text') or '' for b in 写的 if isinstance(b, dict))
    return 毫秒(条['timestamp']), (条.get('error') or 'unknown') if 错 else '', 话, 停在这


def _怎样(人, 现在):
    if 人['报'] == 'waiting' and 现在 - 人['从'] < 点头要:
        人 = 人['先']
    报, 从, (说于, 类, 原话, 停在这) = 人['报'], 人['从'], 人['末']
    if 报 == 'waiting':
        return {'态': '等准', '从': 从, '话': 等的.get(人['等'], '停下来了，等你点头'), '忙': False}
    if 报 == 'busy':
        # 停在报错上、那以后又动过的，是有人叫它接着干了，记录还没跟上
        if not 停在这 or (从 - 说于 > 1000 * 静了 if 类 else 现在 - max(从, 说于) < 等后台):
            return {'态': '在忙', '从': 从, '话': '', '忙': True, '说完了': 停在这}
    从 = 说于 if 停在这 else 从                         # 它报的时刻，停下很久以后还会自己动一下；停了多久照最后一句话算
    if 类:
        return {'态': '停住', '从': 从, '话': 为什么停(类, 原话, 说于, 现在), '忙': False}
    return {'态': '刚忙完' if 现在 - 说于 < 刚停 else '闲着', '从': 从, '话': 后台 if 报 == 'busy' else '', '忙': False}
