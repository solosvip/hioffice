"""到点自己开工的活：加、改、看、试、停，隔一阵对一次表。总控只有 ./定时 这一条命令（定时.py），命令找看板服务（派人入口.py），服务找这里。
到点真正开工的是 到点.py，由系统叫，看板没开着也照样跑。

加、改、试、停都要用户的原话（依据.py）：定下来的活没人看着、每回都花额度，不能是总控自己想出来的。
"""
import datetime
import re
import shutil
import threading
import time
import traceback
import uuid
from pathlib import Path

import 几点开工
import 依据
import 定时账
import 活单
import 装定时
from 北京时间 import 北京
from 总控送话 import 此刻
from 总控连线 import 不成
from 日志 import 记
from 钟点 import 周几

名样 = re.compile(r'\w[\w·-]{0,19}')           # 文件夹也叫它，所以不收空格和斜杠
已经有的 = {'刚说的够': 3}                    # 改几点、试、停的是哪一件，名字里写着：「改成九点吧」「停了吧」这样的短话，是他刚说的就算
去问 = '拿不出用户说过的话，就在这里问他一句，他答应了再来'


def 几时(毫秒):
    t = datetime.datetime.fromtimestamp(毫秒 / 1000, 北京)
    return f'{t.month} 月 {t.day} 日（周{周几[t.weekday()]}）{t.hour}:{t.minute:02d}'


class 定时的活:
    每隔 = 3600                                 # 秒。照电脑上的钟算，睡醒了、换了时区很快就会对上
    等一等 = 5 * 60_000                         # 过了点这么久还没动静才算错过：系统自己可能正要叫它

    def __init__(self, 资料, 取记录, 夹=None):
        self.资料, self.取记录 = Path(资料).resolve(), 取记录
        self.账, self.系统, self.停了 = 定时账.定时账(self.资料), 装定时.系统定时(self.资料, 夹), threading.Event()

    # ── 对表 ──

    def 开跑(self):
        threading.Thread(target=self._一直对, daemon=True).start()

    def _一直对(self):
        上 = 0
        while not self.停了.is_set():
            if abs(time.time() - 上) >= self.每隔:
                上 = time.time()
                try:
                    self.对表()
                except 不成 as e:
                    记(f'到点的活没对上表：{e.话}')
                except Exception:                             # noqa: BLE001  这一回没对成，下一个钟头再来
                    记(traceback.format_exc())
            self.停了.wait(min(60, self.每隔))

    def 对表(self):
        with self.账.拿着() as 表:
            活们 = 定时账.在用的(表)
            if 活们:
                装定时.写小脚本(self.资料)
            for 话 in self.系统.对表(活们, 此刻()):
                记(f'到点的活对表：{话}')
            名单 = self.系统.名单() if any(x['在做'] or x in 活们 for x in 表['活们']) else {}
            for 活 in 表['活们']:
                if 活['在做'] and not 名单.get(活['号']):         # 拿着账的锁问的：真在做的，这会儿一定还在跑
                    定时账.断了(活, 此刻())
                    记(f'到点的活对表：「{活["名"]}」做到一半断了，记成没成')
            for 活 in 活们:
                try:
                    self._补上(活, 名单)
                except 不成 as e:                                 # 一件不成，不耽误别的
                    记(f'到点的活对表：「{活["名"]}」错过的那一回没补上：{e.话}')

    def _补上(self, 活, 名单):
        """电脑睡着错过的，醒来系统自己补；关着机错过的它不补，在这里补。只补最近一个点。"""
        现 = 此刻()
        # 头一回见到这个钟点（也可能是用户自己在账上改的），或者用户在系统设置里把它关着：到现在为止的点都不是它错过的
        if 活.get('按') != 活['每'] or 活['号'] not in 名单:
            活.update(按=活['每'], 改于=现)
        点 = 几点开工.上一回(几点开工.认(活['每']), 现)
        if 点 > (活.get('改于') or 现) and 现 - 点 > self.等一等 and 名单.get(活['号']) is False and not 活['在做'] and all(x['点'] < 点 for x in 活['回们']):
            self.系统.现在跑(活['号'])
            记(f'到点的活对表：「{活["名"]}」{几时(点)} 那一回错过了，现在补上')

    # ── 总控的五条 ──

    def _据(self, 料, **选):
        return 依据.核对(料.get('依据'), self.取记录(), 去问=去问, **选)

    @staticmethod
    def _找(表, 料):
        名 = str(料.get('名') or '')
        活 = next((x for x in 定时账.在用的(表) if 名 in (x['名'], x['号'])), None)
        if not 活:
            有 = '、'.join(x['名'] for x in 定时账.在用的(表))
            raise 不成(f'没有在用的「{名}」。' + (f'现在有：{有}' if 有 else '现在一件都没有'), 404)
        return 活

    def _下一回(self, 活):
        return 几时(几点开工.下一回(几点开工.认(活['每']), 此刻()))

    def 加(self, 料):
        名, 每, 字 = str(料.get('名') or '').strip(), str(料.get('每') or '').strip(), 料.get('活单')
        if not 名样.fullmatch(名):
            raise 不成('名字用二十个以内的字，不带空格和斜杠，比如「写日报」', 400)
        几点开工.认(每)
        单 = self._认活单(字)
        据 = self._据(料)
        with self.账.拿着() as 表:
            if any(x['名'] == 名 for x in 定时账.在用的(表)):
                raise 不成(f'已经有一件叫「{名}」的了。改它用 ./定时 改 {名}；要另加一件就换个名字', 409)
            活 = {'号': uuid.uuid4().hex[:8], '名': 名, '每': 每, '依据': 据, '改据': None, '加于': 此刻(), '停于': 0,
                 '按': 每, '改于': 此刻(), '试于': 0, '在做': None, '留着': None, '回们': []}
            self._写活单(活, 字)
            装定时.写小脚本(self.资料)
            self.系统.装(活, 此刻())
            表['活们'].append(活)
        return {'话': f'定好了：「{名}」{每}（北京时间），头一回是 {self._下一回(活)}。凭的是用户这句：「{据["话"]}」\n'
                      f'能动的地方：{self._能动哪(单)}。活单在 {定时账.活单(self.资料, 活)} ，用户能直接改，下一回照新的做。\n'
                      '跟用户说一声：系统可能会弹一条「后台项目已添加」，那就是它；成没成在画面右边「定时」的「任务」那一格看。想先看看效果，他说一句就能马上试一回。'}

    def 改(self, 料):
        每, 字 = str(料.get('每') or '').strip(), 料.get('活单')
        if not 每 and not 字:
            raise 不成('没说改什么：改几点写 --每，改做什么写 --活单', 400)
        if 每:
            几点开工.认(每)
        if 字:
            self._认活单(字)
        据, 行 = self._据(料, **({} if 字 else 已经有的)), []             # 换活单等于重新定它能动哪几处，照新装一件的核：随口一句「挺好的」不算
        with self.账.拿着() as 表:
            活 = self._找(表, 料)
            if 每:
                马上 = self.系统.装({**活, '每': 每}, 此刻())           # 没装成就抛出去，账上还是原来的钟点
                活.update(每=每, 按=每, 改于=此刻())
                行.append(f'改成 {每}（北京时间），下一回是 {self._下一回(活)}。' + ('' if 马上 else '它正在做这一回，做完一小时内换成新的钟点。'))
            if 字:
                self._写活单(活, 字)
                行.append('活单换成新的了，下一回照新的做。')
            活['改据'] = 据                                     # 当初那句留着：点开还要看得到原来要它做什么
        return {'话': f'「{活["名"]}」' + ''.join(行)}

    def 试(self, 料):
        self._据(料, **已经有的)
        with self.账.拿着() as 表:
            活, 名单 = self._找(表, 料), self.系统.名单()
            if 活['号'] not in 名单:
                raise 不成(f'「{活["名"]}」在系统里关着，跑不了。请用户在「系统设置 → 通用 → 登录项与扩展」里把 hioffice 打开', 409)
            if 名单[活['号']]:
                raise 不成(f'「{活["名"]}」正在做，等它做完', 409)
            活['试于'] = 此刻()
            self.账.存(表)                                     # 先记上再叫：它一起来就看账
            try:
                self.系统.现在跑(活['号'])
            except 不成:
                活['试于'] = 0
                raise
        return {'话': f'「{活["名"]}」现在就跑一回，在 Rex 侧栏的「hioffice-总控派的人」里看得到它。做完窗口自己关，结果在 {定时账.结果夹(self.资料, 活)} 。'}

    def 停(self, 料):
        self._据(料, **已经有的)
        with self.账.拿着() as 表:
            活 = self._找(表, 料)
            活['停于'] = 此刻()                                  # 账上停了就不会再开工，系统那边拿不掉也不要紧，对表时再拿
            try:
                拿掉了 = self.系统.拿掉(活['号'])
            except 不成:
                拿掉了 = True
        尾 = '' if 拿掉了 else '它正在做的这一回会做完，之后不再跑。'
        return {'话': f'「{活["名"]}」停了，以后到点不跑。{尾}活单和以前的结果还在 {定时账.夹(self.资料, 活)} 。'}

    def 看(self):
        在, 名单 = 定时账.在用的(self.账.读()), {}
        if not 在:
            return {'话': '现在一件定时任务都没有。'}
        try:
            名单 = self.系统.名单()
        except 不成:
            名单 = {x['号']: bool(x['在做']) for x in 在}           # 问不出来，不说成关着
        return {'话': '\n'.join(self._说一件(x, 名单.get(x['号'])) for x in 在)}

    def _说一件(self, 活, 在跑):
        """在跑：系统说的，空的是系统里没有它。账上的「在做」电脑一断电就说不准了。"""
        上 = 活['回们'][-1] if 活['回们'] else None
        行 = [f'- 「{活["名"]}」{活["每"]}，' + (f'下一回 {self._下一回(活)}' if 在跑 is not None else '在系统里关着，到点不会跑（「系统设置 → 通用 → 登录项与扩展」里打开 hioffice）')]
        if 在跑 and 活['在做']:
            行.append(f'  正在做，{几时(活["在做"]["始"])} 开始的')
        行.append(f'  上一回 {几时(上["始"])}，{"做成了" if 上["成"] else "没成"}：{上["话"]}' if 上 else '  还没跑过')
        return '\n'.join([*行, f'  活单 {定时账.活单(self.资料, 活)}'])

    # ── 活单 ──

    def _认活单(self, 字):
        if not isinstance(字, str) or not 字.strip():
            raise 不成('没看到活单。先把活单写成一个文件，--活单 后面写它的路径；怎么写看 ./定时 说明', 400)
        return 活单.认(字, self.资料)

    def _写活单(self, 活, 字):
        """用户可能自己改过原来那份，换掉之前留一份在旁边。"""
        路 = 定时账.活单(self.资料, 活)
        定时账.结果夹(self.资料, 活).mkdir(parents=True, exist_ok=True)
        if 路.is_file() and 路.read_text(encoding='utf-8', errors='replace') != 字:
            shutil.copyfile(路, 路.with_name('活单（换掉的上一份）.md'))
        路.write_text(字, encoding='utf-8')

    @staticmethod
    def _能动哪(单):
        if not 单['能写']:
            return '只写它自己的结果，别处都不动'
        扣 = [x for x in 单['扣掉'] if not any(段.startswith('.') for 路 in 单['能写'] if Path(路) in Path(x).parents for 段 in Path(x).relative_to(路).parts)]
        return '、'.join([*单['能写'], '它自己的结果']) + (f'；里面这几处除外，那是 AI 开工或者系统定时会自动跑的脚本：{"、".join(扣)}' if 扣 else '')
