"""总控（Claude Code）自己的对话记录 → 你说过的每件事：说了什么、做了哪几步、答了什么。只读，不碰它的文件。

记录是一行一条的 JSON，它边做边往后加（各种行的样子见工单 29 的实测）。记录本().读(路径) → 件们，早的在前：
  { 号, 说, 几时, 态: 排着|在做|做完, 步: [字], 答, 并, 用秒 }；说是空的，是它自己开口（派出去的人做完了来回话）。
它忙着时来的几句会插进同一轮，一口气一起答：答案只写在最后那句下面，前面几句的 并 是真、只留短短一句，不然同一大段话印好几遍。
什么时候算答完：它说了话、并且停下来不再动手。不等记录里「这一轮用了多久」那行：收工前的钩子要跑几秒才写它，
额度用完、断了网时干脆没有这一行，等它的话那句就永远停在「在做」。
"""
import json
import re
from pathlib import Path

from 北京时间 import 毫秒

留 = 50                                    # 画面上最多留最近这么多件
叫停 = '[Request interrupted'
停了的 = '做到一半，你叫停了。'
一起答的 = '和下面那句一起答了。'
一口 = 4 << 20                             # 一次读这么多：记录能长到几百 MB，不整份装进内存
粘的 = re.compile(r'\n?</?pasted_content[^>]*>\n?')      # 用户在 Rex 里粘一大段时，它在外面包的一层
活名 = {'Read': '读', 'Write': '写', 'Edit': '改', 'NotebookEdit': '改'}
不成话的 = {'Bash', 'REPL', 'Poll'}         # 没写说明的话，光一个名字说不出在做什么：多半是上一步里头的小动作，或者干等着


def 几时(条):
    try:
        return 毫秒(条['timestamp'])
    except (KeyError, AttributeError, ValueError):
        return 0


def 人写的(来头):
    return isinstance(来头, dict) and 来头.get('kind') == 'human'


def 字们(内容):
    if isinstance(内容, str):
        return 内容.strip()
    return '\n'.join(b.get('text', '') for b in 内容 or [] if isinstance(b, dict) and b.get('type') == 'text').strip()


def 人的话(内容):
    return 粘的.sub('\n', 字们(内容)).strip()


def 说毛病(原话):
    怎么 = '额度用完了' if 原话.startswith("You've hit your") else '它那边出错了'
    return f'{怎么}，这句没答完。它的原话：{原话}'


def 头一句(话):
    return re.split(r'[。！？\n]', 话.strip(), maxsplit=1)[0][:40]


def 一步(块):
    """它用了一下工具，写成人看得懂的一句：自己写了说明的用说明，读写文件的写文件名，别的写工具名。写不成一句的回空的，不算一步。"""
    填 = 块.get('input') or {}
    if 填.get('description'):
        return 头一句(str(填['description']))
    名 = 块.get('name') or ''
    if 名 in 活名 and 填.get('file_path'):
        return f'{活名[名]} {Path(str(填["file_path"])).name}'
    return '' if 名 in 不成话的 else f'用了一下 {名.split("__")[-1]}'


class 记录本:
    def __init__(self):
        self._从头()

    def _从头(self, 路径=None):
        self.路径, self.到, self.剩 = 路径, 0, b''
        self.件们, self.手头, self.话, self.数 = [], [], [], 0
        self.说完 = 0                      # 手头这几件说完了，是什么时候；还在做是 0
        self.没成 = ''                     # 没答成是为什么：被叫停、出了错。一起问的每一句都照实写

    def 读(self, 路径):
        路径 = Path(路径)
        try:
            大 = 路径.stat().st_size
            if 路径 != self.路径 or 大 < self.到:
                self._从头(路径)
            with 路径.open('rb') as f:
                f.seek(self.到)
                while 新 := f.read(一口):
                    self._吃(新)
        except OSError:
            self._从头()
            return []
        self.件们 = self.件们[-留:]
        出 = [dict(x, 步=list(x['步'])) for x in self.件们]
        if self.说完:
            for 件, 原 in zip(出, self.件们):
                if any(原 is x for x in self.手头):
                    件.update(self._结果(件, self.说完))
        return 出

    def _吃(self, 新):
        self.到 += len(新)
        *整行, self.剩 = (self.剩 + 新).split(b'\n')       # 最后半行等它写全
        for 行 in 整行:
            try:
                条 = json.loads(行)
            except ValueError:
                continue
            if isinstance(条, dict) and not 条.get('isSidechain'):
                self._认(条)

    def _认(self, 条):
        类, 时 = 条.get('type'), 几时(条)
        if 类 == 'queue-operation':
            self._排队(条.get('operation'), str(条.get('content') or ''), 时)
        elif 类 == 'attachment' and (条.get('attachment') or {}).get('type') == 'queued_command':
            插 = 条['attachment']
            if 人写的(插.get('origin')):
                self.手头.append(self._轮到(人的话(插.get('prompt')), 时))
        elif 类 == 'user':
            话 = 人的话((条.get('message') or {}).get('content'))
            if 话.startswith(叫停):
                self.话, self.没成 = self.话 or [停了的], 停了的
                self._收(时)
            elif 话 and 人写的(条.get('origin')):
                self._收(时)
                self.手头 = [self._轮到(话, 时)]
        elif 类 == 'assistant':
            信 = 条.get('message') or {}
            for 块 in 信.get('content') or []:
                self._它做了(块, 时)
            if 条.get('isApiErrorMessage') and self.话:
                self.话[-1] = 说毛病(self.话[-1])
            self.没成 = self.话[-1] if 条.get('isApiErrorMessage') and self.话 else ''
            停了 = 条.get('isApiErrorMessage') or 信.get('stop_reason') not in (None, 'tool_use')
            self.说完 = 时 if 停了 and self.话 else 0
        elif 类 == 'system' and 条.get('subtype') == 'turn_duration':
            self._收(时, 条.get('durationMs'))

    def _新件(self, 说, 几时, 态):
        self.数 += 1
        件 = {'号': self.数, '说': 说, '几时': 几时, '态': 态, '步': [], '答': '', '并': False, '用秒': 0}
        self.件们.append(件)
        return 件

    def _排着的(self, 话):
        return next((x for x in self.件们 if x['态'] == '排着' and x['说'] == 话), None)

    def _排队(self, 做, 话, 时):
        话 = 人的话(话)
        if 做 == 'enqueue' and 话 and not 话.startswith('<'):        # 尖括号开头的是系统自己塞的通知
            self._新件(话, 时, '排着')
        elif 做 == 'remove' and self._排着的(话):                   # 收回了，或者马上当插话收下（后面跟着一条附件）
            self.件们.remove(self._排着的(话))

    def _轮到(self, 话, 时):
        件 = self._排着的(话) or self._新件(话, 时, '在做')
        件['态'] = '在做'
        return 件

    def _它做了(self, 块, 时):
        if 块.get('type') == 'text' and 块.get('text', '').strip():
            self.话.append(块['text'].strip())
        elif 块.get('type') != 'tool_use':
            return
        if not self.手头:
            self.手头 = [self._新件('', 时, '在做')]
        if 块['type'] == 'tool_use':                              # 动手前说的那句就是这一步在干什么；没说的看工具
            步, 写 = self.手头[-1]['步'], 头一句(self.话[-1]) if self.话 else 一步(块)
            if 写 and 步[-1:] != [写]:
                步.append(写)
            self.话 = []

    def _结果(self, 件, 时, 用了=None):
        并 = 件['号'] != self.手头[-1]['号']
        答 = self.没成 or 一起答的 if 并 else '\n\n'.join(self.话)
        return {'态': '做完', '答': 答, '并': 并, '用秒': round((用了 or max(0, 时 - 件['几时'])) / 1000)}

    def _收(self, 时, 用了=None):
        for 件 in self.手头:
            件.update(self._结果(件, self.说完 or 时, 用了))
        self.手头, self.话, self.说完, self.没成 = [], [], 0, ''
