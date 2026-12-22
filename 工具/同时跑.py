#!/usr/bin/env python3
"""一个目录里的 unittest 拆开同时跑：一个测试类一份，各开一个进程；加 --一条一份 就拆到每一条。
排着队跑的话，时间全花在等上（等端口放开、等几秒后的推送、等 git）；拆开以后只等最慢的那一份。
一个类里几条共用一次准备（setUpClass）的，别拆到每一条，不然每条都要重新准备一遍。
用法：python3 工具/同时跑.py <测试目录> [--从 <顶层目录>] [--一条一份]    任何一份没过，退出码是 1，并把它说的话全打出来。
"""
import argparse
import concurrent.futures
import os
import re
import subprocess
import sys
import time
import unittest

def 拆(目录, 顶层, 一条一份):
    """目录里每个测试类（或每一条测试）的完整名字。读不进来的文件 unittest 会给一个 _FailedTest，照样当一份跑，报错才不会漏。"""
    名们 = []
    def 走(套):
        for 件 in 套:
            if isinstance(件, unittest.TestSuite):
                走(件)
            else:
                名 = 件.id() if 一条一份 or type(件).__name__ == '_FailedTest' else f'{type(件).__module__}.{type(件).__qualname__}'
                名们.append(名.replace('unittest.loader._FailedTest.', ''))
    走(unittest.defaultTestLoader.discover(目录, top_level_dir=顶层))
    return list(dict.fromkeys(名们))


def 跑(名, 顶层):
    起 = time.monotonic()
    果 = subprocess.run([sys.executable, '-B', '-m', 'unittest', 名], cwd=顶层, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    话 = 果.stdout.decode('utf-8', 'replace')
    数 = re.search(r'^Ran (\d+) test', 话, re.M)
    return 名, 果.returncode == 0 and bool(数), int(数.group(1)) if 数 else 0, time.monotonic() - 起, 话


def main():
    参 = argparse.ArgumentParser(description='一个目录里的 unittest 拆开同时跑')
    参.add_argument('目录')
    参.add_argument('--从', default=None, help='测试按哪个目录算模块名，默认就是测试目录自己')
    参.add_argument('--一条一份', action='store_true', help='拆到每一条测试')
    参 = 参.parse_args()
    顶层 = os.path.abspath(参.从 or 参.目录)
    sys.path.insert(0, 顶层)
    sys.dont_write_bytecode = True
    名们 = 拆(os.path.abspath(参.目录), 顶层, 参.一条一份)
    if not 名们:
        print(f'{参.目录} 里一条测试都没找到')
        return 1
    起 = time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(4, 2 * (os.cpu_count() or 2))) as 池:
        果们 = list(池.map(lambda 名: 跑(名, 顶层), 名们))
    坏 = [果 for 果 in 果们 if not 果[1]]
    慢 = max(果们, key=lambda 果: 果[3])
    print(f'{sum(果[2] for 果 in 果们)} 条，拆成 {len(果们)} 份同时跑，{time.monotonic() - 起:.1f} 秒；最慢的是 {慢[0]}（{慢[3]:.1f} 秒）')
    for 名, _, _, _, 话 in 坏:
        print(f'没通过：{名}\n{话}')
    return 1 if 坏 else 0


if __name__ == '__main__':
    sys.exit(main())
