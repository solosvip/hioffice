"""总控家里的规矩：开 AI 窗口只有 ./派人 这一条路，定到点自己开工的活只有 ./定时 这一条路，别的路在这里挡。总控每回开起来之前写进它家的 .claude/settings.json。

挡：一道动手前的钩子，把整句命令拆开看，写全路径、套一层 sh -c 也认得出；子代理、工作流两样工具，它自己带的定时，和往装好的活单里写，也在这里拦。
拦的时候写明该走哪条路。
不另写拒绝清单（permissions.deny）：自动模式会把那张清单列给总控看，再加一句「被挡的事不许换个脚本去做」，它就把 ./派人 也当成绕过，
停下来问用户准不准（2026-12-23 真机上六回里有一回）。钩子拦得比那张清单只多不少。

另一道钩子替总控盯着：它一收工、一开起来，就在后台等派出去的人，有事带着话把它叫醒（Claude Code 的 asyncRewake）。不让总控自己在后台跑一条命令等：
那种命令跑完，它只听见「跑完了」，听不见里面说了什么；自动模式还会拦；挂着的时候，画面上总控一直是「忙」。

挡不住的：它写个脚本再跑；在 Python 里调；托别的窗口替它开。这套管的是顺手和忘了，管不了成心绕。
"""
import itertools
import json
import os
import re
import shlex
import sys
from pathlib import Path

import 定时账
from 存表 import 写好再换
from 日志 import 记
from 装定时 import 牌头

另起的 = ('Agent', 'Task', 'Workflow')                     # 子代理（早先的版本叫 Task）、工作流
改文件的 = ('Write', 'Edit')
自带的定时 = 'CronCreate'                                   # 总控的窗口一关它就没了，画面上也看不见
壳 = {'sh', 'bash', 'zsh', 'dash', 'ksh', 'fish'}
套子 = {'env', 'command', 'builtin', 'exec', 'nohup', 'nice', 'time', 'timeout', 'gtimeout', 'stdbuf', 'xargs', 'sudo', 'caffeinate', 'script', 'setsid', 'arch',
      '!', '{', 'if', 'then', 'else', 'elif', 'do', 'while', 'until'}
带值的 = {套: set(选.split()) for 套, 选 in {                # 套子的这几个选项后面还跟着一个值，要一起跳过，不然把那个值当成了要跑的程序
    'env': '-u --unset -C --chdir -P', 'sudo': '-u --user -g --group -p -C -D -h -R -r -T -t -U', 'timeout': '-s --signal -k --kill-after',
    'gtimeout': '-s --signal -k --kill-after', 'exec': '-a', 'nice': '-n', 'xargs': '-I -J -R -S -n -P -L -s -E -d -a', 'caffeinate': '-t -w',
    'stdbuf': '-i -o -e', 'time': '-o -f'}.items()}
代开的 = {'npx', 'bunx', 'pnpx', 'uvx', 'npm', 'pnpm', 'yarn', 'bun', 'tmux', 'screen', 'osascript', 'expect', 'parallel', 'ssh'}      # 话里带着 claude、codex 就算
rex只看 = {'ls', 'list', 'whoami', 'hosts', 'capture', 'version', 'help', 'skill', 'actions', 'keymap'}
rex只看细 = {('window', 'ls'), ('window', 'list'), ('window', 'inspect'), ('block', 'ls'), ('block', 'list'), ('block', 'inspect'), ('block', 'types'),
         ('block', 'capture'), ('session', 'ls'), ('session', 'list'), ('session', 'inspect'), ('client', 'ls'), ('client', 'list'), ('client', 'inspect'),
         ('server', 'status')}
launchctl只看 = {'list', 'print', 'print-disabled', 'print-cache', 'blame', 'help', 'version', 'error', 'getenv', 'hostinfo', 'managername',
               'manageruid', 'managerpid', 'dumpstate', 'procinfo'}
走这条 = '开 AI 窗口只有 ./派人 这一条路（先跑 ./派人 说明），hioffice 要数得准开着几个。写文档用 Write，别在命令里带着这几个字开头的行'
不另起 = '不另起子代理、工作流。要人手用 ./派人（先跑 ./派人 说明）；自己做得了的就自己做'
盯的时候, 盯多久 = ('Stop', 'SessionStart'), 7 * 86400           # 不写多久的话，十分钟就被掐掉
走定时 = ('到点自己开工的活只走 ./定时（先跑 ./定时 说明）：在那里装的，用户在 hioffice 里才看得见、点得开。'
       '用户自己装的定时任务坏了，查清原因告诉他，要重装就派个人去修')
不直接改 = '装好的活单不直接改：把新的写成你家里的另一份，再用 ./定时 改 <名> --活单 <新写的那份>，它会先看写得对不对。每回的结果也不改，那是到点那位写的'
只许看 = 'Rex 里你只能看（rex ls、rex capture -b <格>），不能开窗、打字、关窗、改名。派人、关人都用 ./派人；要跟他们说话，发跨窗口消息'


def 写规矩(家):
    """并进它家的 settings.json：用户自己加的别的都留着。文件坏了就换一份：坏着的话，一条规矩都不生效。坏的那份留在旁边，用户加过的还找得回来。"""
    文件 = 家 / '.claude' / 'settings.json'
    try:
        表 = json.loads(文件.read_text(encoding='utf-8'))
        钩 = 表.setdefault('hooks', {})
        for 哪样 in ('PreToolUse', *盯的时候):
            钩[哪样] = [x for x in 钩.get(哪样, []) if ' 守门 ' not in json.dumps(x, ensure_ascii=False)]
    except (OSError, ValueError, AttributeError, TypeError) as e:
        if 文件.exists():
            留 = next(x for n in itertools.count(1) if not (x := 文件.with_name(f'settings.坏了的{n if n > 1 else ""}.json')).exists())
            os.replace(文件, 留)
            记(f'总控家里的 settings.json 读不成（{e}），换了一份新的，原来那份在：{留}')
        表 = {'hooks': {x: [] for x in ('PreToolUse', *盯的时候)}}
    命令 = shlex.quote(str(家 / '派人'))
    管的 = '|'.join(('Bash', *另起的, *改文件的, 自带的定时))
    表['hooks']['PreToolUse'].append({'matcher': 管的, 'hooks': [{'type': 'command', 'command': f'{命令} 守门 动手前', 'timeout': 20}]})
    for 哪样 in 盯的时候:
        表['hooks'][哪样].append({'hooks': [{'type': 'command', 'command': f'{命令} 守门 盯着', 'asyncRewake': True, 'timeout': 盯多久}]})
    写好再换(文件, 表)


# ── 动手前：把一句命令拆开看 ──

def 犯规(命令, 值=()):
    """这句命令会不会绕开 ./派人 去开 AI 窗口、动别人的分屏。会就返回为什么不行。
    值：同一句里前面写死的 名=值，后面拿 $名 当程序跑就照它的值看。"""
    命令, 喂的 = _去掉正文(命令)
    try:
        字们 = shlex.shlex(命令, posix=True, punctuation_chars='();<>|&`\n')
        字们.whitespace, 字们.commenters, 字们.whitespace_split = ' \t\r', '', True
        字们 = list(字们)
    except ValueError:                                         # 引号不配对，拆不开：宁可多拦
        return 走这条 if re.search(r'(?m)(^|[\s;|&(`/])(claude|codex)(\s|$)', 命令) else ''
    段, 跳 = [[]], False
    for 字 in 字们:
        if 跳 or set(字) <= set('<>') or re.fullmatch('[<>]&?', 字):       # 重定向后面那个是文件名
            跳 = not 跳
        elif set(字) <= set('();<>|&`\n'):
            段.append([])
        else:
            段[-1].append(字)
    值 = dict(值)
    for 一段 in 段:
        错 = _看一段(一段, 值)
        if 错:
            return 错
        值.update(_写死的(一段))
    return next((x for x in (犯规(文, 值) for 文 in 喂的) if x), '')


def _写死的(字们):
    """这一段光是在赋值（前面带不带 export 都算），就是 {名: 值}；后面还跟着命令的，只管那条命令自己，不算。"""
    对 = [re.fullmatch(r'(\w+)=(.*)', x, re.S) for x in (字们[1:] if 字们[:1] == ['export'] else 字们)]
    return {m[1]: m[2] for m in 对} if all(对) else {}


def _去掉正文(命令):
    """<<EOF 里的正文不是命令，拿掉；喂给 shell 跑的那种才是，另外看。"""
    喂的 = []
    def 换(m):
        前 = m['前'].split('|')[-1].split()
        if 前 and 前[0].rsplit('/', 1)[-1] in 壳:
            喂的.append(m['文'])
        return f'{m["前"]} {m["后"]}\n'
    return re.sub(r'(?ms)^(?P<前>[^\n]*?)<<-?[ \t]*(["\']?)(?P<名>\w+)\2(?P<后>[^\n]*)\n(?P<文>.*?)^[ \t]*(?P=名)[ \t]*$', 换, 命令), 喂的


def _看一段(字们, 值):
    里头 = [y for x in 字们 for y in re.findall(r'\$\((.*)\)|`([^`]*)`', x, re.S)]       # 双引号里的 $(…)、`…`
    错 = next((x for x in (犯规(a or b, 值) for a, b in 里头) if x), '')
    if 错:
        return 错
    while 字们 and (re.fullmatch(r'\w+=.*', 字们[0], re.S) or 字们[0] in 套子):
        套, 字们 = 字们[0], 字们[1:]
        if 套 == 'command' and 字们 and re.fullmatch('-[vV]+', 字们[0]):                       # 只是问装在哪
            return ''
        while 套 in 套子 and 字们 and re.fullmatch(r'-.*|[\d.]+[smhd]?|\{\}|/dev/null', 字们[0]):      # 套子自己的选项、几秒
            字们 = 字们[1 + (字们[0] in 带值的.get(套, ())):]
    if not 字们:
        return ''
    名 = re.fullmatch(r'\$\{?(\w+)\}?', 字们[0])
    if 名 and 名[1] in 值:                                     # 值里有空格：可能是一条带空格的路径，也可能是「claude -p」，两样都看
        别的 = {k: v for k, v in 值.items() if k != 名[1]}
        return next((x for 头 in ([值[名[1]]], 值[名[1]].split()) for x in [_看一段([*头, *字们[1:]], 别的)] if x), '')
    程, 余 = 字们[0].rsplit('/', 1)[-1], 字们[1:]
    if 程 in ('claude', 'codex') or 程 in 代开的 and re.search(r'\b(claude|codex)\b', ' '.join(余)):
        return 走这条
    if 程 in 壳:
        位 = next((i for i, x in enumerate(余) if re.fullmatch('-[a-z]*c[a-z]*', x)), None)
        return 犯规(余[位 + 1], 值) if 位 is not None and len(余) > 位 + 1 else ''
    if 程 == 'eval':
        return 犯规(' '.join(余), 值)
    if 程 == 'find':
        return next((x for i, y in enumerate(余) if y in ('-exec', '-execdir', '-ok') for x in [_看一段(余[i + 1:], 值)] if x), '')
    if _在定时(程, 余):
        return 走定时
    return 只许看 if 程 == 'rex' and not _只是看(余) else ''


def _在定时(程, 余):
    """是不是在往系统里装、改定时的东西。只是看看的不算；叫用户自己的那件再跑一遍也不算（「出问题」那页就是这么教的），总控定的要走 ./定时 试，那里核对用户的话。"""
    if 程 == 'launchctl':
        return bool(余) and 余[0] not in launchctl只看 and (余[0] != 'kickstart' or 牌头 in ' '.join(余))
    return 程 in ('batch', 'atrm') or 程 == 'crontab' and '-l' not in 余 or 程 == 'at' and not {'-l', '-c'} & set(余)


def _只是看(余):
    做, 走 = [], iter(余)
    for x in 走:
        if x == '--':                                          # 后面是要在那一格里跑的，那里头的 -h 不是问 rex 怎么用
            break
        if x in ('-h', '--help'):
            return True
        if x in ('-S', '-C', '-s', '-b', '--server', '--client', '--session', '--block', '--timeout', '--color'):
            next(走, None)
        elif not x.startswith('-'):
            做.append(x)
    return not 做 or 做[0] in rex只看 or tuple(做[:2]) in rex只看细


def _装好的活里(料, 家):
    路 = (料.get('tool_input') or {}).get('file_path')
    return bool(家 and 路) and 定时账.都在(Path(家).parent).resolve() in Path(料.get('cwd') or 家, 路).resolve().parents


def 动手前(料, 家=None):
    样 = 料.get('tool_name')
    if 样 in 改文件的:
        为什么 = 不直接改 if _装好的活里(料, 家) else ''
    elif 样 == 自带的定时:                                       # 不写 recurring 就是一直重复；只响一次的提醒放行，./定时 做不了那种
        为什么 = 走定时 if (料.get('tool_input') or {}).get('recurring') is not False else ''
    else:
        为什么 = 不另起 if 样 in 另起的 else 犯规(str((料.get('tool_input') or {}).get('command') or ''))
    return {'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny', 'permissionDecisionReason': 为什么}} if 为什么 else None


def 主(哪道, 盯, 家):
    """动手前：不许的回一段 JSON。盯着：等 盯() 回来，有话就写在 stderr、退出码 2，Claude Code 拿这段话把总控叫醒。"""
    try:
        料 = json.load(sys.stdin)
    except ValueError:
        料 = {}
    if 哪道 == '盯着':
        话 = 盯()
        if 话:
            print(f'【hioffice 叫你，不是出错】\n{话}', file=sys.stderr)
        return 2 if 话 else 0
    出 = 动手前(料, 家)
    if 出:
        print(json.dumps(出, ensure_ascii=False))
    return 0
