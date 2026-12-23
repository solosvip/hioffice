import AppKit
import Testing

@testable import ShellCore

@Suite("看板的窗口") @MainActor struct QuietWindowTests {
  @Test("没人接的按键不「咚」，别的照旧") func quietKeys() {
    #expect(!QuietWindow.beeps(#selector(NSResponder.keyDown(with:))))
    #expect(QuietWindow.beeps(#selector(NSResponder.insertText(_:))))
  }

  @Test("翻页的键传到窗口：问的就是「按键没人接」这一样") func keysArriveAsKeyDown() throws {
    final class Listener: NSWindow {
      var asked: [Selector] = []
      override func noResponder(for action: Selector) { asked.append(action) }
    }
    let window = Listener(contentRect: NSRect(x: 0, y: 0, width: 400, height: 300), styleMask: [.titled], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    for (letter, code) in [("2", UInt16(19)), ("\u{1b}", 53)] {
      let key = try #require(NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: window.windowNumber,
        context: nil, characters: letter, charactersIgnoringModifiers: letter, isARepeat: false, keyCode: code))
      window.keyDown(with: key)
    }
    #expect(window.asked.allSatisfy { !QuietWindow.beeps($0) }, "传来的是 \(window.asked)")
  }
}
