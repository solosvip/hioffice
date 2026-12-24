"""设置页的后台：楼层和分类怎么改、怎么撤、回哪句话、谁能冒充。走网页用的那条地址，起真的服务进程；两张表放临时夹。"""
import http.client
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

这里 = Path(__file__).resolve().parent
sys.path[:0] = [str(这里), str(这里.parent)]
import 服务  # noqa: E402
import 来源  # noqa: E402
import 楼和分类  # noqa: E402
from test_服务 import 起服务, 首页, 样例, 服务脚本, 读一行  # noqa: E402
from test_来源 import 假问答台  # noqa: E402

原楼 = {'读书笔记': 2, '相册': 3, '天气调研': 4, '记账本': 5, '音乐盒': 6, '小工具': 7, '旧东西': 9}
原类 = {'读书笔记': '知识库', '相册': '项目开发', '天气调研': '探索研究', '记账本': '项目开发', '音乐盒': '项目开发', '小工具': '没分类', '旧东西': '没分类'}


def 样():
    """样例快照，另加一个没人在岗、也没事等用户的老项目。"""
    数 = json.loads(样例.read_text(encoding='utf-8'))
    数['楼层表']['旧东西'] = {'楼': 9, '分类': '没分类', '能收': True}
    return 数


def 口令(服):
    return re.search(r'window\.__总控口令="([\w-]{30,})"', 服.取(首页)[2].decode())[1]


def 提交(端口, 料, 头):
    连 = http.client.HTTPConnection('127.0.0.1', 端口, timeout=60)
    try:
        连.request('POST', '/api/floors', body=json.dumps(料).encode(), headers=头)
        回 = 连.getresponse()
        return 回.status, json.loads(回.read())
    finally:
        连.close()


class 台(unittest.TestCase):
    参数 = ()

    def setUp(self):
        self.家 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.家, True)
        文件 = self.家 / '快照.json'
        文件.write_text(json.dumps(样(), ensure_ascii=False), encoding='utf-8')
        self.楼文件, self.类文件 = self.家 / '资料/楼层表.json', self.家 / '资料/工作分类.json'
        self.服务 = 起服务(self, '--样例', str(文件), *self.参数, 家=self.家)
        端口 = self.服务.端口
        self.头 = {'Host': f'127.0.0.1:{端口}', 'Origin': f'http://127.0.0.1:{端口}', 'Content-Type': 'application/json',
                  'X-Hioffice-Key': 口令(self.服务)}

    def 改(self, **料):
        return 提交(self.服务.端口, 料, self.头)

    def 成(self, **料):
        码, 回 = self.改(**料)
        self.assertEqual((码, 回.get('好')), (200, True), f'{料} → {回}')
        return 回

    def 不成(self, 话, **料):
        self.assertEqual(self.改(**料), (400, {'错': 话}), 料)

    def 表(self):
        return json.loads(self.楼文件.read_text(encoding='utf-8'))

    def 楼(self):
        return {名: 项['楼'] for 名, 项 in self.表().items()}

    def 归(self):
        return {名: 项['分类'] for 名, 项 in self.表().items()}

    def 类(self):
        return json.loads(self.类文件.read_text(encoding='utf-8'))

    def 画面(self):
        果 = self.服务.快照()
        return [(g['名'], g['楼'], g['分类']) for g in 果['组']], 果['分类们']


class 换楼层和归类(台):
    def test_换到空楼_别人不动_画面当场就变_两张表这时才写下(self):
        self.assertEqual((self.楼文件.exists(), self.类文件.exists()), (False, False))
        回 = self.成(做='换楼', 项目='相册', 楼=12)
        self.assertEqual((回['话'], bool(回['撤'])), ('相册搬到 12 楼了', True))
        self.assertEqual(self.楼(), {**原楼, '相册': 12})
        self.assertNotIn('能收', self.表()['旧东西'])
        self.assertEqual(self.类(), ['知识库', '项目开发', '探索研究'])
        组们, _ = self.画面()
        self.assertEqual([(名, 楼) for 名, 楼, _ in 组们][:2], [('相册', 12), ('小工具', 7)])

    def test_挪到有人住的楼层_两家对调_整张表别的一层不动(self):
        self.assertEqual(self.成(做='换楼', 项目='相册', 楼=5)['话'], '相册搬到 5 楼，和记账本对调了')
        self.assertEqual(self.楼(), {**原楼, '相册': 5, '记账本': 3})
        self.assertEqual(self.归(), 原类)

    def test_换楼不成的各说什么_本来就在那层的不算改(self):
        for 楼 in (1, 100, '5', True, None):
            self.不成('楼层只有 2 楼到 99 楼', 做='换楼', 项目='相册', 楼=楼)
        self.不成('没有这个项目了，刷新看看', 做='换楼', 项目='不存在', 楼=5)
        self.assertEqual(self.成(做='换楼', 项目='相册', 楼=3), {'好': True, '话': '相册本来就在 3 楼', '撤': ''})
        self.assertFalse(self.楼文件.exists())

    def test_归类_拿出来_不成的各说什么(self):
        self.assertEqual(self.成(做='归类', 项目='相册', 分类='探索研究')['话'], '相册归到「探索研究」了')
        self.assertEqual(self.归(), {**原类, '相册': '探索研究'})
        self.assertIn(('相册', 3, '探索研究'), self.画面()[0])
        self.assertEqual(self.成(做='归类', 项目='相册', 分类='没分类')['话'], '相册拿出来了，先不分类')
        self.assertEqual(self.成(做='归类', 项目='相册', 分类='没分类')['话'], '相册本来就没分类')
        self.不成('没有「客户」这一类了，刷新看看', 做='归类', 项目='相册', 分类='客户')
        self.不成('没有这个项目了，刷新看看', 做='归类', 项目='不存在', 分类='项目开发')


class 分类的增改删和收掉(台):
    def test_加类和改类名_里面的项目跟着改(self):
        self.assertEqual(self.成(做='加类', 名=' 接的活 ')['话'], '加了一类「接的活」')
        self.assertEqual(self.类(), ['知识库', '项目开发', '探索研究', '接的活'])
        for 话, 名 in (('起个名字', '  '), ('名字最多 4 个字', '五个字的类'), ('「没分类」留着给还没归类的，换一个名字', '没分类'), ('已经有「接的活」了', '接的活')):
            self.不成(话, 做='加类', 名=名)
        self.assertEqual(self.成(做='改类名', 旧='项目开发', 新='做项目')['话'], '「项目开发」改叫「做项目」了')
        self.assertEqual((self.类(), self.归()['相册'], self.归()['音乐盒']), (['知识库', '做项目', '探索研究', '接的活'], '做项目', '做项目'))
        self.不成('「没分类」不能改名', 做='改类名', 旧='没分类', 新='杂')
        self.不成('没有「项目开发」这一类了，刷新看看', 做='改类名', 旧='项目开发', 新='杂')
        self.不成('已经有「探索研究」了', 做='改类名', 旧='做项目', 新='探索研究')
        self.assertEqual(self.成(做='改类名', 旧='做项目', 新='做项目'), {'好': True, '话': '名字没变', '撤': ''})

    def test_挪类_画面上的先后跟着变(self):
        self.assertEqual(self.成(做='挪类', 名='探索研究', 到=0)['话'], '「探索研究」排到第 1 个了')
        self.assertEqual((self.类(), self.画面()[1]), (['探索研究', '知识库', '项目开发'], ['探索研究', '知识库', '项目开发']))
        self.assertEqual(self.成(做='挪类', 名='探索研究', 到=99)['话'], '「探索研究」排到第 3 个了')
        self.assertEqual(self.成(做='挪类', 名='探索研究', 到=2), {'好': True, '话': '「探索研究」本来就排在第 3 个', '撤': ''})
        self.不成('「没分类」总排在最后，挪不了', 做='挪类', 名='没分类', 到=0)
        self.不成('没有「客户」这一类了，刷新看看', 做='挪类', 名='客户', 到=0)
        self.不成('认不出要排到第几个，刷新看看', 做='挪类', 名='知识库', 到='1')

    def test_删类_里面的项目回到没分类(self):
        self.assertEqual(self.成(做='删类', 名='项目开发')['话'], '「项目开发」删掉了，里面 3 个项目先不分类')
        self.assertEqual(self.归(), {**原类, '相册': '没分类', '记账本': '没分类', '音乐盒': '没分类'})
        self.assertEqual(self.类(), ['知识库', '探索研究'])
        self.成(做='加类', 名='空的')
        self.assertEqual(self.成(做='删类', 名='空的')['话'], '「空的」删掉了')
        self.不成('「没分类」删不掉', 做='删类', 名='没分类')
        self.不成('没有「空的」这一类了，刷新看看', 做='删类', 名='空的')
        self.不成('认不出要做什么，刷新看看', 做='炸楼')

    def test_收掉只收没人也没事的_楼层腾出来(self):
        self.不成('相册还有人在，收不掉', 做='收掉', 项目='相册')
        self.assertEqual(self.成(做='收掉', 项目='旧东西')['话'], '旧东西收掉了，9 楼空出来了')
        self.assertNotIn('旧东西', self.表())
        self.assertNotIn('旧东西', self.服务.快照()['楼层表'])
        self.不成('没有这个项目了，刷新看看', 做='收掉', 项目='旧东西')


class 几样算一步(台):
    """在会场里把人放到台子上：新开一类、顺手把他放进去，用户只做了一下，撤销也得一下全退回去。"""
    def 几样(self, *件们):
        return self.成(做='几样', 几样=list(件们))

    def test_新开一类顺手放进去_一句话说完_撤一下两样都退(self):
        前 = (self.画面(), 原楼, 原类)
        回 = self.几样({'做': '加类', '名': '客户'}, {'做': '归类', '项目': '相册', '分类': '客户'})
        self.assertEqual(回['话'], '加了一类「客户」，相册归到「客户」了')
        self.assertEqual((self.类()[-1], self.归()['相册']), ('客户', '客户'))
        self.assertEqual(self.成(做='撤销', 号=回['撤'])['话'], '改回来了')
        self.assertEqual((self.画面(), self.楼(), self.归()), 前)

    def test_换楼带归类_只改到一样的只说那一样_都没改到的不算一步(self):
        self.assertEqual(self.几样({'做': '换楼', '项目': '相册', '楼': 3}, {'做': '归类', '项目': '相册', '分类': '知识库'})['话'], '相册归到「知识库」了')
        self.assertEqual(self.几样({'做': '换楼', '项目': '相册', '楼': 5}, {'做': '归类', '项目': '相册', '分类': '探索研究'})['话'],
                         '相册搬到 5 楼，和记账本对调了，相册归到「探索研究」了')
        self.assertEqual(self.几样({'做': '换楼', '项目': '相册', '楼': 5}, {'做': '归类', '项目': '相册', '分类': '探索研究'})['撤'], '')

    def test_有一样不成_一样都不做(self):
        前 = self.画面()
        self.不成('没有这个项目了，刷新看看', 做='几样', 几样=[{'做': '加类', '名': '客户'}, {'做': '归类', '项目': '不存在', '分类': '客户'}])
        self.assertEqual((self.画面(), self.楼文件.exists(), self.类文件.exists()), (前, False, False))

    def test_认不出来的都不做(self):
        好 = {'做': '加类', '名': '客户'}
        for 几样 in (None, [], {}, '加类', [好, '加类'], [好, {'做': '撤销', '号': 'x'}], [好, {'做': '几样', '几样': [好]}], [好, {'做': ['加类']}]):
            self.不成('认不出要做什么，刷新看看', 做='几样', 几样=几样)
        self.assertFalse(self.类文件.exists())


class 撤销(台):
    def 退不回(self, 话, 号):
        self.不成(话, 做='撤销', 号=号)

    def 手改(self, 做):
        表 = self.表()
        做(表)
        self.楼文件.write_text(json.dumps(表, ensure_ascii=False), encoding='utf-8')

    def test_退回最近一步_再退上一步(self):
        甲 = self.成(做='换楼', 项目='相册', 楼=5)['撤']
        第一步后 = self.表()
        乙 = self.成(做='删类', 名='项目开发')['撤']
        self.退不回('后面又改过了，退不回去', 甲)
        self.assertEqual(self.成(做='撤销', 号=乙), {'好': True, '话': '改回来了', '撤': ''})
        self.assertEqual((self.表(), self.类()), (第一步后, ['知识库', '项目开发', '探索研究']))
        self.成(做='撤销', 号=甲)
        self.assertEqual((self.楼(), self.归()), (原楼, 原类))
        self.退不回('这一步退不回去了', 甲)
        self.退不回('这一步退不回去了', '没有这个号')

    def test_手改过同一个项目_不硬退_手改别的_照样退得回(self):
        号 = self.成(做='换楼', 项目='相册', 楼=12)['撤']
        self.手改(lambda 表: 表['相册'].update(楼=20))
        self.退不回('后面又改过了，退不回去', 号)
        号 = self.成(做='归类', 项目='天气调研', 分类='知识库')['撤']
        self.手改(lambda 表: 表.update(新来的={'楼': 30, '分类': '没分类'}))
        self.成(做='撤销', 号=号)
        self.assertEqual((self.归()['天气调研'], self.楼()['新来的'], self.楼()['相册']), ('探索研究', 30, 20))

    def test_收掉以后那层住进了新来的_不硬退(self):
        号 = self.成(做='收掉', 项目='旧东西')['撤']
        self.手改(lambda 表: 表.update(新来的={'楼': 9, '分类': '没分类'}))
        self.退不回('9 楼这会儿住着别人了，退不回去', 号)
        self.手改(lambda 表: 表['新来的'].update(楼=10))
        self.成(做='撤销', 号=号)
        self.assertEqual((self.楼()['旧东西'], self.楼()['新来的']), (9, 10))


class 坏了的文件(台):
    def test_楼层表手改坏了_不往上写_照实说_画面照旧(self):
        self.成(做='换楼', 项目='相册', 楼=12)
        之前 = self.画面()[0]
        坏 = '{"相册": {"楼": 12,'
        self.楼文件.write_text(坏, encoding='utf-8')
        for 料 in ({'做': '换楼', '项目': '相册', '楼': 20}, {'做': '归类', '项目': '相册', '分类': '知识库'}, {'做': '收掉', '项目': '旧东西'},
                  {'做': '删类', '名': '知识库'}, {'做': '改类名', '旧': '知识库', '新': '笔记'}):
            self.不成('楼层表这个文件读不成，先不往里写', **料)
        self.assertEqual((self.楼文件.read_text(encoding='utf-8'), self.画面()[0]), (坏, 之前))
        self.成(做='加类', 名='接的活')                       # 只动分类的照样改，坏了的那张不碰
        self.assertEqual((self.楼文件.read_text(encoding='utf-8'), self.类()[-1]), (坏, '接的活'))

    def test_分类文件手改坏了_不往上写(self):
        self.成(做='换楼', 项目='相册', 楼=12)
        for 坏 in ('[', '{"甲": 1}', '[1]', '["五个字的类"]', '["没分类"]', '["甲", "甲"]'):
            self.类文件.write_text(坏, encoding='utf-8')
            self.不成('工作分类这个文件读不成，先不往里写', 做='加类', 名='接的活')
            self.assertEqual(self.类文件.read_text(encoding='utf-8'), 坏)
        self.成(做='换楼', 项目='相册', 楼=13)                 # 只动楼层的照样改
        self.assertEqual((self.类文件.read_text(encoding='utf-8'), self.画面()[1]), ('["甲", "甲"]', ['知识库', '项目开发', '探索研究']))

    def test_写不进去照实说_不装作成了(self):
        self.成(做='换楼', 项目='相册', 楼=12)
        之前 = (self.表(), self.类(), self.画面())
        os.chmod(self.家 / '资料', 0o500)
        self.addCleanup(os.chmod, self.家 / '资料', 0o700)          # 后登记的先做：放开了才删得掉临时夹
        self.不成('没存进去：这台电脑这会儿写不了那个文件', 做='换楼', 项目='相册', 楼=20)
        self.assertEqual((self.表(), self.类(), self.画面()), 之前)

    def test_楼层表里手写的长分类名_看得见_能改短_不写进分类文件(self):
        self.成(做='换楼', 项目='相册', 楼=12)
        表 = self.表()
        表['相册']['分类'] = '客户项目组'
        self.楼文件.write_text(json.dumps(表, ensure_ascii=False), encoding='utf-8')
        self.成(做='加类', 名='接的活')
        self.assertEqual((self.类()[-1], self.画面()[1][-2:]), ('接的活', ['接的活', '客户项目组']))
        self.不成('「客户项目组」超过 4 个字，改个短名字才能排', 做='挪类', 名='客户项目组', 到=0)
        self.成(做='改类名', 旧='客户项目组', 新='客户')
        self.assertEqual((self.类()[-1], self.归()['相册']), ('客户', '客户'))


class 不该收的(台):
    def test_没带口令_别的网站来的_都不收(self):
        料 = {'做': '换楼', '项目': '相册', '楼': 12}
        self.assertEqual(提交(self.服务.端口, 料, {k: v for k, v in self.头.items() if k != 'X-Hioffice-Key'})[0], 401)
        self.assertEqual(提交(self.服务.端口, 料, {**self.头, 'Origin': 'http://evil.example'})[0], 403)
        self.assertEqual(提交(self.服务.端口, 料, {**self.头, 'Content-Type': 'text/plain'})[0], 415)
        self.assertFalse(self.楼文件.exists())

    def test_没给资料夹的样例模式_改的东西只放临时夹(self):
        进程 = subprocess.Popen([sys.executable, '-B', str(服务脚本), '--端口', '0', '--答题端口', '0', '--样例', str(self.家 / '快照.json')],
                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={**os.environ, 'HOME': str(self.家)})

        def 收掉():
            进程.kill()
            进程.communicate(timeout=30)
        self.addCleanup(收掉)
        端口 = 读一行(进程)['端口']
        连 = http.client.HTTPConnection('127.0.0.1', 端口, timeout=30)
        连.request('GET', '/%E5%8E%9F%E5%9E%8B/%E6%88%91%E7%9A%84%E5%8A%9E%E5%85%AC%E5%AE%A4/index.html')
        页 = 连.getresponse().read().decode()
        连.close()
        头 = {**self.头, 'Host': f'127.0.0.1:{端口}', 'Origin': f'http://127.0.0.1:{端口}', 'X-Hioffice-Key': re.search(r'__总控口令="([\w-]{30,})"', 页)[1]}
        self.assertEqual(提交(端口, {'做': '换楼', '项目': '相册', '楼': 12}, 头)[0], 200)
        默认 = self.家 / 'Library/Application Support/hioffice'
        self.assertEqual([(默认 / 名).exists() for 名 in ('楼层表.json', '工作分类.json')], [False, False])


class 只看模式(台):
    参数 = ('--只看',)

    def test_只看模式不收(self):
        self.assertEqual(self.改(做='换楼', 项目='相册', 楼=12), (403, {'错': '现在是只看模式，只能看，动不了'}))
        self.assertFalse(self.楼文件.exists())


class 真数据模式(unittest.TestCase):
    def setUp(self):
        self.家 = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.家, True)
        项目, 登记 = self.家 / '相册', self.家 / 'AI在岗登记'
        项目.mkdir()
        登记.mkdir()
        (登记 / 'a1.md').write_text(f'名字：相册-a1（Claude Code）\n目录：{项目}\n在做：合并分组\n', encoding='utf-8')
        self.问台 = 假问答台()
        self.addCleanup(self.问台.关)

    def test_改完当场推新快照_以后几轮也冲不掉(self):
        服 = 起服务(self, '--问答台', self.问台.网址, '--测试间隔', '0.1', 家=self.家)
        头 = {'Host': f'127.0.0.1:{服.端口}', 'Origin': f'http://127.0.0.1:{服.端口}', 'Content-Type': 'application/json', 'X-Hioffice-Key': 口令(服)}
        果 = 服.快照()
        self.assertEqual((果['楼层表'], 果['分类们']), ({'相册': {'楼': 2, '分类': '没分类', '能收': False}}, ['项目开发', '探索研究', '知识库']))
        self.assertEqual(提交(服.端口, {'做': '换楼', '项目': '相册', '楼': 8}, 头)[0], 200)
        self.assertEqual([(g['名'], g['楼']) for g in 服.快照()['组']], [('相册', 8)])     # 回话的时候新快照已经在了
        time.sleep(0.4)
        self.assertEqual([(g['名'], g['楼']) for g in 服.快照()['组']], [('相册', 8)])
        self.assertEqual(json.loads((self.家 / '资料/楼层表.json').read_text(encoding='utf-8')), {'相册': {'楼': 8, '分类': '没分类'}})

    def 接上(self, 重推=服务.合一次):
        """不起服务，直接拿里面那几样来用 → (源, 出口, 办)。"""
        源 = 来源.来源(self.问台.网址, self.家 / '资料', 登记夹=self.家 / 'AI在岗登记', 占用夹=self.家 / '占用', 家=self.家)
        self.addCleanup(源.停)
        出口 = 服务.发布()
        服务.合一次(源, 出口)
        return 源, 出口, 服务.改楼层(楼和分类.改表(源.楼层, 源.分类), 出口, lambda: 重推(源, 出口))

    def 存的楼(self):
        return json.loads((self.家 / '资料/楼层表.json').read_text(encoding='utf-8'))['相册']['楼']

    def test_已经存下_只是推新画面出错_不说没成_下一轮补上(self):
        def 推不出去(*_):
            raise RuntimeError('推的时候坏了')
        源, 出口, 办 = self.接上(推不出去)
        with unittest.mock.patch.object(服务, '记') as 记下:
            果 = 办({'做': '换楼', '项目': '相册', '楼': 8})
        self.assertTrue(果['话'] and 果['撤'], 果)
        self.assertEqual(self.存的楼(), 8)
        self.assertIn('推的时候坏了', 记下.call_args.args[0])
        服务.合一次(源, 出口)
        self.assertEqual(出口.快照['组'][0]['楼'], 8)

    def test_改动正好撞上一轮存回去_改的还在(self):
        源, 出口, 办 = self.接上()
        原, 读完, 放行 = 服务.快照.合成, threading.Event(), threading.Event()

        def 慢(*参):
            果 = 原(*参)              # 手上已经是改之前的那张表了
            读完.set()
            放行.wait(10)
            return 果
        with unittest.mock.patch.object(服务.快照, '合成', 慢):
            一轮 = threading.Thread(target=服务.合一次, args=(源, 出口))
            一轮.start()
            self.assertTrue(读完.wait(10))
            改 = threading.Thread(target=办, args=({'做': '换楼', '项目': '相册', '楼': 8},))
            改.start()
            time.sleep(0.3)           # 这会儿改动要么在等这一轮、要么（没上锁的话）已经写下去了
            放行.set()
            一轮.join(30)
            改.join(30)
        self.assertEqual(self.存的楼(), 8)
        self.assertEqual(出口.快照['组'][0]['楼'], 8)


if __name__ == '__main__':
    unittest.main()
