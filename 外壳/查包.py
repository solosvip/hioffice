"""打包时查一遍：装进应用的网页从几个入口一路引用到的文件，是不是都在。
少一个，网页就是一片空白、也没有提示，所以缺了就不让打包成功。
用法：python3 外壳/查包.py [--哪几块] <放着 原型/ 的文件夹>，带 --哪几块 只列出我的办公室用了零件库的哪几块"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote

入口 = ('办公楼/office.html', '我的办公室/index.html')
块 = re.compile(r'''\bsrc:\s*['"]([^'"]+)/index\.html['"]''')      # 我的办公室/五块.js 里嵌进来的一块，如 src: '进度/M/index.html'
装的 = re.compile(r'''\bimport\(([^()]*)\)|\bnew URL\(\s*(['"][^'"]+['"])\s*,\s*import\.meta\.url\)''')   # 用到才装的、拿网址去嵌的
路径 = re.compile(r'''['"](\.{1,2}/[^'"]*[^'"/])['"]''')                # 上面那两种里写的路径，import(真的 ? './甲.js' : './乙.js') 两个都算；以 / 结尾的是文件夹，不算
注释 = re.compile(r'/\*.*?\*/|<!--.*?-->|^\s*//.*?$', re.S | re.M)
引用 = {
    '.js': re.compile(r'''(?:\bfrom\s*|\bimport\s*)['"](\.{1,2}/[^'"]+)['"]'''),
    '.css': re.compile(r'''(?:@import\s+(?:url\()?|url\()\s*['"]?(\.{0,2}/?[^'")\s:]+\.\w+)['"]?'''),
    '.html': re.compile(r'''(?:<link\b[^>]*\bhref|<script\b[^>]*\bsrc)=["']([^"'#:]+)["']|(?:\bfrom\s*|\bimport\s*)['"](\.{1,2}/[^'"]+)['"]'''),
}


def 引用的(文件):
    找 = 引用.get(文件.suffix)
    if not 找:
        return []
    文 = 注释.sub('', 文件.read_text(encoding='utf-8'))
    们 = [next(x for x in 中.groups() if x) for 中 in 找.finditer(文)]
    if 文件.suffix != '.css':
        们 += [x for 中 in 装的.finditer(文) for x in 路径.findall(中[1] or 中[2])]
    return [unquote(x.split('?')[0]) for x in 们]


def 嵌的(根):
    """我的办公室/五块.js 里嵌进来的那几块。"""
    名单 = 根 / '我的办公室' / '五块.js'
    return 块.findall(注释.sub('', 名单.read_text(encoding='utf-8'))) if 名单.is_file() else []


def 哪几块(根):
    """嵌进来的那几块，加上从入口一路走下去用到的零件（话筒；早会里换着用的极简那几种），隔几层都算。
    各零件的 共用/ 不列：装哪一块，就会连它旁边的 共用/ 一起装。"""
    根 = Path(根).resolve()
    路们 = (文件.relative_to(根 / '零件').parts for 文件 in 走一遍(根)[0] if 根 / '零件' in 文件.parents)
    return list(dict.fromkeys(嵌的(根) + sorted('/'.join(路[:2]) for 路 in 路们 if len(路) > 2 and '共用' not in 路[:2])))


def 缺的(根):
    """[(谁引用的, 缺了哪个)]"""
    return 走一遍(根)[1]


def 走一遍(根):
    """从入口出发顺着引用走到底：(走到过的文件, [(谁引用的, 缺了哪个)])。"""
    根 = Path(根).resolve()
    要看, 看过, 缺 = [(根 / x, '入口') for x in 入口], set(), []
    要看 += [(根 / f'零件/{x}/index.html', '我的办公室/五块.js') for x in 嵌的(根)]
    while 要看:
        文件, 谁 = 要看.pop()
        if 文件 in 看过:
            continue
        看过.add(文件)
        if not 文件.is_file():
            缺.append((谁, str(文件.relative_to(根)) if 根 in 文件.parents else str(文件)))
            continue
        要看 += [((文件.parent / 路).resolve(), str(文件.relative_to(根))) for 路 in 引用的(文件)]
    return 看过, sorted(缺)


if __name__ == '__main__':
    原型 = Path(sys.argv[-1]) / '原型'
    if '--哪几块' in sys.argv:
        print(*哪几块(原型), sep='\n')
        sys.exit()
    少 = 缺的(原型)
    for 谁, 哪个 in 少:
        print(f'原型/{谁} 要用的 原型/{哪个} 没装进来', file=sys.stderr)
    sys.exit(1 if 少 else 0)
