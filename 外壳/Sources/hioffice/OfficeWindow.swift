import AppKit
import ShellCore
import WebKit

/// 看板的窗口：整个窗口都是网页，没有单独的标题栏，左上角留着系统的三个按钮（网页会让开）。
@MainActor final class OfficeWindow: NSObject, WKNavigationDelegate {
  private static let home = "/原型/我的办公室/index.html"
  /// base.css 的 --paper：网页出来前先铺这个颜色，不闪白。
  private static let paper = NSColor(srgbRed: 0xF6 / 255, green: 0xF5 / 255, blue: 0xF2 / 255, alpha: 1)
  private let window: NSWindow
  private let web: WKWebView
  private let panels = WebPanels()
  private let failure: FailureView
  private let stage: Stage
  private var port = 0
  private(set) var hasPage = false

  init(retry: @escaping () -> Void) {
    let configuration = WKWebViewConfiguration()
    configuration.userContentController.addUserScript(inAppMark())
    configuration.preferences.tabFocusesLinks = true
    web = WKWebView(frame: .zero, configuration: configuration)
    failure = FailureView(retry: retry)
    stage = Stage(page: web, cover: failure)
    window = QuietWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 900),
      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    super.init()
    window.title = "hioffice"
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.backgroundColor = Self.paper
    window.minSize = NSSize(width: 960, height: 640)
    window.isReleasedWhenClosed = false
    window.contentView = stage
    window.center()
    window.setFrameAutosaveName("看板")
    web.underPageBackgroundColor = Self.paper
    web.setValue(false, forKey: "drawsBackground")
    web.navigationDelegate = self
    web.uiDelegate = panels
    panels.follow = { [weak self] in self?.follow($0) }
    panels.window = window
    // 两页各带一条拖窗口的带子：网页收起来时，它身上那条跟着收
    for view in [web, failure] {
      let strip = DragStrip(over: view)
      view.addSubview(strip)
      strip.stick()
    }
  }

  func show() {
    if window.isMiniaturized { window.deminiaturize(nil) }
    if Settings.behind { window.orderBack(nil) } else { window.makeKeyAndOrderFront(nil) }
  }

  /// 打开「我的办公室」；`item` 是要直接打开的那一件（从系统通知点进来的）。已经在那一页就只换 `#`，不重开。
  func open(port: Int, item: String?) {
    stage.covered = false
    var target = URLComponents(string: "http://127.0.0.1:\(port)")!
    target.path = Self.home
    target.fragment = item.map { "查看=\($0)" }
    let same = hasPage && self.port == port && web.url?.path() == target.url?.path()
    self.port = port
    if same, let item {
      Task { _ = try? await web.callAsyncJavaScript("location.hash = '查看=' + item", arguments: ["item": item], contentWorld: .page) }
    } else if !same, let url = target.url {
      hasPage = true
      web.load(URLRequest(url: url))
    }
  }

  func showFailure(_ said: String) {
    hasPage = false
    failure.say(said)
    stage.covered = true
  }

  // —— 菜单里的几样 ——
  @objc func goHome(_ sender: Any?) { show(); if port > 0 { open(port: port, item: nil) } }
  @objc func reloadPage(_ sender: Any?) { web.reload() }
  @objc func actualSize(_ sender: Any?) { web.pageZoom = 1 }
  @objc func zoomIn(_ sender: Any?) { web.pageZoom = min(web.pageZoom * 1.1, 2) }
  @objc func zoomOut(_ sender: Any?) { web.pageZoom = max(web.pageZoom / 1.1, 0.5) }

  // —— 网页要去哪（规则在 LinkRule） ——
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
    let mainFrame = action.targetFrame?.isMainFrame ?? true   // 没有目标：网页要开新窗口
    switch LinkRule.verdict(action.request.url, mainFrame: mainFrame, port: port) {
    case .stay:
      if action.targetFrame == nil { webView.load(action.request); return .cancel }
      return .allow
    case .browser: Browser.open(action.request.url!); return .cancel
    case .refuse: return .cancel
    }
  }

  // window.open 不经过上面那一步（要开新窗口的链接才经过），同样照 LinkRule 办
  private func follow(_ request: URLRequest) {
    switch LinkRule.verdict(request.url, mainFrame: true, port: port) {
    case .stay: web.load(request)
    case .browser: Browser.open(request.url!)
    case .refuse: break
    }
  }

  // 网页那个进程被系统收走了：重新打开，不留一片空白
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}
