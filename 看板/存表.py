"""资料夹里要留到下次的两张表：楼层表（用户可以手改）、毛病从什么时候起（只有看板自己写）。"""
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


class 楼层表:
    """资料夹里的 楼层表.json，用户可以手改。文件读不成时绝不往上写，免得把用户排好的冲掉。"""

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
            if not (isinstance(表, dict) and all(isinstance(x, dict) and type(x.get('楼')) is int for x in 表.values())):
                raise ValueError('每个项目要写成 {"楼": 数字, "分类": "……"}')
            self.表, self.坏 = 表, False
        except (OSError, ValueError) as e:
            self.坏 = True
            记(f'楼层表读不成，先不往里写（{e}）：{self.路径}')
        return self.表

    def 存(self, 表):
        if 表 == self.表 or self._印() != self.印:     # 刚被人改过：下一轮照改过的重算
            return
        self.表 = 表                                  # 坏着也记在内存里，楼层不挪来挪去
        if self.坏:
            return
        try:
            写好再换(self.路径, 表)
            self.印 = self._印()
        except OSError as e:
            记(f'楼层表存不进去：{e}')


class 起时表:
    """每样毛病第一次看到是什么时候：{号: 毫秒}。只有看板自己写；读不成就从头记，存不进去就只记在内存里。"""

    def __init__(self, 路径):
        self.路径, self.表 = Path(路径), {}
        try:
            表 = json.loads(self.路径.read_text(encoding='utf-8'))
            self.表 = {k: v for k, v in 表.items() if type(v) is int}
        except FileNotFoundError:
            pass
        except (OSError, ValueError, AttributeError) as e:
            记(f'毛病从什么时候起，这份记录读不成，从头记：{e}')

    def 存(self, 表):
        if 表 == self.表:
            return
        self.表 = 表
        try:
            写好再换(self.路径, 表)
        except OSError as e:
            记(f'毛病从什么时候起，存不进去：{e}')
