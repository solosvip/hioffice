"""假 Rex、假 claude、假系统脚本：总控的测试只用它们，绝不碰用户正在用的 Rex，也不开真的 Claude Code。

几个程序共用一个文件夹里的 状态.json；每次被叫都在 流水.txt 记一行，测试照它看先后。
它们的脾气照 2026-12-23 在真的上面试出来的编（工单 29）：ctrl+s 把框里的半句收起来、送完自己放回，空框时按是把收着的放回来，
只收得下一句、再收就顶掉前一句；空框里开头打「!」是命令模式，回车就跑命令；空闲时回车就记一行「人说的」；
忙的时候进它自己的队；/clear 清空对话、编号跟着变；没这一格退出码是 3，Rex 没开着是 4。
当程序跑：python3 假总控工具.py <文件夹> rex|claude|osascript <参数…>（起真服务的测试走这条）；当模块用：台面(测试)，它的 直接跑 是同一套演法，不起进程，快。
"""
import contextlib
import datetime
import fcntl
import json
import os
import re
import signal
import sys
import time
from pathlib import Path          # 别的用到时才载入：每问一句都要重新开一次这个文件，越轻越好

空状态 = {'Rex开着': True, '会话': [], '数': 0, '客户端': [{'client_id': 'client:app', 'info': {'kind': 'app'}, 'connection_state': 'connected',
                                                    'principal': {'transport': 'unix', 'pid': 999999}}],
         '规矩': {'开要几秒': 0, '要信任': False, '一开就退': False, '接不上': False, '吞字': False, '打字就弹': False, 'claude答不上': False, '不让切': False, '屏上': '',
              '脚本': ''}, '别人': [], '翻到过': []}


@contextlib.contextmanager
def 状态(夹):
    """读出来改，改完存回去；几个进程同时来也不会互相冲掉。"""
    with open(夹 / '锁', 'w') as 锁:
        fcntl.flock(锁, fcntl.LOCK_EX)
        样 = json.loads((夹 / '状态.json').read_text(encoding='utf-8'))
        yield 样
        (夹 / '状态.tmp').write_text(json.dumps(样, ensure_ascii=False), encoding='utf-8')
        os.replace(夹 / '状态.tmp', 夹 / '状态.json')


def 格们(样):
    return [(会, 窗, 格) for 会 in 样['会话'] for 窗 in 会['窗'] for 格 in 窗['格']]


def 找格(样, 号):
    return next((三 for 三 in 格们(样) if 三[2]['id'] == 号), None)


def 刻(毫秒=None):
    此 = datetime.datetime.fromtimestamp((毫秒 or time.time() * 1000) / 1000, datetime.timezone.utc)
    return 此.strftime('%Y-%m-%dT%H:%M:%S.') + f'{此.microsecond // 1000:03d}Z'


def 记录文件(家, 克):
    return Path(家) / '.claude' / 'projects' / re.sub(r'[^A-Za-z0-9]', '-', 克['cwd']) / f'{克["编号"]}.jsonl'


def 写记录(家, 克, *行们):
    文件 = 记录文件(家, 克)
    文件.parent.mkdir(parents=True, exist_ok=True)
    with open(文件, 'a', encoding='utf-8') as f:
        f.writelines(json.dumps({'timestamp': 刻(), **行}, ensure_ascii=False) + '\n' for 行 in 行们)


def 人说(话):
    return {'type': 'user', 'origin': {'kind': 'human'}, 'message': {'role': 'user', 'content': 话}}


# ── 怎么演 ──

class 退出(Exception):
    def __init__(self, 码, 话):
        super().__init__(话)
        self.码 = 码


def 退(码, 话):
    raise 退出(码, 话)


def 来一下(夹, 谁, 参):
    """叫一次：记一行流水，照规矩演。返回 (退出码, 打出来的, 报错)。"""
    with open(夹 / '流水.txt', 'a', encoding='utf-8') as f:
        f.write(json.dumps([谁, 参, time.time()], ensure_ascii=False) + '\n')
    try:
        with 状态(夹) as 样:
            得 = {'rex': 演rex, 'claude': 演claude, 'osascript': 演脚本}[谁](样, 参)
    except 退出 as e:
        return e.码, '', f'Error: {e}\n'
    return 0, 得 if isinstance(得, str) else '' if 得 is None else json.dumps(得, ensure_ascii=False) + '\n', ''


def 开一个(样, 命令, 夹里):
    """命令是 claude …：起一个真的 sleep 当它的进程，进程没了就是它退了。"""
    import subprocess
    参 = dict(zip(命令[1::2], 命令[2::2]))
    样['数'] += 1
    格 = {'id': f'block:{样["数"]}', '死了': 样['规矩']['一开就退'] or 样['规矩']['接不上'] and '--resume' in 参, '命令': 命令}
    if not 格['死了']:
        睡 = subprocess.Popen(['/bin/sleep', '600'], start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        格['claude'] = {'pid': 睡.pid, '编号': 参.get('--resume') or 参.get('--session-id'), 'cwd': 夹里, '开于': int(time.time() * 1000),
                       '态': 'idle', '等': '', '头': '❯', '框': '', '收起': '', '收头': '❯'}
    样['数'] += 1
    return {'id': f'window:{样["数"]}', '格': [格]}


def 放回(克):
    if 克['收起']:
        克.update(头=克['收头'], 框=克['收起'], 收起='', 收头='❯')


def 交(样, 克):
    """框里按了回车。"""
    话, 克['框'] = 克['框'], ''
    if 克['头'] == '!':                                      # 命令模式：这句当命令跑了，不是跟它说的话
        克['头'] = '❯'
        写记录(os.environ['HOME'], 克, {'type': 'user', 'message': {'role': 'user', 'content': f'<bash-input>{话}</bash-input>'}})
        return
    if 话.endswith('\\'):                                    # 反斜杠加回车是换行，不是发出去
        克['框'] = 话[:-1] + '\n'
        return
    if re.search(r'(^|\s)[@/#]\S*$', 话) and not 话.startswith('/'):        # 光标正挨着 @、/、# 开头的词：弹着单子，回车是选中，不是发出去
        克['框'] = 话 + '选中的 '
        return
    if 话.strip().split('\n')[0] == '/clear':
        import uuid
        克['编号'] = str(uuid.uuid4())
    elif 话.strip() and not 样['规矩']['吞字']:
        家 = os.environ['HOME']
        写记录(家, 克, {'type': 'queue-operation', 'operation': 'enqueue', 'content': 话.strip()} if 克['态'] == 'busy' else 人说(话.strip()))
    放回(克)


def 按(样, 克, 键):
    if not re.fullmatch(r'(ctrl\+)?[a-z]+', 键):
        退(2, f'invalid key "{键}": unknown key "{键}"')
    if 键 == 'ctrl+s':
        克.update(头='❯', 框='', 收起=克['框'], 收头=克['头']) if 克['框'] else 放回(克)
    elif 键 == 'backspace':
        克['头'], 克['框'] = 克['头'] if 克['框'] else '❯', 克['框'][:-1]
    elif 键 == 'enter':
        交(样, 克)


def 画(克):
    """它这一屏，照真的样子：线是灰的，空框里的提示是淡的，收着半句时框上面写着 draft stashed。上面那句说过的话也用 ❯ 开头。"""
    线, 淡 = '\x1b[0m\x1b[38;2;136;136;136m', '\x1b[0m\x1b[2mTry "fix lint errors"\x1b[0m'
    头 = '❯\xa0' if 克['头'] == '❯' else '\x1b[0m\x1b[38;2;253;93;177m!\xa0\x1b[0m'
    return '\n'.join(['❯\xa0早先说过的一句', '', '⏺ 答过了', '\x1b[64C\x1b[0m\x1b[38;2;168;168;168m draft stashed\x1b[0m' if 克['收起'] else '',
                      f'{线}{"─" * 40} hioffice-总控 ─\x1b[0m', 头 + (克['框'].replace('\n', '\n\x1b[2C') or 淡), f'{线}{"─" * 56}\x1b[0m',
                      '\x1b[2C\x1b[0m\x1b[38;2;255;193;7m⏵⏵ auto mode on\x1b[0m', ''])


def 演rex(样, 参):
    选, 余 = {}, []
    命令 = 参[参.index('--') + 1:] if '--' in 参 else []
    走 = iter(参[:参.index('--')] if '--' in 参 else 参)
    for x in 走:
        if x.startswith('--autostart='):
            选['顺手开'] = x.endswith('true')
        elif x in ('-b', '-s', '-c', '-C', '--window'):
            选[x] = next(走)
        elif x not in ('--json', '--format=vt'):
            余.append(x)
    if not 样['Rex开着']:
        if not 选.get('顺手开'):
            退(4, 'no Rex server is running, and autostart is disabled')
        样['Rex开着'] = True
    if '-b' in 选 or 余[:2] in (['block', 'inspect'], ['block', 'close']) or 余[0] == 'focus':
        号 = 选.get('-b') or 余[-1]
        if not 找格(样, 号):
            退(3, f'block target "{号}" not found')
        会, 窗, 格 = 找格(样, 号)
    if 余 == ['ls']:
        return {'sessions': [{'session_id': 会['id'], 'label': 会['名']} for 会 in 样['会话']]}
    if 余[0] == 'new':
        窗 = 开一个(样, 命令, 选['-c'])
        样['会话'].append({'id': f'session:{样["数"]}', '名': 余[1], '窗': [窗]})
        return {'session_id': 样['会话'][-1]['id'], 'initial_windows': [{'window_id': 窗['id'], 'block_ids': [窗['格'][0]['id']]}]}
    if 余[:2] == ['window', 'new']:
        会 = next((x for x in 样['会话'] if x['id'] == 选['-s']), None) or 退(3, 'session not found')
        会['窗'].append(开一个(样, 命令, 选['-c']))
        return {'window_id': 会['窗'][-1]['id'], 'block_ids': [会['窗'][-1]['格'][0]['id']]}
    if 余[:2] == ['block', 'ls']:
        return {'blocks': [{'block_id': g['id'], 'window_id': w['id']} for s, w, g in 格们(样) if s['id'] == 选['-s']]}
    if 余[:2] == ['block', 'inspect']:
        return {'session_id': 会['id'], 'block': {'block_id': 格['id'], 'window_id': 窗['id']}}
    if 余[:2] == ['block', 'close']:
        关格(样, 格)
        return None
    if 余 == ['block', 'call', 'process']:
        克 = 格.get('claude')
        if 格['死了'] or not 克:
            return {'last_exit': {'code': 1}, 'child': None, 'foreground': None, 'ancestors': []}
        return {'last_exit': None, 'child': {'pid': 1, 'name': 'login'}, 'ancestors': [{'pid': 1, 'name': 'login'}],
                'foreground': {'pid': 克['pid'], 'name': 格.get('前头', 'claude'), 'cwd': 克['cwd']}}
    if 余 == ['client', 'ls']:
        return {'clients': 样['客户端']}
    if 余[0] == 'capture':
        return 样['规矩']['屏上'] or 画(格['claude'])
    if 余[0] == 'send':
        格['claude']['框'] += 命令[0]
        if 样['规矩']['打字就弹']:
            格['claude'].update(态='waiting', 等='permission prompt')
        return None
    if 余[0] == 'send-key':
        return 按(样, 格['claude'], 余[1])
    if 余[:2] == ['do', 'session.select'] and 样['规矩']['不让切']:
        退(1, 'remote control is off')
    if 余[0] in ('focus', 'do'):
        return None
    退(2, f'假 Rex 不会这一条：{参}')


def 演claude(样, 参):
    if 参 != ['agents', '--json']:
        退(2, f'假 claude 不会这一条：{参}')
    if 样['规矩']['claude答不上'] is True:
        退(1, 'boom')
    if 样['规矩']['claude答不上']:                              # 写的是数：头几回答不上
        样['规矩']['claude答不上'] -= 1
        return {'不是名单': 1}
    出 = list(样['别人'])
    for _, _, 格 in 格们(样):
        克 = 格.get('claude')
        if not 克 or 格['死了'] or 样['规矩']['要信任']:
            continue
        一 = {'pid': 克['pid'], 'cwd': 克['cwd'], 'kind': 'interactive', 'startedAt': 克['开于'], 'sessionId': 克['编号'], 'name': 'x-1'}
        if time.time() * 1000 - 克['开于'] >= 样['规矩']['开要几秒'] * 1000:
            一['status'] = 克['态']
            if 克['等']:
                一['waitingFor'] = 克['等']
        出.append(一)
    return 出


def 演脚本(样, 参):
    """规矩['脚本']：空的是许了、也翻到了；写着号的照那个号报错，-1743 是用户不许；写着别的，是没报错、可翻完停在别处时它回的话。"""
    怎样 = 样['规矩']['脚本']
    if re.fullmatch(r'-\d+', 怎样):
        退(1, f'execution error: Error: Error: 不让 ({怎样})')
    样['翻到过'].append(参[-3:])
    return 怎样 + '\n'


def 关格(样, 格):
    """这一格关了：里面的进程跟着没，空了的窗、会话也没。"""
    if 格.get('claude'):
        with contextlib.suppress(ProcessLookupError):
            os.kill(格['claude']['pid'], signal.SIGKILL)
    for 会 in 样['会话']:
        for 窗 in 会['窗']:
            窗['格'] = [g for g in 窗['格'] if g['id'] != 格['id']]
        会['窗'] = [w for w in 会['窗'] if w['格']]
    样['会话'] = [s for s in 样['会话'] if s['窗']]


# ── 测试里用的那一半 ──

class 台面:
    """一个测试一份：临时的家、假 Rex、假 claude。环境变量里有真的也换掉。"""

    def __init__(self, 测):
        import tempfile
        self.家 = Path(tempfile.mkdtemp()).resolve()
        self.夹 = self.家 / '假工具'
        self.夹.mkdir()
        (self.夹 / '状态.json').write_text(json.dumps(空状态, ensure_ascii=False), encoding='utf-8')
        for 名 in ('rex', 'claude', 'osascript'):
            (self.夹 / 名).write_text(f"#!/bin/sh\nexec '{sys.executable}' -I -S -B '{Path(__file__).resolve()}' '{self.夹}' {名} \"$@\"\n", encoding='utf-8')
            (self.夹 / 名).chmod(0o755)
        self.环境 = {'HOME': str(self.家), 'REX_BLOCK': 'block:用户正在用的',
                   **{f'HIOFFICE_{名.upper()}': str(self.夹 / 名) for 名 in ('rex', 'claude', 'osascript')}}
        测.addCleanup(self.收)

    def 收(self):
        import shutil
        for _, _, 格 in 格们(self.看()):
            if 格.get('claude'):
                with contextlib.suppress(ProcessLookupError):
                    os.kill(格['claude']['pid'], signal.SIGKILL)
        shutil.rmtree(self.家, True)

    def 直接跑(self, 谁, 参):
        import subprocess
        return subprocess.CompletedProcess(参, *来一下(self.夹, 谁, list(参)))

    def 看(self):
        with 状态(self.夹) as 样:
            return 样

    def 规矩(self, **改):
        with 状态(self.夹) as 样:
            样['规矩'].update(改)

    def 改状态(self, **改):
        with 状态(self.夹) as 样:
            样.update(改)

    def 克(self):
        """最后开的那一格里的 claude。"""
        return 格们(self.看())[-1][2]['claude']

    def 改克(self, **改):
        with 状态(self.夹) as 样:
            格们(样)[-1][2]['claude'].update(改)

    def 关掉(self):
        """用户在 Rex 里把它那一格关了。"""
        with 状态(self.夹) as 样:
            关格(样, 格们(样)[-1][2])

    def 它答(self, *行们):
        写记录(self.家, self.克(), *行们)

    def 答完(self, 话, 毫秒=2000):
        self.它答({'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': 话}], 'stop_reason': 'end_turn'}},
                 {'type': 'system', 'subtype': 'turn_duration', 'durationMs': 毫秒})

    def 等记录变旧(self, 秒=60):
        """把已经写下的那几行都往前挪，当是老早说的。"""
        文件 = 记录文件(self.家, self.克())
        行们 = [json.loads(x) for x in 文件.read_text(encoding='utf-8').splitlines()]
        早 = lambda 写的: 刻(datetime.datetime.fromisoformat(写的.replace('Z', '+00:00')).timestamp() * 1000 - 秒 * 1000)
        文件.write_text(''.join(json.dumps({**x, 'timestamp': 早(x['timestamp'])}, ensure_ascii=False) + '\n' for x in 行们), encoding='utf-8')

    def 流水(self, 谁=None):
        """被叫过的命令，早的在前：[(谁, [参数…], 什么时候)]；--autostart 那一项去掉了。"""
        文件 = self.夹 / '流水.txt'
        行们 = [json.loads(x) for x in 文件.read_text(encoding='utf-8').splitlines()] if 文件.exists() else []
        return [(g, [x for x in 参 if not x.startswith('--autostart')], 时) for g, 参, 时 in 行们 if 谁 in (None, g)]

    def 动过手(self):
        """往那一格里按过、打过、开过、关过什么（只看的命令不算）。"""
        return [参 for _, 参, _ in self.流水('rex') if 参[0] in ('send', 'send-key', 'new') or 参[:2] in (['window', 'new'], ['block', 'close'])]


def 主():
    if any(k.startswith('REX_') for k in os.environ):         # 带着用户那一格的环境变量，写漏了 -b 就会打到用户那里
        sys.exit('不该把 REX_ 开头的环境变量传进来')
    码, 出, 错 = 来一下(Path(sys.argv[1]), sys.argv[2], sys.argv[3:])
    sys.stdout.write(出)
    sys.stderr.write(错)
    sys.exit(码)


if __name__ == '__main__':
    主()
