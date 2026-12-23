"""在真的 Mac 上装一件到点的活，等系统自己到点叫它，再拿掉。别的测试用的都是假的系统定时，这一份管的是「真系统认不认这份单子、几点算得对不对」。

只在 GitHub 的 Mac 上跑（外壳/跑测试.sh 叫它，和编译同时走）：它会往 ~/Library/LaunchAgents 里放一份单子，用户的电脑上不许放。
那台机器上没有 Rex，所以这一回一定没成；看的是到点那一刻它真被叫起来了、账上记下了。最多等一分多钟。
"""
import datetime
import os
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import 定时账  # noqa: E402
import 活单  # noqa: E402
import 装定时  # noqa: E402
from 北京时间 import 北京  # noqa: E402
from 总控送话 import 此刻  # noqa: E402

分 = 60_000


def 主():
    if sys.platform != 'darwin' or os.environ.get('GITHUB_ACTIONS') != 'true':
        print('跳过：真装一件到点的活，只在 GitHub 的 Mac 上跑')
        return 0
    资料 = Path(tempfile.mkdtemp()).resolve() / 'Application Support' / 'hioffice'
    点 = ((此刻() + 10_000) // 分 + 1) * 分                          # 下一个整分钟，至少留十秒给它装
    刻 = datetime.datetime.fromtimestamp(点 / 1000, 北京)
    活 = {'号': '0a1b2c3d', '名': '试装', '每': f'每天 {刻.hour}:{刻.minute:02d}', '依据': {'话': '试', '时': 1}, '加于': 1, '停于': 0, '按': '', '改于': 1,
         '试于': 0, '在做': None, '留着': None, '回们': []}
    系统, 账 = 装定时.系统定时(资料), 定时账.定时账(资料)
    定时账.结果夹(资料, 活).mkdir(parents=True)
    定时账.活单(资料, 活).write_text(活单.样子, encoding='utf-8')
    装定时.写小脚本(资料)
    try:
        with 账.拿着() as 表:
            表['活们'].append(活)
            assert 系统.对表(定时账.在用的(表), 此刻()) == [f'「试装」（{活["每"]}）重新装进系统的定时'], '没装上'
        assert 系统.名单() == {活['号']: False}, f'系统里该有它、没在跑：{系统.名单()}'
        print(f'装好了，等它 {活["每"]}（北京时间）自己跑起来')
        while not 账.读()['活们'][0]['回们'] and 此刻() < 点 + 分:
            time.sleep(1)
        日志 = 定时账.日志(资料, 活)
        字 = 日志.read_text(encoding='utf-8') if 日志.exists() else '（没有日志）'
        回们 = 账.读()['活们'][0]['回们']
        assert len(回们) == 1, f'到点没跑起来。日志：{字}'
        晚 = 回们[0]['始'] - 点
        assert 回们[0]['点'] == 点 and 0 <= 晚 < 30_000, f'跑的不是这个点：{回们[0]}，该是 {点}'
        assert not 回们[0]['成'] and 'Rex' in 回们[0]['话'], f'没有 Rex 的机器上该说缺它：{回们[0]}'
        print(f'到点晚了 {晚 / 1000:.1f} 秒跑起来，账上记的是：{回们[0]["话"]}')
        while any(系统.名单().values()):                           # 记完账到真退出还有一眨眼，正在跑的拿不掉
            time.sleep(.2)
    finally:
        系统.对表([], 此刻())
    assert 系统.装着的() == {} and 系统.名单() == {}, '拿掉以后还在'
    print('拿掉了，系统里什么都没留下')
    return 0


if __name__ == '__main__':
    sys.exit(主())
