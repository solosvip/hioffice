"""假的 launchctl：测试只用它，绝不碰这台电脑真的定时。脾气照真的来（真装真到点的那一回在 GitHub 的 Mac 上走）：
没装过的拿不掉、叫不动；装着的不能再装；刚拿掉的头几回装会被拒（规矩['赖着']）；单子读不出来不收。

当程序跑：假系统定时.py <状态文件> <参数…>。状态：{'装着': {全名: {'单': 单子, '在跑': 假, '码': 0}}, '流水': [], '规矩': {}}
"""
import json
import os
import plistlib
import sys
from pathlib import Path


def 摆(文件, 样=None):
    Path(文件).write_text(json.dumps(样 or {'装着': {}, '流水': [], '规矩': {}}, ensure_ascii=False), encoding='utf-8')


def 看(文件):
    return json.loads(Path(文件).read_text(encoding='utf-8'))


def 程序(夹):
    """在 夹 里放一个叫得动的假 launchctl，返回它在哪；状态在旁边的 系统.json。"""
    夹 = Path(夹)
    摆(夹 / '系统.json')
    路 = 夹 / 'launchctl'
    路.write_text(f'#!/bin/sh\nexec "{sys.executable}" -B "{Path(__file__).resolve()}" "{夹 / "系统.json"}" "$@"\n', encoding='utf-8')
    路.chmod(0o755)
    return 路


def 演(样, 参):
    样['流水'].append(' '.join(参))
    做, 装着, 规矩 = 参[0], 样['装着'], 样['规矩']
    if 做 in 规矩.get('坏', []):
        return 5, f'{做} failed: 5: Input/output error'
    if 做 == 'list':
        return 0, 'PID\tStatus\tLabel\n' + ''.join(f'{4321 if x["在跑"] else "-"}\t{x["码"]}\t{名}\n' for 名, x in 装着.items())
    if 做 == 'bootstrap':
        单 = plistlib.loads(Path(参[2]).read_bytes())
        if 单['Label'] in 装着 or 规矩.get('赖着', 0) > 0:
            规矩['赖着'] = 规矩.get('赖着', 0) - 1
            return 5, 'Bootstrap failed: 5: Input/output error'
        装着[单['Label']] = {'单': 单, '在跑': False, '码': 0}
        return 0, ''
    名 = 参[1].rsplit('/', 1)[-1]
    if 名 not in 装着:
        return 113, f'Could not find service "{名}" in domain'
    if 做 == 'bootout':
        del 装着[名]
    else:
        装着[名]['在跑'] = True
    return 0, ''


if __name__ == '__main__':
    文件, 样 = Path(sys.argv[1]), 看(sys.argv[1])
    码, 话 = 演(样, sys.argv[2:])
    摆(文件.with_suffix('.tmp'), 样)
    os.replace(文件.with_suffix('.tmp'), 文件)
    print(话, end='', file=sys.stderr if 码 else sys.stdout)
    sys.exit(码)
