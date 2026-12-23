"""画面上的日子和钟点一律是北京时间（用户 12-12 定），不管这台电脑设在哪个时区。时间戳一律是毫秒。"""
import datetime

北京 = datetime.timezone(datetime.timedelta(hours=8))
日 = 86400_000


def 零点(毫秒):
    """那一刻所在的那天，北京时间零点。"""
    return (毫秒 + 8 * 3600_000) // 日 * 日 - 8 * 3600_000
