import AppKit
import ShellCore

/// 看板服务没开起来时盖在窗口上的一页：说清怎么了，能再试一次。
@MainActor final class FailureView: NSView {
  private let detail = NSTextField(wrappingLabelWithString: "")
  private let retry: () -> Void

  init(retry: @escaping () -> Void) {
    self.retry = retry
    super.init(frame: .zero)
    let title = NSTextField(labelWithString: "看板没有打开")
    title.font = .systemFont(ofSize: 22, weight: .semibold)
    detail.font = .systemFont(ofSize: 13)
    detail.textColor = .secondaryLabelColor
    detail.alignment = .center
    detail.isSelectable = true
    let button = NSButton(title: "再试一次", target: self, action: #selector(again))
    button.controlSize = .large
    button.keyEquivalent = "\r"
    let stack = NSStackView(views: [title, detail, button])
    stack.orientation = .vertical
    stack.spacing = 12
    stack.setCustomSpacing(20, after: detail)
    stack.translatesAutoresizingMaskIntoConstraints = false
    addSubview(stack)
    NSLayoutConstraint.activate([
      stack.centerXAnchor.constraint(equalTo: centerXAnchor), stack.centerYAnchor.constraint(equalTo: centerYAnchor),
      detail.widthAnchor.constraint(lessThanOrEqualToConstant: 460),
    ])
  }

  required init?(coder: NSCoder) { nil }

  func say(_ said: String) { detail.stringValue = sentencePerLine(String(said.suffix(400))) }

  @objc private func again() { isHidden = true; retry() }
}
