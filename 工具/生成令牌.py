#!/usr/bin/env python3
"""把 DESIGN.md 里的令牌写成页面能引用的样式文件 原型/办公楼/tokens.css。改颜色、字号、圆角、阴影：先改 DESIGN.md，再跑这个。
用法：python3 工具/生成令牌.py          照 DESIGN.md 重写 tokens.css
     python3 工具/生成令牌.py --核对    只比对，不一样就报出来，退出码是 1（全部检查里跑的是这个）
变量叫什么：颜色 --color-、字号 --text-（行高 --leading-）、圆角 --radius-、间距 --space-、时长 --duration-、缓动 --ease-，
后面接 DESIGN.md 里的名字；阴影在正文「Elevation & Depth」那张表里，名字照表。字体只有两种：--font-text、--font-num。
只认 DESIGN.md 用到的那种写法（两格一级的缩进、一行一项），认不出就报错，不猜。
"""
import argparse
import re
import sys
from pathlib import Path

根 = Path(__file__).resolve().parents[1]
规范, 成品 = 'DESIGN.md', '原型/办公楼/tokens.css'
行样 = re.compile(r'( *)([\w-]+):(?: (.*))?')


def 读头(文):
    """文件开头两条 --- 中间那段 → 一层套一层的字典。"""
    配 = re.match(r'---\n(.*?)\n---\n', 文, re.S)
    if not 配:
        raise ValueError(f'{规范} 开头没有两条 --- 夹着的令牌')
    顶 = {}
    栈 = [顶]
    for 号, 行 in enumerate(配[1].split('\n'), 2):
        中 = 行样.fullmatch(行)
        if not 中 or len(中[1]) % 2 or len(中[1]) // 2 >= len(栈):
            raise ValueError(f'{规范}:{号} 认不出这一行：{行}')
        del 栈[len(中[1]) // 2 + 1:]
        名, 值 = 中[2], 中[3]
        if 名 in 栈[-1]:
            raise ValueError(f'{规范}:{号} {名} 写了两遍')
        if 值 is None:
            栈[-1][名] = {}
            栈.append(栈[-1][名])
        else:
            栈[-1][名] = 值[1:-1] if 值[:1] in ('"', "'") and 值[-1:] == 值[:1] else 值
    return 顶


def 读阴影(文):
    """「Elevation & Depth」那张表：| `名字` | `值` | 用途 |"""
    段 = re.search(r'^## Elevation & Depth\n(.*?)(?=^## |\Z)', 文, re.S | re.M)
    得 = re.findall(r'^\| `([\w-]+)` \| `([^`]+)` \|', 段[1] if 段 else '', re.M)
    if not 得:
        raise ValueError(f'{规范} 的「Elevation & Depth」里没找到阴影表')
    return 得


def 写成样式(文):
    头 = 读头(文)
    字 = 头['typography']
    段们 = [
        ('颜色', [(f'color-{名}', 值) for 名, 值 in 头['colors'].items()]),
        ('字体', [('font-text', 字['body-lg']['fontFamily']), ('font-num', 字['display-lg']['fontFamily'])]),
        ('字号和行高', [项 for 名, 样 in 字.items() for 项 in ((f'text-{名}', 样['fontSize']), (f'leading-{名}', 样['lineHeight']))]),
        ('圆角', [(f'radius-{名}', 值) for 名, 值 in 头['rounded'].items()]),
        ('间距和布局尺寸', [(f'space-{名}', 值) for 名, 值 in 头['spacing'].items()]),
        ('阴影', 读阴影(文)),
        ('动效', [(f'duration-{名}', 值) for 名, 值 in 头['motion']['duration'].items()]
         + [(f'ease-{名}', 值) for 名, 值 in 头['motion']['timingFunction'].items()]),
    ]
    出 = ['/* 由 DESIGN.md 生成，不要手改：先改 DESIGN.md，再跑 python3 工具/生成令牌.py */', ':root {']
    for 题, 项们 in 段们:
        出.append(f'  /* {题} */')
        出 += [f'  --{名}: {值};' for 名, 值 in 项们]
    return '\n'.join(出 + ['}', ''])


def main():
    参 = argparse.ArgumentParser(description='照 DESIGN.md 生成 tokens.css')
    参.add_argument('--核对', action='store_true', help='只比对，不写')
    参.add_argument('--根', type=Path, default=根, help='仓库根，默认就是本仓库')
    选 = 参.parse_args()
    try:
        该 = 写成样式((选.根 / 规范).read_text(encoding='utf-8'))
    except (ValueError, KeyError) as 错:
        print(f'没过：{f"少了 {错}" if isinstance(错, KeyError) else 错}')
        return 1
    路 = 选.根 / 成品
    if not 选.核对:
        路.write_text(该, encoding='utf-8')
        print(f'写好了：{成品}')
        return 0
    if 路.is_file() and 路.read_text(encoding='utf-8') == 该:
        print(f'{成品} 和 {规范} 对得上')
        return 0
    print(f'没过：{成品} 和 {规范} 对不上。改样子要先改 {规范}，再跑 python3 工具/生成令牌.py，两个文件一起提交')
    return 1


if __name__ == '__main__':
    sys.exit(main())
