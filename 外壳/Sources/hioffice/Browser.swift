import AppKit

/// 真网站在 Chrome 里打开（和问答台一样），没装 Chrome 就用默认浏览器。
@MainActor enum Browser {
  static func open(_ url: URL) {
    guard let chrome = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.google.Chrome") else { NSWorkspace.shared.open(url); return }
    NSWorkspace.shared.open([url], withApplicationAt: chrome, configuration: NSWorkspace.OpenConfiguration())
  }
}
