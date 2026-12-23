"""--样例 时用的假总控：做画面用，不碰 Rex，也不开 Claude Code。说一句，它想一想、答一句。

样例文件里写了「总控」就照它摆，一改就换上：{"总控": {"态": "等准", "等什么": "…", "件们": […]}}，写几样换几样；没写的照平常的来。
"""
import contextlib
import threading
import time

from 总控 import 能选, 默认由谁
from 总控送话 import 此刻, 洗, 验号
from 总控连线 import 不成

一步要 = .4                  # 秒；走查时服务带着 --测试间隔，就照那个走
说过的 = [('昨晚我睡了以后都做了什么？', 412, ['看昨晚的动态', '看昨晚的日记'], '做完 6 件，没人出错。', 14),
        ('有没有卡住的？', 9, ['看谁超过一小时没动静', '看它最后说了什么'], '有一组停了一个多小时，组长在等你定一件事。别的都在动。', 8)]
答 = '这是样例，还没接上真的总控。接上以后，它照你电脑上的真事答。'


def 一件(号, 说, 几时, 态='排着', 步=(), 答='', 用秒=0):
    return {'号': 号, '说': 说, '几时': 几时, '态': 态, '步': list(步), '答': 答, '用秒': 用秒, '提': [], '窗': []}


class 样例总控:
    def __init__(self, 推, 步长=None):
        self.推, self.锁, self.摆的, self.步长 = 推, threading.RLock(), None, 步长 or 一步要
        件们 = [一件(i + 1, 说, 此刻() - 前 * 60_000, '做完', 步, 答, 秒) for i, (说, 前, 步, 答, 秒) in enumerate(说过的)]
        self.样 = {'态': '闲', '等什么': '', '可看': True, '由谁': {**默认由谁, '下次': False}, '能选': 能选, '件们': 件们}

    def 开跑(self):
        self._改()

    def 停(self):
        pass

    def 现在(self, 至多旧=0):
        with self.锁:
            return {**self.样, '件们': [dict(x, 步=list(x['步'])) for x in self.样['件们']]}

    def _改(self, **改):
        with self.锁:
            self.样.update(改)
            self.推(self.现在())

    @contextlib.contextmanager
    def 有人看(self):
        yield

    def 照(self, 摆):
        """样例文件里写的那几样。没改过就不动，免得把刚说的冲掉。"""
        if isinstance(摆, dict) and 摆 != self.摆的:
            self.摆的 = 摆
            self._改(**{k: v for k, v in 摆.items() if k in self.样})

    def 说(self, 字, 号='', 替=''):
        说, 号 = 洗(字), 验号(号)
        with self.锁:
            if any(x['号'] == 号 for x in self.样['件们']):
                return {}
            if self.样['态'] not in ('闲', '忙'):
                raise 不成(self.样['等什么'] or '总控没开着，先叫它来', 409)
            件 = 一件(号 or len(self.样['件们']) + 1, 说, 此刻())
            self._改(件们=[*(x for x in self.样['件们'] if x['号'] != 替 or x['态'] != '没送到'), 件])
        threading.Thread(target=self._做, args=(件,), daemon=True).start()
        return {}

    def _做(self, 件):
        """一件一件来：前面还有没做完的就等着。"""
        while next((x for x in self.样['件们'] if x['态'] in ('排着', '在做')), 件) is not 件:
            time.sleep(self.步长 / 4)
        件['态'] = '在做'
        self._改(态='忙')
        for 步 in ('看各组现在做什么', '想一想怎么答'):
            time.sleep(self.步长)
            件['步'].append(步)
            self._改()
        time.sleep(self.步长)
        件.update(态='做完', 答=答, 用秒=max(1, round((此刻() - 件['几时']) / 1000)))
        self._改(态='闲')

    def 叫它来(self):
        self._改(态='闲', 等什么='')
        return {}

    去看 = 叫它来                 # 真的会把 Rex 里它那一格切到前面；样例当作你点完了

    def 换(self, 工具, 模型):
        if not any(x['工具'] == 工具 and 模型 in x['模型们'] and not x['说'] for x in 能选):
            raise 不成('这个还没接' if any(x['工具'] == 工具 for x in 能选) else '没有这个工具', 400)
        self._改(由谁={'工具': 工具, '模型': 模型, '下次': True})
        return {'话': f'记下了，下次开它时换成 {模型}，说过的话都还在'}
