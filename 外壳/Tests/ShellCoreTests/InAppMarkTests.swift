import Testing
import WebKit

@testable import ShellCore

@Suite("在应用里的记号") @MainActor struct InAppMarkTests {
  @Test("看板自己套着的页面每层都有，别处来的内容不动") func frames() async throws {
    let say = { (who: String) in "<script>parent.postMessage(['\(who)', document.documentElement.className], '*')</script>" }
    let configuration = WKWebViewConfiguration()
    configuration.userContentController.addUserScript(inAppMark())
    let web = WKWebView(frame: .zero, configuration: configuration)
    web.loadHTMLString("""
      <script>window.got = {}; addEventListener('message', (e) => { got[e.data[0]] = e.data[1]; });</script>
      <iframe srcdoc="\(say("同一家"))"></iframe><iframe sandbox="allow-scripts" srcdoc="\(say("别处"))"></iframe>
      """, baseURL: URL(string: "http://127.0.0.1:1/"))
    var seen = ""
    for _ in 0..<300 where !seen.contains("同一家") || !seen.contains("别处") {
      try await Task.sleep(for: .milliseconds(10))
      seen = (try? await web.evaluateJavaScript("JSON.stringify([document.documentElement.className, window.got])") as? String) ?? ""
    }
    #expect(seen.hasPrefix(#"["in-app",{"#))
    #expect(seen.contains(#""同一家":"in-app""#))
    #expect(seen.contains(#""别处":"""#))
  }
}
