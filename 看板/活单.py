"""一件到点的活，活单怎么写、怎么认。活单是给用户看的，也是唯一算数的：在哪做、能动哪几处、做多久，都照上面写的，改了下一回就照新的来。

每样一节，节名就是下面这几个。必须有的：做什么、能动哪几处、做完写在哪；别的不写就照括号里的。
  在哪个项目（不在项目里）、能不能上网查资料（不能）、最多做几分钟（60）、用哪个模型（用户自己的默认）

能动哪几处：一处一行，「- 」开头，写完整路径或者 ~ 开头；一处都不动就写「只写结果」。当回的结果文件总能写，不用列。
太大的、碰了会放大权限的不收：整个家目录、系统和各个应用自己放东西的地方、藏着的文件夹（钥匙和设置都在那里）、hioffice 自己的资料夹。
"""
import re
from pathlib import Path

from 对话记录 import 头一句
from 总控连线 import 不成, 模型们

必须 = ('做什么', '能动哪几处', '做完写在哪')
平常几分, 最短, 最长 = 60, 5, 240
样子 = '''# 写日报

## 做什么

看今天每个项目的提交，写一份日报：每个项目做成了什么，用大白话，一件一句。

## 在哪个项目

不在项目里

## 能动哪几处

- ~/Documents/日报

## 做完写在哪

~/Documents/日报/<日期>.md，一天一份。

## 能不能上网查资料

不能

## 最多做几分钟

60
'''


def 认(字, 资料):
    """→ { 干（一句话说做什么，给画面用）, 项目（完整路径，没有是空的）, 能写: [完整路径], 上网, 最久, 模型 }。写得不对抛 不成，说清差什么。"""
    节 = {名.strip(): 内.strip() for 名, 内 in re.findall(r'^##[ \t]+(.+?)[ \t]*$\n?(.*?)(?=^##[ \t]|\Z)', 字, flags=re.M | re.S)}
    缺 = [x for x in 必须 if not 节.get(x)]
    if 缺:
        raise 不成(f'活单里还缺{"、".join(f"「## {x}」" for x in 缺)}', 400)
    return {'干': 头一句(节['做什么']), '项目': _项目(节.get('在哪个项目', '')), '能写': _能写(节['能动哪几处'], Path(资料).resolve()),
            '上网': _是不是(节.get('能不能上网查资料') or '不能'), '最久': _几分(节.get('最多做几分钟') or str(平常几分)), '模型': _模型(节.get('用哪个模型', ''))}


def _路(写的):
    return Path(写的.strip().strip('`「」').strip()).expanduser()


def _项目(写的):
    写的 = re.sub(r'^-\s*', '', 写的)
    if not 写的 or 写的.startswith(('不在', '没有', '无')):
        return ''
    路 = _路(写的.splitlines()[0])
    if not 路.is_absolute() or not 路.is_dir():
        raise 不成(f'「在哪个项目」写的 {路} 找不到。写完整路径，或者写「不在项目里」', 400)
    return str(路.resolve())


def _能写(写的, 资料):
    行们 = [re.sub(r'^-\s*', '', x.strip()) for x in 写的.splitlines() if x.strip().startswith('-')]
    if not 行们:
        if 写的.startswith('只写结果'):
            return []
        raise 不成('「能动哪几处」一处一行，「- 」开头，后面写完整路径；一处都不动就写「只写结果」', 400)
    出 = []
    for 路 in map(_路, 行们):
        if not 路.is_absolute():
            raise 不成(f'「能动哪几处」写的 {路} 不是完整路径。从 / 或者 ~ 写起', 400)
        if set(str(路)) & set('*?[]{}'):
            raise 不成(f'「能动哪几处」写的 {路} 带着 * ? [ ] 这样的符号，会多准出去几处。一处一处写明', 400)
        真 = 路.resolve()
        if not 真.exists():
            raise 不成(f'「能动哪几处」写的 {路} 找不到。要写新的文件夹，先建好', 400)
        为什么 = _不收(真, 资料)
        if 为什么:
            raise 不成(f'「能动哪几处」不能写 {路}：{为什么}。没人看着的时候只准动写明的那一小块', 400)
        出.append(str(真))
    return 出


def _不收(路, 资料):
    家 = Path.home().resolve()
    含 = lambda 大, 小: 大 == 小 or 大 in 小.parents                      # noqa: E731
    if 含(路, 家):
        return '太大了，整个家目录都在里面'
    if 含(路, 资料) or 含(资料, 路):
        return 'hioffice 自己的账和活单在里面'
    if not 含(家, 路):
        return '' if 路.parts[1:2] == ('Volumes',) and len(路.parts) > 3 else '不在你的家目录里，是系统的地方'
    段 = 路.relative_to(家).parts
    if 段[0] == 'Library' and not (len(段) > 2 and 段[1] in ('Mobile Documents', 'CloudStorage')):       # 这两个是 iCloud、网盘里用户自己的文件
        return '是系统和各个应用放东西的地方'
    藏 = next((x for x in 段 if x.startswith('.')), '')
    return f'「{藏}」是藏着的文件夹，钥匙和设置多半在里面' if 藏 else ''


def _是不是(写的):
    首 = 写的.splitlines()[0].strip()
    if 首.startswith(('不能', '不可以', '不', '否')):
        return False
    if 首.startswith(('能', '可以', '是')):
        return True
    raise 不成(f'「能不能上网查资料」写「能」或者「不能」，现在写的是「{首}」', 400)


def _几分(写的):
    中 = re.match(r'(\d+)', 写的)
    if not 中 or not 最短 <= int(中[1]) <= 最长:
        raise 不成(f'「最多做几分钟」写 {最短} 到 {最长} 之间的数，现在写的是「{写的.splitlines()[0]}」', 400)
    return int(中[1])


def _模型(写的):
    写的 = 写的.strip()
    if not 写的 or 写的.startswith(('默认', '不挑')):
        return ''
    名 = next((x for x in 模型们 if 写的.lower().startswith(x.lower())), None)
    if not 名:
        raise 不成(f'「用哪个模型」写 {"、".join(模型们)} 里的一个，或者不写', 400)
    return 名
