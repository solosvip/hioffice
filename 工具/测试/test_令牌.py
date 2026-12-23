"""生成令牌.py：DESIGN.md 怎么变成样式、对不上和认不出时报不报；查令牌.py：写死的报不报、该放过的放不放过。"""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

工具 = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(工具))
import 查令牌  # noqa: E402
import 生成令牌  # noqa: E402

规范 = '''---
name: 样
colors:
  primary: "#1b1d22"
  soft: "color-mix(in srgb, #1b1d22 82%, #ffffff)"
typography:
  display-lg:
    fontFamily: '"数字体", sans-serif'
    fontSize: 30px
    lineHeight: 32px
  body-lg:
    fontFamily: '"正文体", sans-serif'
    fontSize: 14px
    lineHeight: 20px
rounded:
  lg: 20px
spacing:
  2xl: 24px
motion:
  duration:
    state-change: 180ms
  timingFunction:
    move: "cubic-bezier(0.2, 0.9, 0.3, 1)"
---

## Elevation & Depth

| 名字 | 值 | 用途 |
| --- | --- | --- |
| `shadow-1` | `0 1px 2px rgba(0,0,0,.05)` | 白卡 |

## Shapes

| `不是阴影` | `0 0 0` | 别的表 |
'''


class 生成(unittest.TestCase):
    def test_每一类都按名字写成变量(self):
        出 = 生成令牌.写成样式(规范)
        for 行 in ('--color-primary: #1b1d22;', '--color-soft: color-mix(in srgb, #1b1d22 82%, #ffffff);', '--font-text: "正文体", sans-serif;',
                  '--font-num: "数字体", sans-serif;', '--text-body-lg: 14px;', '--leading-body-lg: 20px;', '--radius-lg: 20px;', '--space-2xl: 24px;',
                  '--shadow-1: 0 1px 2px rgba(0,0,0,.05);', '--duration-state-change: 180ms;', '--ease-move: cubic-bezier(0.2, 0.9, 0.3, 1);'):
            self.assertIn(f'  {行}\n', 出)
        self.assertNotIn('不是阴影', 出)

    def test_认不出的写法报错不猜(self):
        for 坏, 说 in ((规范.replace('  lg: 20px', '   lg: 20px'), '认不出这一行'), (规范.replace('  soft:', '  primary:'), '写了两遍'),
                     (规范.replace('---\nname', 'name', 1), '开头没有'), (规范.replace('`shadow-1`', 'shadow-1'), '没找到阴影表')):
            with self.assertRaisesRegex(ValueError, 说):
                生成令牌.写成样式(坏)

    def test_改了规范没重新生成会被拦(self):
        with tempfile.TemporaryDirectory() as 夹:
            根 = Path(夹)
            (根 / '原型/办公楼').mkdir(parents=True)
            (根 / 'DESIGN.md').write_text(规范, encoding='utf-8')

            def 跑(*参):
                return subprocess.run([sys.executable, '-B', 工具 / '生成令牌.py', '--根', 夹, *参], capture_output=True, text=True)
            self.assertEqual(跑('--核对').returncode, 1)      # 还没生成过
            self.assertEqual(跑().returncode, 0)
            self.assertEqual(跑('--核对').returncode, 0)
            (根 / 'DESIGN.md').write_text(规范.replace('20px\nspacing', '22px\nspacing'), encoding='utf-8')
            果 = 跑('--核对')
            self.assertEqual(果.returncode, 1)
            self.assertIn('对不上', 果.stdout)


class 查写死(unittest.TestCase):
    def 种(self, 文):
        return [(行, 话.split('写死了')[1]) for 行, 话 in 查令牌.查文(文)]

    def test_颜色字号圆角写死的都报(self):
        self.assertEqual(self.种('a { color: #1b1d22; }\nb { background: rgba(0, 0, 0, .1) }'), [(1, '颜色 #1b1d22'), (2, '颜色 rgba')])
        self.assertEqual(self.种('a { color: white; box-shadow: 0 1px 2px BLACK; }'), [(1, '颜色 white'), (1, '颜色 BLACK')])
        self.assertEqual(self.种('a { font-size: 12.5px; }\nb { font: 600 13px/20px var(--font); }'), [(1, '字号 12.5px'), (2, '字号 13px')])
        self.assertEqual(self.种('a { border-radius: 8px 0; border-top-left-radius: 6px; --r-s: 9px; --pb-fs-body: 13px; }'),
                         [(1, '圆角 8px'), (1, '圆角 6px'), (1, '圆角 9px'), (1, '字号 13px')])

    def test_引用令牌和不相干的都放过(self):
        self.assertEqual(self.种('''#fade:hover, #abc a:hover { color: var(--white); font: 600 var(--text-body-md)/20px var(--font); }
a { border-radius: 50%; padding: 14px; background: color-mix(in srgb, var(--white) 50%, transparent); mask: url(#a1b2c3); }
b { border-radius: 1px; white-space: nowrap; content: "#ffffff"; } /* color: #ffffff; */
@property --sky { syntax: '<color>'; inherits: true; initial-value: #f6f5f2; }'''), [])

    def test_例外要写原因而且只管那一行(self):
        self.assertEqual(self.种('a { font-size: 8px; } /* 令牌例外：图标 */\nb { font-size: 9px; }'), [(2, '字号 9px')])
        self.assertEqual(self.种('a { font-size: 8px; } /* 令牌例外： */'), [(1, '字号 8px')])

    def test_仓库里的页面样式都引用令牌(self):
        文件数, 报 = 查令牌.查(工具.parent)
        self.assertEqual(报, [])
        self.assertGreater(文件数, 10)


if __name__ == '__main__':
    unittest.main()
