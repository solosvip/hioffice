"""每个 Claude Code 住在 Rex 的哪一格；点一下小人，让 Rex 站到前面、翻到他那一格。只翻过去看，不打字、不按键（ADR-0004）。

认人照进程号：把每一格里跑着什么都问一遍，进程对得上的就是他。只在冒出没对过的进程时才问：窗口关了又开、Rex 重启以后，进程号都会变，自然就重新对。
"""
import threading
import time
import traceback
from concurrent.futures import ThreadPoolExecutor

from 总控连线 import Rex没开, 不成, 没回音, 没这一格, 翻着, 连Rex
from 日志 import 记

关了 = '他的窗口刚关掉，或者不在 Rex 里'


class 哪一格:
    每回, 再试 = 2, 30                               # 秒。多久看一眼有没有新来的；一时问不全的，隔多久再对
    同时 = 8                                        # 一格问一次，几十格一个一个问要好几秒

    def __init__(self, rex=None):
        self.rex, self.手 = rex or 连Rex(), threading.Lock()
        self.要的, self.格们, self.等到 = set(), {}, 0      # 格们：{进程号: 格}，空的是对过两遍、不在 Rex 里；等到：这以前先不再对
        self.再问 = {}                                    # {进程号: 几时}：一遍没找着的，多半是刚开、Rex 还没认出来，到时候再问一遍
        self.停下 = threading.Event()                      # 要退出了

    def 一直对(self, 停下):
        self.停下 = 停下
        while not 停下.wait(self.每回):
            self.对()

    def 对(self):
        with self.手:
            现在 = time.monotonic()
            if any(self.再问.get(号, 0) <= 现在 for 号 in self.要的 - self.格们.keys()) and 现在 >= self.等到 and not self.rex.缺():
                self.等到 = 现在 + self.再试
                try:
                    self._对一遍(self.要的)
                except 不成:                           # Rex 没开着、一时没答上来：隔一会儿再对
                    pass
                except Exception:                     # noqa: BLE001  它回的样子变了也不能把这条线带走
                    记(traceback.format_exc())

    def 在(self, 号):
        return self.格们.get(号) or None

    def _对一遍(self, 号们):
        漏了, 出 = [], {}

        def 里面(格):
            if self.停下.is_set():                    # 池子里排着的不再问：退出时不等这一长串
                漏了.append(格)
                return 格, set()
            try:
                return 格, (self.rex.进程(格) or {}).get('号们', set())
            except 不成 as e:                         # 有的格不是终端，问不出跑着什么，不算；没回音的下回再问
                漏了.extend([格] if isinstance(e, (没回音, Rex没开)) else [])
                return 格, set()
        with ThreadPoolExecutor(self.同时) as 池:
            for 格, 有 in 池.map(里面, [x['block_id'] for x in self.rex.所有格()]):
                出.update(dict.fromkeys(有 & 号们, 格))
        if 漏了:
            self.格们 = 出
            return
        现在, 记死 = time.monotonic(), {}
        for 号 in 号们 - 出.keys():
            if self.格们.get(号) == '' or self.再问.get(号, 现在 + 1) <= 现在:      # 早记过的，或者隔了一阵问第二遍还没有
                记死[号] = ''
            else:
                self.再问.setdefault(号, 现在 + self.再试)
        self.再问 = {号: 时 for 号, 时 in self.再问.items() if 号 in 号们 and 号 not in 出 and 号 not in 记死}
        self.格们, self.等到 = {**记死, **出}, 0

    def 切过去(self, 号):
        """号：那个人的进程号。点的这一下再核一次，那一格里跑着的还是他，才翻。"""
        第几下 = 翻着.点了()                              # 一进来就领号：下面可能要等对格子那条线，连着点的先后不能乱
        with self.手:
            if not self._还是他(号):
                self._对一遍(self.要的 | {号})
            格 = self.格们.get(号)
        if not 格:
            raise 不成(关了, 409)
        try:
            话 = self.rex.切到(格, 第几下)
        except 没这一格 as e:
            raise 不成(关了, 409) from e
        return {'话': 话} if 话 else {}

    def _还是他(self, 号):
        里 = self.rex.进程(self.格们[号]) if self.格们.get(号) else None
        return bool(里) and 号 in 里['号们']
