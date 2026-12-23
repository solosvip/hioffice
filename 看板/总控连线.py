"""总控住在 Rex 里，跑的是用户自己装的 Claude Code。这里只管怎么跟这两个命令行、还有系统脚本打交道，拿主意在 总控.py。

应用里开的服务 PATH 很短，几个程序都按完整路径找；测试用环境变量 HIOFFICE_REX、HIOFFICE_CLAUDE、HIOFFICE_OSASCRIPT 换成假的。
叫 rex 时不带 REX_ 开头的环境变量、每条都写明是哪一格：不写明它就挑「现在这一格」，那可能是用户正在用的。
"""
import json
import os
import re
import subprocess
import threading
from pathlib import Path

from 日志 import 记

会话名 = 'hioffice-总控'
rex默认 = 'Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/Rex Server.app/Contents/MacOS/rex'
claude默认 = '.local/bin/claude'
模型们 = {'Fable': 'fable', 'Opus': 'opus', 'Sonnet': 'sonnet', 'Haiku': 'haiku'}      # 画面上的名字 → --model 认的名字
编号样 = re.compile(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}')
带着的 = ('HOME', 'USER', 'LOGNAME', 'TMPDIR')
样式 = re.compile('\x1b\\[([0-9;]*)([A-Za-z])')
# Rex 自带的系统脚本命令 show：把 Rex 拿到前面，显示这个会话。它在这里的编号怎么写没有说死，只认里面带着的那一串，不分大小写；认不出就按名字。
# 没翻过去它也不报错，所以翻完看一眼停在哪：到了回空的，停在别处就说停在哪（看不出来的当到了）。
# 真正动手的是「翻」，应用从外面递进来，测试好递假的；系统叫 run 时会自己多塞一个参数，run 只收头一个
翻到 = '''function 翻(Rex, 会话, 名) {
  const 全 = Rex.sessions.id().find((x) => x.toLowerCase().includes(会话)), 该 = 全 || 名;
  const 停在 = () => { try { return Rex.currentSession[全 ? 'id' : 'name'](); } catch (e) { return ''; } };
  Rex.show(全 ? Rex.sessions.byId(全) : 名);
  for (let i = 0; i < 20 && 停在() !== 该; i++) delay(.1);
  const 在 = 停在();
  return !在 || 在 === 该 ? '' : `要去 ${该}，停在 ${在}`;
}
function run([进程, 会话, 名]) { return 翻(Application(Number(进程)), 会话, 名); }'''


class 不成(Exception):
    """没办成。话是给用户看的一句，码是回给网页的状态码。"""

    def __init__(self, 话, 码=503):
        super().__init__(话)
        self.话, self.码 = 话, 码


class 没回音(不成):
    pass


class 没这一格(不成):
    pass


class Rex没开(不成):
    pass


def 亮的(行):
    """这一行里不是淡色的字。Claude Code 自己的提示（空框里的「Try …」）是淡的，用户打的不是。"""
    出, 淡, 到 = '', False, 0
    for m in 样式.finditer(行):
        出, 到 = 出 + ('' if 淡 else 行[到:m.start()]), m.end()
        if m[2] == 'm':
            for 数 in re.sub(r'[34]8;(2(;\d+){3}|5;\d+)', '', m[1]).split(';'):       # 先去掉写颜色的数，里面也有 2
                淡 = 数 == '2' or 淡 and 数 not in ('', '0', '22')
    return 出 + ('' if 淡 else 行[到:])


def 认框(屏):
    """带样式的一屏 → 它的输入框现在什么样：(头, 有字, 收着)；认不出是 None。
    头：框里开头的记号，平常是 ❯，命令模式是 !；有字：有人打了一半；收着：另外还用 ctrl+s 收着一句。框是最底下两条横线夹着的那块。"""
    行们 = 屏.replace('\r', '').split('\n')
    光 = [样式.sub('', x).strip() for x in 行们]
    线 = [i for i, x in enumerate(光) if re.fullmatch('─{3}.*─', x)][-2:]
    if len(线) < 2 or 光[线[0] + 1][:1] not in ('❯', '!'):
        return None
    字 = ''.join(亮的(x) for x in 行们[线[0] + 1:线[1]]).strip()
    return 光[线[0] + 1][0], bool(字[1:].strip()), 光[线[0] - 1].endswith('draft stashed')


class 命令行:
    def __init__(self, 叫, 变量, 默认):
        self.叫, self.程序, self.记过 = 叫, Path(os.environ.get(变量) or Path.home() / 默认), ''

    def 缺(self):
        """没装，或者装在别处：说清缺哪个、该在哪。"""
        return '' if self.程序.is_file() else f'这台电脑上没找到 {self.叫}，它该在 {self.程序}'

    def 跑(self, *参, 秒=20):                                 # 平时零点几秒；几十个窗口一起忙的时候要好几秒
        环 = {k: os.environ[k] for k in 带着的 if k in os.environ}
        try:
            return subprocess.run([str(self.程序), *参], stdin=subprocess.DEVNULL, capture_output=True, encoding='utf-8', errors='replace',
                                  timeout=秒, env={**环, 'PATH': '/usr/bin:/bin', 'LANG': 'zh_CN.UTF-8'})
        except subprocess.TimeoutExpired as e:
            raise 没回音(f'{self.叫} {秒} 秒没有回音') from e
        except OSError as e:
            raise 不成(self.缺() or f'{self.叫} 跑不起来：{e.strerror}') from e

    def 读(self, 果):
        try:
            return json.loads(果.stdout)
        except ValueError as e:
            raise 不成(f'{self.叫} 回的话认不出来') from e


class 连系统脚本(命令行):
    """叫别的应用做事，走系统自带的路。头一回叫 Rex，系统会弹一个窗问用户许不许 hioffice 控制它，问着的时候就等在这里；
    点了不许，系统记着，以后直接回不许，不会再弹。弹窗要两样东西，都在 外壳/打包.sh 里：写给用户看的用途、签名里的一条许可。"""
    等点 = 60

    def __init__(self):
        super().__init__('系统脚本', 'HIOFFICE_OSASCRIPT', '/usr/bin/osascript')
        self.问着 = threading.Lock()

    def 翻到(self, 进程号, 会话):
        """让这个 Rex 站到前面、显示这个会话。返回空的是成了；没成的说是哪样：没许、在问、没切成。"""
        if not self.问着.acquire(blocking=False):                              # 上一下还停在那个窗口上，不再叠一个
            return '在问'
        try:
            果 = self.跑('-l', 'JavaScript', '-e', 翻到, str(进程号), 会话.split(':')[-1], 会话名, 秒=self.等点)
        except 没回音:
            return '在问'
        except 不成 as e:
            果 = subprocess.CompletedProcess([], 1, '', e.话)
        finally:
            self.问着.release()
        没成 = (果.stderr or 果.stdout).strip()
        if not 没成:
            return ''
        记(f'叫 Rex 翻到总控没成：{没成[:300]}')
        return '没许' if '(-1743)' in 果.stderr else '没切成'


class 连Rex(命令行):
    def __init__(self):
        super().__init__('Rex', 'HIOFFICE_REX', rex默认)
        self.脚本 = 连系统脚本()

    def _叫(self, *参, 顺手开=False):
        """顺手开：Rex 没开着时让它自己起来。只有用户点了才用，平时看一眼不能把它看开了。"""
        果 = self.跑(f'--autostart={"true" if 顺手开 else "false"}', *参)
        if 果.returncode == 3:
            raise 没这一格('那一格已经没了')
        if 果.returncode == 4:
            raise Rex没开('Rex 没开着')
        if 果.returncode:
            话 = f'rex {" ".join(参[:2])} 没成（{果.returncode}）：{果.stderr.strip()[:300]}'
            if 话 != self.记过:                                            # 每秒都在看，一样的只记一回
                记(话)
            self.记过 = 话
            raise 不成('Rex 没照做，原话记在日志里')
        return 果

    def _问(self, *参, **选):
        return self.读(self._叫(*参, **选))

    def 进程(self, 格):
        """那一格里跑着什么：{活, 号们, 是它, 在哪}；没有那一格是 None。活是假：程序退了，Rex 把那格留着给用户看它最后说了什么。"""
        try:
            得 = self._问('block', 'call', '-b', 格, 'process')
        except 没这一格:
            return None
        前 = 得.get('foreground') or {}
        都 = [前, 得.get('child') or {}, *(得.get('ancestors') or [])]
        return {'活': 得.get('last_exit') is None, '号们': {x['pid'] for x in 都 if x.get('pid')},
                '是它': 'claude' in f'{前.get("name")} {前.get("path")}'.lower(), '在哪': 前.get('cwd') or ''}

    def 会话们(self):
        """叫这个名字的会话，一般就一个。"""
        return [x['session_id'] for x in self._问('ls', '--json').get('sessions', []) if x.get('label') == 会话名]

    def 格们(self, 会话):
        return [x['block_id'] for x in self._问('block', 'ls', '-s', 会话, '--json').get('blocks', [])]

    def 开(self, 命令, 家, 会话, 顺手开):
        """跑起来，返回那一格。有原来的会话就开在里面，不多出一个同名的；都不抢用户的前台。"""
        if 会话:
            得 = self._问('window', 'new', '-s', 会话, '总控', '-c', str(家), '--json', '--', *命令)
        else:
            得 = self._问('new', 会话名, '--window', '总控', '-c', str(家), '--json', '--', *命令, 顺手开=顺手开)
            得 = (得.get('initial_windows') or [{}])[0]
        return (得.get('block_ids') or [''])[0]                              # 开成了却没认出是哪一格：下一眼照名字找得回来

    def 关(self, 格):
        self._叫('block', 'close', 格)

    def 框(self, 格):
        """它的输入框现在什么样（认框）；读不到、认不出都是 None。"""
        try:
            return 认框(self._叫('capture', '-b', 格, '--format=vt').stdout)
        except 不成:
            return None

    def 按(self, 格, 键):
        self._叫('send-key', '-b', 格, 键)

    def 打(self, 格, 字):
        self._叫('send', '-b', 格, '--', 字)

    def _窗口(self):
        """这台电脑上开着的 Rex，不算手机、别的电脑上的；开着几份的，挑最近连上的那份。没有是 None。"""
        们 = [客 for 客 in self._问('client', 'ls', '--json').get('clients', []) if (客.get('info') or {}).get('kind') == 'app'
             and (客.get('principal') or {}).get('transport') == 'unix' and 客.get('connection_state') == 'connected']
        return max(们, key=lambda 客: 客.get('connected_at') or '', default=None)

    def 切到(self, 格):
        """让 Rex 显示那一格，站到最前面。返回空的是到了；没到的说是哪样：没窗口、没许、在问、没切成，除了没窗口和在问，Rex 都已经在前面。"""
        在 = self._问('block', 'inspect', 格, '--json')                       # 用户可能把它挪到别的会话去了，当场问
        会话, 窗 = 在['session_id'], (在.get('block') or {}).get('window_id')
        self._叫('focus', '-s', 会话, 格)
        客 = self._窗口()
        if not 客:
            return '没窗口'
        进程号 = 客['principal'].get('pid')
        try:
            self._叫('-C', 客['client_id'], 'do', 'session.select', f'session_id={会话}', *([f'window_id={窗}'] if 窗 else []))
            怎样 = ''
        except 不成:                                                      # 「让别的程序遥控」在 Rex 里默认是关的，不替用户改；换一条用户点一次头就行的路
            怎样 = self.脚本.翻到(进程号, 会话)
            if 怎样 in ('', '在问'):
                return 怎样
        拿到前面(进程号)
        return 怎样


def 拿到前面(进程号):
    if not 进程号:
        return
    果 = subprocess.run(['/bin/ps', '-o', 'comm=', '-p', str(int(进程号))], capture_output=True, encoding='utf-8', errors='replace', timeout=5)
    应用 = re.match(r'(/.+?\.app)/Contents/MacOS/', 果.stdout.strip())
    if 应用:
        subprocess.run(['/usr/bin/open', 应用[1]], capture_output=True, timeout=10)


class 连Claude(命令行):
    def __init__(self):
        super().__init__('Claude Code', 'HIOFFICE_CLAUDE', claude默认)
        self.记录夹 = Path.home() / '.claude' / 'projects'

    def 名单(self):
        """这台电脑上开着的每个 Claude Code：[{pid, sessionId, startedAt, status, waitingFor}]。不读 ~/.claude/sessions/，那里放着钥匙。"""
        果 = self.跑('agents', '--json')
        得 = self.读(果) if 果.returncode == 0 else None
        if not isinstance(得, list):
            raise 不成('Claude Code 没答上来它在忙什么')
        return [x for x in 得 if isinstance(x, dict)]

    def 命令(self, 编号, 模型, 接着):
        return [str(self.程序), '--resume' if 接着 else '--session-id', 编号, '--model', 模型们[模型], '--name', 会话名]

    def 记录(self, 编号):
        """这段对话记在哪个文件；一句都没说过就还没有，是 None。"""
        return next(self.记录夹.glob(f'*/{编号}.jsonl'), None) if 编号样.fullmatch(编号 or '') else None
