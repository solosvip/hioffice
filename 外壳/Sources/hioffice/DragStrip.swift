import AppKit

/// 盖在网页最顶上的一条看不见的带子：窗口没有标题栏，按住这里拖就是移动窗口，双击放大。
/// 只是点一下的，原样交给底下的网页，所以网页顶上照样能放按钮。
final class DragStrip: NSView {
  static let height: CGFloat = 28
  private weak var page: NSView?

  init(over page: NSView) {
    self.page = page
    super.init(frame: NSRect(x: 0, y: page.bounds.height - Self.height, width: page.bounds.width, height: Self.height))
    autoresizingMask = [.width, .minYMargin]
  }

  required init?(coder: NSCoder) { nil }

  // 网页的坐标是从上往下数的（isFlipped），带子要贴着它的顶边
  func stick() {
    guard let page else { return }
    let top = page.isFlipped ? 0 : page.bounds.height - Self.height
    frame = NSRect(x: 0, y: top, width: page.bounds.width, height: Self.height)
    autoresizingMask = page.isFlipped ? [.width, .maxYMargin] : [.width, .minYMargin]
  }

  override func mouseDown(with event: NSEvent) {
    guard let window, let next = window.nextEvent(matching: [.leftMouseDragged, .leftMouseUp]) else { return }
    if next.type == .leftMouseDragged { window.performDrag(with: event); return }
    if event.clickCount == 2 { doubleClicked(window); return }
    page?.mouseDown(with: event)
    page?.mouseUp(with: next)
  }

  // 双击做什么跟着系统设置走（桌面与程序坞 → 连按窗口标题栏）
  private func doubleClicked(_ window: NSWindow) {
    switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") {
    case "Minimize": window.performMiniaturize(nil)
    case "None": break
    default: window.performZoom(nil)
    }
  }

  override func rightMouseDown(with event: NSEvent) { page?.rightMouseDown(with: event) }
  override func scrollWheel(with event: NSEvent) { page?.scrollWheel(with: event) }
}
