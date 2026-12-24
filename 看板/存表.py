"""资料夹里要留到下次的几张表。用户可以手改的：楼层表、工作分类、定时任务的名字；只有看板自己写的：毛病从什么时候起、定时任务每天成没成；
好几个进程都会来改的账：派人.json（人手账.py）、定时.json（定时账.py）。"""
import contextlib
import fcntl
import json
import os
from pathlib import Path

from 日志 import 记

没分类, 字数 = '没分类', 4
缺省分类 = ('项目开发', '探索研究', '知识库')                  # 一开始的三类（用户 2026-11-06 举的例子）


def 类名不对(名):
    """能当分类名的：1～4 个字、不叫「没分类」。不对就回给用户看的为什么，对是空的。"""
    if not 名:
        return '起个名字'
    if len(名) > 字数:
        return f'名字最多 {字数} 个字'
    return '「没分类」留着给还没归类的，换一个名字' if 名 == 没分类 else ''


def 写好再换(路径, 表):
    """先写旁边的临时文件，写好了再换上，写到一半断电也不会剩半张。"""
    临时 = 路径.with_name(f'.{路径.name}.tmp')
    路径.parent.mkdir(parents=True, exist_ok=True)
    临时.write_text(json.dumps(表, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(临时, 路径)


class 坏了的账(ValueError):
    """读不出来，或者不是账的样子。不能当成空的：那样会以为一件都没有。"""


class 共改账:
    """好几个进程都会来改的一本账：{哪一列: [一行一个字典]}。改之前先拿文件锁、读最新的；写好再换，读的人读到的总是整张。子类写：有哪几列。"""
    列 = ()

    def __init__(self, 路径):
        self.路径 = Path(路径)
        self.锁路 = self.路径.with_name(f'.{self.路径.stem}.锁')

    def 读(self):
        空 = {k: [] for k in self.列}
        try:
            表 = json.loads(self.路径.read_text(encoding='utf-8'))
            if not isinstance(表, dict) or not all(isinstance(表.get(k, []), list) for k in 空):
                raise ValueError('不是账的样子')
        except FileNotFoundError:
            return 空
        except (OSError, ValueError) as e:
            raise 坏了的账(str(self.路径)) from e
        return {**空, **表}

    @contextlib.contextmanager
    def 拿着(self, 等=True):
        """拿着锁办一件事，办完才放：两条命令同时来，就一个一个来。办到一半出了岔子也把已经变了的存下。
        不等的话，别人正拿着就抛 BlockingIOError。"""
        self.路径.parent.mkdir(parents=True, exist_ok=True)
        with open(self.锁路, 'w', encoding='utf-8') as 锁:
            fcntl.flock(锁, fcntl.LOCK_EX | (0 if 等 else fcntl.LOCK_NB))
            表 = self.读()
            self.存着的 = json.dumps(表)
            try:
                yield 表
            finally:
                if json.dumps(表) != self.存着的:                 # 和盘上那份比，不和一开始比：中途存过、又改回原样的，也要写下
                    self.存(表)

    def 存(self, 表):
        写好再换(self.路径, 表)
        self.存着的 = json.dumps(表)


class 手改表:
    """用户可以手改的一张表。文件读不成时绝不往上写，免得把用户写好的冲掉。下面的子类各写：叫什么、每一项该写成什么样。
    一般是 {名字: 一项}；不是这个样子的子类自己写 认。缺省：没有这个文件时当它是什么。"""
    叫, 该写成, 缺省 = '', '', {}

    @staticmethod
    def 对(项):
        raise NotImplementedError

    @classmethod
    def 认(cls, 表):
        if not (isinstance(表, dict) and all(isinstance(x, dict) and cls.对(x) for x in 表.values())):
            raise ValueError(cls.该写成)
        return 表

    def __init__(self, 路径):
        self.路径, self.印, self.表, self.坏 = Path(路径), None, self.缺省.copy(), False

    def _印(self):
        try:
            现 = self.路径.stat()
        except FileNotFoundError:
            return None
        except OSError:
            return '看不了'
        return 现.st_mtime_ns, 现.st_size, 现.st_ino

    def 读(self):
        印 = self._印()
        if 印 == self.印:
            return self.表
        self.印 = 印
        if 印 is None:                # 原来有、现在没了：用户删掉重排
            self.表, self.坏 = self.缺省.copy(), False
            return self.表
        try:
            self.表, self.坏 = self.认(json.loads(self.路径.read_text(encoding='utf-8'))), False
        except (OSError, ValueError) as e:
            self.坏 = True
            记(f'{self.叫}读不成，先不往里写（{e}）：{self.路径}')
        return self.表

    def 存(self, 表):
        if 表 == self.表 or self._印() != self.印:     # 刚被人改过：下一轮照改过的重算
            return
        self.表 = 表                                  # 坏着也记在内存里，照样用得上
        if self.坏:
            return
        try:
            写好再换(self.路径, 表)
            self.印 = self._印()
        except OSError as e:
            记(f'{self.叫}存不进去：{e}')

    def 改成(self, 表):
        """用户在页面上改的：写不进去就抛 OSError，让人照实说，不像 存 那样默默记在内存里。坏没坏调的人先看。"""
        写好再换(self.路径, 表)
        self.表, self.印 = 表, self._印()


class 楼层表(手改表):
    """楼层表.json：{项目名: {楼, 分类}}。"""
    叫, 该写成 = '楼层表', '每个项目要写成 {"楼": 数字, "分类": "……"}'

    @staticmethod
    def 对(项):
        return type(项.get('楼')) is int


class 分类表(手改表):
    """工作分类.json：一行名字，排在前面的在会场里先画。没有这个文件就是缺省那三类。"""
    叫, 该写成, 缺省 = '工作分类', '要写成一行名字 ["……"]，每个最多 4 个字、不重名、不叫「没分类」', list(缺省分类)

    @classmethod
    def 认(cls, 表):
        if not (isinstance(表, list) and all(isinstance(x, str) and not 类名不对(x) for x in 表) and len(set(表)) == len(表)):
            raise ValueError(cls.该写成)
        return 表


class 名字表(手改表):
    """定时任务名字.json：{系统里的全名: {名, 干什么}}。看板只补上还没有的（两样都空着），写什么由用户定。"""
    叫, 该写成 = '定时任务名字', '每个任务要写成 {"名": "……", "干什么": "……"}'

    @staticmethod
    def 对(项):
        return all(isinstance(项.get(k, ''), str) for k in ('名', '干什么'))

    def 补上(self, 号们):
        没有 = {号: {'名': '', '干什么': ''} for 号 in 号们 if 号 not in self.表}
        if 没有:
            self.存({**self.表, **没有})


class 自记表:
    """只有看板自己写的一张表：读不成就从头记，存不进去就只记在内存里。子类写：叫什么、一项的值怎样算对。"""
    叫 = ''

    @staticmethod
    def 对(值):
        raise NotImplementedError

    def __init__(self, 路径):
        self.路径, self.表 = Path(路径), {}
        try:
            表 = json.loads(self.路径.read_text(encoding='utf-8'))
            self.表 = {k: v for k, v in 表.items() if self.对(v)}
        except FileNotFoundError:
            pass
        except (OSError, ValueError, AttributeError) as e:
            记(f'{self.叫}，这份记录读不成，从头记：{e}')

    def 存(self, 表):
        if 表 == self.表:
            return
        self.表 = 表
        try:
            写好再换(self.路径, 表)
        except OSError as e:
            记(f'{self.叫}，存不进去：{e}')


class 起时表(自记表):
    """每样毛病第一次看到是什么时候：{号: 毫秒}。"""
    叫 = '毛病从什么时候起'

    @staticmethod
    def 对(值):
        return type(值) is int


class 跑过表(自记表):
    """定时任务每次成没成：{号: {时刻: 好 | 坏}}，怎么记见 班表.py。"""
    叫 = '定时任务每天成没成'

    @staticmethod
    def 对(值):
        return isinstance(值, dict) and all(k.isdigit() and v in ('好', '坏') for k, v in 值.items())
