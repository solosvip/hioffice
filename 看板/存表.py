"""资料夹里要留到下次的几张表。用户可以手改的：楼层表、定时任务的名字；只有看板自己写的：毛病从什么时候起、定时任务每天成没成。"""
import json
import os
from pathlib import Path

from 日志 import 记


def 写好再换(路径, 表):
    """先写旁边的临时文件，写好了再换上，写到一半断电也不会剩半张。"""
    临时 = 路径.with_name(f'.{路径.name}.tmp')
    路径.parent.mkdir(parents=True, exist_ok=True)
    临时.write_text(json.dumps(表, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(临时, 路径)


class 手改表:
    """用户可以手改的一张表。文件读不成时绝不往上写，免得把用户写好的冲掉。下面的子类各写：叫什么、每一项该写成什么样。"""
    叫, 该写成 = '', ''

    @staticmethod
    def 对(项):
        raise NotImplementedError

    def __init__(self, 路径):
        self.路径, self.印, self.表, self.坏 = Path(路径), None, {}, False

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
            self.表, self.坏 = {}, False
            return self.表
        try:
            表 = json.loads(self.路径.read_text(encoding='utf-8'))
            if not (isinstance(表, dict) and all(isinstance(x, dict) and self.对(x) for x in 表.values())):
                raise ValueError(self.该写成)
            self.表, self.坏 = 表, False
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


class 楼层表(手改表):
    """楼层表.json：{项目名: {楼, 分类}}。"""
    叫, 该写成 = '楼层表', '每个项目要写成 {"楼": 数字, "分类": "……"}'

    @staticmethod
    def 对(项):
        return type(项.get('楼')) is int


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
