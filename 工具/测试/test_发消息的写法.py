"""网页之间发消息（postMessage）不许当返回值写：`() => parent.postMessage(…)`、`return parent.postMessage(…)`，要单独成一句。

Mac 应用用的是系统自带的网页内核。它碰到这种写法会把发信的函数从调用记录里抹掉，再去认是谁发的，就认成了收信的那一页自己；
收信那边照 e.source 认人的话，这条消息就丢了。Chrome 里没这毛病，所以拍图、走查都看不出来（2026-12-23，嵌着的四块在应用里报不出自己多高）。
"""
import re
import unittest
from pathlib import Path

根 = Path(__file__).resolve().parents[2]
不许 = re.compile(r'(=>(?!\s*\{)|\breturn\b)[^;{}]*\bpostMessage\(')


class 发消息的写法(unittest.TestCase):
    def test_认得出不许的写法(self):
        for 行 in ("const 说 = () => window.parent.postMessage(话, '*');", "x.map((f) => f.contentWindow?.postMessage(1, '*'))",
                  "const 说 = () => 好 && parent.postMessage(话, '*');", "function 说() { return parent.postMessage(话, '*'); }"):
            self.assertRegex(行, 不许)
        for 行 in ("const 说 = () => { window.parent.postMessage(话, '*'); };", "if (!好) return; parent.postMessage(话, '*');"):
            self.assertNotRegex(行, 不许)

    def test_网页里没有这种写法(self):
        有 = []
        for 夹 in ('原型', '看板'):
            for 件 in (根 / 夹).rglob('*'):
                if 件.suffix not in ('.js', '.mjs', '.html') or {'vendor', 'node_modules', '测试'} & set(件.parts):
                    continue
                有 += [f'{件.relative_to(根)}:{i}' for i, 行 in enumerate(件.read_text(encoding='utf-8').splitlines(), 1) if 不许.search(行)]
        self.assertEqual(有, [], '这几处让 postMessage 单独成一句（加上花括号），原因见这份测试的开头')


if __name__ == '__main__':
    unittest.main()
