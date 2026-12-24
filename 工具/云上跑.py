#!/usr/bin/env python3
"""叫 GitHub 跑检查，本机只等结果。测试一份都不在本机跑（用户 2026-12-23 定：这台电脑上同时有十几个 AI 在干活）。

    python3 工具/云上跑.py 走查长河 走查两版    只跑这几份（有哪些份、各管什么，看 工具/跑检查.sh 开头）
    python3 工具/云上跑.py                      Linux 上的全跑，等于开 PR 时那一轮
    python3 工具/云上跑.py --看                 不叫机器，只等这个提交已经在跑的那几轮：开了 PR 的分支推上去会自己跑，别再叫一遍

外壳、走查内核、走查内核两版、走查内核设置 只有 Mac 上跑得了，要写明才跑；Mac 只有几台，常要排队。写明了叫的，截图也留着，在那一轮的网页上下载。
跑的是已经推上去的这条分支，没提交、没推的改动 GitHub 看不到，会先拦下。
看进度走 GraphQL：这台电脑上的 AI 合用一个 GitHub 账号，gh run view 那一套一小时只能问 5000 次，2026-12-23 一早就问光过；这一套另算，
一小时 5000 点，带着批注问一次要 5 点，中午也问光了。所以平时不带批注，一次 1 点，哪台没过再单问它的。
GitHub 还是说问得太多了，就歇一会儿接着等，不当没过。
每跑完一份说一句过没过、跑了几秒；没过的把打叉的那几行印出来，截图在那一轮的网页上能下载。
有一份没过，退出码是 1；一直问不到、不知道过没过，是 2。放后台跑，等的时候接着写别的。
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

from 排班 import 排了哪几台

根 = Path(__file__).resolve().parent.parent
隔几秒 = float(os.environ.get('云上跑_隔几秒', 5))
歇几秒 = float(os.environ.get('云上跑_歇几秒', 20))        # GitHub 说问得太多了，隔这么久再问
最多歇 = float(os.environ.get('云上跑_最多歇', 20 * 60))   # 连着这么久都问不到，才不等了
查法 = '''query($owner: String!, $name: String!, $sha: GitObjectID!) { repository(owner: $owner, name: $name) { object(oid: $sha) { ... on Commit {
  checkSuites(last: 8, filterBy: {appId: 15368}) { nodes { status conclusion workflowRun { databaseId url workflow { name } }
    checkRuns(first: 60) { nodes { id name status conclusion startedAt completedAt } } } } } } } }'''
批注查法 = 'query($id: ID!) { node(id: $id) { ... on CheckRun { annotations(first: 3) { nodes { message annotationLevel } } } } }'


class 问不到(Exception):
    """GitHub 一直说问得太多了：过没过不知道，不能说成没过"""


说过歇了 = []


def 问(*话):
    头一回 = None
    while True:
        果 = subprocess.run(话, cwd=根, capture_output=True, text=True)
        if not 果.returncode:
            return 果.stdout.strip()
        错 = (果.stderr or 果.stdout).strip()
        if 话[0] != 'gh' or 'rate limit' not in 错.lower():
            sys.exit(f"{' '.join(话[:3])} 没成：{错[:300]}")
        头一回 = 头一回 or time.monotonic()                  # 一阵有一阵没有，同一分钟里问几回能成一回
        if time.monotonic() - 头一回 >= 最多歇:
            raise 问不到
        if not 说过歇了:
            说过歇了.append(True)
            print('GitHub 说问得太多了，歇一会儿接着等', flush=True)
        time.sleep(歇几秒)


def 有哪些份():
    表 = (根 / '工具/跑检查.sh').read_text(encoding='utf-8').split('case ${1%%:*} in', 1)[1].split('esac', 1)[0]
    return re.findall(r'^    ([^\s*()]+)\) ', 表, re.M)


def 分台(份们):
    """{流程: 哪几台}：走查、护栏、看板各占一台，平时就分给几台走的照样分；几秒的并在一台上；Mac 上才跑得了的归另一份流程"""
    if not 份们:
        return {'检查.yml': []}
    只在Mac, 平时 = 排了哪几台('合并后走查.yml'), ' '.join(排了哪几台('检查.yml')).split()   # 一台上写着几份的拆开认，排在后头的那段也要叫到
    小的 = [x for x in 份们 if not x.startswith('走查') and x not in ('护栏', '看板') and x not in 只在Mac]
    大的 = [台 for x in 份们 if x not in 小的 and x not in 只在Mac for 台 in [段 for 段 in 平时 if 段.startswith(f'{x}:')] or [x]]
    台们 = {'只跑几份.yml': ([' '.join(小的)] if 小的 else []) + 大的, '合并后走查.yml': [x for x in 份们 if x in 只在Mac]}
    return {流程: 台 for 流程, 台 in 台们.items() if 台}


def 先核对(份们):
    if '全部检查' in 份们:                                   # 合并认的就是这个名字：没跑全也报一个「全部检查过了」，就混进主线了
        sys.exit('「全部检查」不单叫：什么都不写就是全跑。')
    不认识 = [x for x in 份们 if x.partition(':')[0] not in 有哪些份()]
    if 不认识:
        sys.exit(f"不认识的部分：{'、'.join(不认识)}（可选：{' '.join(有哪些份())}）")
    if 问('git', 'status', '--porcelain', '--untracked-files=no'):
        sys.exit('有没提交的改动，GitHub 上看不到。先提交、推上去再跑。')
    支 = 问('git', 'branch', '--show-current')
    if 问('git', 'ls-remote', 'origin', f'refs/heads/{支}').split('\t')[0] != 问('git', 'rev-parse', 'HEAD'):
        sys.exit(f'这条分支还没推上去，或者推上去的不是最新的。先推：git push -u origin {支}')
    return 支


def 开跑(流程, 支, 台们):
    """→ 这一轮的网址，最后一截是第几轮"""
    单 = json.dumps(台们, ensure_ascii=False)
    if len(f'只跑几份-refs/heads/{支}-{单}'.encode()) > 400:   # 只跑几份.yml 拿它当排队的组名，GitHub 只收 400 个字节：超了一台都不开，只说「流程文件有问题」
        sys.exit('一次叫得太多，GitHub 收不下：分两回叫；要全跑就什么都不写。')
    只跑 = ['-f', f'parts={单}'] if 台们 else []
    找到 = re.search(r'https://\S+/runs/\d+', 问('gh', 'workflow', 'run', 流程, '--ref', 支, *只跑))
    if not 找到:
        sys.exit(f'叫了 GitHub 开跑，但没拿到是哪一轮。看这里：gh run list --branch {支}')
    return 找到[0]


def 几秒(份):
    从, 到 = (datetime.fromisoformat(份[k].replace('Z', '+00:00')) for k in ('startedAt', 'completedAt'))
    return round((到 - 从).total_seconds())


def 打叉的(份):
    """跑检查.sh 把没过的那几行写成了批注；机器自己断了的，只有 GitHub 说的一句"""
    try:
        答 = json.loads(问('gh', 'api', 'graphql', '-f', f"id={份['id']}", '-f', f'query={批注查法}'))
    except 问不到:                                           # 没过是知道的，只是说不出哪几行
        return ['GitHub 说问得太多了，没拿到打叉的是哪几行，到网页上看']
    return [行 for 注 in 答['data']['node']['annotations']['nodes'] if 注['annotationLevel'] == 'FAILURE' for 行 in 注['message'].splitlines()][:20]


def 看(号, 要的轮):
    """这个提交上的哪几轮、每轮各台怎样；要的轮 不写就是全部"""
    答 = json.loads(问('gh', 'api', 'graphql', '-F', 'owner={owner}', '-F', 'name={repo}', '-f', f'sha={号}', '-f', f'query={查法}'))
    们 = [x for x in 答['data']['repository']['object']['checkSuites']['nodes'] if x and x['workflowRun']]
    for 轮 in 们:                                           # 机器刚排上的一两秒里，GitHub 给的名单会夹着空的一格；下回再问就有了
        轮['checkRuns']['nodes'] = [份 for 份 in 轮['checkRuns']['nodes'] if 份]
    return [x for x in 们 if not 要的轮 or str(x['workflowRun']['databaseId']) in 要的轮]


def 等(号, 要的轮):
    """等这个提交上的这几轮都跑完 → (没过的那几份, 到哪个网页看)"""
    说过, 没过 = set(), []
    while True:
        轮们 = 看(号, 要的轮)
        for 轮 in 轮们:
            for 份 in 轮['checkRuns']['nodes']:
                这份 = (轮['workflowRun']['databaseId'], 份['name'])
                if 份['status'] != 'COMPLETED' or 这份 in 说过:
                    continue
                说过.add(这份)
                过了 = 份['conclusion'] == 'SUCCESS'
                print(f"{'✓' if 过了 else '✗'} {份['name']}  {几秒(份)} 秒", flush=True)
                if not 过了:
                    没过.append(份['name'])
                    print(''.join(f'    {x[:400]}\n' for x in 打叉的(份)), end='', flush=True)
        if len(轮们) >= max(1, len(要的轮)) and all(轮['status'] == 'COMPLETED' for 轮 in 轮们):
            return 没过, [轮['workflowRun']['url'] for 轮 in 轮们 if 轮['conclusion'] != 'SUCCESS']
        time.sleep(隔几秒)


def 网页(提交):
    """这个提交上所有检查的那一页。没叫机器、只等着的时候，手上没有哪一轮的网址"""
    仓 = re.search(r'github\.com[:/](.+?)(?:\.git)?$', 问('git', 'remote', 'get-url', 'origin'))
    return f'https://github.com/{仓[1]}/commit/{提交}/checks' if 仓 else f'提交 {提交[:7]} 的检查那一页'


def main():
    份们, 只等 = [x for x in sys.argv[1:] if x != '--看'], '--看' in sys.argv
    支, 提交 = 先核对(份们), 问('git', 'rev-parse', 'HEAD')      # 等的时候本机可能又提交了新的，一直问开跑的这一个
    从, 要叫, 叫了 = time.monotonic(), {} if 只等 else 分台(份们), []
    try:
        for 流程, 台们 in 要叫.items():
            叫了.append(开跑(流程, 支, 台们))
        号们 = [x.rsplit('/', 1)[1] for x in 叫了]
        print(f"GitHub 上开跑了（{支}：{'、'.join(份们) or '全部'}），第 {'、'.join(号们)} 轮" if 号们 else f'等 {支} 这个提交已经在跑的几轮', flush=True)
        没过, 网页们 = 等(提交, 号们)
    except 问不到:
        怎样 = '不知道过没过' if len(叫了) == len(要叫) else '没叫成，过会儿再叫一遍'
        print(f"━━ {怎样}：GitHub 连着 {最多歇 / 60:.0f} 分钟都说问得太多了。到网页上看：{'  '.join(叫了) or 网页(提交)}", flush=True)
        sys.exit(2)
    用了 = f'从叫到完 {time.monotonic() - 从:.0f} 秒'
    if 网页们:
        sys.exit(f"━━ 没通过：{'、'.join(没过) or '中途停了'}（{用了}）  {'  '.join(网页们)}")
    print(f'━━ 全部通过（{用了}）')


if __name__ == '__main__':
    main()
