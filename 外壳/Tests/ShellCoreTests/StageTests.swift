import AppKit
import Testing
import WebKit

@testable import ShellCore

@Suite("窗口里的网页和另盖的那一页") @MainActor struct StageTests {
  private final class Page: NSView {
    override var acceptsFirstResponder: Bool { true }
  }

  /// 照读屏和自动化的走法，从 `view` 往下能走到的按钮。
  private func buttons(under view: Any) -> [String] {
    if let button = view as? NSButton { return [button.title] }
    if let cell = view as? NSButtonCell { return [cell.title] }
    guard let element = view as? NSAccessibilityProtocol else { return [] }
    return (element.accessibilityChildren() ?? []).flatMap { buttons(under: $0) }
  }

  private func notice() -> NSView {
    NSStackView(views: [NSButton(title: "再试一次", target: nil, action: nil)])
  }

  @Test("盖上去的那一页，读屏和自动化按得到按钮") func reachable() {
    let web = WKWebView(), cover = notice()
    let stage = Stage(page: web, cover: cover)
    stage.covered = true
    #expect(buttons(under: stage) == ["再试一次"])
  }

  @Test("盖着的时候底下的网页收起来，拿开就回来、键盘还给网页") func swaps() {
    let page = Page(), cover = notice()
    let stage = Stage(page: page, cover: cover)
    let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 400, height: 300), styleMask: [.titled], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    window.contentView = stage
    window.makeFirstResponder(page)
    #expect(cover.isHidden && !page.isHidden)

    stage.covered = true
    #expect(!cover.isHidden && page.isHidden)

    cover.isHidden = true   // 按了「再试一次」：那一页先自己收起，结果还没回来
    stage.covered = false
    #expect(cover.isHidden && !page.isHidden)
    #expect(window.firstResponder === page)
  }

  @Test("两页都跟着窗口铺满") func fills() {
    let page = Page(), cover = notice()
    let stage = Stage(page: page, cover: cover)
    stage.setFrameSize(NSSize(width: 1100, height: 760))
    #expect(page.frame == stage.bounds && cover.frame == stage.bounds)
  }
}
