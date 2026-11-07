# 打磨用的预览：和普通预览一样把整个仓库当网页给浏览器看，多一件事——
# 页面右上角「调一调」里挑了哪个选项，记进 临时/打磨选择.json（进 git，随打磨的改动一起提交），AI 直接读这个文件，不用用户转述。
# 只听本机（127.0.0.1），不对外。用法：python3 工具/打磨预览.py [端口，默认 8796]
import json
import sys
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '临时' / '打磨选择.json'


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if unquote(self.path) != '/打磨选择':
            self.send_error(404)
            return
        try:
            n = int(self.headers.get('Content-Length', 0))
            got = json.loads(self.rfile.read(min(n, 10000)) or b'{}')
            page, key = str(got['page']), str(got['key'])
        except (ValueError, KeyError, TypeError):
            self.send_error(400)
            return
        OUT.parent.mkdir(exist_ok=True)
        try:
            data = json.loads(OUT.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            data = {}
        data.setdefault(page, {})[key] = {
            '选了': got.get('label'), '值': got.get('value'), '这一项': got.get('title'),
            '时间': time.strftime('%Y-%m-%d %H:%M:%S'),
        }
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
        self.send_response(204)
        self.end_headers()

    # 每次都让浏览器拿新文件：嵌在对比页里的方案页，强制刷新外层也不会重新拿它的脚本，改完会一直看到旧版
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):  # 不刷屏
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8796
    print(f'打磨预览：http://127.0.0.1:{port}/原型/我的办公室/index.html ，挑的选项记进 {OUT}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), partial(Handler, directory=str(ROOT))).serve_forever()
