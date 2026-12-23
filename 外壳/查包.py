"""打包时查一遍：装进应用的网页从几个入口一路引用到的文件，是不是都在。
少一个，网页就是一片空白、也没有提示，所以缺了就不让打包成功。
用法：python3 外壳/查包.py [--哪几块] <放着 原型/ 的文件夹>，带 --哪几块 只列出我的办公室拼了零件库的哪几块"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote

入口 = ('办公楼/office.html', '我的办公室/index.html')
块 = re.compile(r'''\bsrc:\s*['"]([^'"]+)/index\.html['"]''')      # 我的办公室 BLOCKS 里的一块，如 src: '进度/M/index.html'
注释 = re.compile(r'/\*.*?\*/|<!--.*?-->|^\s*//.*?$', re.S | re.M)
引用 = {
    '.js': re.compile(r'''(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}/[^'"]+)['"]'''),
    '.css': re.compile(r'''(?:@import\s+(?:url\()?|url\()\s*['"]?(\.{0,2}/?[^'")\s:]+\.\w+)['"]?'''),
    '.html': re.compile(r'''(?:<link\b[^>]*\bhref|<script\b[^>]*\bsrc)=["']([^"'#:]+)["']|(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}/[^'"]+)['"]'''),
}


def 哪几块(根):
    页 = Path(根) / '我的办公室/index.html'
    return 块.findall(注释.sub('', 页.read_text(encoding='utf-8'))) if 页.is_file() else []


def 缺的(根):
    """从入口出发顺着引用走一遍，回 [(谁引用的, 缺了哪个)]。"""
    根 = Path(根).resolve()
    要看, 看过, 缺 = [(根 / x, '入口') for x in 入口], set(), []
    要看 += [(根 / f'零件/{x}/index.html', '我的办公室/index.html') for x in 哪几块(根)]
    while 要看:
        文件, 谁 = 要看.pop()
        if 文件 in 看过:
            continue
        看过.add(文件)
        if not 文件.is_file():
            缺.append((谁, str(文件.relative_to(根)) if 根 in 文件.parents else str(文件)))
            continue
        找 = 引用.get(文件.suffix)
        if 找:
            for 中 in 找.finditer(注释.sub('', 文件.read_text(encoding='utf-8'))):
                路 = unquote(next(x for x in 中.groups() if x).split('?')[0])
                要看.append(((文件.parent / 路).resolve(), str(文件.relative_to(根))))
    return sorted(缺)


if __name__ == '__main__':
    原型 = Path(sys.argv[-1]) / '原型'
    if '--哪几块' in sys.argv:
        print(*哪几块(原型), sep='\n')
        sys.exit()
    少 = 缺的(原型)
    for 谁, 哪个 in 少:
        print(f'原型/{谁} 要用的 原型/{哪个} 没装进来', file=sys.stderr)
    sys.exit(1 if 少 else 0)
