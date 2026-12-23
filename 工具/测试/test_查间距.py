"""查间距.py 的测试：该报的一条不漏，该放过的一条不冤。样式都是这里现造的，不看仓库里正在改的那些。"""
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path

工具夹 = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(工具夹))
sys.dont_write_bytecode = True
import 查间距  # noqa: E402


def 坏(样式):
    """报出来的每一处：(行号, 哪条规则, 属性, 坏的数)。"""
    return [(处.行, 处.规则, 处.属性, 数) for 处 in 查间距.查文(textwrap.dedent(样式)) for 数 in 处.坏数]


def 坏数(样式):
    return [数 for *_, 数 in 坏(样式)]


class 该报(unittest.TestCase):
    def test_外边距_内边距_缝(self):
        self.assertEqual(坏数('.a { margin: 6px 0; padding-left: 14px; margin-inline-start: 2px; }'), ['6px', '14px', '2px'])
        self.assertEqual(坏数('.a { gap: 10px; row-gap: 5px; column-gap: 7px; }'), ['10px', '5px', '7px'])

    def test_宽高和最小最大(self):
        样式 = '.a { width: 30px; height: 38px; min-width: 18px; max-height: 50px; max-width: 242px; min-height: 22px; }'
        self.assertEqual(坏数(样式), ['30px', '38px', '18px', '50px', '242px', '22px'])

    def test_定位(self):
        self.assertEqual(坏数('.a { top: 2px; right: 6px; bottom: 10px; left: 14px; inset: 18px; }'), ['2px', '6px', '10px', '14px', '18px'])

    def test_网格和弹性(self):
        样式 = '.a { grid-template-columns: repeat(3, minmax(90px, 1fr)) 22px; grid-auto-rows: 26px; flex-basis: 34px; flex: 0 0 38px; }'
        self.assertEqual(坏数(样式), ['90px', '22px', '26px', '34px', '38px'])

    def test_存尺寸的自定义变量(self):
        self.assertEqual(坏数(':root { --w-card: 54px; --top-h: 14px; --offset: 6px; }'), ['54px', '14px', '6px'])

    def test_边距和缝不许跟着字号变(self):
        self.assertEqual(坏数('.a { margin: .5em 8px; padding-left: .375rem; gap: 6px 1em; }'), ['.5em', '.375rem', '6px', '1em'])

    def test_滚动时留的边(self):
        self.assertEqual(坏数('.a { scroll-padding-top: 6px; scroll-margin: 10px; }'), ['6px', '10px'])

    def test_算式里的也查_负数和小数照查(self):
        样式 = '.a { width: calc(100% - 6px); margin: calc(var(--gap, 10px) * -1) 0 -6px; padding: 11.5px 1.5px; }'
        self.assertEqual(坏数(样式), ['6px', '10px', '-6px', '11.5px', '1.5px'])

    def test_一行好几条规则_报出是哪条哪行(self):
        样式 = '''\
            .a { gap: 8px; } .b > i:hover { gap: 6px }
            .c,
            .d { padding: 0 14px; }
        '''
        self.assertEqual(坏(样式), [(1, '.b > i:hover', 'gap', '6px'), (3, '.c, .d', 'padding', '14px')])

    def test_多行声明_行号落在那个数上(self):
        样式 = '''\
            .a {
              grid-template-columns:
                16px
                30px
            }
        '''
        self.assertEqual(坏(样式), [(4, '.a', 'grid-template-columns', '30px')])

    def test_嵌套的_media_里照查(self):
        样式 = '''\
            @media (max-width: 760px) {
              @container (min-width: 300px) {
                .a { left: 10px; }
              }
              .b { top: 6px; }
            }
            .c { gap: 2px; }
        '''
        self.assertEqual([(行, 数) for 行, _, _, 数 in 坏(样式)], [(3, '10px'), (5, '6px'), (7, '2px')])

    def test_例外没写原因_照样报(self):
        for 注释 in ('/* 间距例外 */', '/* 间距例外： */', '/* 间距例外:   */', '/* 这里间距例外，别管 */'):
            self.assertEqual(坏数(f'.a {{ gap: 6px; }} {注释}'), ['6px'], 注释)

    def test_例外写在别的行_不算数(self):
        样式 = '''\
            .a {
              /* 间距例外：对齐图标 */
              gap: 6px;
              padding: 10px; /* 间距例外：对齐图标 */
              margin: 14px;
            }
        '''
        self.assertEqual(坏数(样式), ['6px', '14px'])

    def test_引号和链接里的括号分号不打乱后面的(self):
        样式 = '''\
            .a::after { content: "{ ; /* "; }
            .b { background: url(data:image/svg+xml;charset=utf-8,<svg a='{'/>); }
            .c { gap: 6px; }
        '''
        self.assertEqual(坏(样式), [(3, '.c', 'gap', '6px')])

    def test_括号没配上_不能悄悄算过(self):
        for 样式 in ('.a { width: calc(100% - 8px; } .b { gap: 6px; }', '.a { gap: 8px;'):
            self.assertIn('没配上', ' '.join(处.话 for 处 in 查间距.查文(样式)), 样式)


class 该放过(unittest.TestCase):
    def test_4_的倍数(self):
        self.assertEqual(坏数('.a { margin: -8px 0 4px 16px; padding: 8.0px; width: 100px; top: -4px; gap: 12px; }'), [])

    def test_1px_及以下的细线(self):
        self.assertEqual(坏数('.a { height: 1px; top: -1px; width: .5px; margin: 0.5px -0.75px; }'), [])

    def test_不管的属性(self):
        样式 = '.a { font-size: 13px; line-height: 18px; border-radius: 10px; border: 2px solid; box-shadow: 0 2px 6px red; '
        样式 += 'transform: translateY(3px); outline-offset: -3px; font: 600 11px/1 serif; border-width: 3px; }'
        self.assertEqual(坏数(样式), [])

    def test_自定义变量里的圆角字号阴影模糊(self):
        样式 = ':root { --r-s: 10px; --pb-fs-body: 13px; --font-size: 14px; --shadow-1: 0 1px 2px red; --glass-shadow: 0 2px 6px red; '
        样式 += '--glass-filter: blur(30px); --pill-radius: 99px; --pop-blur: 6px; }'
        self.assertEqual(坏数(样式), [])

    def test_动画关键帧里的(self):
        样式 = '''\
            @keyframes in { from { top: 6px; } 50% { margin-left: 3px; } to { top: 0; } }
            @-webkit-keyframes out { to { left: 10px; } }
            .a { gap: 8px; }
        '''
        self.assertEqual(坏数(样式), [])

    def test_media_和_container_括号里的宽度(self):
        self.assertEqual(坏数('@media (max-width: 759px) { .a { gap: 8px; } } @container card (max-width: 362px) { .b { gap: 4px; } }'), [])

    def test_注释和字符串里的数(self):
        样式 = '''\
            /* 原来 padding: 14px; 现在改了 } */
            .a { gap: 8px; /* 以前 6px */ grid-template-areas: "a14px b"; }
            .b { --ico: url("data:image/svg+xml,<svg width='13px'/>"); --cut: url(x13px.svg); }
        '''
        self.assertEqual(坏数(样式), [])

    def test_别的单位(self):
        self.assertEqual(坏数('.a { width: 33%; height: 7vh; max-width: 11em; margin: 0em auto; top: 3vw; }'), [])

    def test_同一行写了原因的例外(self):
        样式 = '''\
            .a { gap: 6px; } /* 间距例外：图标本身偏左，多 2px 才看着居中 */
            .b { padding: 10px /* 间距例外:和系统按钮对齐 */; }
            .c {
              grid-template-columns:
                30px /* 间距例外：记号列跟字宽走 */
                1fr;
            }
        '''
        self.assertEqual(坏数(样式), [])


class 网页里的样式(unittest.TestCase):
    def test_只查_style_里的_行号照网页算(self):
        网页 = '<html>\n<p style="gap: 6px">{ gap: 6px }</p>\n<style>\n  .a { gap: 6px; }\n</style>\n<script>x = {top: "3px"};</script>\n'
        处们 = 查间距.查文(查间距.只留样式(网页))
        self.assertEqual([(处.行, 处.坏数) for 处 in 处们], [(4, ['6px'])])


class 查哪些文件(unittest.TestCase):
    def 造(self, 根, 文件们):
        for 名, 文 in 文件们.items():
            路 = Path(根) / 名
            路.parent.mkdir(parents=True, exist_ok=True)
            路.write_text(文, encoding='utf-8')

    def 跑(self, 文件们):
        坏样式 = '.a { gap: 6px; }\n'
        底 = dict.fromkeys(('原型/办公楼/base.css', '原型/零件/进度/M/m.css', '看板/答题/嵌入.css', '原型/我的办公室/index.html',
                            '原型/我的办公室/样子.css', '原型/零件/我的办公室整版/一屏/换台/样子.css', '原型/零件/极简/项目清单/样子.css'), '')
        底.update({名: 坏样式 for 名 in 查间距.不查})
        底.update(文件们)
        with tempfile.TemporaryDirectory() as 根:
            self.造(根, 底)
            果 = subprocess.run([sys.executable, '-B', str(工具夹 / '查间距.py'), '--根', 根], capture_output=True, text=True)
        return 果.returncode, 果.stdout + 果.stderr

    def test_都对齐_退出码_0_名单里的不查(self):
        码, 话 = self.跑({})
        self.assertEqual(码, 0, 话)

    def test_新加的样式默认要查_报出文件行规则和值(self):
        码, 话 = self.跑({'原型/办公楼/新的.css': '\n.新 { padding: 0 14px; }\n'})
        self.assertEqual(码, 1, 话)
        for 要 in ('原型/办公楼/新的.css:2', '.新', 'padding: 0 14px', '14px', '4 的倍数', '间距例外'):
            self.assertIn(要, 话)

    def test_我的办公室的样式和网页里写的都查(self):
        码, 话 = self.跑({'原型/我的办公室/index.html': '<style>\n.a { gap: 6px; }\n</style>\n', '原型/我的办公室/标签.css': '.b { top: 7px; }\n'})
        self.assertEqual(码, 1, 话)
        for 要 in ('原型/我的办公室/index.html:2', '原型/我的办公室/标签.css:1'):
            self.assertIn(要, 话)

    def test_该查的地方一个文件都没有了_不能悄悄算过(self):
        with tempfile.TemporaryDirectory() as 根:
            果 = subprocess.run([sys.executable, '-B', str(工具夹 / '查间距.py'), '--根', 根], capture_output=True, text=True)
        self.assertEqual(果.returncode, 1)
        self.assertIn('嵌入.css', 果.stdout)

    def test_名单里写的文件都还在(self):
        根 = 工具夹.parent
        for 名, 为什么 in 查间距.不查.items():
            self.assertTrue((根 / 名).is_file(), f'{名} 没了，把它从 查间距.py 的名单里删掉')
            self.assertTrue(为什么.strip(), f'{名} 得写一句为什么不查')


if __name__ == '__main__':
    unittest.main()
