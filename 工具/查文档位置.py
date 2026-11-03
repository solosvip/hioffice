"""文档位置：仓库里的 .md 文档只能放在 工具/文档位置.txt 列的位置（AGENTS.md D 段「文档地图」落到本仓库的样子）。

提交前检查（工具/提交前检查.py）调用 查(路径们)：提交时查这次新增、改动、改名的文件，--all 时查仓库里全部受 git 管的文件；
只看 .md，代码里的注释不算文档。
"""

from pathlib import Path

清单路径 = Path(__file__).resolve().parent / '文档位置.txt'


def 读清单(text):
    """每行第一段是位置：写到文件名的只许这一个文件，以 / 结尾的是这个文件夹里（含子文件夹）都行；# 开头的是注释。"""
    return [行.split()[0] for 行 in text.splitlines() if 行.strip() and not 行.lstrip().startswith('#')]


def 允许(path, 位置们):
    return any(path.startswith(位置) if 位置.endswith('/') else path == 位置 for 位置 in 位置们)


def 查(路径们):
    位置们 = 读清单(清单路径.read_text(encoding='utf-8'))
    return ['%s：文档放在了文档地图之外。\n'
            '    怎么改：挪到 工具/文档位置.txt 列的位置；草稿、分析稿用完就删，不进仓库；确实需要新的一类文档，'
            '先跟用户商定，写进 AGENTS.md H 段，再加进 工具/文档位置.txt。' % p
            for p in 路径们 if p.endswith('.md') and not 允许(p, 位置们)]
