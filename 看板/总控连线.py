"""怎么跟 Rex、Claude Code 这两个命令行，还有系统脚本打交道。总控（总控.py）、派出去的人（人手连线.py）、谁在忙谁闲着（忙闲.py、哪一格.py）都走这里。

应用里开的服务 PATH 很短，几个程序都按完整路径找；测试用环境变量 HIOFFICE_REX、HIOFFICE_CLAUDE、HIOFFICE_OSASCRIPT 换成假的。
叫 rex 时不带 REX_ 开头的环境变量、每条都写明是哪一格：不写明它就挑「现在这一格」，那可能是用户正在用的。
"""
import contextlib
import json
import os
import re
import subprocess
import threading
import time
from pathlib import Path

from 日志 import 记

会话名 = 'hioffice-总控'
rex默认 = 'Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/Rex Server.app/Contents/MacOS/rex'
claude默认 = '.local/bin/claude'
模型们 = {'Fable': 'fable', 'Opus': 'opus', 'Sonnet': 'sonnet', 'Haiku': 'haiku'}      # 画面上的名字 → --model 认的名字
编号样 = re.compile(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}')
带着的 = ('HOME', 'USER', 'LOGNAME', 'TMPDIR')
只读末尾 = 1 << 18
样式 = re.compile('\x1b\\[([0-9;]*)([A-Za-z])')
# Rex 自带的系统脚本命令 show：显示这个会话。它在这里的编号怎么写没有说死，只认里面带着的那一串，不分大小写；认不出就按名字。
# 别的应用在前面时，光叫 show 它不一定上得来（2026-12-23 真机量过，等 2.6 秒都没有），后面补一声 activate，零点一秒就到最前面。
# 没翻过去它也不报错，所以翻完看一眼停在哪：到了回空的，停在别处就说停在哪（看不出来的当到了）。
# 它站到最前面才会报自己停在哪个标签，没站上来的（锁着屏、用户又切走了）看着像到了也不算：那是上一回的位置。
# 真正动手的是「翻」，应用从外面递进来，测试好递假的；系统叫 run 时会自己多塞一个参数，run 只收头一个
翻到 = '''function 翻(Rex, 会话, 名) {
  const 全 = Rex.sessions.id().find((x) => x.toLowerCase().includes(会话)), 该 = 全 || 名;
  const 停在 = () => { try { return Rex.currentSession[全 ? 'id' : 'name'](); } catch (e) { return ''; } };
  const 在后面 = () => { try { return Rex.frontmost() === false; } catch (e) { return false; } };
  Rex.show(全 ? Rex.sessions.byId(全) : 名);
  Rex.activate();
  for (let i = 0; i < 20 && (停在() !== 该 || 在后面()); i++) delay(.1);
  const 在 = 停在();
  return 在 && 在 !== 该 ? `要去 ${该}，停在 ${在}` : 在后面() ? 'Rex 没站到最前面' : '';
}
function run([进程, 会话, 名]) { return 翻(Application(Number(进程)), 会话, 名); }'''
# 在会话里往前往后走几个标签。每一步以前看一眼窗口还在不在这个会话里：用户自己点到别处去了，就一步都不走；问不出停在哪就照旧走。
# Rex 不在最前面（锁着屏、用户又切走了）也不走：这时它报的位置是旧的，照着走会退进隔壁会话（2026-12-23 真机撞见过）
走几步 = '''function 走(Rex, 会话, 名, 动作, 几) {
  const 别处 = () => { try {
    const 全 = Rex.sessions.id().find((x) => x.toLowerCase().includes(会话)), 在 = Rex.currentSession[全 ? 'id' : 'name']();
    return 在 && 在 !== (全 || 名) ? 在 : '';
  } catch (e) { return ''; } };
  const 在后面 = () => { try { return Rex.frontmost() === false; } catch (e) { return false; } };
  for (let i = 0; i < 几; i++) {
    if (在后面()) return `Rex 不在最前面，走了 ${i} 步停下`;
    const 在 = 别处();
    if (在) return `要在 ${会话} 里走，停在 ${在}`;
    Rex.perform(动作);
  }
  return '';
}
function run([进程, 会话, 名, 动作, 几]) { return 走(Application(Number(进程)), 会话, 名, 动作, Number(几)); }'''


class 一次翻一格:
    """几处都能叫 Rex 翻，一次只翻一格：两下一起翻，步数就乱了；系统问着许不许的时候也不再叠一个窗。排着队的只翻最后点的那一下。"""

    def __init__(self):
        self.手, self.记 = threading.Lock(), threading.Lock()
        self.最后 = 0

    def 点了(self):
        """用户刚点了一下：领个号，比它早、还没轮到的就都不翻了。"""
        with self.记:
            self.最后 += 1
            return self.最后


翻着 = 一次翻一格()


def 没到(怎样, 名):
    """没翻到那一格时给用户看的一句：为什么、自己点哪里。名：那个会话在 Rex 侧栏里的名字。"""
    return {'没窗口': f'Rex 的窗口没开着。打开 Rex，点「{名}」',
            '没许': f'你没许 hioffice 带你过去，在 Rex 里点「{名}」。想一点就到：系统设置 > 隐私与安全性 > 自动化，打开 hioffice 下面的 Rex',
            '在问': '系统在问许不许 hioffice 控制 Rex，点「允许」。点完没翻过去的话，再点一次',
            '没轮到': '多半是系统在问许不许 hioffice 控制 Rex，点「允许」；也可能只是上一下还没翻完。没翻过去就再点一次',
            '没切成': f'Rex 没翻到它那一格，在 Rex 里点「{名}」'}.get(怎样, '')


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


def 活着(进程号):
    try:
        os.kill(进程号 or 0, 0)
    except OSError as e:
        return isinstance(e, PermissionError)
    return bool(进程号)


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

    def 翻到(self, 进程号, 会话, 名):
        """让这个 Rex 站到前面、显示这个会话。返回空的是成了；没成的说是哪样：没许、在问、没切成。"""
        return self._叫它(翻到, 进程号, 会话.split(':')[-1], 名)

    def 走(self, 进程号, 会话, 名, 动作, 几):
        """让它的窗口连做几下同一个动作（下一个标签、上一个标签）；窗口已经不在这个会话里就不做，算没切成。"""
        return self._叫它(走几步, 进程号, 会话.split(':')[-1], 名, 动作, str(几))

    def _叫它(self, 脚本, 进程号, *参):
        try:
            果 = self.跑('-l', 'JavaScript', '-e', 脚本, str(进程号), *参, 秒=self.等点)
        except 没回音:
            return '在问'
        except 不成 as e:
            果 = subprocess.CompletedProcess([], 1, '', e.话)
        没成 = (果.stderr or 果.stdout).strip()
        if not 没成:
            return ''
        记(f'叫 Rex 翻过去没成：{没成[:300]}')
        return '没许' if '(-1743)' in 果.stderr else '没切成'


class 连Rex(命令行):
    等它说, 最多等, 等前一下 = .1, 1.5, 3       # 秒。窗口换了标签，服务要过一会儿才知道：隔多久看一眼、最多等多久；前一下还没翻完，等它这么久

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

    def 所有会话(self):
        return self._问('ls', '--json').get('sessions', [])

    def 会话们(self):
        """叫这个名字的会话，一般就一个。"""
        return [x['session_id'] for x in self.所有会话() if x.get('label') == 会话名]

    def 格们(self, 会话):
        return [x['block_id'] for x in self._列格(会话)]

    def _列格(self, 会话):
        return self._问('block', 'ls', '-s', 会话, '--json').get('blocks', [])

    def 所有格(self):
        """这台电脑上 Rex 里的每一格，不管在哪个会话：[{block_id, label}]。它的 -A 能一次列全，可不肯和 --json 一起用，只好一个会话一个会话问。"""
        出 = []
        for x in self.所有会话():
            with contextlib.suppress(没这一格):                           # 这一眨眼整个会话关了
                出 += self._列格(x['session_id'])
        return 出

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

    def 切到(self, 格, 第几下=None):
        """让 Rex 站到最前面，显示那一格。只翻过去，不打字、不按键。返回空的是到了；没到的是给用户看的一句，除了没窗口和在问，Rex 都已经在前面。
        第几下：点那一下领的号（翻着.点了），不给就现在领。后来又有人点了、这一下还没轮到的，不翻了，也回空的。"""
        第几下 = 第几下 or 翻着.点了()
        在 = self._问('block', 'inspect', 格, '--json')                       # 用户可能把它挪到别的会话去了，当场问
        会话, 窗 = 在['session_id'], (在.get('block') or {}).get('window_id')
        名 = next((x.get('label') for x in self.所有会话() if x['session_id'] == 会话), '') or '没起名字的那个会话'
        拿到了 = 翻着.手.acquire(timeout=self.等前一下)                   # 平时一秒都用不了，这么久还没完，多半是系统那个窗还等着用户点
        try:
            if 第几下 != 翻着.最后:
                return ''
            if not 拿到了:
                return 没到('没轮到', 名)
            客 = self._窗口()
            怎样 = self._翻过去(客, 会话, 窗, 名) if 客 else '没窗口'
            if 怎样 != '没切成':       # 一个标签里的左右几格，窗口听服务的。放最后：先叫了，服务记着的就不是窗口自己停在哪了；没翻成更不能叫
                self._叫('focus', '-s', 会话, 格)
        finally:
            if 拿到了:
                翻着.手.release()
        return 没到(怎样, 名)

    def _翻过去(self, 客, 会话, 窗, 名):
        进程号 = 客['principal'].get('pid')
        try:
            self._叫('-C', 客['client_id'], 'do', 'session.select', f'session_id={会话}', *([f'window_id={窗}'] if 窗 else []))
            怎样 = ''
        except 不成:                                                      # 「让别的程序遥控」在 Rex 里默认是关的，不替用户改；换一条用户点一次头就行的路
            怎样 = self.脚本.翻到(进程号, 会话, 名) or self._走到标签(进程号, 会话, 窗, 名)
            if 怎样 in ('', '在问'):
                return 怎样
        拿到前面(进程号)
        return 怎样

    def _停在(self, 会话, 走前):
        """服务记着窗口停在这个会话的哪个标签。窗口报给它要一会儿，所以连着两眼一样才算数；刚走过的（走前：走之前读到的），还得和走之前不一样。
        等到点还是不算数：False。"""
        上, 到, 眼 = False, time.monotonic() + self.最多等, 0
        while 眼 < 3 or time.monotonic() < 到:                              # 机器忙的时候问一下就要好久，最少看三眼
            time.sleep(self.等它说)
            在, 眼 = self._问('session', 'inspect', 会话, '--json').get('active_window_id'), 眼 + 1
            if 在 == 上 and 在 != 走前:
                return 在
            上 = 在
        return False

    def _走到标签(self, 进程号, 会话, 窗, 名):
        """翻到会话以后，窗口停在它上回停的那个标签。脚本指定不了标签，只会「下一个」「上一个」，翻过头还会跑进隔壁会话，所以算准几步再走。
        它一站到前面、每翻一下，都告诉服务自己停在哪个标签（2026-12-23 真机量过），所以走完等它报上来再看，不对就照新的再算。
        走了可它一直没报新的，就停下：照原来的步数再走一遍，会翻过头。"""
        走前 = False
        for 趟 in range(4):                                                  # 最多走三趟，走完第三趟还看一回到没到
            在 = self._停在(会话, 走前)
            if 在 is False:
                break
            们 = [x['window_id'] for x in self._问('window', 'ls', '-s', 会话, '--json').get('windows', [])]
            if 在 == 窗 or 窗 not in 们 or 在 not in 们:                     # 单拎出来的那格不在哪个标签里，翻到会话就算到了
                return ''
            if 趟 == 3:
                break
            差 = 们.index(窗) - 们.index(在)
            怎样 = self.脚本.走(进程号, 会话, 名, f'client.tab.{"next" if 差 > 0 else "previous"}', abs(差))
            if 怎样:
                return 怎样
            走前 = 在
        return '没切成'


def 拿到前面(进程号):
    if not 进程号:
        return
    果 = subprocess.run(['/bin/ps', '-o', 'comm=', '-p', str(int(进程号))], capture_output=True, encoding='utf-8', errors='replace', timeout=5)
    应用 = re.match(r'(/.+?\.app)/Contents/MacOS/', 果.stdout.strip())
    if 应用:
        subprocess.run(['/usr/bin/open', 应用[1]], capture_output=True, timeout=10)


class 连Claude(命令行):
    放多久 = 60                                                          # 秒。谁都没动静，手上那份名单也只用这么久
    问着, 手上的 = threading.Lock(), {}                                   # 总控、派出去的人、看谁在忙的，几处一起用一份

    def __init__(self):
        super().__init__('Claude Code', 'HIOFFICE_CLAUDE', claude默认)
        夹 = Path.home() / '.claude'
        self.记录夹, self.动静夹 = 夹 / 'projects', 夹 / 'sessions'

    def 动静(self):
        """每个开着的 Claude Code 上一回有动静是什么时候：{进程号: 毫秒}。它忙了、闲了、停下来等用户点头，都会改自己那份文件（2026-12-23 真机量过）。
        只看文件名和改的时间，一份都不打开：里面放着钥匙。进程没了的不算。没有这个文件夹（别的版本换了地方）就看不出，是 None。"""
        try:
            们 = [f for f in os.scandir(self.动静夹) if f.name.endswith('.json') and f.name[:-5].isdecimal() and 活着(int(f.name[:-5]))]
        except OSError:
            return None
        出 = {}
        for f in 们:
            with contextlib.suppress(FileNotFoundError):                      # 刚好关掉了
                出[int(f.name[:-5])] = f.stat().st_mtime_ns // 1_000_000
        return 出

    def 名单(self, 旧的也行=False):
        """这台电脑上开着的每个 Claude Code：[{pid, name, sessionId, startedAt, status, waitingFor, 动于}]，动于是它上一回有动静的毫秒，看不出是 None。
        旧的也行：谁都没动静，就用手上那份。问一次要烧五分之一秒的 CPU，看一眼动静不到一毫秒；要往里送字的，每回都得当场问。"""
        键 = str(self.程序), str(self.动静夹)
        with 连Claude.问着:
            动静 = self.动静()
            上, 于, 有 = 连Claude.手上的.get(键) or (None, 0, None)
            if 旧的也行 and 动静 is not None and 动静 == 上 and time.monotonic() - 于 < self.放多久:
                return 有
            果 = self.跑('agents', '--json')
            得 = self.读(果) if 果.returncode == 0 else None
            if not isinstance(得, list):
                raise 不成('Claude Code 没答上来它在忙什么')
            有 = [{**x, '动于': (动静 or {}).get(x.get('pid'))} for x in 得 if isinstance(x, dict)]
            连Claude.手上的[键] = 动静, time.monotonic(), 有                  # 问的那会儿又动了也不怕：记的是问之前的动静，下回对不上就再问
            return 有

    def 命令(self, 编号, 模型, 接着):
        return [str(self.程序), '--resume' if 接着 else '--session-id', 编号, '--model', 模型们[模型], '--name', 会话名]

    def 记录(self, 编号):
        """这段对话记在哪个文件；一句都没说过就还没有，是 None。"""
        return next(self.记录夹.glob(f'*/{编号}.jsonl'), None) if 编号样.fullmatch(编号 or '') else None

    @staticmethod
    def 末一句(文件):
        """记录里他最后开口的那一条；没有是空的。那以后又有人跟他说了话、手上的活回了话的，多带一个 后来: True。"""
        后来 = {}
        if 文件:
            with 文件.open('rb') as f:
                f.seek(max(0, 文件.stat().st_size - 只读末尾))
                for 行 in reversed(f.read().splitlines()):
                    if b'"assistant"' in 行 or b'"user"' in 行:
                        with contextlib.suppress(ValueError, AttributeError):      # 开头那行多半是半截的
                            条 = json.loads(行)
                            种 = '' if 条.get('isSidechain') else 条.get('type')
                            if 种 == 'assistant':
                                return {**条, **后来}
                            if 种 == 'user':
                                后来 = {'后来': True}
        return {}
