import AppKit

/// 看板的窗口用这一种。网页用掉的按键（1～5 翻页、Esc 回去）照样会一路传到窗口，系统以为没人要，就「咚」一声。
/// 窗口里全是网页，按键都归网页管，所以不出声；别的没人接的动作照旧。
public final class QuietWindow: NSWindow {
  public override func noResponder(for action: Selector) {
    if Self.beeps(action) { super.noResponder(for: action) }
  }

  static func beeps(_ action: Selector) -> Bool { action != #selector(NSResponder.keyDown(with:)) }
}
