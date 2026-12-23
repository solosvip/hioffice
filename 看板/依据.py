"""每次派人都要挂在用户说过的一句话上。总控拿一段原话来，去它的对话记录里找：真是用户说的、24 小时以内的才算；它自己写的不算。
记录里每句都写着来头：用户的、别的 AI 发来的、后台命令跑完的，分得开。或者拿「问答台:<事号>」来：用 派人 问 发的、用户明确点了「开」的才算。

核不了的：这句话是不是真的在交代这件事。靠看得见兜底：画面上把这组人摆在那句话下面。另外，本机的程序往它输入框里打字，也会记成用户说的。

一条依据：{ 种: 原话|问答台, 键（同一句话一个，数一共开了几个用）, 话（用户说的整句，不是抄来的那段）, 时, 问（太短的话接的是哪一问） }
问答台的再加：组、目录、开几个、一共（用户点头时看到的就是这几样，开的时候要对得上）
"""
import json
import re
import unicodedata

from 对话记录 import 人写的, 人的话, 几时, 叫停, 字们
from 总控送话 import 去原话, 此刻
from 总控连线 import 不成
from 问用户 import 问到哪了

管多久 = 24 * 3600_000
太短 = 6                                   # 不到这么多个字的（「好」「做吧」），一翻一大把，等于没核
去问 = '拿不出用户说过的话，就先跑 ./派人 问，用户点了「开」再来'


def 归一(话):
    """只留字和数：抄的时候标点、空格、全角半角不一样不算错。"""
    return ''.join(c for c in unicodedata.normalize('NFKC', 话) if unicodedata.category(c)[0] in 'LN').lower()


def 用户说过的(文件):
    """一份对话记录里用户亲口说的每一句，早的在前：[(什么时候, 话, 它前面 AI 说的最后一段)]。"""
    出, 上 = [], ''
    if not 文件:
        return 出
    with open(文件, 'rb') as f:
        for 行 in f:
            if b'"human"' not in 行 and b'"assistant"' not in 行:          # 记录能长到几百 MB，用不上的行不去解
                continue
            try:
                条 = json.loads(行)
            except ValueError:
                continue
            if not isinstance(条, dict) or 条.get('isSidechain'):
                continue
            if 条.get('type') == 'assistant':
                上 = 字们((条.get('message') or {}).get('content')) or 上
                continue
            插 = 条.get('attachment') or {}                                 # 它忙的时候用户插的话，记成一条附件
            内, 来头 = (插.get('prompt'), 插.get('origin')) if 插.get('type') == 'queued_command' else ((条.get('message') or {}).get('content'), 条.get('origin'))
            话 = 去原话(人的话(内))
            if 话 and 人写的(来头) and not 话.startswith(('<', 叫停)):         # 尖括号开头的是 /clear 这类命令
                出.append((几时(条), 话, 上))
    return 出


def 核对(写的, 记录, 问过=(), 问答台='', 去问=去问, 刚说的够=太短):
    """总控写的依据 → 一条依据；对不上就说清为什么。刚说的够：用户最后说的那一句，几个字以上就算（说明是哪件事的，别处已经写着）。"""
    写的 = 写的.strip() if isinstance(写的, str) else ''
    if not 写的:
        raise 不成(f'没写依据。--依据 后面抄一段用户的原话；{去问}', 400)
    号 = re.fullmatch(r'问答台[:：]\s*(\S+)', 写的)
    return _问答台那件(号[1], 问过, 问答台) if 号 else _原话(写的, 用户说过的(记录), 去问, 刚说的够)


def _原话(写的, 们, 去问, 刚说的够):
    抄 = 归一(写的)
    们 = [x for x in 们 if 此刻() - x[0] <= 管多久]
    if len(抄) < 太短:
        末 = 们[-1] if 们 else None
        对上 = 抄 and 末 and 抄 in 归一(末[1])
        if 对上 and len(抄) >= 刚说的够:
            return {'种': '原话', '键': f'原话:{末[0]}', '话': 末[1][:300], '时': 末[0], '问': ''}
        if not 对上 or not re.search('[?？]', 末[2]):
            raise 不成(f'「{写的}」太短，对不上是哪件事。抄长一点，或者抄用户交代这件事的那句；{去问}', 403)
        问 = next(x for x in reversed(re.split(r'(?<=[?？])|\n', 末[2])) if x and x[-1] in '?？').strip()
        return {'种': '原话', '键': f'原话:{末[0]}', '话': 末[1][:300], '时': 末[0], '问': 问[-80:]}
    中 = next((x for x in reversed(们) if 抄 in 归一(x[1])), None)
    if not 中:
        raise 不成(f'这 24 小时里，用户没跟你说过「{写的[:60]}」。要一字不差地抄他的话，你自己写的、别的 AI 说的都不算；{去问}', 403)
    return {'种': '原话', '键': f'原话:{中[0]}', '话': 中[1][:300], '时': 中[0], '问': ''}


def _问答台那件(号, 问过, 问答台):
    行 = next((x for x in 问过 if x['号'] == 号), None)
    if not 行:
        raise 不成(f'问答台那件事（{号}）不是用 ./派人 问 发的，不算', 403)
    定, 答于, 补充 = 问到哪了(号, 问答台)
    if 定 != '开':
        尾 = f'，他写了：「{补充[:100]}」' if 补充 else ''
        raise 不成({'等着': '用户还没答，先别开', '撤了': '那张卡撤回了，或者后来改过，不算。重新问一次'}.get(定, f'用户没点「开」，不开{尾}'), 403)
    if 此刻() - 答于 > 管多久:
        raise 不成(f'用户是一天以前点的头，太久了。{去问}', 403)
    return {'种': '问答台', '键': f'问答台:{号}', '话': 行['做什么'], '时': 答于, '问': '', **{k: 行[k] for k in ('组', '目录', '开几个', '一共')}}
