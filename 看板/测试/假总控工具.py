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

sys.path.insert(0, str(Path(__file__).resolve().parent))
import 假标签  # noqa: E402
from 假标签 import 量, 改排, 有它  # noqa: E402

空状态 = {'Rex开着': True, 'Rex开于': 0, '会话': [], '数': 0, '客户端': [{'client_id': 'client:app', 'info': {'kind': 'app'}, 'connection_state': 'connected',
                                                    'principal': {'transport': 'unix', 'pid': 999999}}],
         '规矩': {'开要几秒': 0, '一开就忙': False, '要信任': False, '一开就退': False, '接不上': False, '吞字': False, '打字就弹': False, 'claude答不上': False, '不让切': False, '屏上': '',
              '脚本': '', '晚几眼': 0}, '别人': [], '翻到过': []}


@contextlib.contextmanager
def 状态(夹):
    """读出来改，改完存回去；几个进程同时来也不会互相冲掉。"""
    with open(夹 / '锁', 'w') as 锁:
        fcntl.flock(锁, fcntl.LOCK_EX)
        样 = json.loads((夹 / '状态.json').read_text(encoding='utf-8'))
        yield 样
        if 样['规矩'].get('有动静'):
            写动静(夹.parent / '.claude' / 'sessions', 样)
        (夹 / '状态.tmp').write_text(json.dumps(样, ensure_ascii=False), encoding='utf-8')
        os.replace(夹 / '状态.tmp', 夹 / '状态.json')


def 写动静(夹, 样):
    """真的 Claude Code 忙了、闲了、停下来等人，都会改自己那份文件。里面放着钥匙，谁都不许打开：权限关死，一打开就报错。"""
    夹.mkdir(parents=True, exist_ok=True)
    for 克 in [格['claude'] for _, _, 格 in 格们(样) if 格.get('claude')] + 样['别人']:
        现 = [克.get(k) for k in ('态', '等', '编号', 'status', 'waitingFor', 'sessionId')]
        if 克.get('报过') != 现:
            克['报过'] = 现
            (夹 / f'{克["pid"]}.json').unlink(missing_ok=True)
            (夹 / f'{克["pid"]}.json').write_text('这是钥匙', encoding='utf-8')
            (夹 / f'{克["pid"]}.json').chmod(0)


def 格们(样):
    return [(会, 窗, 格) for 会 in 样['会话'] for 窗 in 会['窗'] for 格 in 窗['格']]


def 晚报(样, 翻):
    """翻()：窗口翻一下。机器忙的时候它报给服务要一会儿才到（规矩['晚几眼']）：服务记着的先还是原来的，再被问几回停在哪才记下。"""
    晚, 前 = 样['规矩'].get('晚几眼', 0), {会['id']: 会.get('停在') for 会 in 样['会话']}
    翻()
    for 会 in 样['会话'] if 晚 else []:
        if 会.get('停在') != 前[会['id']]:
            会.setdefault('在路上', []).append([晚, 会['停在']])
            会['停在'] = 前[会['id']]


def 到了(会):
    """服务被问了一回这个会话停在哪：报在路上的走近一步，到了的记下。"""
    路 = 会.get('在路上') or []
    for 报 in 路:
        报[0] -= 1
    while 路 and 路[0][0] <= 0:
        会['停在'] = 路.pop(0)[1]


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


def 睡着的():
    import subprocess
    return subprocess.Popen(['/bin/sleep', '600'], start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).pid


def 新格(样, 命令, 夹里, 名='shell'):
    """命令是 claude …：起一个真的 sleep 当它的进程，进程没了就是它退了。最后单着的那个参数是带进去的头一句话。"""
    对 = [x for x in 命令 if x != '--strict-mcp-config']         # 它后面不跟值，别的都是一对一对的
    参 = dict(zip(对[1::2], 对[2::2]))
    样['数'] += 1
    格 = {'id': f'block:{样["数"]}', '名': 名, '死了': 样['规矩']['一开就退'] or 样['规矩']['接不上'] and '--resume' in 参, '命令': 命令}
    if not 格['死了']:
        格['claude'] = {'pid': 睡着的(), '编号': 参.get('--resume') or 参.get('--session-id'), 'cwd': 夹里, '开于': int(time.time() * 1000),
                       '态': 'busy' if 样['规矩']['一开就忙'] else 'idle', '等': '', '头': '❯', '框': '', '收起': '', '收头': '❯', '名': 参.get('--name', 'x-1')}
        if len(对) % 2 == 0:
            写记录(os.environ['HOME'], 格['claude'], 人说(命令[-1]))
    return 格


def 开一页(样, 名, 格):
    """窗是 Rex 的一个标签。排：里面几格怎么摆，一棵树，样子和真的 Rex 说的一样，只是不带大小（见 量）。"""
    样['数'] += 1
    return {'id': f'window:{样["数"]}', '名': 名, '格': [格], '排': {'block_id': 格['id']}}


def 拆开(样, 窗, 号, 往, 百分, 格):
    """rex split：新的那格占百分之几，只收整数。"""
    if not re.fullmatch(r'\d+', 百分):
        退(2, f'invalid argument "{百分}" for "--ratio" flag')
    新, 旧, 在后 = {'block_id': 格['id']}, {'block_id': 号}, 往 in ('right', 'below')
    刀 = {'direction': 'horizontal' if 往 in ('left', 'right') else 'vertical', 'ratio': (100 - int(百分) if 在后 else int(百分)) / 100,
          'before': 旧 if 在后 else 新, 'after': 新 if 在后 else 旧}
    窗['格'].append(格)
    窗['排'] = 改排(窗['排'], 号, {'split': 刀})


def 挪边线(样, 料):
    """session.resize_pane：两格中间的那条边线。"""
    点 = 找格(样, 料['before_block_id'])[1]['排']
    while 'split' in 点:
        刀 = 点['split']
        if 有它(刀['before'], 料['before_block_id']) and 有它(刀['after'], 料['after_block_id']):
            if 刀['direction'] != 料['direction']:
                break
            刀['ratio'] = 料['ratio']
            return {'revision': 1}
        点 = 刀['before'] if 有它(刀['before'], 料['before_block_id']) else 刀['after']
    退(1, 'no such border')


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
        elif x in ('-b', '-s', '-c', '-C', '--window', '--label', '--ratio'):
            选[x] = next(走)
        elif x.startswith('--split='):
            选['往'] = x[8:]
        elif x not in ('--json', '--format=vt', '--focus=false'):
            余.append(x)
    if not 样['Rex开着']:
        if not 选.get('顺手开'):
            退(4, 'no Rex server is running, and autostart is disabled')
        样.update(Rex开着=True, Rex开于=time.time() * 1000)
    if '-b' in 选 or 余[:2] in (['block', 'inspect'], ['block', 'close']) or 余[0] == 'focus':
        号 = 选.get('-b') or 余[-1]
        if not 找格(样, 号):
            退(3, f'block target "{号}" not found')
        会, 窗, 格 = 找格(样, 号)
    if 余 == ['server', 'status']:                           # 没重启过的，当它昨天就开着
        return {'started_at': 刻(样['Rex开于'] or time.time() * 1000 - 86400_000)}
    if 余 == ['ls']:
        return {'sessions': [{'session_id': 会['id'], 'label': 会['名']} for 会 in 样['会话']]}
    if 余[0] == 'new':
        窗 = 开一页(样, 选['--window'], 新格(样, 命令, 选['-c']))
        样['会话'].append({'id': f'session:{样["数"]}', '名': 余[1], '窗': [窗]})
        return {'session_id': 样['会话'][-1]['id'], 'initial_windows': [{'window_id': 窗['id'], 'block_ids': [窗['格'][0]['id']]}]}
    if 余[:2] == ['window', 'new']:
        会 = next((x for x in 样['会话'] if x['id'] == 选['-s']), None) or 退(3, 'session not found')
        会['窗'].append(开一页(样, 余[2], 新格(样, 命令, 选['-c'])))
        return {'window_id': 会['窗'][-1]['id'], 'block_ids': [会['窗'][-1]['格'][0]['id']]}
    if 余 == ['run']:                                        # 开一个新标签，标签先叫「Window 几」，格的名字是 --label
        会 = next((x for x in 样['会话'] if x['id'] == 选['-s']), None) or 退(3, 'session not found')
        会['窗'].append(开一页(样, f'Window {样["数"]}', 新格(样, 命令, 选['-c'], 选['--label'])))
        return {'window_id': 会['窗'][-1]['id'], 'block_ids': [会['窗'][-1]['格'][0]['id']]}
    if 余 == ['split']:
        新 = 新格(样, 命令, 选['-c'], 选['--label'])
        拆开(样, 窗, 格['id'], 选['往'], 选['--ratio'], 新)
        return {'anchor_id': 格['id'], 'block_ids': [新['id']]}
    if 余[:2] in (['window', 'rename'], ['window', 'inspect']):
        会, 窗 = next(((s, w) for s in 样['会话'] for w in s['窗'] if w['id'] == 余[2]), None) or 退(3, 'window not found')
        if 余[1] == 'rename':
            窗['名'] = 余[3]
            return None
        return {'session_id': 会['id'], 'window_id': 窗['id'], 'label': 窗['名'], 'layers': [{'kind': 'tiled', 'layout': 量(窗['排'])}]}
    if 余[:2] == ['block', 'rename']:
        (找格(样, 余[2]) or 退(3, 'block not found'))[2]['名'] = 余[3]
        return None
    if 余[:3] == ['api', 'call', 'session.resize_pane'] and not 样['规矩'].get('不让调'):
        return 挪边线(样, json.loads(余[3]))
    if 余 == ['window', 'ls']:
        return {'windows': [{'window_id': w['id'], 'label': w.get('名', '')} for s in 样['会话'] if s['id'] == 选['-s'] for w in s['窗']]}
    if 余 == ['session', 'inspect'] + 余[2:]:
        会 = next((x for x in 样['会话'] if x['id'] == 余[2]), None) or 退(3, 'session not found')
        到了(会)
        return {'session_id': 会['id'], 'label': 会['名'], 'active_window_id': 假标签.服务记的(会)}
    if 余[:2] == ['block', 'ls']:                            # 单拎出来、没放在标签里的也列，只是没有 window_id
        if '-A' in 余:                                       # 它只肯给人看的时候一次列全
            退(2, 'rex block ls --json requires one session. Pass -s SESSION')
        单拎 = [(s, {'id': None}, g) for s in 样['会话'] for g in s.get('单拎', [])]
        return {'blocks': [{'block_id': g['id'], 'window_id': w['id'], 'label': g.get('名', 'shell')}
                           for s, w, g in 格们(样) + 单拎 if s['id'] == 选['-s']]}
    if 余[:2] == ['session', 'kill'] and not 样['规矩'].get('不让收'):          # 里面有什么都跟着没，它不问一声
        会 = next((x for x in 样['会话'] if x['id'] == 余[2]), None) or 退(3, 'session not found')
        for _, _, 格 in [三 for 三 in 格们(样) if 三[0] is 会]:
            关格(样, 格)
        样['会话'].remove(会)
        return None
    if 余[:2] == ['block', 'inspect']:
        return {'session_id': 会['id'], 'block': {'block_id': 格['id'], 'window_id': 窗['id']}}
    if 余[:2] == ['block', 'close']:
        关格(样, 格)
        return None
    if 余 == ['block', 'call', 'process']:
        克 = 格.get('claude')
        if 格.get('只剩命令行'):
            return {'last_exit': None, 'child': None, 'foreground': {'pid': 2, 'name': 'zsh', 'cwd': '/'}, 'ancestors': []}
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
    if 余[0] == 'focus':                                     # 只改服务那头记的，用户眼前的窗口不跟
        会['停在'] = 窗['id']
        return None
    if 余[:2] == ['do', 'session.select']:
        料 = dict(x.split('=', 1) for x in 余[2:])
        晚报(样, lambda: 假标签.选(样, next(x for x in 样['会话'] if x['id'] == 料['session_id']), 料.get('window_id')))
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
        if not 克 or 格['死了'] or 样['规矩']['要信任'] or 格.get('只剩命令行'):
            continue
        一 = {'pid': 克['pid'], 'cwd': 克['cwd'], 'kind': 'interactive', 'startedAt': 克['开于'], 'sessionId': 克['编号'], 'name': 克['名']}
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
    if 参[-2].startswith('client.'):
        if 样['眼前']['会话'].split(':')[-1] != 参[-4]:              # 窗口已经不在要走的那个会话里：一步都不走
            return '停在别的会话了\n'
        晚报(样, lambda: 假标签.走(样, *参[-2:]))
    elif not 怎样:
        晚报(样, lambda: 假标签.选(样, next(x for x in 样['会话'] if x['id'].split(':')[-1] == 参[-2])))
    return 怎样 + '\n'


def 关格(样, 格):
    """这一格关了：里面的进程跟着没，空了的窗也没。会话空了还留着，真的 Rex 就是这样。"""
    if 格.get('claude'):
        with contextlib.suppress(ProcessLookupError):
            os.kill(格['claude']['pid'], signal.SIGKILL)
    for 会 in 样['会话']:
        for 窗 in 会['窗']:
            窗['格'] = [g for g in 窗['格'] if g['id'] != 格['id']]
            窗['排'] = 改排(窗.get('排') or {}, 格['id'], None)
        会['窗'] = [w for w in 会['窗'] if w['格']]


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

    @staticmethod
    def _哪格(样, 名):
        """名：那一格的名字，或者那一页的；不写就是最后开的那一格。"""
        return next(格 for _, 窗, 格 in reversed(格们(样)) if not 名 or 名 in (格.get('名'), 窗['名']))

    def 克(self, 名=''):
        """那一格里的 claude。"""
        return self._哪格(self.看(), 名)['claude']

    def 克格(self, 名=''):
        """那一格的编号。"""
        return self._哪格(self.看(), 名)['id']

    def 改克(self, 名='', **改):
        with 状态(self.夹) as 样:
            self._哪格(样, 名)['claude'].update(改)

    def 关掉(self, 名=''):
        """用户在 Rex 里把它那一格关了。"""
        with 状态(self.夹) as 样:
            关格(样, self._哪格(样, 名))

    def Rex重启(self, 换号=False, 丢名=False, 接回=True, 格在=True):
        """照官方文档写的演：会话、页、格都回来，Claude Code 在原来那格接着原来那段，进程号变了。文档没说格的编号变不变，两样都演得了。
        也没说要多久，慢的两样也演：接回=False 是格里先只有命令行；格在=False 是会话先回来，格还没有。等 都回来了()。"""
        with 状态(self.夹) as 样:
            样['Rex开于'] = time.time() * 1000
            for _, 窗, 格 in 格们(样):
                if 格.get('claude'):
                    with contextlib.suppress(ProcessLookupError):
                        os.kill(格['claude']['pid'], signal.SIGKILL)
                    格['claude']['pid'] = 睡着的()
                    格['只剩命令行'] = not 接回
                if 换号:
                    窗['排'], 格['id'] = 改排(窗['排'], 格['id'], {'block_id': 格['id'] + '新'}), 格['id'] + '新'
                if 丢名:
                    窗['名'] = 格['名'] = ''
            if not 格在:
                样['没回来'], 样['会话'] = 样['会话'], [{**会, '窗': []} for 会 in 样['会话']]

    def 都回来了(self):
        with 状态(self.夹) as 样:
            样['会话'] = 样.pop('没回来', 样['会话'])
            for _, _, 格 in 格们(样):
                格['只剩命令行'] = False

    def 它答(self, *行们, 名=''):
        写记录(self.家, self.克(名), *行们)

    def 答完(self, 话, 毫秒=2000, 名=''):
        self.它答({'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': 话}], 'stop_reason': 'end_turn'}},
                 {'type': 'system', 'subtype': 'turn_duration', 'durationMs': 毫秒}, 名=名)

    def 等记录变旧(self, 秒=60, 名=''):
        """把已经写下的那几行都往前挪，当是老早说的。"""
        文件 = 记录文件(self.家, self.克(名))
        行们 = [json.loads(x) for x in 文件.read_text(encoding='utf-8').splitlines()]
        早 = lambda 写的: 刻(datetime.datetime.fromisoformat(写的.replace('Z', '+00:00')).timestamp() * 1000 - 秒 * 1000)
        文件.write_text(''.join(json.dumps({**x, 'timestamp': 早(x['timestamp'])}, ensure_ascii=False) + '\n' for x in 行们), encoding='utf-8')

    def 眼前(self):
        """用户眼前的 Rex 窗口停在哪：(会话名, 标签名)。"""
        样 = self.看()
        会 = next(x for x in 样['会话'] if x['id'] == 样['眼前']['会话'])
        return 会['名'], next(w['名'] for w in 会['窗'] if w['id'] == 样['眼前']['停在'][会['id']])

    def 流水(self, 谁=None):
        """被叫过的命令，早的在前：[(谁, [参数…], 什么时候)]；--autostart 那一项去掉了。"""
        文件 = self.夹 / '流水.txt'
        行们 = [json.loads(x) for x in 文件.read_text(encoding='utf-8').splitlines()] if 文件.exists() else []
        return [(g, [x for x in 参 if not x.startswith('--autostart')], 时) for g, 参, 时 in 行们 if 谁 in (None, g)]

    def 动过手(self):
        """往那一格里按过、打过、开过、关过什么（只看的命令不算）。"""
        return [参 for _, 参, _ in self.流水('rex')
                if 参[0] in ('send', 'send-key', 'new', 'run', 'split') or 参[:2] in (['window', 'new'], ['block', 'close'], ['session', 'kill'])]


def 主():
    if any(k.startswith('REX_') for k in os.environ):         # 带着用户那一格的环境变量，写漏了 -b 就会打到用户那里
        sys.exit('不该把 REX_ 开头的环境变量传进来')
    码, 出, 错 = 来一下(Path(sys.argv[1]), sys.argv[2], sys.argv[3:])
    sys.stdout.write(出)
    sys.stderr.write(错)
    sys.exit(码)


if __name__ == '__main__':
    主()
