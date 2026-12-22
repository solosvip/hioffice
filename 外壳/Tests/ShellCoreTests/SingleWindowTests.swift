import Foundation
import Testing
import WebKit

@testable import ShellCore

@Suite("网页自己开新窗口") @MainActor struct SingleWindowTests {
  /// 等到 `done` 成立；两秒还不成立就由后面的断言报错。
  private func wait(for done: () -> Bool) async throws {
    for _ in 0..<200 where !done() { try await Task.sleep(for: .milliseconds(10)) }
  }

  @Test("window.open 也交回来照链接的规矩办，不能悄悄没反应") func scripted() async throws {
    let window = SingleWindow()
    var asked: [String] = []
    window.follow = { asked.append($0.url?.absoluteString ?? "") }
    let web = WKWebView()
    web.uiDelegate = window
    web.loadHTMLString("<p>页", baseURL: URL(string: "http://127.0.0.1:1/"))
    try await wait { !web.isLoading }
    _ = try await web.evaluateJavaScript("window.open('https://example.com/x', '_blank', 'noreferrer'); 0")
    try await wait { !asked.isEmpty }
    #expect(asked == ["https://example.com/x"])
  }
}
