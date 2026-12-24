"""看板的真数据从哪来：问答台（只读它的本机接口）、在岗登记、占用白板，凑成 快照.合成 要的「料」；楼层表也在这里存取。
谁在忙谁闲着在 忙闲.py 里看，这里只把它和在岗登记的人对上。

问答台读三个接口（各家 AI 的额度另在 额度.py）：/api/state 几秒一次；/api/done 那边有变化才取，另外半分钟兜一次底：
刚起来、断了又连上时取全部，平时取最近 300 件按事号并进手上的，并完和那边的件数对不上、或有事刚写回结果就再取全部；开了进度的项目 /api/progress 半分钟一次，各取各的，第一次可能要几秒，慢或失败不拖住别的。
答得慢和断了是两回事：电脑一忙，它答一次 /api/state 要好几秒（每次都查一遍系统里开着哪些程序）。没等到就敲一下它最轻的 /__ask_desk__，
有回音就是人在，手上的先用着、下次多等一会儿；连不上、敲了也没回音、或一直没读成（最久），才算连不上。
不连它的 /api/events：问答台靠数连着几个网页决定新事来了要不要替用户打开窗口，服务连着会让它以为网页开着。
问答台的格式只在这里认：写坏的一件跳过，不让整个画面跟着停住。
"""
import datetime
import json
import os
import re
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import quote, urlencode

import 自家的活
from 北京时间 import 毫秒
from 取数 import 取, 有回音, 超时了, 逐件
from 日志 import 记
from 存表 import 名字表, 楼层表, 分类表, 起时表, 跑过表
from 总控连线 import 会话名
from 定时任务 import 任务源, 取名
from 忙闲 import 忙闲
from 额度 import 额度源
from 工作区 import 仓库名, 像谁的, 放的是谁的

最近件数 = 300             # 平时一次取最近这么多件
一页件数 = 1000            # 问答台一次最多给这么多，全取时分几次
全取兜底秒 = 600           # 很早的事补写结果，件数上看不出来的，最迟这么久也跟上
登记有效秒 = 86400
认项目有效秒 = 60
# 这些工具自己起文件夹名（一句话或仓库名加一串编号），拿来当楼层名认不出：在它们里面开的活都进同一层，用工具的名字。
# 右边是它们放活的地方，从用户文件夹写起，* 代表随便什么。Flova 是用户 2026-12-22 定的，CoWe 照同一个道理；别的工具也这样时加一行
归到一层的 = {'Flova': 'Library/Application Support/Flova/projects', 'CoWe': 'cowe_workspaces*'}


def 待一件(x):
    return {'号': x['号'], '项目': x['项目'], '窗口': x['窗口'], '标题': x['标题'], '时间': 毫秒(x['时间']),
            '卡住': bool(x.get('卡住')), '高危': bool(x.get('高危')), '版本': x.get('版本') or 1}


def 交一件(x):
    果 = x.get('结果')
    # 「做成了什么」才算结果；写的是「没做」的不进已完成
    果 = {'时间': 毫秒(果['时间']), '窗口': 果.get('窗口') or x['窗口'], '话': 果['话']} if 果 and 果.get('话') else None
    # 接着：AI 说好做完写结果、还没写的，问的那个窗口还开着吗；别的是 None。读到：这一份是什么时候从问答台读来的
    return {'号': x['号'], '项目': x['项目'], '窗口': x['窗口'], '标题': x['标题'], '时间': 毫秒(x['时间']), '状态': x['状态'],
            '摘要': x.get('摘要') or '', '只告知': bool(x.get('只告知')), '结果': 果, '接着': x.get('窗口在'), '读到': int(time.time() * 1000)}


def 哪天(写的):
    """「好了：」后面是手写的，不是个日子就当没写（快照拿它算时间）。"""
    try:
        datetime.datetime.strptime(写的 or '', '%Y-%m-%d')
    except (TypeError, ValueError):
        return ''
    return 写的


def 进度一份(果):
    单们 = 果.get('单') or {}

    def 一张(号):
        名, 态, 完 = 单们[号]
        return {'号': 号, '名': 名, '态': 态, '完': 哪天(完)}

    def 一件(x):
        return {'话': x['话'], '态': x['态'], '完': 哪天(x.get('完')), '单': 逐件(x.get('单'), 一张)}
    return {'段': [{'名': 段['名'], '说': 段.get('说') or '', '态': 段['态'], '件': 逐件(段['件'], 一件)} for 段 in 果['段']]}


def 目录们(写的):
    """登记的「目录」一栏里写的路径：（真在本机的那些，已经没了的那些）。括号里是说明；一栏写了几个的按顿号、逗号、分号、句号、空格分。
    认法照问答台，另外多认带空格的路径、分号和句号。"""
    话 = re.sub(r'[（(].*?[）)]', ' ', 写的).strip()
    if 话.startswith('/') and os.path.isdir(话):
        return [话], []
    们 = [p for p in re.split(r'[、,，;；。\s]+', 话) if p.startswith('/')]
    return [p for p in 们 if os.path.isdir(p)], [p for p in 们 if not os.path.isdir(p)]


def 读白板(夹):
    """占用白板现在的样子。排队和到点的算法同 占用.py，但这里只读：到点的不删，只是不算。"""
    队们, 现在 = {}, datetime.datetime.now()
    for f in 夹.glob('*.md'):
        资源, 分开, 名 = f.stem.partition('--')
        try:
            项 = dict(行.partition('：')[::2] for 行 in f.read_text(encoding='utf-8', errors='replace').splitlines())
            时 = lambda 键: datetime.datetime.strptime(项[键].strip(), '%Y-%m-%d %H:%M:%S')     # noqa: E731
            轮到 = 时('轮到时间') if 项.get('轮到时间', '').strip() else None
            条 = (时('登记时间'), 名, 轮到, int(项['时长分钟']), 项.get('说明', '').strip())
        except (OSError, KeyError, ValueError):
            continue
        if 分开:
            队们.setdefault(资源, []).append(条)
    出 = []
    for 资源 in sorted(队们):
        队, 前一个完 = [], None
        for 登记, 名, 轮到, 分钟, 说明 in sorted(队们[资源], key=lambda x: x[:2]):
            前一个完 = max(t for t in (登记, 轮到, 前一个完) if t) + datetime.timedelta(minutes=分钟)
            if 前一个完 > 现在:
                队.append((名, 前一个完, 说明))
        if 队:
            出.append({'资源': 资源, '谁': 队[0][0], '到': int(队[0][1].timestamp() * 1000), '说明': 队[0][2], '排队': [x[0] for x in 队[1:]]})
    return 出


class 来源:
    def __init__(self, 问答台, 资料, 登记夹=None, 占用夹=None, 状态间隔=3, 进度间隔=30, 已提交间隔=30, 额度间隔=60, 任务间隔=60, 忙闲间隔=2, 归到一层=None, 家=None,
                 平时等=5, 忙时等=30, 最久=60):
        self.问答台 = 问答台.rstrip('/')
        self.归到一层, self.家 = 归到一层的 if 归到一层 is None else 归到一层, (Path(家) if 家 else Path.home()).resolve()
        self.登记夹 = Path(登记夹) if 登记夹 else Path.home() / 'AI在岗登记'
        self.占用夹 = Path(占用夹) if 占用夹 else self.登记夹 / '占用'
        self.资料, self.楼层, self.分类 = Path(资料), 楼层表(Path(资料) / '楼层表.json'), 分类表(Path(资料) / '工作分类.json')
        self.状态间隔, self.进度间隔, self.已提交间隔 = 状态间隔, 进度间隔, 已提交间隔
        self.平时等, self.忙时等, self.最久 = 平时等, 忙时等, 最久
        self.额度, self.任务 = 额度源(self.问答台, 额度间隔), 任务源(self.家 / 'Library/LaunchAgents', 任务间隔)
        self.忙闲, self.谁是谁 = 忙闲(忙闲间隔), {}                 # 谁是谁：画面上的名字 → Claude Code 报的窗口名
        self.起时, self.没进画面 = 起时表(Path(资料) / '毛病从什么时候起.json'), []
        self.名字, self.跑过 = 名字表(Path(资料) / '定时任务名字.json'), 跑过表(Path(资料) / '定时任务每天成没成.json')
        self.停下, self.要已提交, self.锁 = threading.Event(), threading.Event(), threading.Lock()
        self.连上, self.提醒, self.已提交印 = None, '卡住', None
        self.慢着, self.读到于 = False, 0.0                   # 它这会儿答得慢；上次读成是什么时候
        self.件, self.要全部, self.全取于 = {}, True, 0.0      # 已提交的事按事号存着；下一次要不要全取
        self.总数, self.还在做 = None, None                    # 问答台说的：已提交一共几件、各项目几件还没写结果
        self.待处理, self.已提交, self.隐藏, self.开进度, self.进度 = [], [], [], [], {}
        self.进度试过, self.取着, self.认过, self.认不出 = {}, set(), {}, {}
        self.放项目的, self.主名 = set(), {}                   # 认出来的仓库都放在哪些文件夹里（它们的工作区多半也在那儿）；问答台给的名字算哪个项目

    # ---------- 问答台 ----------

    def 开跑(self):
        self.任务.看()
        先看 = threading.Thread(target=self.忙闲.看, daemon=True)
        先看.start()
        self._看状态(超时=3)                  # 第一份快照要是全的；进度另说，问答台第一次要算几秒
        先看.join(3)
        if self.连上:
            self._看已提交(超时=5)
        self.要已提交.clear()
        for 干 in (self._一直看状态, self._一直看已提交, self._派进度):
            threading.Thread(target=干, daemon=True).start()
        for 源 in (self.额度, self.任务, self.忙闲):
            threading.Thread(target=源.一直看, args=(self.停下,), daemon=True).start()

    def 停(self):
        self.停下.set()
        self.要已提交.set()

    def _一直看状态(self):
        while not self.停下.wait(self.状态间隔):
            self._看状态()

    def _看状态(self, 超时=None):
        开始 = time.monotonic()
        try:
            态 = 取(f'{self.问答台}/api/state', 超时 or (self.忙时等 if self.慢着 else self.平时等))
            待处理 = 逐件(态['待处理'], 待一件)
            隐藏 = [x for x in 态.get('隐藏') or [] if isinstance(x, str)]
            开进度 = [x for x in 态.get('进度') or [] if isinstance(x, str)]
            提醒 = (态.get('设置') or {}).get('提醒') or '卡住'
            还在做 = 态.get('还在做数')
            总数 = sum(态['已提交数'].values()) if isinstance(态.get('已提交数'), dict) else None
            # 只拿看板用得上的几样比：别的（AI 还在不在等）一直在变
            印 = json.dumps([逐件(态.get('已提交'), lambda x: [x['号'], x.get('状态'), x.get('结果')]), 态.get('已提交数'), 还在做], sort_keys=True)
        except Exception as e:                # noqa: BLE001  连不上、卡死了、回的不是那个样子，都算连不上
            早就慢, self.慢着 = self.慢着, 超时了(e) and 有回音(f'{self.问答台}/__ask_desk__', min(3, self.平时等))
            if self.慢着 and self.连上 and time.monotonic() - self.读到于 < self.最久:
                if not 早就慢:
                    记('问答台答得慢，人还在：手上的先用着，下次多等一会儿')
                return
            if self.连上 is not False:
                记(f'连不上问答台 {self.问答台}：{e}')
            self.连上 = False
            return
        self.读到于 = time.monotonic()
        早就慢, self.慢着 = self.慢着, self.读到于 - 开始 > self.平时等
        if 早就慢 and not self.慢着:
            记('问答台又答得快了')
        if self.连上 is False:
            记('问答台连上了')
            self.要全部, self.已提交印 = True, None            # 断着的时候改过什么不知道
        if 还在做 != self.还在做:                              # 有事刚写回结果，它可能很早就答过、不在最近那些里
            self.要全部, self.还在做 = True, 还在做
        self.总数 = 总数
        self.待处理, self.隐藏, self.开进度, self.提醒, self.连上 = 待处理, 隐藏, 开进度, 提醒, True
        if 印 != self.已提交印:
            self.已提交印 = 印
            self.要已提交.set()

    def _一直看已提交(self):
        while not self.停下.is_set():
            self.要已提交.wait(self.已提交间隔)
            self.要已提交.clear()
            if self.连上 and not self.停下.is_set():
                self._看已提交()

    def _看已提交(self, 超时=10):
        全, self.要全部 = self.要全部 or time.monotonic() - self.全取于 >= 全取兜底秒, False
        try:
            if not 全:
                件 = {**self.件, **self._取已提交(最近件数, 超时)}
                全 = self.总数 is not None and len(件) != self.总数     # 有撤走、删掉的，或一下多出一大批
            if 全:
                件 = self._取已提交(None, 超时)
                self.全取于 = time.monotonic()
        except Exception as e:                # noqa: BLE001  留着上一份
            self.要全部 = self.要全部 or 全
            记(f'已提交列表没读到：{e}')
            return
        self.件, self.已提交 = 件, [x for x in 件.values() if x]

    def _取已提交(self, 几件, 超时):
        """问答台最近的几件（None 是全部）：{事号: 看板要的样子}，写坏的那件记成 None，件数才对得上。"""
        出, 从 = {}, 0
        while True:
            果 = 取(f'{self.问答台}/api/done?{urlencode({"从": 从, "条数": 几件 or 一页件数})}', 超时)
            for x in 果['件']:
                if isinstance(x, dict) and x.get('号'):
                    出[x['号']] = next(iter(逐件([x], 交一件)), None)
            从 += len(果['件'])
            if 几件 or not 果['件'] or 从 >= 果.get('共', 0):
                return 出

    def _派进度(self):
        while not self.停下.is_set():
            现, 名们 = time.monotonic(), self.开进度
            with self.锁:
                self.进度 = {名: 份 for 名, 份 in self.进度.items() if 名 in 名们}
            for 名 in 名们 if self.连上 else []:
                if 名 not in self.取着 and 现 - self.进度试过.get(名, float('-inf')) >= self.进度间隔:
                    self.取着.add(名)
                    self.进度试过[名] = 现
                    threading.Thread(target=self._看进度, args=(名,), daemon=True).start()
            self.停下.wait(min(self.状态间隔, 0.5))

    def _看进度(self, 名):
        try:
            果 = 取(f'{self.问答台}/api/progress?{urlencode({"项目": 名}, quote_via=quote)}', 60)
            份 = 果 and 进度一份(果)
            with self.锁:
                self.进度 = {**self.进度, 名: 份} if 份 else {k: v for k, v in self.进度.items() if k != 名}
        except Exception as e:                # noqa: BLE001  留着上一份
            记(f'「{名}」的进度没读到：{e}')
        finally:
            self.取着.discard(名)

    # ---------- 本机的登记和白板 ----------

    def _认项目(self, 目录):
        """项目名＝目录所在 git 仓库主文件夹的名字，工作区、专门放工作区的文件夹都算回主仓库；不在仓库里就用目录名。
        自己起文件夹名的工具（归到一层的）例外，用工具的名字。目录已经没了的（工作区合并后删了，窗口还开着）认它原来是谁的，认不出回 None。
        没来得及认出来（电脑太忙、系统还在问许不许看）就用上回认出的，从没认出过的回 None：拿文件夹名顶上会认错，还白占一层楼。"""
        工具 = self._在哪个工具里(目录)
        if 工具:
            return 工具
        路 = Path(目录).resolve()
        在 = 路.is_dir()
        现, 记过 = time.monotonic(), self.认过.get((目录, 在))
        if 记过 and 现 - 记过[1] < 认项目有效秒:
            return 记过[0]
        try:
            if 在:
                名 = self._哪个仓库(路) or 像谁的(路.name, 路.parent) or 路.name or '其他'
            else:
                名 = self.认过.get((目录, True), (None,))[0] or self._删了的是谁的(路)
        except subprocess.TimeoutExpired:
            if 记过:
                self.认过[目录, 在] = (记过[0], 现)
            return 记过 and 记过[0]
        self.认过[目录, 在] = (名, 现)
        return 名

    def _哪个仓库(self, 夹):
        """夹在哪个仓库里、或者专门放着哪个仓库的工作区；都不是就是 None。"""
        try:
            果 = subprocess.run(['git', '-C', str(夹), 'rev-parse', '--path-format=absolute', '--git-common-dir'], capture_output=True, text=True, timeout=5)
        except OSError:
            果 = None                         # 这台电脑没装 git
        if 果 and 果.returncode == 0 and 果.stdout.strip():
            公共 = Path(果.stdout.strip())
            self.放项目的.add((公共.parent if 公共.name == '.git' else 公共).parent)
            return 仓库名(公共)
        # 用户文件夹（和它上面）不往里看：桌面、下载、照片这些，看一眼系统就要弹窗问用户
        return None if self.家.is_relative_to(夹) else 放的是谁的(夹)

    def _删了的是谁的(self, 路):
        """往上找到还在的那层：它在仓库里、或专门放工作区，就是那个项目；不然看它旁边哪个仓库的名字是它的开头。"""
        while not 路.parent.is_dir():
            路 = 路.parent
        return self._哪个仓库(路.parent) or 像谁的(路.name, 路.parent, 随便什么尾巴=True)

    def _在哪个工具里(self, 目录, 里面=False):
        """里面：正好就是它放活的那个大文件夹的不算，那里头是所有的活。"""
        路 = Path(目录).resolve()
        for 工具, 根 in self.归到一层.items():
            if any(路.is_relative_to(夹) and not (里面 and 路 == 夹.resolve()) for 夹 in self.家.glob(根)):
                return 工具
        return None

    def _归名(self, 们, 登记):
        """问答台的事只有项目名（就是文件夹名）没有目录：问的窗口在岗就跟着窗口走，不在岗了看名字是不是那些工具起的文件夹、是不是工作区的。
        不归的话，同一个人会站在两层，同一个项目会占两层。"""
        窗口 = {人['名']: 人['项目'] for 人 in 登记 if 人['项目'] in self.归到一层}
        夹名 = {夹.name: 工具 for 工具, 根 in self.归到一层.items() for 夹 in self.家.glob(f'{根}/*')}
        主 = {名: self._主项目(名) for 名 in {x['项目'] for x in 们}}
        return [{**x, '项目': 窗口.get(x['窗口']) or 夹名.get(x['项目']) or 主[x['项目']]} for x in 们]

    def _主项目(self, 名):
        """放项目的地方有这个名字的文件夹，就照文件夹认；没有（删了）再看像不像哪个仓库的工作区。"""
        键, 现 = (名, len(self.放项目的)), time.monotonic()       # 又认出一处放项目的地方，就重新认
        记过 = self.主名.get(键)
        if not 记过 or 现 - 记过[1] >= 认项目有效秒:
            们 = (self._认项目(str(夹 / 名)) if (夹 / 名).is_dir() else 像谁的(名, 夹) for 夹 in sorted(self.放项目的))
            记过 = self.主名[键] = next(filter(None, 们), 名), 现
        return 记过[0]

    def 等许可(self):
        """应用第一次看「文稿」这类地方，系统会先问用户许不许，没点之前读不动。每个窗口的项目夹先看一眼，看完许可就问完了；
        不许看的照样往下走，只是认不出它属于哪个仓库。"""
        for 目录 in dict.fromkeys(目录[0] for *_, 目录, _ in self._读登记() if 目录):
            try:
                os.listdir(目录)
            except PermissionError:
                记(f'系统不让看 {目录}，它的楼层名只能用文件夹名。要改：系统设置 → 隐私与安全性 → 文件与文件夹 → hioffice')
            except OSError:
                continue

    def _读登记(self):
        """在岗的每份登记：(文件, 改过的时间, 写的各项, 写的目录里真在本机的那些, 已经没了的那些)。"""
        for f in self.登记夹.glob('*.md'):
            try:
                改 = f.stat().st_mtime
                if f.stem in ('说明', 会话名) or time.time() - 改 > 登记有效秒:      # 总控不算哪一组的人，它有自己的地方（话筒）
                    continue
                项 = dict(re.findall(r'^(名字|目录|在做)[:：][ \t]*(.+)$', f.read_text(encoding='utf-8', errors='ignore'), re.M))
            except OSError:
                continue                      # 刚被删掉
            yield f, 改, 项, *目录们(项.get('目录', ''))

    def _登记(self):
        人们, 没进 = {}, []
        for f, 改, 项, 目录, 没了的 in self._读登记():
            项目 = self._认项目(目录[0]) if 目录 else next(filter(None, map(self._认项目, 没了的)), None)
            if not 目录 and not 项目 and 项.get('目录'):                         # 不说的话，画面上少一个人没人知道为什么
                没进.append(f.stem)
                if self.认不出.get(f.name) != 改:
                    self.认不出[f.name] = 改
                    记(f'登记 {f.name} 写的目录一个都认不出，这个窗口不进画面：{项["目录"]}')
            if not 项目 or not 项.get('在做'):
                continue
            名字 = 项.get('名字', '')
            名 = re.sub(r'[（(].*', '', 名字).strip() or f.stem
            括 = re.search(r'[（(]([^（）()]*)', 名字)
            括里, 在做 = [x.strip() for x in re.split(r'[，,、]', 括[1])] if 括 else [''], 项['在做'].strip()
            人 = {'名': 名, '登记': f.stem, '项目': 项目, '夹': 目录[0] if 目录 else '', '工具': 括里[0], '在做': 在做,
                 '主控': '主控' in 括里 or 在做.startswith('主控'), '改时': int(改 * 1000)}      # 「主控」有人写在名字后面的括号里，有人写在「在做」开头
            键 = (人['项目'], 名)
            if 键 not in 人们 or 人们[键]['改时'] < 人['改时']:
                人们[键] = 人
        self.没进画面 = sorted(没进)
        return list(人们.values())

    def _对上(self, 登记, 窗口们):
        """画面上的人 → 他那个窗口自己报的名字。登记的文件名是钩子照窗口名起的，里面写的名字可能被改过，两样都认；没登记、有事问用户的，写的就是窗口名。
        归到一层的那些工具，登记写的是任务名，和窗口名对不上；好在一件活一个文件夹，照文件夹认：离得最近的那个，一样近的认后开的。
        两份登记写着同一个名字、却是两个窗口（各在各的项目里），分不清是谁，都当看不出来，不张冠李戴。"""
        def 照文件夹(p):
            路 = Path(p['夹']).resolve()
            们 = [(len(样['夹']), i, 名) for i, (名, 样) in enumerate(窗口们.items()) if 样['夹'] and 路.is_relative_to(样['夹']) and self._在哪个工具里(样['夹'], 里面=True)]
            return max(们)[2] if 们 else None
        出, 撞了 = {x['窗口']: x['窗口'] for x in self.待处理 if x['窗口'] in 窗口们}, set()
        for p in 登记:
            名 = next((名 for 名 in (p['登记'], p['名']) if 名 in 窗口们), None) or (照文件夹(p) if p['夹'] and p['项目'] in self.归到一层 else None)
            if 名 and 出.setdefault(p['名'], 名) != 名:
                撞了.add(p['名'])
        return {人: 名 for 人, 名 in 出.items() if 人 not in 撞了}

    # ---------- 给服务 ----------

    def 料(self):
        with self.锁:
            进度 = dict(self.进度)
        登记, 这会儿 = self._登记(), self.忙闲.这会儿(int(time.time() * 1000))
        self.谁是谁 = self._对上(登记, 这会儿)
        self.忙闲.画面上有(self.谁是谁.values())
        return {'连上': bool(self.连上), '隐藏': self.隐藏, '提醒': self.提醒, '进度': 进度, '忙闲': {p: 这会儿[名] for p, 名 in self.谁是谁.items()},
                '待处理': self._归名(self.待处理, 登记), '已提交': self._归名(self.已提交, 登记), '已提交读过': self.全取于 > 0,
                '登记': 登记, '白板': 读白板(self.占用夹), '楼层表': self.楼层.读(), '分类们': self.分类.读(), '额度': self.额度.们,
                '定时任务': 自家的活.对上(取名(self.任务.们, self.名字.读()), self.资料), '跑过': self.跑过.表,
                '没进画面': self.没进画面, '起时': self.起时.表}

    def 切过去(self, 名):
        """画面上点了谁，让 Rex 翻到他那一格。"""
        return self.忙闲.切过去(self.谁是谁.get(名))

    def 存回去(self, 快照):
        """要留到下次的：新项目排好的楼层、每样毛病从什么时候起、定时任务每天成没成；新冒出来的定时任务在名字表里占个空位（总控定的那几条账里有名字，不占）。"""
        self.楼层.存({名: {k: v for k, v in 项.items() if k != '能收'} for 名, 项 in 快照['楼层表'].items()})      # 能收是这会儿的事，不记
        self.起时.存(快照['出问题']['起时'])
        if 快照['定时']:
            self.跑过.存(快照['定时']['跑过'])
        self.名字.补上([x['号'] for x in self.任务.们 or [] if not x['号'].startswith(自家的活.牌头)])
