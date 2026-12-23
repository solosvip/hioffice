"""要超过 4 个窗口，或者是总控自己想出来的活：在问答台发一张样子固定的卡，让用户点「开」或「不开」，替总控等着他答。不点就是不开。

发卡用用户装好的问答台技能（ADR-0005：它的代码不为看板改）；测试用环境变量 HIOFFICE_ASK 换成假的，真的试也只往隔离的那个发（ASK_DESK_ 开头的几样）。
"""
import atexit
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
from pathlib import Path
from urllib.parse import quote

from 北京时间 import 毫秒
from 取数 import 取
from 总控连线 import 不成, 会话名


def 脚本():
    return Path(os.environ.get('HIOFFICE_ASK') or Path.home() / '.claude' / 'skills' / 'sxx-ask' / '问答台.py')


def 写单子(单, 平时最多):
    几个, 一共 = 单['开几个'], 单['一共']
    超 = 一共 > 平时最多
    多 = f'，超过平时的 {平时最多} 个，额度用得更快' if 超 else ''
    return {'标题': f'总控想开 {几个} 个 AI 窗口做「{单["组"]}」，开不开', '卡住': 超,
            '说明': f'你不点「开」，一个都不会开。\n\n- **做什么**：{单["做什么"]}\n- **为什么问你**：{单["为什么"]}\n'
                  f'- **在哪个项目**：{单["项目"]}\n- **开了以后**：一共 {一共} 个窗口同时在做事{多}',
            '卡片': [{'类型': '选择', '标题': '开不开', '推荐': 'B', '理由': '多开窗口要花你的额度，得你自己点头。',
                    '选项': [{'名': '开', '说明': f'总控马上在 Rex 里开 {几个} 个窗口，派好活，看着做完，做完关掉'},
                           {'名': '不开', '说明': '一个都不开，总控手上别的事照常做'}]}]}


def 发(单, 项目):
    """发到问答台，返回事号。它不收的话，原话交给总控去改。"""
    if not 脚本().is_file():
        raise 不成('这台电脑上没装问答台。就在这里问用户，他答了，拿他的原话当依据')
    with tempfile.TemporaryDirectory() as 夹:
        文件 = Path(夹) / '单子.json'
        文件.write_text(json.dumps(单, ensure_ascii=False), encoding='utf-8')
        try:
            果 = subprocess.run([sys.executable, '-B', str(脚本()), '提问', str(文件), '--窗口', 会话名, '--项目', 项目, '--不等'], cwd=夹, timeout=60,
                               stdin=subprocess.DEVNULL, capture_output=True, encoding='utf-8', errors='replace')
        except (OSError, subprocess.TimeoutExpired) as e:
            raise 不成('问答台没有回音，没问成') from e
    号 = re.search(r'事号 ([\w.-]+)', 果.stdout)
    if 果.returncode or not 号:
        raise 不成(f'问答台没收下：{(果.stdout + 果.stderr).strip()[-300:]}')
    return 号[1]


def 问到哪了(号, 问答台):
    """(等着|开|不开|撤了, 什么时候答的, 用户另外写的字)。没选、只写了字的都算不开。"""
    try:
        件 = 取(f'{问答台}/api/item/{quote(号, safe="")}', 5)
    except urllib.error.HTTPError as e:
        raise 不成(f'问答台上没有这件事：{号}', 404) from e
    except (OSError, ValueError) as e:
        raise 不成('问答台这会儿没有回音，过一会儿再来') from e
    态, 单, 答 = 件.get('状态'), 件.get('单子') or {}, 件.get('回答') or {}
    if 态 == '已撤回' or 单.get('版本', 1) != 1:                 # 发出去以后被改过的：用户点头时看到的不是我们写的那张
        return '撤了', 0, ''
    if 态 not in ('已提交', '已收到'):
        return '等着', 0, ''
    卡 = (答.get('卡片') or {}).get('c1') or {}
    return '开' if 卡.get('选') == ['A'] else '不开', 毫秒(答['时间']), str(卡.get('补充') or '').strip()


class 等回音:
    """在问答台等用户答：一件事一个进程，跑的是问答台自己的「等」。得一直有它在，用户点「先问一句」时，网页才不会说「提问的窗口已经关了」；
    他一答，它就记下「AI 收到了」。"""

    def __init__(self):
        self.们 = {}                                           # 事号 → (进程, 它打出来的话)
        atexit.register(self.停)

    def 来了(self, 号):
        """还没回音是 None；有了就是问答台打出来的那段（他怎么答的，或者他先问了什么、怎么回他），它自己出错了是空的。没在等的，这就等起来。"""
        if 号 not in self.们:
            出 = tempfile.TemporaryFile()                       # 不用管道：答得长了会堵住
            try:
                self.们[号] = 出, subprocess.Popen([sys.executable, '-B', str(脚本()), '等', 号, '--窗口', 会话名], stdin=subprocess.DEVNULL, stdout=出,
                                                stderr=subprocess.DEVNULL)
            except OSError:
                出.close()
                return ''
        出, 进程 = self.们[号]
        if 进程.poll() is None:
            return None
        del self.们[号]
        with 出:
            出.seek(0)
            return 出.read().decode(errors='replace').strip() if 进程.returncode == 0 else ''

    def 停(self):
        for 出, 进程 in self.们.values():
            进程.kill()
            进程.wait()
            出.close()
        self.们.clear()
