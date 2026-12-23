"""要送给总控的话，一本账：收下时洗干净，一句一句排着；在它自己的记录里看到了才算送到，没送到的留着，写清为什么。
这里只记账，不碰 Rex；往它输入框里打字的在 总控.py。
"""
import re
import time
import unicodedata

from 总控连线 import 不成

最多 = 4000
原话 = '（原话）'
早一点 = 2000                # 毫秒。记录里的时刻比我们动手早这么多以内，都可能是这一句


def 毫秒():
    return int(time.time() * 1000)


def 洗(字):
    """网页给的字 → 能往终端里打的字。除了换行，控制字符都去掉：在终端里它们是按键，不是字。"""
    if not isinstance(字, str):
        raise 不成('没看到你说了什么', 400)
    字 = re.sub('\r\n?|[\u2028\u2029]', '\n', 字).replace('\t', ' ')
    字 = ''.join(c for c in 字 if c == '\n' or unicodedata.category(c) not in ('Cc', 'Cs')).strip()
    if not 字:
        raise 不成('还没写要说什么', 400)
    if len(字) > 最多:
        raise 不成(f'一次最多说 {最多} 字，这句有 {len(字)} 字，分两次说', 400)
    return 字


def 打成(说):
    """真正打进输入框的。开头是它当命令、当选项的字，前面垫「（原话）」，它就当普通的话听（数字是怕正好弹着一张单子，被当成选了第几项）；
    反斜杠后面跟回车在它那里是换行，不是发出去，垫一个空格。"""
    return (原话 if 说[0] in '/!#?&' or 说[0].isdigit() else '') + 说 + (' ' if 说.endswith('\\') else '')


def 去原话(说):
    return 说[len(原话):] if 说.startswith(原话) else 说


def 压(字):
    return ''.join(字.split())


class 账:
    """手上的话：排着的（还没打，或者打了、记录里还没看到），和没送到的。到了的从这里拿掉，从此看记录。"""

    def __init__(self):
        self.们, self.数, self.认过 = [], 0, set()

    def __len__(self):
        return len(self.们)

    def 收下(self, 说):
        self.数 += 1
        self.们.append({'号': f'送{self.数}', '说': 说, '几时': 毫秒(), '态': '排着', '步': [], '答': '', '用秒': 0, '字': 打成(说), '送于': 0})

    def 下一句(self):
        return next((x for x in self.们 if x['态'] == '排着' and not x['送于']), None)

    def 动手(self, 件):
        件['送于'] = 件['几时'] = 毫秒()

    def 没成(self, 件, 为什么):
        if 件 in self.们:
            件.update(态='没送到', 答=为什么, 几时=件['送于'] or 毫秒())

    def 对上(self, 件们, 哪段):
        """记录里看到了的就拿掉；报过没送到、后来才到的也一样。同一句说两遍是两件，认过的不再认。"""
        for 我 in [x for x in self.们 if x['送于']]:
            中 = next((x for x in 件们 if (哪段, x['号']) not in self.认过 and x['几时'] >= 我['送于'] - 早一点 and 压(我['字']) in 压(x['说'])), None)
            if 中:
                self.认过.add((哪段, 中['号']))
                self.们.remove(我)

    def 并进(self, 件们):
        """和记录里的排成一列：没送到的按时候插进去，排着的在最后。"""
        出 = list(件们)
        for 我 in self.们:
            件 = {k: v for k, v in 我.items() if k not in ('字', '送于')}
            位 = len(出) if 我['态'] == '排着' else next((i for i, x in enumerate(出) if x['几时'] > 我['几时']), len(出))
            出.insert(位, 件)
        return 出
