import AppKit
import WebKit

/// 一直在别的窗口后面，可网页当自己正被用户看着、用着：电脑的前台不动，焦点圈、按键都和真在用时一样。
final class BackWindow: NSWindow {
  /// 按键网页没接住，系统就会「咚」一声。这里不出声，只记几下。
  private(set) var thuds = 0

  override var isKeyWindow: Bool { true }
  override var isMainWindow: Bool { true }
  override func noResponder(for selector: Selector) { thuds += 1 }
  override func constrainFrameRect(_ frame: NSRect, to screen: NSScreen?) -> NSRect { frame }   // 比屏幕大也照给
}

/// 真的按、真的点、真的两指滑：事件从系统那一头递进网页，不是网页里假造的。
/// 只递给自己这个窗口，用户的键盘鼠标不受影响。
@MainActor final class Hands {
  private let window: BackWindow
  private let web: WKWebView
  private var clicks = 0

  init(window: BackWindow, web: WKWebView) { (self.window, self.web) = (window, web) }

  private static let keys: [String: (code: UInt16, text: String)] = [
    "1": (18, "1"), "2": (19, "2"), "3": (20, "3"), "4": (21, "4"), "5": (23, "5"), "/": (44, "/"), "a": (0, "a"), "z": (6, "z"),
    "Escape": (53, "\u{1b}"), "Tab": (48, "\t"), "Enter": (36, "\r"), "Space": (49, " "),
    "ArrowUp": (126, "\u{F700}"), "ArrowDown": (125, "\u{F701}"), "ArrowLeft": (123, "\u{F702}"), "ArrowRight": (124, "\u{F703}"),
  ]

  /// 按一下。返回这一下会不会「咚」。⌘ 开头的（⌘z），系统先问窗口里的网页接不接，网页不要才轮到菜单：这里也走那条路。
  func press(_ name: String) async -> Bool {
    let command = name.hasPrefix("⌘")
    guard let key = Self.keys[command ? String(name.dropFirst()) : name] else { fatalError("不认识的键：\(name)，在 手.swift 的 keys 里加") }
    let before = window.thuds, flags: NSEvent.ModifierFlags = command ? .command : name.hasPrefix("Arrow") ? [.function, .numericPad] : []
    for type in [NSEvent.EventType.keyDown, .keyUp] {
      let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: flags,
        timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: key.text,
        charactersIgnoringModifiers: key.text, isARepeat: false, keyCode: key.code)!
      if command, type == .keyDown { _ = web.performKeyEquivalent(with: event) } else { window.sendEvent(event) }
    }
    await pause(0.15)   // 网页说「没接住」要绕一圈才回来
    return window.thuds > before
  }

  /// 鼠标移到这儿。点的位置都从网页左上角算起。移动不归网页那个视图自己收，归它登记的跟踪区
  func move(to point: CGPoint) {
    let moved = #selector(NSResponder.mouseMoved(with:)), listeners = web.trackingAreas.compactMap { $0.owner as? NSObject }
    listeners.first { $0.responds(to: moved) }?.perform(moved, with: mouse(.mouseMoved, point))
  }

  func click(at point: CGPoint) async {
    move(to: point)
    clicks += 1
    web.mouseDown(with: mouse(.leftMouseDown, point))
    await pause(0.05)
    web.mouseUp(with: mouse(.leftMouseUp, point))
  }

  /// 按住拖过去：一路走二十步，到了停一下才松手。
  func drag(from start: CGPoint, to end: CGPoint) async {
    move(to: start)
    clicks += 1
    web.mouseDown(with: mouse(.leftMouseDown, start))
    for step in 1...20 {
      let part = Double(step) / 20
      await pause(0.016)
      web.mouseDragged(with: mouse(.leftMouseDragged, CGPoint(x: start.x + (end.x - start.x) * part, y: start.y + (end.y - start.y) * part)))
    }
    await pause(0.15)
    web.mouseUp(with: mouse(.leftMouseUp, end))
  }

  /// 两指滑一下：手指放上、走几步、抬起。dx 往右为正，和网页里的 deltaX 一样。
  func swipe(at point: CGPoint, dx: Double, dy: Double) async {
    let steps = 8, top = NSScreen.screens[0].frame.maxY
    for step in 0...steps {
      let event = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2,
        wheel1: Int32(-dy / Double(steps)), wheel2: Int32(-dx / Double(steps)), wheel3: 0)!
      event.location = CGPoint(x: window.frame.minX + point.x, y: top - window.frame.maxY + point.y)   // 滚动事件不带窗口，认屏幕上的位置
      event.setIntegerValueField(.scrollWheelEventIsContinuous, value: 1)
      event.setIntegerValueField(.scrollWheelEventScrollPhase, value: step == 0 ? 1 : step == steps ? 4 : 2)
      web.scrollWheel(with: NSEvent(cgEvent: event)!)
      await pause(0.016)
    }
  }

  private func mouse(_ type: NSEvent.EventType, _ point: CGPoint) -> NSEvent {
    NSEvent.mouseEvent(with: type, location: NSPoint(x: point.x, y: window.frame.height - point.y), modifierFlags: [],
      timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, eventNumber: clicks,
      clickCount: type == .mouseMoved ? 0 : 1, pressure: type == .leftMouseDown || type == .leftMouseDragged ? 1 : 0)!
  }
}

func pause(_ seconds: Double) async { try? await Task.sleep(for: .seconds(seconds)) }
