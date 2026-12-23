#!/usr/bin/env python3
"""叫 GitHub 跑检查，本机只等结果。测试一份都不在本机跑（用户 2026-12-23 定：这台电脑上同时有十几个 AI 在干活）。

    python3 工具/云上跑.py 走查长河 走查两版    只跑这几份（有哪些份、各管什么，看 工具/跑检查.sh 开头）
    python3 工具/云上跑.py                      Linux 上的全跑，等于开 PR 时那一轮

外壳、走查内核、走查内核两版 只有 Mac 上跑得了，要写明才跑；Mac 只有几台，常要排队。
跑的是已经推上去的这条分支，没提交、没推的改动 GitHub 看不到，会先拦下。
每跑完一份说一句过没过、跑了几秒；没过的把打叉的那几行印出来，截图在那一轮的网页上能下载。
有一份没过，退出码是 1。放后台跑，等的时候接着写别的。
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
隔几秒 = float(os.environ.get('云上跑_隔几秒', 6))


def 问(*话):
    果 = subprocess.run(话, cwd=根, capture_output=True, text=True)
    if 果.returncode:
        sys.exit(f"{' '.join(话[:3])} 没成：{(果.stderr or 果.stdout).strip()[:300]}")
    return 果.stdout.strip()


def 有哪些份():
    表 = (根 / '工具/跑检查.sh').read_text(encoding='utf-8').split('case ${1%%:*} in', 1)[1].split('esac', 1)[0]
    return re.findall(r'^    ([^\s*()]+)\) ', 表, re.M)


def 流程里的(文件):
    """那份流程平时跑哪几台，一项一台（一台上可以同时跑几份，空格隔开）"""
    文 = (根 / '.github/workflows' / 文件).read_text(encoding='utf-8')
    return json.loads(re.search(r"inputs\.parts \|\| '(\[.*?\])'", 文, re.S)[1])


def 分台(份们):
    """{流程: 哪几台}：走查、护栏、看板各占一台，平时就分给几台走的照样分；几秒的并在一台上；Mac 上才跑得了的归另一份流程"""
    只在Mac = 流程里的('合并后走查.yml')
    小的 = [x for x in 份们 if not x.startswith('走查') and x not in ('护栏', '看板') and x not in 只在Mac]
    平时 = 流程里的('检查.yml')
    大的 = [台 for x in 份们 if x not in 小的 and x not in 只在Mac for 台 in [y for y in 平时 if y.startswith(f'{x}:')] or [x]]
    台们 = {'检查.yml': ([' '.join(小的)] if 小的 else []) + 大的, '合并后走查.yml': [x for x in 份们 if x in 只在Mac]}
    return {流程: 台 for 流程, 台 in 台们.items() if 台} if 份们 else {'检查.yml': []}


def 先核对(份们):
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
    只跑 = ['-f', f'parts={json.dumps(台们, ensure_ascii=False)}'] if 台们 else []
    找到 = re.search(r'/runs/(\d+)', 问('gh', 'workflow', 'run', 流程, '--ref', 支, *只跑))
    if not 找到:
        sys.exit(f'叫了 GitHub 开跑，但没拿到是哪一轮。看这里：gh run list --branch {支}')
    return 找到[1]


def 几秒(份):
    从, 到 = (datetime.fromisoformat(份[k].replace('Z', '+00:00')) for k in ('startedAt', 'completedAt'))
    return round((到 - 从).total_seconds())


def 打叉的(份):
    # 日志里带着颜色码，gh 不加这个参数就不给看
    文 = 问('gh', 'api', '--allow-escape-sequences', f"repos/{{owner}}/{{repo}}/actions/jobs/{份['databaseId']}/logs")
    话们 = [re.sub(r'^\S+Z ', '', re.sub(r'\x1b\[[0-9;]*m', '', 行)) for 行 in 文.splitlines()]
    return [x for x in 话们 if re.search('✗|没通过|Error|^FAIL', x)][:20] or 话们[-8:]


def 等(号们):
    """等这几轮都跑完 → (没过的那几份, 到哪个网页看)"""
    说过, 没过, 网页们, 还在跑 = set(), [], [], list(号们)
    while True:
        轮们 = [json.loads(问('gh', 'run', 'view', 号, '--json', 'status,conclusion,url,jobs')) for 号 in 还在跑]
        for 份 in (x for 轮 in 轮们 for x in 轮['jobs']):
            if 份['status'] != 'completed' or 份['name'] in 说过:
                continue
            说过.add(份['name'])
            过了 = 份['conclusion'] == 'success'
            print(f"{'✓' if 过了 else '✗'} {份['name']}  {几秒(份)} 秒", flush=True)
            if not 过了:
                没过.append(份['name'])
                print('\n'.join(f'    {x[:400]}' for x in 打叉的(份)), flush=True)
        for 号, 轮 in zip(list(还在跑), 轮们):
            if 轮['status'] == 'completed':
                还在跑.remove(号)
                if 轮['conclusion'] != 'success':
                    网页们.append(轮['url'])
        if not 还在跑:
            return 没过, 网页们
        time.sleep(隔几秒)


def main():
    份们 = sys.argv[1:]
    支 = 先核对(份们)
    从 = time.monotonic()
    号们 = [开跑(流程, 支, 台们) for 流程, 台们 in 分台(份们).items()]
    print(f"GitHub 上开跑了（{支}：{'、'.join(份们) or '全部'}），第 {'、'.join(号们)} 轮", flush=True)
    没过, 网页们 = 等(号们)
    用了 = f'从叫到完 {time.monotonic() - 从:.0f} 秒'
    if 网页们:
        sys.exit(f"━━ 没通过：{'、'.join(没过) or '中途停了'}（{用了}）  {'  '.join(网页们)}")
    print(f'━━ 全部通过（{用了}）')


if __name__ == '__main__':
    main()
