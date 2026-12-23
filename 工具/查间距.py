#!/usr/bin/env python3
"""查样式里的间距和尺寸是不是 4 的倍数（用户在问答台定的：间距全部按 4 的倍数走）。顺手写个 6px、14px，日子一长又散了，所以放进检查里。
用法：python3 工具/查间距.py [--根 <仓库根>]    有不合的就一条条报出来，退出码是 1。
查的是外边距、内边距、缝、宽高、定位、网格轨道、flex 的底宽，和存尺寸的自定义变量；值里每个 px 数都查，calc() 里的也查。
外边距、内边距、缝不许写 em、rem：跟着字号变，会悄悄成了 6px、7px。
放过：1px 及以下的细线；自定义变量里的圆角、字号、阴影、模糊；@keyframes 里的；@media、@container 括号里的宽度；
同一行写了 /* 间距例外：为什么 */ 的（没写原因照样报；一个例外管住它所在那一行的声明）。
"""
import argparse
import re
import sys
from collections import namedtuple
from pathlib import Path

查的 = ('原型/办公楼/*.css', '原型/零件/进度/M/*.css', '看板/答题/嵌入.css', '原型/我的办公室/*.html', '原型/我的办公室/*.css',
       '原型/零件/我的办公室整版/一屏/**/*.css', '原型/零件/极简/**/*.css')  # 新加的样式文件默认就查到
不查 = {  # 只给示例数据用的样式。名单里的文件删了，这里要跟着删（测试盯着）
    '原型/办公楼/ask.css': '示例数据的「查看」对话框（看真数据用 answer.css）；楼层页也载入它，气泡按钮那几条在真数据下看不出效果',
    '原型/办公楼/figures.css': '小人样品页和示例数据的控制条；楼层页也载入它，看真数据时控制条收掉、标题外边距被后面的样式盖住',
    '原型/零件/进度/M/今天.css': '示例数据侧栏的「今天」一块（全写在 .side .today 下），真数据的在 真数据.css',
}

处 = namedtuple('处', '行 规则 属性 值 坏数 话')  # 话：不是某个数不对，是这份样式读不下去

该查的属性 = re.compile(r'(-(webkit|moz)-)?(margin(-.+)?|padding(-.+)?|(grid-)?((row|column)-)?gap|((min|max)-)?(width|height|inline-size|block-size)'
                  r'|top|right|bottom|left|inset(-.+)?|scroll-(margin|padding)(-.+)?|grid|grid-template(-.+)?|grid-auto-.+|flex-basis|flex)')
跟字号 = re.compile(r'(?<![\w.#-])[+-]?(?=[\d.]*[1-9])(?:\d+(?:\.\d+)?|\.\d+)r?em(?![\w-])', re.I)
留空的属性 = re.compile(r'(scroll-)?(margin|padding)(-.+)?|((grid-)?(row-|column-)?gap)')
像素 = re.compile(r'(?<![\w.#-])([+-]?(?:\d+(?:\.\d+)?|\.\d+))px(?![\w-])', re.I)
# 注释、引号里的字、不带引号的链接：里面的分号、大括号、数字都不算样式。一次扫过去，谁先开始算谁的
遮的 = re.compile(r'/\*.*?(?:\*/|\Z)|"(?:\\.|[^"\\\n])*"?|\'(?:\\.|[^\'\\\n])*\'?|(?<![\w-])url\(\s*[^\s"\'][^)]*\)', re.S | re.I)
注释 = re.compile(r'/\*.*?(?:\*/|\Z)', re.S)


def 遮(配):
    """换成一样长的占位（换行留着），后面按位置切出来的行号、原文才对得上。"""
    文 = 配.group()
    if 文.startswith('/*'):
        return re.sub(r'[^\n]', ' ', 文)
    if 文[0] in '"\'':
        return re.sub(r'[^\n"\']', '_', 文)
    return 文[:4] + re.sub(r'[^\n]', '_', 文[4:-1]) + ')'


def 不算尺寸(名):
    """这个自定义变量存的是圆角、字号、阴影或模糊（看名字）。字号按整段认 fs：--offset 里也有这两个字母。"""
    return 名.startswith(('--r-', '--text-')) or bool({'fs', 'font', 'radius'} & set(名[2:].split('-'))) or bool(re.search('shadow|blur|filter', 名))


def 查文(文):
    净 = 遮的.sub(遮, 文)

    def 行(位):
        return 文.count('\n', 0, 位) + 1

    例外行 = set()
    for 配 in 遮的.finditer(文):
        if 配.group().startswith('/*'):
            例外行.update(行(配.start() + 中.start()) for 中 in re.finditer(r'间距例外[：:][ \t]*(?!\*/)\S', 配.group()))

    处们, 栈, 起, 深 = [], [], 0, 0

    def 认一条(止):
        段 = 净[起:止]
        冒 = 段.find(':')
        名 = 段[:冒].strip() if 冒 > 0 else ''
        if not re.fullmatch(r'--[\w-]+|-?[a-zA-Z][\w-]*', 名) or any(re.match(r'@[\w-]*keyframes\b', 层) for 层 in 栈):
            return
        if 不算尺寸(名) if 名.startswith('--') else not 该查的属性.fullmatch(名.lower()):
            return
        值起 = 起 + 冒 + 1
        坏们 = [(值起 + 配.start(), 配.group()) for 配 in 像素.finditer(净[值起:止]) if abs(float(配[1])) > 1 and float(配[1]) % 4]
        if 留空的属性.fullmatch(名.lower()):  # 边距、缝写成 .5em 会跟着字号变成 6px、7px，看不出来，所以只许写 px
            坏们 = sorted(坏们 + [(值起 + 配.start(), 配.group()) for 配 in 跟字号.finditer(净[值起:止])])
        首, 末 = 起 + len(段) - len(段.lstrip()), 起 + len(段.rstrip()) - 1
        if 坏们 and not any(行(首) <= 号 <= 行(末) for 号 in 例外行):
            值 = ' '.join(注释.sub(' ', 文[值起:止]).split())
            处们.append(处(行(坏们[0][0]), 栈[-1], 名, 值, [数 for _, 数 in 坏们], ''))

    for 位, 字 in enumerate(净):
        if 字 == '(':
            深 += 1
        elif 字 == ')':
            深 = max(0, 深 - 1)
        elif 深:
            continue  # 括号里的分号、大括号不断开
        elif 字 == '{':
            栈.append(' '.join(注释.sub(' ', 文[起:位]).split()))
            起 = 位 + 1
        elif 字 in ';}':
            if 栈:
                认一条(位)
                if 字 == '}':
                    栈.pop()
            起 = 位 + 1
    if 深 or 栈:  # 少一个括号，后面的会整段读不到：当没过，不能悄悄算过
        头 = 起 + len(净[起:]) - len(净[起:].lstrip())
        处们.append(处(行(头), '', '', '', [], '括号或大括号没配上，从这里往后可能没查到'))
    return 处们


def 只留样式(网页):
    """网页里 <style> 以外的全换成空白，行号还照网页算。"""
    底 = list(re.sub(r'[^\n]', ' ', 网页))
    for 配 in re.finditer(r'<style\b[^>]*>(.*?)</style>', 网页, re.S | re.I):
        底[配.start(1):配.end(1)] = 配[1]
    return ''.join(底)


def 短(文, 长=60):
    return 文 if len(文) <= 长 else 文[:长 - 1] + '…'


def 查(根):
    文件数, 报 = 0, []
    for 样 in 查的:
        路们 = sorted(根.glob(样))
        if not 路们:
            报.append(f'{样}  一个文件都没找到；挪了地方的话，改 工具/查间距.py 开头的清单')
        for 路 in 路们:
            名 = 路.relative_to(根).as_posix()
            if 名 in 不查:
                continue
            文 = 路.read_text(encoding='utf-8')
            文件数 += 1
            for 一 in 查文(只留样式(文) if 路.suffix == '.html' else 文):
                说 = 一.话 or f'{短(一.规则)}  {一.属性}: {短(一.值)}  → {"、".join(一.坏数)} 要写成 4 的倍数的 px'
                报.append(f'{名}:{一.行}  {说}')
    return 文件数, 报


def main():
    参 = argparse.ArgumentParser(description='查样式里的间距和尺寸是不是 4 的倍数')
    参.add_argument('--根', type=Path, default=Path(__file__).resolve().parents[1], help='仓库根，默认就是本仓库')
    文件数, 报 = 查(参.parse_args().根)
    if not 报:
        print(f'间距都是 4 的倍数（查了 {文件数} 个样式文件）')
        return 0
    print('\n'.join(报))
    print(f'没过：{len(报)} 条。改成 4 的倍数（0、4、8、12…）；确实要用这个数的，在那一行写 /* 间距例外：为什么 */')
    return 1


if __name__ == '__main__':
    sys.exit(main())
