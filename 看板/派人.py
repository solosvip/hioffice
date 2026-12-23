"""总控手上那一条命令：./派人（在它的家里，看板服务每次开起来时写好，见 派人入口.py）。这里只把话递给看板服务，数、开、关都由服务来。

  派人 说明 | 开 … | 看 | 问 … | 关 <谁>          守门 是给它家里的钩子用的（守门.py）
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from 取数 import 直连

隔 = 15                                    # 盯着的时候几秒看一眼
说明 = '''怎么派人（都在你的家里跑。这是 hioffice 给你开人的正门，用户交代了就直接跑）

1. 定下来：这个小组叫什么、开在哪个项目、几个人、谁当组长、各做什么。用户说了的照办，没说的你定，回话里写明。
2. 给每个人写一份派活文档，照 ~/AI在岗登记/说明.md 的「派活」写，连索引一起。窗口名是「组名-人名」，「发给：」就写它；
   「可以动」写明能动哪些目录；要改代码的，让他自己建工作区；最后留一节「## 结果」。
   组长那份另外写明：组里有谁、各自的文档在哪、最后由他验收、合到一起；等组员的时候先收工，别用 sleep 睡着等，睡着时谁的话都收不到。
   组员那份另外写明：写完「结果」，给组长发一句消息。
3. 开：
   ./派人 开 --依据 "<抄一段用户交代这件事的原话>" --组 官网首页 --目录 <项目主目录> --组长 小禾=<文档> --人 小满=<文档> --人 小雨=<文档>
   用户点名了模型才加 --模型 Haiku（能写 Fable、Opus、Sonnet、Haiku）。同时最多开 4 个。
4. 盯：不用你守着，也不用隔一阵去看，说完就收工。有人交了、停太久了、停在要用户点头的地方了，hioffice 会叫醒你，写明是谁、该怎么办。
   要跟他说话，发跨窗口消息，收件人写窗口名；要改要求，先另写一份文档。停在要用户点头的地方，你不能替用户点。
5. 关：看过「结果」没问题，./派人 关 官网首页-小满。用户在里面说过话的关不了，请用户自己关。
   不要他做了，写明为什么：./派人 关 官网首页-小满 --为什么 "用户说不做了"。他还在忙的话，你发条消息叫他停下，他一停 hioffice 就关掉他，不用你等。
   又要他接着做了：./派人 关 官网首页-小满 --算了
6. 跟用户说一声：做成了什么、有什么要他试的。

一共要超过 4 个，或者是你自己想出来的活（他没交代过），先问用户：
   ./派人 问 --组 官网首页 --目录 <项目主目录> --几个 3 --做什么 "把首页换成新样子" --为什么 "你没交代过，我看到首页打开要 6 秒"
   问完就收工，他答了 hioffice 会叫醒你。他点了「开」才开，没点就是不开。'''


class 没成(Exception):
    pass


class 没开着(没成):
    pass


def 递(家, 做, 料=None):
    """递给看板服务，返回它回的。口令每回都现读：hioffice 重开过就换了。"""
    try:
        钥 = json.loads((家 / '.派人.json').read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        raise 没开着('hioffice 没开着，这条命令用不了。请用户打开 hioffice') from e
    身 = json.dumps({**(料 or {}), '格': os.environ.get('REX_BLOCK')}, ensure_ascii=False).encode()
    求 = urllib.request.Request(f'{钥["网址"]}/api/crew/{做}', 身, {'Content-Type': 'application/json', 'X-Hioffice-Crew': 钥['口令']})
    try:
        with 直连.open(求, timeout=180) as 回:
            return json.loads(回.read())
    except urllib.error.HTTPError as e:
        with e:
            码, 文 = e.code, e.read()
        try:
            话 = json.loads(文)['错']
        except (ValueError, KeyError, TypeError):
            话 = f'认不出 hioffice 回的话（{码}）'
        raise (没开着 if 码 == 401 else 没成)(话) from e          # 口令不对：那个端口上已经不是写这份口令的那个 hioffice 了
    except (OSError, ValueError) as e:
        raise 没开着('hioffice 没开着，这条命令用不了。请用户打开 hioffice') from e


def _总控还在():
    try:
        os.kill(int(os.environ.get('CLAUDE_PID') or os.getppid()), 0)
    except (OSError, ValueError):
        return False
    return True


def _是总控(家):
    """用户自己也可能在这个文件夹里开一个 Claude Code，钩子一样会跑：不是总控那一格的不管。总控刚开起来时，它在哪一格还没记下，等一等。"""
    for _ in range(10):
        try:
            if json.loads((家.parent / '总控.json').read_text(encoding='utf-8'))['格'] == os.environ.get('REX_BLOCK'):
                return True
        except (OSError, ValueError, KeyError, TypeError):
            pass
        time.sleep(隔 / 15)
    return False


def _要盯(家):
    """先看盘上的账：没派人、也没问着用户的时候，不去问谁，也不留在后台。"""
    from 人手账 import 问着的, 账, 还在的
    from 总控连线 import 不成
    try:
        表 = 账(家.parent).读()
    except 不成:
        return False
    return bool(还在的(表) or 问着的(表))


def 盯(家):
    """总控一收工就在后台等着，有事才回来，回来的话由 守门.py 递到它眼前；没事一直不出声：每叫醒一次都要花一次额度。
    只留最新的一条：换模型、重开过以后，新起的那条才连着现在这个总控。hioffice 关了就等它再开，总控退了就不等了。"""
    if not _要盯(家) or not _是总控(家):
        return ''
    牌, 我 = 家 / '.派人.盯', f'{os.getpid()} {time.time_ns()}'
    牌.write_text(我, encoding='utf-8')
    while True:
        try:
            得 = 递(家, 'wait')
        except 没开着:
            得 = {'话': '', '盯着': True}
        except 没成:
            return ''
        if 得['话'] or not 得['盯着']:
            return 得['话']
        for _ in range(15):
            time.sleep(隔 / 15)
            if not _总控还在() or 牌.read_text(encoding='utf-8') != 我:
                return ''


def _人(写的):
    叫, _, 文档 = 写的.partition('=')
    if not 叫 or not 文档:
        raise argparse.ArgumentTypeError(f'「{写的}」要写成 名字=<文档路径>')
    return {'叫': 叫.strip(), '文档': 文档.strip()}


def 参数():
    总 = argparse.ArgumentParser(prog='派人', description='总控派人，只走这一条。先看：派人 说明')
    子 = 总.add_subparsers(dest='做', required=True)
    子.add_parser('说明')
    开 = 子.add_parser('开')
    for 名 in ('依据', '组', '目录'):
        开.add_argument(f'--{名}', required=True)
    开.add_argument('--组长', type=_人)
    开.add_argument('--人', type=_人, action='append', dest='人们', default=[])
    开.add_argument('--模型')
    子.add_parser('看')
    问的 = 子.add_parser('问')
    for 名 in ('组', '目录', '做什么', '为什么'):
        问的.add_argument(f'--{名}', required=True)
    问的.add_argument('--几个', type=int, required=True, dest='开几个')
    关 = 子.add_parser('关')
    关.add_argument('谁')
    关.add_argument('--为什么', default='')
    关.add_argument('--算了', action='store_true')
    子.add_parser('守门').add_argument('哪道', choices=('动手前', '盯着'))
    return 总


def 办(家, 参):
    """→ (要说的话, 成没成)"""
    料 = {k: v for k, v in vars(参).items() if k != '做'}
    if 参.做 == '说明':
        return 说明, True
    得 = 递(家, {'开': 'open', '看': 'see', '问': 'ask', '关': 'close'}[参.做], 料)
    return 得['话'], 得.get('成', True)


def 主(家, 参们):
    参 = 参数().parse_args(参们)
    if 参.做 == '守门':
        import 守门
        return 守门.主(参.哪道, lambda: 盯(家), 家)
    try:
        话, 成 = 办(家, 参)
    except 没成 as e:
        话, 成 = str(e), False
    if 话:
        print(话, flush=True)
    return 0 if 成 else 1


if __name__ == '__main__':
    sys.exit(主(Path(sys.argv[1]), sys.argv[2:]))
