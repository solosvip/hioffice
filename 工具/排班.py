"""流程文件（.github/workflows/）里排了哪几台机器、每台跑哪几份：叫跑的 云上跑.py、盯着大家的 等大家.py 都从这儿读，不各写一份。"""
import json
import re
from pathlib import Path

流程夹 = Path(__file__).resolve().parent.parent / '.github/workflows'


def 排了哪几台(文件):
    """一项一台，一台上可以同时跑几份（空格隔开）。检查.yml 是一行一台的清单，合并后走查.yml 是一串 ["外壳","走查内核"]"""
    文 = (流程夹 / 文件).read_text(encoding='utf-8')
    清单 = re.search(r'^( +)parts:\n((?:\1  - .*\n)+)', 文, re.M)
    if 清单:
        return re.findall(r'^ +- (\S.*?)\s*$', 清单[2], re.M)
    return json.loads(re.search(r"'(\[.*?\])'", 文, re.S)[1])
