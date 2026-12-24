"""叫 Rex 翻会话、走标签的那两段系统脚本（看板/总控连线.py 的 翻到、走几步），在脚本引擎里真跑一遍；Rex 是假的，不给任何应用发东西。
只有 Mac 上跑得了，别处跳过；GitHub 的 Mac 那台由 外壳/跑测试.sh 叫它。"""
import subprocess
import sys
import unittest
import unittest.mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import 总控连线  # noqa: E402


@unittest.skipUnless(Path('/usr/bin/osascript').exists(), '系统脚本只有 Mac 上有')
class 系统脚本真跑(unittest.TestCase):
    def test_系统脚本真跑一遍_编号对得上按编号_对不上按名字_翻完叫到前面_看停在哪(self):
        """只在脚本引擎里跑，Rex 换成假的，不给任何应用发东西。跟不跟：假 Rex 听不听话；看不看得出：问它停在哪答不答。
        光 show，别的应用在前面时它上不来，所以每回都要先 show、再叫到前面。"""
        换成假的 = """let 到, 现 = {id: 'mac/session:AAA', name: '别处'};
            const 有 = {'mac/session:AAA': '别处', 'mac/session:BBB': 'hioffice-总控'};
            run = ([会话, 跟不跟, 看不看得出]) => {
              const 说 = 翻({
                sessions: {id: () => Object.keys(有), byId: (x) => ({编号: x})},
                show: (x) => { 到 = x.编号 ? '编号 ' + x.编号 : '名字 ' + x;
                  if (跟不跟 === '跟') 现 = x.编号 ? {id: x.编号, name: 有[x.编号]} : {id: 'mac/session:BBB', name: x}; },
                activate: () => { 到 += '，叫到前面'; },
                get currentSession() { if (看不看得出 === '不') throw Error('没有'); return {id: () => 现.id, name: () => 现.name}; },
              }, 会话, 'hioffice-总控');
              return 到 + '｜' + 说;
            };"""
        编号, 名字 = '编号 mac/session:BBB，叫到前面｜', '名字 hioffice-总控，叫到前面｜'
        for 参, 该 in ((('bbb', '跟', '看'), 编号), (('没有的', '跟', '看'), 名字), (('bbb', '不跟', '不'), 编号),
                     (('bbb', '不跟', '看'), 编号 + '要去 mac/session:BBB，停在 mac/session:AAA'), (('没有的', '不跟', '看'), 名字 + '要去 hioffice-总控，停在 别处')):
            果 = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', 总控连线.翻到, '-e', 换成假的, *参], capture_output=True, encoding='utf-8', timeout=60)
            self.assertEqual((果.stdout.strip(), 果.stderr), (该, ''), 参)

    def test_系统脚本走真的那条路_到得了找应用那一步(self):
        """系统叫 run 时自己会多塞一个参数，真点一回「去看」才发现它把应用顶掉了。指着一个不可能有的进程号跑：该说找不到应用，不该是脚本自己写错。"""
        with unittest.mock.patch.dict('os.environ', HIOFFICE_OSASCRIPT='/usr/bin/osascript'), unittest.mock.patch.object(总控连线, '记') as 记:
            脚本 = 总控连线.连系统脚本()
            for 做 in (lambda: 脚本.翻到(999999, 'session:aaa', 'hioffice-总控'),
                      lambda: 脚本.走(999999, 'session:aaa', 'hioffice-总控', 'client.tab.next', 2)):
                self.assertEqual(做(), '没切成')
                self.assertIn('Error', 记.call_args[0][0])
                self.assertNotRegex(记.call_args[0][0], 'TypeError|ReferenceError|SyntaxError')

    def test_走几步以前看还在不在那个会话里_不在就一步不走_问不出照走(self):
        """同样只在脚本引擎里跑。起：走之前窗口停在哪个会话；中途：走了一步以后用户点到别处去。"""
        换成假的 = """run = ([起, 中途, 几]) => {
              let 现 = 起, 走了 = 0;
              const 说 = 走({
                sessions: {id: () => ['mac/session:AAA', 'mac/session:BBB']},
                get currentSession() { if (现 === '问不出') throw Error('没有'); return {id: () => 现, name: () => '别处'}; },
                perform: () => { 走了++; if (中途) 现 = 中途; },
              }, 'bbb', 'hioffice-总控', 'client.tab.next', Number(几));
              return 走了 + '｜' + 说;
            };"""
        甲, 乙 = 'mac/session:AAA', 'mac/session:BBB'
        for 参, 该 in (((乙, '', '3'), '3｜'), ((甲, '', '3'), f'0｜要在 bbb 里走，停在 {甲}'), ((乙, 甲, '3'), f'1｜要在 bbb 里走，停在 {甲}'),
                     (('问不出', '', '2'), '2｜')):
            果 = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', 总控连线.走几步, '-e', 换成假的, *参], capture_output=True, encoding='utf-8', timeout=60)
            self.assertEqual((果.stdout.strip(), 果.stderr), (该, ''), 参)

    def test_Rex没站到最前面_翻完多等它一会儿_还不上来不算到_走的时候一步不走(self):
        """它不在最前面时报的位置是旧的。每眼：一眼一个字，在最前面是「前」、不在是「后」，看完了照最后一个。"""
        换成假的 = """run = ([做, 每眼, 几]) => {
              let 问了 = 0, 走了 = 0;
              const Rex = {frontmost: () => 每眼[Math.min(问了++, 每眼.length - 1)] === '前', show: () => {}, activate: () => {}, perform: () => { 走了++; },
                sessions: {id: () => ['mac/session:BBB'], byId: (x) => x}, get currentSession() { return {id: () => 'mac/session:BBB'}; }};
              const 说 = 做 === '翻' ? 翻(Rex, 'bbb', '名') : 走(Rex, 'bbb', '名', 'client.tab.next', Number(几));
              return [问了, 走了, 说].join('｜');
            };"""
        停下 = 'Rex 不在最前面，走了 {} 步停下'.format
        for 参, 该 in ((('翻', '前', ''), '2｜0｜'), (('翻', '后后后前', ''), '5｜0｜'), (('翻', '后', ''), '21｜0｜Rex 没站到最前面'), (('走', '前', '2'), '2｜2｜'),
                     (('走', '后', '2'), f'1｜0｜{停下(0)}'), (('走', '前后', '3'), f'2｜1｜{停下(1)}')):
            脚本 = {'翻': 总控连线.翻到, '走': 总控连线.走几步}[参[0]]
            果 = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', 脚本, '-e', 换成假的, *参], capture_output=True, encoding='utf-8', timeout=60)
            self.assertEqual((果.stdout.strip(), 果.stderr), (该, ''), 参)


if __name__ == '__main__':
    unittest.main()
