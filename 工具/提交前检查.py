#!/usr/bin/env python3
"""提交前检查：有一条不过就不让提交，并说清楚哪个文件、什么问题、怎么改。

  一、文件行数：源码文件超过 900 行不行；超过 500 行的文件只许变短、不许变长。vendor/ 里的第三方库不查。
  二、文档位置：.md 文档只能放在 工具/文档位置.txt 列的位置，查法在 工具/查文档位置.py。

用法（在仓库根目录运行）：
  python3 工具/提交前检查.py          查这次要提交的文件（git add 过的），内容按要提交的版本查
  python3 工具/提交前检查.py --all    体检：查仓库里所有受 git 管的文件（行数只查 900 那条）

自动运行：.githooks/pre-commit 在每次 git commit 前调用 工具/跑检查.sh 快，再调用本脚本。
启用一次即可（在仓库根目录运行）：git config core.hooksPath .githooks
"""

import importlib.util
import subprocess
import sys
from pathlib import Path

仓库根 = Path(__file__).resolve().parent.parent
源码后缀 = ('.js', '.mjs', '.ts', '.tsx', '.jsx', '.css', '.html', '.py', '.sh', '.swift', '.glsl')
硬底线, 只许变短线 = 900, 500


def _查不查(path):
    """源码文件才查行数；vendor/ 里是原样拷进来的第三方库（比如 three.js），不算我们写的，不查。"""
    return path.endswith(源码后缀) and '/vendor/' not in '/' + path


def _git(*args, 允许失败=False):
    r = subprocess.run(('git',) + args, cwd=str(仓库根), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        if 允许失败:
            return None
        sys.exit('检查跑不下去：git %s 出错：%s' % (' '.join(args), r.stderr.decode('utf-8', 'replace').strip()))
    return r.stdout


def _文本(b):
    return None if b is None else b.decode('utf-8', 'replace')


def _行数(text):
    if not text:
        return 0
    return text.count('\n') + (0 if text.endswith('\n') else 1)


def _这次提交的改动():
    """[(状态字母, 路径, 改名前的路径或 None)]；状态：A 新增 M 修改 D 删除 R 改名 C 复制 T 类型变化。"""
    parts = _git('diff', '--cached', '--name-status', '-z', '-M').decode('utf-8', 'surrogateescape').split('\0')
    out, i = [], 0
    while i < len(parts) and parts[i]:
        状态 = parts[i][0]
        if 状态 in 'RC':
            out.append((状态, parts[i + 2], parts[i + 1]))
            i += 3
        else:
            out.append((状态, parts[i + 1], None))
            i += 2
    return out


def _受管文件():
    return [p for p in _git('ls-files', '-z').decode('utf-8', 'surrogateescape').split('\0') if p]


def _太长(path, n):
    return '%s：有 %d 行，超过 900 行的硬底线。\n    怎么改：按「一个文件只管一件事」拆成几个文件。' % (path, n)


def 查行数(全量, 改动):
    问题 = []
    if 全量:
        for path in _受管文件():
            p = 仓库根 / path
            if _查不查(path) and p.is_file():
                n = _行数(p.read_text(encoding='utf-8', errors='replace'))
                if n > 硬底线:
                    问题.append(_太长(path, n))
        return 问题
    for 状态, path, 旧路径 in 改动:
        if 状态 == 'D' or not _查不查(path):
            continue
        n = _行数(_文本(_git('cat-file', 'blob', ':' + path, 允许失败=True)))
        if n > 硬底线:
            问题.append(_太长(path, n))
        elif n > 只许变短线:
            旧 = _行数(_文本(_git('cat-file', 'blob', 'HEAD:' + (旧路径 if 状态 == 'R' else path), 允许失败=True)))
            if n > 旧:
                来历 = '原来 %d 行' % 旧 if 旧 else '这次新加的文件'
                问题.append('%s：有 %d 行（%s），超过 500 行还变长了。\n'
                          '    怎么改：超过 500 行的文件只许变短；要么拆开，要么先跟用户说明理由。' % (path, n, 来历))
    return 问题


def _载入(名):
    """载入 工具/ 里的另一个脚本（文件名是中文，不能直接 import）。"""
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(名, str(Path(__file__).resolve().parent / (名 + '.py')))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    全量 = '--all' in sys.argv[1:]
    改动 = [] if 全量 else _这次提交的改动()
    if 全量:
        要查文档 = _受管文件()
    else:
        要查文档 = [p for 状态, p, _ in 改动 if 状态 != 'D']
    问题 = 查行数(全量, 改动) + _载入('查文档位置').查(要查文档)
    if 问题:
        print('提交前检查没通过（%d 条）：' % len(问题))
        for q in 问题:
            print('  - ' + q)
        sys.exit(1)
    print('提交前检查通过（%s）' % ('全部文件' if 全量 else '这次提交的 %d 个文件' % len(改动)))


if __name__ == '__main__':
    main()
