"""总控说过的话怎么从它自己的对话记录里读出来。每一种行都照 2026-12-23 真 Claude Code 试出来的样子编。"""
import json
import sys
import tempfile
import unittest
import unittest.mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import 对话记录  # noqa: E402


def 刻(秒):
    return f'2026-12-23T09:{秒 // 60:02d}:{秒 % 60:02d}.000Z'


def 人说(秒, 字, **多):
    return {'type': 'user', 'timestamp': 刻(秒), 'origin': {'kind': 'human'}, 'message': {'role': 'user', 'content': 字}, **多}


def 它(秒, *块, 停='end_turn', **多):
    return {'type': 'assistant', 'timestamp': 刻(秒), 'message': {'role': 'assistant', 'content': list(块), 'stop_reason': 停}, **多}


def 字(话):
    return {'type': 'text', 'text': 话}


def 用(名, **填):
    return {'type': 'tool_use', 'name': 名, 'input': 填}


def 完(秒, 毫秒=2000):
    return {'type': 'system', 'subtype': 'turn_duration', 'timestamp': 刻(秒), 'durationMs': 毫秒}


def 队(秒, 做, 话=None):
    return {'type': 'queue-operation', 'operation': 做, 'timestamp': 刻(秒), **({'content': 话} if 话 else {})}


class 读记录(unittest.TestCase):
    def setUp(self):
        self.夹 = tempfile.TemporaryDirectory()
        self.addCleanup(self.夹.cleanup)
        self.路 = Path(self.夹.name) / '记录.jsonl'
        self.本 = 对话记录.记录本()

    def 写(self, *行们):
        with self.路.open('a', encoding='utf-8') as f:
            f.writelines(json.dumps(x, ensure_ascii=False) + '\n' for x in 行们)
        return self.本.读(self.路)

    def 短(self, 件们):
        return [(x['说'], x['态'], x['答']) for x in 件们]

    def test_问一句答一句(self):
        件们 = self.写(人说(0, '谁在等我？'), 它(1, {'type': 'thinking', 'thinking': '…'}), 它(2, 字('没人等你。')), 完(3, 2532))
        self.assertEqual(self.短(件们), [('谁在等我？', '做完', '没人等你。')])
        self.assertEqual((件们[0]['用秒'], 件们[0]['几时']), (3, 1798016400000))

    def test_只想完还没开口_不算做完(self):
        件们 = self.写(人说(0, '在吗'), 它(1, {'type': 'thinking', 'thinking': '…'}))
        self.assertEqual(self.短(件们), [('在吗', '在做', '')])

    def test_做的每一步写得出来(self):
        件们 = self.写(人说(0, '今天做成了什么？'), 它(1, 字('我先看各组的进度。\n再看日记。'), 用('Bash', command='x', description='别用这句'), 停='tool_use'),
                     它(2, 用('Bash', command='y', description='看昨晚的日记'), 停='tool_use'), 它(3, 用('Read', file_path='/a/b.md'), 停='tool_use'))
        self.assertEqual(件们[0]['步'], ['我先看各组的进度', '看昨晚的日记', '读 b.md'])
        self.assertEqual(self.短(self.写(它(5, 字('做成 4 件。')), 完(6))), [('今天做成了什么？', '做完', '做成 4 件。')])

    def test_说不出在做什么的小动作不写_连着一样的只写一回(self):
        """真的总控一步里头还会冒一串小动作，照写的话画面上是一排「用了一下 Bash」。"""
        件们 = self.写(人说(0, '有几个组？'), 它(1, 用('REPL', code='x', description='数一数看板里的组'), 停='tool_use'), 它(1, 用('Bash', command='date'), 停='tool_use'),
                     *(它(2, 用('Read', file_path='/a/看板.json'), 停='tool_use') for _ in range(3)), 它(3, 用('Poll'), 停='tool_use'),
                     它(4, 用('mcp__某处__查资料'), 停='tool_use'), 它(5, 用('Read', file_path='/a/看板.json'), 停='tool_use'))
        self.assertEqual(件们[0]['步'], ['数一数看板里的组', '读 看板.json', '用了一下 查资料', '读 看板.json'])

    def test_忙的时候说的_先排着_轮到了接着做(self):
        件们 = self.写(人说(0, '第一句'), 队(2, 'enqueue', '第二句'))
        self.assertEqual(self.短(件们), [('第一句', '在做', ''), ('第二句', '排着', '')])
        件们 = self.写(它(3, 字('一')), 完(4), 队(5, 'dequeue'), 人说(5, '第二句'), 它(6, 字('二')), 完(7))
        self.assertEqual(self.短(件们), [('第一句', '做完', '一'), ('第二句', '做完', '二')])
        self.assertEqual(件们[1]['几时'] - 件们[0]['几时'], 2000, '写你说的那一刻，不是轮到它的那一刻')

    def 插(self, *话们):
        """正跑着命令，又来了这几句，都插进同一轮。"""
        self.写(人说(0, '跑一下'), 它(1, 用('Bash', command='x', description='跑一下检查'), 停='tool_use'))
        for 秒, 话 in enumerate(话们, 2):
            self.写(队(秒, 'enqueue', 话), 队(秒, 'remove', 话),
                   {'type': 'attachment', 'timestamp': 刻(秒), 'attachment': {'type': 'queued_command', 'prompt': 话, 'origin': {'kind': 'human'}}})

    def test_几句一起答的_答案只写在最后那句下面(self):
        并, 答 = 对话记录.一起答的, '叮，跑完了'
        for 话们 in (['再回一个叮'], ['再回一个叮', '额度还够吗']):
            with self.subTest(话们):
                self.setUp()
                self.插(*话们)
                该 = [('跑一下', '做完', 并), *((x, '做完', 并) for x in 话们[:-1]), (话们[-1], '做完', 答)]
                没收 = self.写(它(9, 字(答)))
                self.assertEqual((self.短(没收), [x['并'] for x in 没收]), (该, [True] * len(话们) + [False]))
                收了 = self.写(完(10))
                self.assertEqual((self.短(收了), [x['并'] for x in 收了]), (该, [True] * len(话们) + [False]))
                self.assertEqual(self.短(self.写(人说(20, '谢谢'), 它(21, 字('不客气')), 完(22)))[-1], ('谢谢', '做完', '不客气'))

    def test_几句一起时被叫停_出了错_每句都照实写(self):
        self.插('再回一个叮')
        断 = {'type': 'user', 'timestamp': 刻(9), 'message': {'content': [{'type': 'text', 'text': '[Request interrupted by user]'}]}}
        self.assertEqual([x['答'] for x in self.写(断)], [对话记录.停了的] * 2)
        self.setUp()
        self.插('再回一个叮')
        self.assertEqual([x['答'] for x in self.写(它(8, 字('说了一大段'), 停=None), 断)], [对话记录.停了的, '说了一大段'], '说了一半的那段也只印一遍')
        self.setUp()
        self.插('再回一个叮')
        件们 = self.写(它(9, 字("You've hit your weekly limit · resets 12am"), 停='stop_sequence', isApiErrorMessage=True))
        self.assertEqual([(x['答'].split('，')[0], x['并']) for x in 件们], [('额度用完了', True), ('额度用完了', False)])

    def test_排着又收回的_不留(self):
        self.assertEqual(self.短(self.写(人说(0, '一'), 队(1, 'enqueue', '算了'), 队(2, 'remove', '算了'))), [('一', '在做', '')])

    def test_不是人说的_不当成你说的(self):
        件们 = self.写({'type': 'user', 'timestamp': 刻(0), 'isMeta': True, 'message': {'role': 'user', 'content': 'Stop hook feedback: 还没答'}},
                     队(0, 'enqueue', '<task-notification>好了</task-notification>'), 人说(1, '旁支', isSidechain=True), 它(1, 字('旁支答'), isSidechain=True),
                     {'type': 'user', 'timestamp': 刻(1), 'message': {'role': 'user', 'content': [{'type': 'tool_result', 'content': '结果'}]}})
        self.assertEqual(件们, [])

    def test_它自己开口_没有你说的那一句(self):
        件们 = self.写(人说(0, '派三个人'), 它(1, 字('派了')), 完(2), 它(60, 字('第一版出来了，请你看。')), 完(61))
        self.assertEqual(self.短(件们), [('派三个人', '做完', '派了'), ('', '做完', '第一版出来了，请你看。')])

    def test_收工前被拦下又补了一句_接在后面(self):
        件们 = self.写(人说(0, '好了吗'), 它(1, 字('好了。')), {'type': 'user', 'timestamp': 刻(2), 'isMeta': True, 'message': {'content': 'Stop hook feedback: 没登记'}},
                     它(3, 字('登记也补上了。')), 完(4))
        self.assertEqual(self.短(件们), [('好了吗', '做完', '好了。\n\n登记也补上了。')])

    def test_你打断了它(self):
        件们 = self.写(人说(0, '写长文'), {'type': 'user', 'timestamp': 刻(3), 'message': {'content': [{'type': 'text', 'text': '[Request interrupted by user]'}]}})
        self.assertEqual(self.短(件们), [('写长文', '做完', '做到一半，你叫停了。')])

    def test_说完了就算答完_不等收尾那行(self):
        件们 = self.写(人说(0, '在吗'), 它(2, 字('在。')))
        self.assertEqual((self.短(件们), 件们[0]['用秒']), ([('在吗', '做完', '在。')], 2))
        件们 = self.写(完(9, 7000))
        self.assertEqual((self.短(件们), 件们[0]['用秒']), ([('在吗', '做完', '在。')], 7))

    def test_说了一句又接着动手_还在做(self):
        self.写(人说(0, '好了吗'), 它(1, 字('好了。')))
        件们 = self.写({'type': 'user', 'timestamp': 刻(2), 'isMeta': True, 'message': {'content': 'Stop hook feedback: 没登记'}},
                     它(3, 用('Bash', description='补登记'), 停='tool_use'))
        self.assertEqual((self.短(件们), 件们[0]['步']), ([('好了吗', '在做', '')], ['好了']))

    def test_额度用完_断了网_没有收尾那行也算完_说清楚(self):
        """2026-12 的真记录：这两种后面直接就是下一句，没有「用了多久」那行。"""
        def 错(秒, 话, 停='stop_sequence'):
            return 它(秒, 字(话), 停=停, isApiErrorMessage=True)
        件们 = self.写(人说(0, '一'), 错(1, "You've hit your weekly limit · resets 12am"), 人说(5, '二'), 错(6, 'API Error: Connection dropped'),
                     人说(8, '三'), 错(9, 'API Error: Connection lost mid-response', 停='tool_use'))
        self.assertEqual([(x['说'], x['态'], x['答'].split('，')[0], x['用秒']) for x in 件们],
                         [('一', '做完', '额度用完了', 1), ('二', '做完', '它那边出错了', 1), ('三', '做完', '它那边出错了', 1)])
        self.assertIn('resets 12am', 件们[0]['答'])

    def test_在Rex里粘的一大段_不带外面那层(self):
        包 = '看看这个：\n\n<pasted_content id="c990">\n第一行\n第二行\n</pasted_content id="c990">\n'
        件们 = self.写(人说(0, 包), 它(1, 字('好')), 完(2), 队(3, 'enqueue', '<pasted_content id="c990">\n第三行\n</pasted_content id="c990">'))
        self.assertEqual(self.短(件们), [('看看这个：\n\n第一行\n第二行', '做完', '好'), ('第三行', '排着', '')])

    def test_一口读不完的_接着读_一个字不少(self):
        with unittest.mock.patch.object(对话记录, '一口', 7):
            件们 = self.写(人说(0, '长' * 500), 它(1, 字('好')), 完(2))
        self.assertEqual(self.短(件们), [('长' * 500, '做完', '好')])

    def test_半行和坏行不碍事_写全了再认(self):
        整 = json.dumps(人说(0, '在吗'), ensure_ascii=False)
        self.路.write_text('不是数据\n' + 整[:20], encoding='utf-8')
        self.assertEqual(self.本.读(self.路), [])
        with self.路.open('a', encoding='utf-8') as f:
            f.write(整[20:] + '\n')
        self.assertEqual(self.短(self.本.读(self.路)), [('在吗', '在做', '')])

    def test_换了一份记录_从头读(self):
        self.写(人说(0, '旧的'))
        另 = self.路.with_name('另一份.jsonl')
        另.write_text(json.dumps(人说(9, '新的'), ensure_ascii=False) + '\n', encoding='utf-8')
        self.assertEqual(self.短(self.本.读(另)), [('新的', '在做', '')])
        self.assertEqual(self.本.读(另.with_name('没有.jsonl')), [])

    def test_说了很多_只留最近的(self):
        件们 = self.写(*[x for i in range(60) for x in (人说(i, f'第{i}句'), 它(i, 字('好')), 完(i))])
        self.assertEqual((len(件们), 件们[-1]['说'], len({x['号'] for x in 件们})), (对话记录.留, '第59句', 对话记录.留))


if __name__ == '__main__':
    unittest.main()
