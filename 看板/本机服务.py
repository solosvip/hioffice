"""只在本机开的网页服务，看板（服务.py）和答题那一页（转接.py）共用的底子。"""
import socketserver
import sys
import traceback
from http.server import ThreadingHTTPServer

from 日志 import 记


class 本机服务(ThreadingHTTPServer):
    """标准库绑好端口后会反查主机名，DNS 慢时要卡几十秒；这里不反查。网页关了、断了不算出错，不记。"""
    daemon_threads = True

    def server_bind(self):
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)):
            记(traceback.format_exc())
