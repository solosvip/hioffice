"""「全部检查」那一台跑的：和别的台同时开机，隔一会儿问一回 GitHub，别的每一台「跑检查」那一步都过了，它才算过。

不写成「等前面都完了再开机」（needs）：那样要多排一回队、多开一回机，每轮多花六七秒。
有一台没过、停了、没开起来，它马上算没过，不等剩下的；GitHub 一时答不上来就接着问，绝不当成过了。
机器用的那把钥匙一小时只许问 1000 次：还有台在排队时隔 4 秒问一回，都开跑了才隔 1 秒。
用法（只在 GitHub 上）：python3 工具/等大家.py <除了自己还有几台>
"""
import json
import os
import sys
import time
import urllib.request

自己, 那一步 = '全部检查', '跑检查'
最多等 = 840  # 秒。机器忙的时候，别的台可能排好几分钟的队


def 看(台们, 几台, 第几次=1):
    """这一刻各台怎样 → ('过' | '没过' | '等', 哪几台)：过，给空的；没过，给没过的；等，给还没完的"""
    别的 = [台 for 台 in 台们 if 台['name'] != 自己]
    没过, 还没 = [], []
    for 台 in 别的:
        步 = next((步 for 步 in 台.get('steps') or [] if 步['name'] == 那一步), {})
        # 收尾那几步（存东西、交日志）不算在检查里，不等它；没轮到检查就完了的（取代码就断了），看整台的结果
        果 = 步.get('conclusion') or 台.get('conclusion')
        if 果 == 'success':
            continue
        # 只重跑没过的那几台时，刚开始那一下 GitHub 还可能给上一回的老结果
        (没过 if 果 and 台.get('run_attempt', 1) >= 第几次 else 还没).append(台['name'])
    if 没过:
        return '没过', 没过
    if 还没 or len(别的) < 几台:
        return '等', 还没 or [f'还有 {几台 - len(别的)} 台没排上']
    return '过', []


def 隔(台们, 几台):
    """下一回隔几秒再问：都开跑了就问勤一点，好早一秒知道"""
    开跑 = [台 for 台 in 台们 if 台['name'] != 自己 and any(步['name'] == 那一步 and 步.get('status') != 'queued' for 步 in 台.get('steps') or [])]
    return 1 if len(开跑) >= 几台 else 4


def 问():
    址 = '{GITHUB_API_URL}/repos/{GITHUB_REPOSITORY}/actions/runs/{GITHUB_RUN_ID}/jobs?per_page=100'.format(**os.environ)
    话 = urllib.request.Request(址, headers={'Authorization': f"Bearer {os.environ['GH_TOKEN']}", 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(话, timeout=10) as 答:
        return json.load(答)['jobs']


def main():
    几台, 第几次, 从 = int(sys.argv[1]), int(os.environ.get('GITHUB_RUN_ATTEMPT', 1)), time.monotonic()
    上回 = None
    while time.monotonic() - 从 < 最多等:
        歇 = 4
        try:
            台们 = 问()
            怎样, 哪些 = 看(台们, 几台, 第几次)
            歇 = 隔(台们, 几台)
        except (OSError, ValueError, KeyError) as 错:
            怎样, 哪些 = '等', [f'GitHub 没答上来：{错}']
        if (怎样, 哪些) != 上回:
            print(f"{time.monotonic() - 从:5.1f} 秒  {怎样}  {'、'.join(哪些)}", flush=True)
            上回 = (怎样, 哪些)
        if 怎样 != '等':
            sys.exit(0 if 怎样 == '过' else f"没过：{'、'.join(哪些)}")
        time.sleep(歇)
    sys.exit(f"等了 {最多等} 秒还没完：{'、'.join(哪些)}")


if __name__ == '__main__':
    main()
