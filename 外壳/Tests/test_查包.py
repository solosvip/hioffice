"""查包.py 的规则：网页一路引用到的文件少一个都要说出来，写在注释里的不算。"""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

外壳 = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(外壳))
import 查包  # noqa: E402

全 = {
    '办公楼/office.html': '<link rel="stylesheet" href="./base.css"><script type="module" src="./main.js"></script>',
    '办公楼/base.css': "@import './more.css'; .a { background: url('./bg.png') }",
    '办公楼/more.css': '', '办公楼/bg.png': '',
    '办公楼/main.js': "import { a } from './office/a.js';\n// import './没有这个.js'\nconst b = await import('./office/b.js?v=1');",
    '办公楼/office/a.js': "import * as THREE from 'three';", '办公楼/office/b.js': "/* from './也没有.js' */",
    '我的办公室/index.html': '<link rel="icon" href="data:,"><a href="./不是引用.html">去</a><script type="module" src="./main.js"></script>',
    '我的办公室/main.js': "import { 五块 } from './五块.js';\nimport { 话筒 } from '../零件/话筒/B/话筒.js';\nimport { 假 } from '../零件/话筒/共用/假.js';",
    '我的办公室/五块.js': "export const 五块 = [\n{ src: '进度/M/index.html' },\n{ src: '日记/D/index.html', 名: '日记' },\n// { src: '没拼进来/A/index.html' },\n];",
    '零件/话筒/B/话筒.js': "import { 色 } from '../共用/色.js';", '零件/话筒/B/index.html': '', '零件/话筒/共用/色.js': '', '零件/话筒/共用/假.js': '',
    '零件/日记/D/index.html': '',
    '零件/进度/M/index.html': '<script type="module">import "../../调一调.js";\nawait import(真的 ? \'./真.js\' : \'./示例.js\');</script>', '零件/调一调.js': '',
    '零件/进度/M/示例.js': '',
    '零件/进度/M/真.js': "const 几种 = { 小人: () => import('./小人.js'), 图: () => import('../../素的/图/图.js').then((m) => m.图) };", '零件/进度/M/小人.js': '',
    '零件/素的/图/图.js': "const 页 = new URL('../../日记/E/index.html?plain', import.meta.url).href, 夹 = new URL('../', import.meta.url);",
    '零件/素的/图/index.html': '', '零件/日记/E/index.html': '',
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
                       ('零件/调一调.js', '零件/进度/M/index.html'), ('零件/日记/D/index.html', '我的办公室/五块.js'), ('零件/话筒/共用/色.js', '零件/话筒/B/话筒.js'),
                       ('零件/进度/M/真.js', '零件/进度/M/index.html'), ('零件/进度/M/示例.js', '零件/进度/M/index.html'),   # 二选一的两个都要在
                       ('零件/素的/图/图.js', '零件/进度/M/真.js'), ('零件/日记/E/index.html', '零件/素的/图/图.js')):        # 用到才装的、拿网址去嵌的
            self.assertEqual(self.查([少的]), [(谁, 少的)])

    def test_嵌进来的和一路用到的零件都要装_隔几层都算_共用的不单列(self):
        with tempfile.TemporaryDirectory() as 夹:
            for 名, 内容 in 全.items():
                (Path(夹) / 名).parent.mkdir(parents=True, exist_ok=True)
                (Path(夹) / 名).write_text(内容, encoding='utf-8')
            self.assertEqual(查包.哪几块(夹), ['进度/M', '日记/D', '日记/E', '素的/图', '话筒/B'])

    def test_真的照打包那样装一遍_我的办公室拼的每一块都在_没选中的方案不装(self):
        with tempfile.TemporaryDirectory() as 夹:
            跑 = subprocess.run(['bash', str(外壳 / '装网页.sh'), 夹], capture_output=True, text=True)
            self.assertEqual((跑.returncode, 跑.stderr), (0, ''))
            块们 = 查包.哪几块(外壳.parent / '原型')
            self.assertGreaterEqual(len(块们), 2)
            for 块 in 块们:
                self.assertTrue((Path(夹) / '原型/零件' / 块 / 'index.html').is_file(), 块)
            self.assertEqual({p.parent.name for p in Path(夹).glob('原型/零件/*/*/index.html')}, {块.split('/')[-1] for 块 in 块们})


if __name__ == '__main__':
    unittest.main()
