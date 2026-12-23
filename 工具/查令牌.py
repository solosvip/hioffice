#!/usr/bin/env python3
"""查页面样式有没有写死颜色、字号、圆角（该引用 DESIGN.md 生成的令牌）。写死一处看不出来，改风格时那一处就漏掉了。
用法：python3 工具/查令牌.py [--根 <仓库根>]    有写死的就一条条报出来，退出码是 1。
查三样：颜色（#rrggbb、rgb()、hsl()、white、black）；字号的 px（font、font-size，和名字里有 fs 的自定义变量）；圆角里超过 1px 的 px。
放过：@property 的初始值（语法不许写引用）；同一行写了 /* 令牌例外：为什么 */ 的（没写原因照样报）。
查哪些文件和 查间距.py 一样，只多放过下面「不查」里的；间距归 查间距.py 管。
"""
import argparse
import re
import sys
from pathlib import Path

import 查间距
from 查间距 import 只留样式, 短, 遮, 遮的

不查 = {
    '原型/办公楼/tokens.css': '令牌本身，由 DESIGN.md 生成；和 DESIGN.md 对不对得上由 生成令牌.py --核对 管',
    '原型/办公楼/ask.css': '示例数据的问答框，看真数据时用的是问答台那一页（看板/答题/嵌入.css）',
}

一条 = re.compile(r'(?<![\w-])(--[\w-]+|[a-zA-Z-]+)\s*:\s*([^;{}]+)(?=[;}])')
颜色 = re.compile(r'#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(|(?<![\w-])(?:white|black)(?![\w-])', re.I)
像素 = re.compile(r'(?<![\w.#-])(\d+(?:\.\d+)?|\.\d+)px(?![\w-])', re.I)


def 写死的(名, 值):
    """这一条声明里写死了什么：[(位置, 原文, 该怎么办)]"""
    得 = [(配.start(), 配.group(), '颜色') for 配 in 颜色.finditer(值)]
    名 = 名.lower()
    if 名 in ('font', 'font-size') or 名.startswith('--') and 'fs' in 名[2:].split('-'):
        得 += [(配.start(), 配.group(), '字号') for 配 in 像素.finditer(值) if 值[:配.start()].rstrip()[-1:] != '/']  # 斜杠后面是行高
    elif re.fullmatch(r'border(-[a-z]+)*-radius|--r-.+', 名):
        得 += [(配.start(), 配.group(), '圆角') for 配 in 像素.finditer(值) if float(配[1]) > 1]
    return 得


def 查文(文):
    """→ [(行号, 话)]"""
    净 = 遮的.sub(遮, 文)
    净 = re.sub(r'@property\b[^{]*\{[^}]*\}', lambda 配: re.sub(r'[^\n]', ' ', 配[0]), 净)
    例外行 = {文.count('\n', 0, 配.start() + 中.start()) + 1 for 配 in 遮的.finditer(文) if 配.group().startswith('/*')
           for 中 in re.finditer(r'令牌例外[：:][ \t]*(?!\*/)\S', 配.group())}
    得 = []
    for 配 in 一条.finditer(净):
        for 位, 原文, 种 in 写死的(配[1], 配[2]):
            行 = 净.count('\n', 0, 配.start(2) + 位) + 1
            if 行 not in 例外行:
                得.append((行, f'{配[1]}: {短(" ".join(配[2].split()))}  → 写死了{种} {原文.rstrip("(")}'))
    return 得


def 查(根):
    文件数, 报 = 0, []
    for 样 in 查间距.查的:
        for 路 in sorted(根.glob(样)):
            名 = 路.relative_to(根).as_posix()
            if 名 in 不查 or 名 in 查间距.不查:
                continue
            文 = 路.read_text(encoding='utf-8')
            文件数 += 1
            报 += [f'{名}:{行}  {话}' for 行, 话 in 查文(只留样式(文) if 路.suffix == '.html' else 文)]
    if not 文件数:
        报.append('一个样式文件都没找到；挪了地方的话，改 工具/查间距.py 开头的清单')
    return 文件数, 报


def main():
    参 = argparse.ArgumentParser(description='查页面样式有没有写死颜色、字号、圆角')
    参.add_argument('--根', type=Path, default=Path(__file__).resolve().parents[1], help='仓库根，默认就是本仓库')
    文件数, 报 = 查(参.parse_args().根)
    if not 报:
        print(f'颜色、字号、圆角都引用令牌（查了 {文件数} 个样式文件）')
        return 0
    print('\n'.join(报))
    print(f'没过：{len(报)} 条。换成 原型/办公楼/tokens.css 里的变量，缺哪样先加进 DESIGN.md；确实要写死的，在那一行写 /* 令牌例外：为什么 */')
    return 1


if __name__ == '__main__':
    sys.exit(main())
