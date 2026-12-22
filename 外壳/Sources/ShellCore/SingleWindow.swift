import WebKit

/// 网页自己开新窗口（window.open，问答台没能叫起 Chrome 时就走这条）：应用里只有一个窗口，不另开，
/// 把要去的地址交回给 `follow`，照链接的规矩办。
@MainActor open class SingleWindow: NSObject, WKUIDelegate {
  public var follow: ((URLRequest) -> Void)?

  public func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction,
                      windowFeatures: WKWindowFeatures) -> WKWebView?
  {
    follow?(action.request)
    return nil
  }
}
