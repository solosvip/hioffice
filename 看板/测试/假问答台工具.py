"""假问答台：派人时问用户的测试只用它，绝不往用户正在用的问答台发。一件事一个文件，放在 ASK_DESK_HOME 指的文件夹里。

当程序跑（环境变量 HIOFFICE_ASK 指到这个文件）：认「提问 <单子> … --不等」「等 <事号> …」，打出来的话照真的抄。当模块用：起接口(测试, 夹) 开一个只读的网页接口。
"""
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote


def 读(夹, 号):
    return json.loads((Path(夹) / f'{号}.json').read_text(encoding='utf-8'))


def 写(夹, 号, 件):
    (Path(夹) / f'{号}.tmp').write_text(json.dumps(件, ensure_ascii=False), encoding='utf-8')
    os.replace(Path(夹) / f'{号}.tmp', Path(夹) / f'{号}.json')


def 答(夹, 号, 选=('A',), 补充='', 时间='', 状态='已提交'):
    写(夹, 号, {**读(夹, 号), '状态': 状态, '回答': {'时间': 时间 or time.strftime('%Y-%m-%dT%H:%M:%S+00:00', time.gmtime()), '卡片': {'c1': {'选': list(选), '补充': 补充}}}})


def 先问(夹, 号, 话):
    """用户还没定，先在那张卡上问了一句。"""
    写(夹, 号, {**读(夹, 号), '先问': {'话': 话, '领了': False}})


def 起接口(测, 夹):
    class 处理(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            try:
                码, 文 = 200, json.dumps(读(夹, unquote(self.path).rsplit('/', 1)[-1])).encode()
            except OSError:
                码, 文 = 404, b'{}'
            self.send_response(码)
            self.send_header('Content-Length', str(len(文)))
            self.end_headers()
            self.wfile.write(文)

    服 = ThreadingHTTPServer(('127.0.0.1', 0), 处理)
    threading.Thread(target=服.serve_forever, kwargs={'poll_interval': .05}, daemon=True).start()
    测.addCleanup(服.server_close)
    测.addCleanup(服.shutdown)
    return f'http://127.0.0.1:{服.server_address[1]}'


def 主(做, *参):
    夹 = os.environ['ASK_DESK_HOME']                          # 没写就报错：绝不去猜用户那个
    if 做 == '提问':
        单 = json.loads(Path(参[0]).read_text(encoding='utf-8'))
        if len(单['标题']) > 60:
            print('单子写法有问题，改好再发：\n  标题太长')
            return 1
        号, 选 = f'事{len(list(Path(夹).glob("*.json"))) + 1}', dict(zip(参[1::2], 参[2::2]))
        写(夹, 号, {'单子': {**单, '号': 号, '窗口': 选['--窗口'], '项目': 选['--项目']}, '状态': '等你处理', '回答': None})
        print(f'已发到问答台：「{单["标题"]}」，事号 {号}，项目 {选["--项目"]}')
        return 0
    号 = 参[0]
    while (件 := 读(夹, 号))['状态'] == '等你处理':
        if not 件.get('先问', {'领了': True})['领了']:
            print(f'【问答台】还没答，用户先问了一句：{件["先问"]["话"]}')
            写(夹, 号, {**件, '先问': {**件['先问'], '领了': True}})
            return 0
        time.sleep(.05)
    if 件['状态'] == '已提交':
        print(f'用户答了：{件["回答"]["卡片"]["c1"]["选"]}', flush=True)
        写(夹, 号, {**件, '状态': '已收到'})
    else:
        print('已经撤回，不用等了' if 件['状态'] == '已撤回' else f'这件事的回答已经被 别的 AI 领走了；要看内容用：看 {号}')
    return 0


if __name__ == '__main__':
    sys.exit(主(*sys.argv[1:]))
