"""总控手上的第二条命令：./定时（在它的家里，看板服务每次开起来时写好，见 派人入口.py）。这里只把话递给看板服务，核对、装、停都由服务来（定时的活.py）。

  定时 说明 | 加 … | 改 <名> … | 看 | 试 <名> | 停 <名>
"""
import argparse
import sys
from pathlib import Path

import 活单
from 派人 import 没成, 递

说明 = '''怎么定一件到点自己开工的活（都在你的家里跑。用户说「每天几点做什么」就是它）

1. 想清楚三样：几点做（北京时间）、做什么、除了写它自己的结果还能动哪几处。用户没说的你替他想好，能少动就少动。
2. 在你的家里写一份活单，照最下面的样子，「## 」开头的节名一个字别改。看活单的那位什么都不知道，也没人可问：
   要看哪几个文件夹写完整路径，写成什么样、写到哪一步算完，都写清楚。
   它做不了的，别写进去：上不了网，推不了代码，碰不到 Rex 和问答台，除了写明的那几处哪里都写不进。
3. 跟用户说一句：几点、做什么、能动哪几处、做完写在哪，问他行不行。他说行，才装：
   ./定时 加 --依据 "<抄一段用户的原话>" --名 写日报 --每 "每天 20:00" --活单 写日报.md
   几点能写成：每天 20:00；周一到周五 9:00、18:00；周一、周四 9:00；工作日 9:00；周末 10:00。还不会每月几号。
4. 以后：
   ./定时 看                                                     有哪几件、下一回什么时候、上一回成没成
   ./定时 试 写日报 --依据 "<原话>"                              现在就跑一回，不等到点
   ./定时 改 写日报 --依据 "<原话>" --每 "每天 21:00"            改几点；改做什么用 --活单 <新写的那份>
   ./定时 停 写日报 --依据 "<原话>"                              不再跑。活单和以前的结果都留着
   加、改、试、停都要用户说过，不能是你自己想的。别直接去改装好的那份活单，也别自己动系统的定时。

到点它自己开一个窗口做，做完自己关，不叫醒你。用户问起来就 ./定时 看。

活单的样子：

''' + 活单.样子


def 参数():
    总 = argparse.ArgumentParser(prog='定时', description='到点自己开工的活，只走这一条。先看：定时 说明')
    子 = 总.add_subparsers(dest='做', required=True)
    子.add_parser('说明')
    子.add_parser('看')
    加 = 子.add_parser('加')
    for 名 in ('依据', '名', '每', '活单'):
        加.add_argument(f'--{名}', required=True)
    for 做 in ('改', '试', '停'):
        一 = 子.add_parser(做)
        一.add_argument('名')
        一.add_argument('--依据', required=True)
        if 做 == '改':
            一.add_argument('--每')
            一.add_argument('--活单')
    return 总


def 主(家, 参们):
    参 = 参数().parse_args(参们)
    if 参.做 == '说明':
        print(说明)
        return 0
    料 = {k: v for k, v in vars(参).items() if k != '做' and v}
    try:
        if '活单' in 料:
            料['活单'] = Path(料['活单']).expanduser().read_text(encoding='utf-8')
        print(递(家, 'timer/' + {'加': 'add', '改': 'change', '看': 'see', '试': 'try', '停': 'stop'}[参.做], 料)['话'])
        return 0
    except (OSError, ValueError) as e:
        print(f'活单读不出来：{e}')
    except 没成 as e:
        print(e)
    return 1


if __name__ == '__main__':
    sys.exit(主(Path(sys.argv[1]), sys.argv[2:]))
