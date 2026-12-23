#!/usr/bin/env python3
"""叫 GitHub 跑检查，本机只等结果。测试不在本机跑（用户 2026-12-23 定：这台电脑上同时有十几个 AI 在干活）。

    python3 工具/云上跑.py 走查长河 走查两版    只跑这几份（有哪些份、各管什么，看 工具/跑检查.sh 开头）
    python3 工具/云上跑.py                      外壳和走查全跑

跑的是已经推上去的这条分支，没提交、没推的改动 GitHub 看不到，会先拦下。
每跑完一份说一句过没过、跑了几秒；没过的把打叉的那几行印出来，截图在那一轮的网页上能下载。
有一份没过，退出码是 1。要等几分钟，放后台跑。
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

根 = Path(__file__).resolve().parent.parent
流程 = '合并后走查.yml'
隔几秒 = float(os.environ.get('云上跑_隔几秒', 15))


def 问(*话):
    果 = subprocess.run(话, cwd=根, capture_output=True, text=True)
    if 果.returncode:
        sys.exit(f"{' '.join(话[:3])} 没成：{(果.stderr or 果.stdout).strip()[:300]}")
    return 果.stdout.strip()


def 有哪些份():
    表 = (根 / '工具/跑检查.sh').read_text(encoding='utf-8').split('typeset -A command=(', 1)[1].split('\n)', 1)[0]
    return re.findall(r'^  (\S+) ["\']', 表, re.M)


def 先核对(份们):
    不认识 = [x for x in 份们 if x not in 有哪些份()]
    if 不认识:
        sys.exit(f"不认识的部分：{'、'.join(不认识)}（可选：{' '.join(有哪些份())}）")
    if 问('git', 'status', '--porcelain', '--untracked-files=no'):
        sys.exit('有没提交的改动，GitHub 上看不到。先提交、推上去再跑。')
    支 = 问('git', 'branch', '--show-current')
    if 问('git', 'ls-remote', 'origin', f'refs/heads/{支}').split('\t')[0] != 问('git', 'rev-parse', 'HEAD'):
        sys.exit(f'这条分支还没推上去，或者推上去的不是最新的。先推：git push -u origin {支}')
    return 支


def 开跑(支, 份们):
    只跑 = ['-f', f'parts={json.dumps(份们, ensure_ascii=False)}'] if 份们 else []
    找到 = re.search(r'/runs/(\d+)', 问('gh', 'workflow', 'run', 流程, '--ref', 支, *只跑))
    if not 找到:
        sys.exit(f'叫了 GitHub 开跑，但没拿到是哪一轮。看这里：gh run list --branch {支}')
    return 找到[1]


def 几秒(份):
    从, 到 = (datetime.fromisoformat(份[k].replace('Z', '+00:00')) for k in ('startedAt', 'completedAt'))
    return round((到 - 从).total_seconds())


def 打叉的(份):
    话们 = [re.sub(r'^\S+Z ', '', 行) for 行 in 问('gh', 'api', f"repos/{{owner}}/{{repo}}/actions/jobs/{份['databaseId']}/logs").splitlines()]
    return [x for x in 话们 if '✗' in x or '没通过' in x or 'Error' in x][:20] or 话们[-8:]


def 等(号):
    说过, 没过 = set(), []
    while True:
        轮 = json.loads(问('gh', 'run', 'view', 号, '--json', 'status,conclusion,url,jobs'))
        for 份 in 轮['jobs']:
            if 份['status'] != 'completed' or 份['name'] in 说过:
                continue
            说过.add(份['name'])
            过了 = 份['conclusion'] == 'success'
            print(f"{'✓' if 过了 else '✗'} {份['name']}  {几秒(份)} 秒", flush=True)
            if not 过了:
                没过.append(份['name'])
                print('\n'.join(f'    {x[:400]}' for x in 打叉的(份)), flush=True)
        if 轮['status'] == 'completed':
            return 没过, 轮
        time.sleep(隔几秒)


def main():
    份们 = sys.argv[1:]
    支 = 先核对(份们)
    号 = 开跑(支, 份们)
    print(f"GitHub 上开跑了（{支}：{'、'.join(份们) or '全部'}），第 {号} 轮", flush=True)
    没过, 轮 = 等(号)
    if 没过 or 轮['conclusion'] != 'success':
        sys.exit(f"━━ 没通过：{'、'.join(没过) or 轮['conclusion']}  {轮['url']}")
    print('━━ 全部通过')


if __name__ == '__main__':
    main()
