"""提交前拷问（登记在 docs/agents/钩子登记册.md）：有新写的东西要提交，先逐条答几个问题，答全了才放行。

git_hook.py 在 git 的 prepare-commit-msg 那一关调这里。谁提交、命令怎么写（循环里、脚本里、-a、--no-verify）都要过这一关，
看到的就是这次真正要提交的内容，所以不用去认命令的字面。
第一次拒绝，问题写进 提交拷问/正在问/问题.md；AI 把回答逐条写进旁边的 回答.md，再提交一次，答全了放行，
问题和回答合成一份，收进主目录的 提交拷问/<日期>/，留着给用户翻。都在交换区里，不进 git。

只问新写的：git 自己合出来的（合并、摘取、变基、退回）照原样提交不问，手工改过的只问改过的那几份；
只改提交说明的、仓库的第一次提交（整套东西刚搬进来）也不问。
回答算不算数：问过以后写的才算；每条要有实在的字，不能几条写成一样；第 1 问要点到每个改动文件的名字。内容变了重新问。

为什么要它：行数检查只守得住底线，一个 300 行的文件管了三件事它看不出来；
而「改完自己检查一下」这种靠 AI 自觉的环节，实测都会衰减到 0——所以在提交那一刻由机器来问。
直接运行这个文件什么都不做：早先开着的 AI 窗口，还会照旧配置在每条命令之前叫它一声。
"""
from __future__ import annotations

import contextlib
import datetime
import hashlib
import itertools
import os
import re
import sys
from typing import Dict, List, Tuple

import guard_config
from file_lines import collect_changes, describe_change
from guard_git import current_branch, has_commit, main_root, merged_tree, parse_name_status, run_git, try_git
from hook_runtime import block_with

HOOK_NAME = '提交前拷问'
FOLDER = '提交拷问'  # 在交换区里
ASKING = '正在问'
SHORTEST_ANSWER = 8  # 一条回答至少几个字（不算标点空格）：「是」「没有」「已检查」都不够
NAME_EACH_UP_TO = 20  # 改动的文件不超过这么多个，第 1 问要一个个点名；再多的，说到它所在的文件夹也算
SHOWN_FILES = 30  # 屏幕上最多列几个文件，全部的写在 问题.md 里


def questions(config) -> List[str]:
    return [
        '逐个列出改动的文件，每个用一句话说它管什么事。有没有一个文件在干几件不搭界的事？一句话说不清、要用「和」连起两件事的，就该拆。',
        f'哪些文件超过 {config.shrink_only_from} 行，或者比原来更长了？为什么不拆？',
        '这次新写的逻辑，项目里原来有没有类似的实现？你搜了哪些关键词？',
        '有没有直接引用别的模块内部的文件，或者让底层模块反过来依赖上层？',
        '新功能和修的 bug，各对应哪一条测试？没有测试的，说明为什么。',
        '有没有把密钥、密码、个人信息、正式环境的地址、本机的完整路径写进代码或数据？',
    ]


def review(workdir: str, message_path: str) -> None:
    """放行就返回；要问、没答全，就把话说清楚并以失败退出"""
    if not has_commit(workdir, 'HEAD'):
        return
    config = guard_config.load()
    message = _read(os.path.join(workdir, message_path))
    base = baseline(workdir, message)
    entries = parse_name_status(run_git(workdir, ['diff', '--cached', '--name-status', '-z', '-M', base]))
    if not entries:
        return
    asked = questions_for(entries, config)
    files = describe_files(workdir, entries, config)
    numbered = [f'{number}. {question}' for number, question in enumerate(asked, start=1)]
    desk = os.path.join(workdir, config.exchange_dir, FOLDER, ASKING)
    question_path, answer_path = os.path.join(desk, '问题.md'), os.path.join(desk, '回答.md')
    how = [f'把回答写进 {answer_path} ：每条用单独一行「## 题号」开头，回答写在它下面，不用在对话里再说一遍。',
           '写好以后，把刚才那条命令原样再执行一次，答全了就放行；要提交的内容变了会重新问。']

    content = run_git(workdir, ['diff', '--cached', '--raw', '--no-abbrev', '--no-renames', '-z', base])
    mark = f'<!-- {hashlib.sha256("".join([content, *asked]).encode("utf-8", "replace")).hexdigest()} -->'
    if not _read(question_path).startswith(mark):
        os.makedirs(desk, exist_ok=True)
        _write(question_path, '\n'.join([mark, '', '这次要提交的：', '', *(f'- {line}' for line in files), '', *numbered]))
        more = [f'  ……还有 {len(files) - SHOWN_FILES} 个'] if len(files) > SHOWN_FILES else []
        _refuse('拷问', f'{len(entries)} 个文件', [
            f'【{HOOK_NAME}】先停一下，这次还没提交成。', '', '这次要提交的：', *(f'  {line}' for line in files[:SHOWN_FILES]), *more, '',
            '请逐条回答。每一条都说出具体内容（文件名、职责、搜过的词、测试名），不能只答「是」「否」或「已检查」；第 1 问要点到每个文件的名字：',
            *numbered, '', *how, f'上面要是没显示全，问题全文在这里：{question_path}'])

    written = os.path.isfile(answer_path)
    fresh = written and os.stat(answer_path).st_mtime_ns >= os.stat(question_path).st_mtime_ns
    answers = read_answers(_read(answer_path), asked) if fresh else {}
    missing = lacking(answers, entries, asked)
    if missing:
        old = ['旁边那份回答是这次问之前写的，不算。'] if written and not fresh else []
        _refuse('没答全', f'第 {"、".join(str(number) for number, _ in missing)} 问', [
            f'【{HOOK_NAME}】还没答全，这次还没提交成。', *old, '还差：',
            *(f'{numbered[number - 1]}\n   ← {why}' for number, why in missing), '', *how])
    kept = keep(workdir, config, message, files, numbered, answers)
    sys.stderr.write(f'【{HOOK_NAME}】答全了，收在 {kept or "（没地方写，没收起来）"}\n跟用户只说要紧的：查出了什么、改了什么、有什么没做到。\n')
    os.remove(question_path)
    os.remove(answer_path)
    with contextlib.suppress(OSError):
        os.removedirs(desk)  # 空了的文件夹顺手收掉


def baseline(workdir: str, message: str) -> str:
    """和什么比，差出来的才是新写的：平常是上一个提交；合并、摘取、变基、退回的时候，是 git 自己合出来的样子"""
    def noted(name):
        return try_git(workdir, ['rev-parse', '-q', '--verify', name])

    rebase_log = run_git(workdir, ['rev-parse', '--git-path', 'rebase-merge/done']).strip()
    last_step = _read(os.path.join(workdir, rebase_log)).strip().rpartition('\n')[2]
    step = re.match(r'\w+ (?:-[cC] )?([0-9a-f]{7,})', last_step)  # 变基走到哪一步：「pick 提交号 …」「fixup 提交号 …」
    said = re.search(r'^This reverts commit ([0-9a-f]{40,})', message, re.MULTILINE)  # 顺利退回时，git 只在说明里留这一句
    merging, picked = noted('MERGE_HEAD'), noted('CHERRY_PICK_HEAD') or (step and step[1])
    undone = noted('REVERT_HEAD') or (said and said[1])
    made = None
    if merging:
        made = merged_tree(workdir, ['HEAD', merging])
    elif picked:
        made = merged_tree(workdir, [f'--merge-base={picked}^', 'HEAD', picked])
    elif undone:
        made = merged_tree(workdir, [f'--merge-base={undone}', 'HEAD', f'{undone}^'])
    return made or 'HEAD'


def questions_for(entries: List[dict], config) -> List[str]:
    asked = questions(config) + config.commit_questions
    if any(config.is_ui(entry['path']) for entry in entries if entry['status'] != 'D'):
        asked.append(config.ui_question)
    return asked


def describe_files(workdir: str, entries: List[dict], config) -> List[str]:
    """一个文件一行：「src/a.py：100 → 101 行」"""
    counted = {change.path: describe_change(change) for change in collect_changes(workdir, staged=True, config=config)}

    def note(entry):
        if entry['status'] == 'D':
            return '（已删除）'
        return '（和上一个提交一样）' if config.is_source(entry['path']) else '（非源码，不计行数）'

    return [counted.get(entry['path']) or entry['path'] + note(entry) for entry in entries]


def read_answers(text: str, asked: List[str]) -> Dict[int, str]:
    """「## 题号」一行起一条，写在它下面的才是回答；照抄下来的问题不算"""
    answers: Dict[int, str] = {}
    current = 0
    for line in text.splitlines():
        head = re.match(r'##\s*(?:第\s*)?(\d+)(?!\d)', line)
        if head:
            current = int(head[1])
            continue
        for question in asked:
            line = line.replace(question, '')
        answers[current] = answers.get(current, '') + line + '\n'
    return answers


def lacking(answers: Dict[int, str], entries: List[dict], asked: List[str]) -> List[Tuple[int, str]]:
    """还差哪几问：[(题号, 差什么)]，答全了是空的"""
    out: List[Tuple[int, str]] = []
    seen: Dict[str, int] = {}
    for number in range(1, len(asked) + 1):
        words = re.sub(r'[\W_]+', '', answers.get(number, ''))
        missed = unnamed(entries, answers.get(number, '')) if number == 1 else []
        if len(words) < SHORTEST_ANSWER:
            out.append((number, '没写，或者太短'))
        elif words in seen:
            out.append((number, f'和第 {seen[words]} 条写成一样'))
        elif missed:
            out.append((number, f'没点到名：{"、".join(missed[:10])}' + (f' 等 {len(missed)} 个' if len(missed) > 10 else '')))
        seen.setdefault(words, number)
    return out


def unnamed(entries: List[dict], answer: str) -> List[str]:
    """第 1 问里没点到名的文件。写不写后缀都算；文件多的时候，说到它所在的文件夹也算"""
    def named(path):
        folder, name = os.path.split(path)
        words = [name, os.path.splitext(name)[0]] + (folder.split('/') if len(entries) > NAME_EACH_UP_TO else [])
        return any(word and word in answer for word in words)
    return [entry['path'] for entry in entries if not named(entry['path'])]


def keep(workdir: str, config, message: str, files: List[str], numbered: List[str], answers: Dict[int, str]) -> str:
    """问题和回答合成一份，收进主目录里那天的文件夹，文件名是几点几分加提交标题。返回收在哪"""
    title = next((line.strip() for line in message.splitlines() if line.strip() and not line.startswith('#')), '没写标题')
    now = datetime.datetime.now()
    name = f'{now:%H%M} ' + ' '.join(re.sub(r'[\\/:*?"<>|\x00-\x1f]', ' ', title).split())[:50]
    body = [f'# {title}', '', f'{now:%Y-%m-%d %H:%M}，分支 {current_branch(workdir) or "（没在分支上）"}，在 {os.path.basename(workdir)} 里提交的。', '',
            *(f'- {line}' for line in files)]
    for number, question in enumerate(numbered, start=1):
        body += ['', f'## {question}', '', answers[number].strip()]
    for root in (main_root(workdir), workdir):  # 关在沙箱里的 AI 写不进主目录，那就收在它自己的工作区
        folder = os.path.join(root, config.exchange_dir, FOLDER, f'{now:%Y-%m-%d}')
        with contextlib.suppress(OSError):
            os.makedirs(folder, exist_ok=True)
            tails = itertools.chain([''], (f'-{n}' for n in itertools.count(2)))
            path = next(path for path in (os.path.join(folder, f'{name}{tail}.md') for tail in tails) if not os.path.exists(path))
            _write(path, '\n'.join(body))
            return path
    return ''


def _refuse(event: str, detail: str, lines: List[str]) -> None:
    block_with(HOOK_NAME, event, detail, '\n'.join(lines), exit_code=1)


def _read(path: str) -> str:
    try:
        with open(path, encoding='utf-8', errors='replace') as handle:
            return handle.read()
    except OSError:
        return ''


def _write(path: str, text: str) -> None:
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(text + '\n')
