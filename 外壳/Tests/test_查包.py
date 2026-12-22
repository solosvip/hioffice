"""查包.py 的规则：网页一路引用到的文件少一个都要说出来，写在注释里的不算。"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 查包  # noqa: E402

全 = {
    '办公楼/office.html': '<link rel="stylesheet" href="./base.css"><script type="module" src="./main.js"></script>',
    '办公楼/base.css': "@import './more.css'; .a { background: url('./bg.png') }",
    '办公楼/more.css': '', '办公楼/bg.png': '',
    '办公楼/main.js': "import { a } from './office/a.js';\n// import './没有这个.js'\nconst b = await import('./office/b.js?v=1');",
    '办公楼/office/a.js': "import * as THREE from 'three';", '办公楼/office/b.js': "/* from './也没有.js' */",
    '我的办公室/index.html': '<link rel="icon" href="data:,"><a href="./不是引用.html">去</a>',
    '零件/进度/M/index.html': '<script type="module">import "../../调一调.js";</script>', '零件/调一调.js': '',
}


class 漏装(unittest.TestCase):
    def 查(self, 去掉=()):
        with tempfile.TemporaryDirectory() as 夹:
            for 名, 内容 in 全.items():
                if 名 not in 去掉:
                    (Path(夹) / 名).parent.mkdir(parents=True, exist_ok=True)
                    (Path(夹) / 名).write_text(内容, encoding='utf-8')
            return 查包.缺的(夹)

    def test_都在就不报_注释里写的和链接不算(self):
        self.assertEqual(self.查(), [])

    def test_隔了几层引用的_样式里的图_都查得到(self):
        for 少的, 谁 in (('办公楼/office/b.js', '办公楼/main.js'), ('办公楼/more.css', '办公楼/base.css'), ('办公楼/bg.png', '办公楼/base.css'),
                       ('零件/调一调.js', '零件/进度/M/index.html'), ('我的办公室/index.html', '入口')):
            self.assertEqual(self.查([少的]), [(谁, 少的)])


if __name__ == '__main__':
    unittest.main()
