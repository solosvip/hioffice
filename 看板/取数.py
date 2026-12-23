"""读问答台的本机接口用的两样小工具：取一份 JSON 或一个文件，再一件一件转成看板要的样子（写坏的一件跳过）。"""
import json
import urllib.error
import urllib.request

直连 = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # 本机地址不走代理（电脑上可能开着代理软件）


def 取原样(网址, 超时):
    try:
        with 直连.open(网址, timeout=超时) as 回:
            return 回.read()
    except urllib.error.HTTPError as e:
        e.close()                             # 回错误码时连接还开着
        raise


def 取(网址, 超时):
    return json.loads(取原样(网址, 超时))


def 逐件(们, 转):
    出 = []
    for x in 们 or []:
        try:
            出.append(转(x))
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
    return 出
