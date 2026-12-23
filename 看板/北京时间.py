"""画面上的日子和钟点一律是北京时间（用户 12-12 定），不管这台电脑设在哪个时区。时间戳一律是毫秒。"""
import datetime

北京 = datetime.timezone(datetime.timedelta(hours=8))
日 = 86400_000


def 毫秒(写的):
    """「2026-12-23T03:00:00Z」这种写法 → 毫秒。系统自带的 Python 3.9 不认结尾的 Z，换成它认的。"""
    return int(datetime.datetime.fromisoformat(写的.replace('Z', '+00:00')).timestamp() * 1000)


def 零点(时):
    """那一刻所在的那天，北京时间零点。"""
    return (时 + 8 * 3600_000) // 日 * 日 - 8 * 3600_000
