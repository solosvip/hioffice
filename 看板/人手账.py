"""总控派出去的人，一本账：资料夹里的 派人.json。用户看得懂，也删得：删了只是不再数、不再管，窗口照样开着。

  组们[]：号、名（这个小组叫什么，在 Rex 里那个标签也叫它）、项目、目录、组长（窗口名）、主控（开的时候项目里已经有的那位，没有是空的）、开于
  窗们[]：名（窗口名，登记也用它）、组（组的号）、文档、依据（凭用户哪句话，见 依据.py）、编号（对话编号，开之前我们就定好）、
          格（在 Rex 里哪一格，空的是「正要开」）、开于、动于（它的对话记录上回变长是什么时候）、见过（名单上有过它没有）、
          换于（那一格里跑的不是它，从什么时候起）、来过（用户在里面 /clear 过）、了结（空的是还在，不空写着怎么没的）、了结于、报过（跟总控说过的事）、
          说到（他上一回开口是哪一刻，变了就是又干过活）、回来了（当他走了、又回来了，还没跟总控说）、头一句（开他时带进去的那句）、停了就关（总控说不要他做了，写的是为什么；他还在忙，等他停下来）、为什么关
  问过[]：在问答台问过用户的卡：号、组、目录、开几个、一共、做什么、问于、答了（空的是还没答）。用户答了以后拿它对

时间一律是毫秒。几个进程都可能来改（看板服务，以后还有到点自己开工的命令），所以改之前先拿文件锁、读最新的；写好再换，读的人读到的总是整张。
"""
import contextlib
import fcntl
import json
from pathlib import Path

from 存表 import 写好再换
from 总控连线 import 不成

留着 = 100                                 # 了结了的最多留最近这么多行


class 账:
    def __init__(self, 资料):
        self.路径, self.锁路 = Path(资料) / '派人.json', Path(资料) / '.派人.锁'

    def 读(self):
        空 = {'组们': [], '窗们': [], '问过': []}
        try:
            表 = json.loads(self.路径.read_text(encoding='utf-8'))
            if not isinstance(表, dict) or not all(isinstance(表.get(k, []), list) for k in 空):
                raise ValueError('不是账的样子')
        except FileNotFoundError:
            return 空
        except (OSError, ValueError) as e:                     # 不能当成空的：那样会以为一个人都没有，多开出来
            raise 不成(f'派人的账读不出来，先不派人。叫 AI 看看这个文件：{self.路径}') from e
        有组 = {g.get('号') for g in 表.get('组们', [])}
        return {**空, **表, '窗们': [x for x in 表.get('窗们', []) if x.get('组') in 有组]}       # 用户手删了那一组，组里的人也不再管

    @contextlib.contextmanager
    def 拿着(self, 等=True):
        """拿着锁办一件事，办完才放：两条命令同时来，就一个一个来。办到一半出了岔子也把已经变了的存下。
        不等的话，别人正拿着就抛 BlockingIOError。"""
        self.路径.parent.mkdir(parents=True, exist_ok=True)
        with open(self.锁路, 'w', encoding='utf-8') as 锁:
            fcntl.flock(锁, fcntl.LOCK_EX | (0 if 等 else fcntl.LOCK_NB))
            表 = self.读()
            原 = json.dumps(表)
            try:
                yield 表
            finally:
                if json.dumps(表) != 原:
                    self.存(表)

    def 存(self, 表):
        完了 = [x for x in 表['窗们'] if x['了结']][-留着:]
        表['窗们'] = [x for x in 表['窗们'] if not x['了结'] or any(x is y for y in 完了)]
        有人 = {x['组'] for x in 表['窗们']}
        表['组们'], 表['问过'] = [g for g in 表['组们'] if g['号'] in 有人], 表['问过'][-留着:]
        写好再换(self.路径, 表)


def 还在的(表):
    return [x for x in 表['窗们'] if not x['了结']]


def 问着的(表):
    """在问答台问了用户、他还没答的。"""
    return [x for x in 表['问过'] if not x['答了']]


def 哪组(表, 窗):
    return next(g for g in 表['组们'] if g['号'] == 窗['组'])
