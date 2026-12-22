import Foundation

/// 网页要去一个地址时怎么办：看板自己的页面在窗口里走，真网站交给浏览器，其余不去。
public enum LinkRule {
  public enum Verdict: Equatable, Sendable { case stay, browser, refuse }

  /// `mainFrame`：换的是整个窗口。嵌在里面的（答题那一页、原型）随它去：能嵌什么由那一页自己管。
  public static func verdict(_ url: URL?, mainFrame: Bool, port: Int) -> Verdict {
    guard let url, let scheme = url.scheme?.lowercased() else { return .refuse }
    if !mainFrame { return .stay }
    guard scheme == "http" || scheme == "https" else { return url.absoluteString == "about:blank" ? .stay : .refuse }
    let own = scheme == "http" && ["127.0.0.1", "localhost"].contains(url.host() ?? "") && url.port == port
    return own ? .stay : .browser
  }
}
