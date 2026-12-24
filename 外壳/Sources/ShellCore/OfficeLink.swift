import Foundation

/// 「我的办公室」窗口这一下要看什么、怎么过去。点菜单栏、点通知、按 ⌘, 都照这里。
public struct OfficeLink: Equatable {
  public enum Goal: Equatable {
    case home
    case item(String)  // 点通知：直接打开那一件要定的事
    case settings  // 菜单「设置…」：网页认 `#设置`
  }

  public enum Step: Equatable {
    case load(URL)  // 窗口里是别的页：整页打开
    case hash(String)  // 已经在这一页：只改 `#`，不重新加载
    case stay
  }

  public static let home = "/原型/我的办公室/index.html"

  /// `current` 是窗口里现在开着的网址，还没装过页面给 nil。
  public static func step(to goal: Goal, port: Int, current: URL?) -> Step {
    var target = URLComponents(string: "http://127.0.0.1:\(port)")!
    target.path = home
    let fragment: String? =
      switch goal {
      case .home: nil
      case .item(let id): "查看=\(id)"
      case .settings: "设置"
      }
    target.fragment = fragment
    if let current, current.port == port, current.path() == target.url?.path() {
      return fragment.map(Step.hash) ?? .stay
    }
    return target.url.map(Step.load) ?? .stay
  }
}
