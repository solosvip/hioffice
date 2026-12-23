"""「AI 用量」的数从哪来：问答台的 /api/quota（它读的是本机存着的数，不联网），一分钟取一次。

们[]：编号、名、图标（看板服务上的地址，没有就是 None）、单色（图标只有形状，网页自己上色），再加上两种之一：
  读得到：用（这一轮用了百分之几）、止（什么时候重置）、天数（一轮几天）、更新（什么时候的数）、五时（{用, 止} 或 None）
  读不到：读不到（为什么，一句话）
还没取到过是 None；取不到时留着上一份，网页看「更新」就知道旧了。时间一律毫秒。
图标也从问答台转：各家的商标不放进这个仓库。先取到手才写进「图标」，网页上不会出现裂开的图。
"""
import re

from 取数 import 取, 取原样, 逐件
from 日志 import 记

一档 = 5 * 60000            # 「更新」去掉零头：它一直在变，不去掉的话什么都没变也要给网页推一次
种类 = {'svg': 'image/svg+xml', 'png': 'image/png'}


def _数(值):
    if isinstance(值, bool) or not isinstance(值, (int, float)):
        raise ValueError(值)
    return 值


def 一家(x):
    底 = {'编号': str(x['编号']), '名': str(x['名']), '单色': bool(x.get('单色'))}
    if x.get('读不到'):
        return {**底, '读不到': str(x['读不到'])}
    五, 更新 = x.get('五时'), x.get('更新')
    天数 = int(_数(x['天数']))
    if 天数 < 1:
        raise ValueError(天数)
    return {**底, '用': round(_数(x['用']), 1), '止': int(_数(x['止'])), '天数': 天数,
            '更新': int(更新) // 一档 * 一档 if 更新 else None,
            '五时': {'用': round(_数(五['用']), 1), '止': 五.get('止')} if 五 else None}


class 额度源:
    def __init__(self, 问答台, 间隔=60):
        self.问答台, self.间隔 = 问答台, 间隔
        self.们, self.图, self.读到 = None, {}, None              # 图：{编号: (问答台上的地址, 内容, 种类)}

    def 一直看(self, 停下):
        while not 停下.is_set():
            self.看()
            停下.wait(self.间隔)

    def 看(self, 超时=5):
        try:
            原 = 取(f'{self.问答台}/api/quota', 超时)['家']
            们 = 逐件(原, lambda x: {**一家(x), '图标': self._图标(str(x['编号']), x.get('图标'), 超时)})
        except Exception as e:                # noqa: BLE001  连不上、问答台太旧没有这个接口、回的不是那个样子：留着上一份
            if self.读到 is not False:
                记(f'额度没读到：{e}')
            self.读到 = False
            return
        self.们, self.读到 = 们, True

    def _图标(self, 编号, 址, 超时):
        中 = re.fullmatch(r'/q/[\w.-]+\.(svg|png)', str(址))      # 只认问答台放图标的那个地方
        if not 中:
            return None
        if self.图.get(编号, ('',))[0] != 址:
            try:
                self.图[编号] = (址, 取原样(self.问答台 + 址, 超时), 种类[中[1]])
            except Exception as e:            # noqa: BLE001  图标没取到不耽误数，下一回再取
                记(f'{编号} 的图标没读到：{e}')
                return None
        return f'/api/icon/{编号}'

    def 图标(self, 编号):
        """给看板服务的 /api/icon/<编号>：(内容, 种类)，没有就是 None。"""
        有 = self.图.get(编号)
        return 有 and 有[1:]
