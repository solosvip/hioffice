import Foundation
import Testing

@testable import ShellCore

private func board(_ items: [(String, Bool, Int)], alerts: String = "全部", connected: Bool = true) throws -> Board {
  let waiting = items.map { #"{"号":"\#($0.0)","问":"选哪个","急":\#($0.1),"版本":\#($0.2),"谁":"w"}"# }.joined(separator: ",")
  let json = #"{"连上":\#(connected),"等你几件":\#(items.count),"提醒":"\#(alerts)","组":[{"名":"相册","楼":3,"在等你":[\#(waiting)]}]}"#
  return try JSONDecoder().decode(Board.self, from: Data(json.utf8))
}

@Suite("待办数字和通知") struct BoardNewsTests {
  @Test("一打开就在等的不叫，之后来的才叫，同一件只叫一次") func onlyNew() throws {
    var news = BoardNews()
    #expect(try news.take(board([("1", false, 1)])).isEmpty)
    #expect(try news.take(board([("1", false, 1), ("2", false, 1)])) == [Notice(id: "2", title: "相册 有事要你定", body: "选哪个")])
    #expect(try news.take(board([("1", false, 1), ("2", false, 1)])).isEmpty)
  }

  @Test("追问算新的一次") func followUp() throws {
    var news = BoardNews()
    _ = try news.take(board([("1", false, 1)]))
    #expect(try news.take(board([("1", false, 2)])).map(\.title) == ["相册 追问了一件事"])
  }

  @Test("照问答台设的范围叫：只叫急的、静音") func range() throws {
    for (alerts, expected) in [("卡住", ["2"]), ("静音", []), ("全部", ["2", "3"])] {
      var news = BoardNews()
      _ = try news.take(board([], alerts: alerts))
      #expect(try news.take(board([("2", true, 1), ("3", false, 1)], alerts: alerts)).map(\.id) == expected)
    }
  }

  @Test("断开又连回来，原来就在等的不再叫一遍；断开时图标上不写数字") func reconnect() throws {
    var news = BoardNews()
    _ = try news.take(board([("1", true, 1)]))
    #expect(try news.take(board([], connected: false)).isEmpty)
    #expect(try news.take(board([("1", true, 1)])).isEmpty)
    #expect(try BoardNews.badge(board([("1", true, 1)])) == "1")
    #expect(try BoardNews.badge(board([])) == nil)
    #expect(try BoardNews.badge(board([("1", true, 1)], connected: false)) == nil)
  }

  @Test("认得服务真发的那种快照") func sample() throws {
    let file = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../看板/测试/样例快照.json").standardizedFileURL
    let board = try JSONDecoder().decode(Board.self, from: Data(contentsOf: file))
    #expect(board.waitingCount == board.groups.flatMap(\.waiting).count)
  }
}

@Suite("网页要去哪") struct LinkRuleTests {
  @Test(arguments: [
    ("http://127.0.0.1:46200/原型/我的办公室/index.html", true, LinkRule.Verdict.stay), ("http://127.0.0.1:46201/?one=1", false, .stay),
    ("http://127.0.0.1:46201/?one=1", true, .browser), ("https://example.com/", true, .browser), ("file:///etc/hosts", true, .refuse),
    ("https://127.0.0.1:46200/", true, .browser), ("http://127.0.0.1.example.com:46200/", true, .browser), ("about:blank", true, .stay),
  ]) func verdicts(url: String, mainFrame: Bool, expected: LinkRule.Verdict) {
    #expect(LinkRule.verdict(URL(string: url), mainFrame: mainFrame, port: 46200) == expected)
  }
}

@Suite("实时推送") struct ServerEventsTests {
  @Test("一件事收齐才给，注释行不算") func events() {
    var events = ServerEvents()
    let got = [": ping", "", "event: 快照", "data: {\"a\":1}", "", "data: x"].compactMap { events.take($0) }
    #expect(got.map(\.event) == ["快照"] && got.map(\.data) == ["{\"a\":1}"])
  }
}
