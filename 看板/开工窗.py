"""没人看着的窗口，开的时候带什么：准做什么、守哪些规则、头一句说什么。每一条都在真的 Claude Code 上试过（2026-12-23，2.1.357，见工单 31）。

没人点「准不准」，所以没说过准的一律当场拒，不停下来等；改文件、跑命令都只写得进活单上那几处。几样少了就管不住，别顺手去掉：
  --setting-sources ''            不读用户和项目的设置：以前点过的「准」会把圈放大（试过，真写进去了）
  --tools、--strict-mcp-config    只留读、写、跑命令这几样：不能上网、另起子代理、发消息、再定时
  sandbox                         命令在沙箱里跑，连不上 Rex、问答台，碰不到系统的定时；开不起来就不跑，也不许出圈重试
  denyWrite、deny Edit            圈里会自动跑的脚本（自动跑的.py）两条路都写不进：改了它们等于在沙箱外面跑代码
  窗口开在 结果/ 里               命令总写得进它待的文件夹，这一条关不掉，所以不能开在活单旁边，也不能开在项目里
官方写明沙箱不是安全边界：管得住顺手和写错，管不住成心绕。
"""
import datetime
import json
import uuid
from pathlib import Path

import 全局规则
import 定时账
from 北京时间 import 北京
from 总控连线 import 模型们
from 钟点 import 周几

手 = ('Bash', 'Read', 'Edit', 'Write')
不许读 = [f'Read(~/{x}/**)' for x in ('.ssh', '.aws', '.gnupg', '.config/gh', '.claude/sessions', 'Library/Keychains')]
开窗用的 = '开窗用的'


def 名(活):
    """Rex 里那个标签、那一格都叫它。"""
    return f'定时·{活["名"]}'


def 准做什么(单, 结果夹):
    改 = [f'Edit(/{路}/**)' if Path(路).is_dir() else f'Edit(/{路})' for 路 in (str(结果夹), *单['能写'])]
    不许改 = [x for 路 in 单['扣掉'] for x in (f'Edit(/{路})', f'Edit(/{路}/**)')]                    # 现在还没有的，不知道是文件还是文件夹，两样都写
    return {
        'autoMemoryEnabled': False,
        'env': {'TZ': 'Asia/Shanghai'},                         # 电脑不在北京时区的话，命令里的「今天」会差大半天，日报就漏掉一截
        'permissions': {'defaultMode': 'dontAsk', 'allow': ['Read', *改], 'deny': [*不许读, *不许改]},
        'sandbox': {'enabled': True, 'failIfUnavailable': True, 'allowUnsandboxedCommands': False, 'autoAllowBashIfSandboxed': True,
                    'filesystem': {'allowWrite': [str(结果夹), *单['能写']], 'denyWrite': 单['扣掉']}}}


def 头一句(活, 单, 活单路, 文件, 没带上):
    项目 = f'在 {单["项目"]} 这个项目里做，命令里写完整路径。' if 单['项目'] else ''
    补 = f'这几份规则没能带进来，开工前自己读一遍，读不到就算了：{"、".join(没带上)}。' if 没带上 else ''
    刻 = datetime.datetime.fromtimestamp(活['在做']['始'] / 1000, 北京)
    现 = f'现在是北京时间 {刻.year} 年 {刻.month} 月 {刻.day} 日周{周几[刻.weekday()]} {刻:%H:%M}，活单里说的今天、昨天都照它算，命令里的时间也是北京时间。'
    return (f'【到点开工】这件活叫「{活["名"]}」。{现}活单在 {活单路} ，先读它，照着做。{项目}{补}'
            f'做完把这一回的结果写进 {文件} ：正文随你写，最后一节的标题写「## 结果」，下面头一行用一句大白话说做成了什么，用户在看板上看到的就是这句；'
            f'没做成也要写，头一行用「没做成：」开头，说清为什么。写完就停，不用等人。')


def 备好(活, 单, 资料, 文件, claude):
    """→ (对话编号, 开窗的命令, [没带上的规则])。规则和准做什么写成文件带进去：命令短，用户也看得见用的是什么。"""
    夹, 结果夹 = 定时账.夹(资料, 活) / 开窗用的, 定时账.结果夹(资料, 活)
    夹.mkdir(parents=True, exist_ok=True)
    结果夹.mkdir(parents=True, exist_ok=True)
    规则, 没 = 全局规则.带上(单['项目'])
    (夹 / '规则.md').write_text(规则, encoding='utf-8')
    (夹 / '准做什么.json').write_text(json.dumps(准做什么(单, 结果夹), ensure_ascii=False, indent=1), encoding='utf-8')
    编号 = str(uuid.uuid4())
    return 编号, [str(claude), '--strict-mcp-config', '--setting-sources', '', '--tools', ','.join(手), '--settings', str(夹 / '准做什么.json'),
                '--append-system-prompt-file', str(夹 / '规则.md'), '--session-id', 编号, '--name', 名(活),
                *(['--model', 模型们[单['模型']]] if 单['模型'] else []), 头一句(活, 单, 定时账.活单(资料, 活), 文件, 没)], 没
