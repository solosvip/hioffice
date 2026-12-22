import AppKit
import ShellCore
import WebKit

/// 网页弹的确认框、选图片，用系统自己的样子；摄像头、麦克风一律不给；要开新窗口的交给 `follow`。
@MainActor final class WebPanels: SingleWindow {
  weak var window: NSWindow?

  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
    _ = await ask(message, cancel: false)
  }

  func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
    await ask(message, cancel: true)
  }

  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
    guard let window else { return nil }
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = false
    return await panel.beginSheetModal(for: window) == .OK ? panel.urls : nil
  }

  func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async
    -> WKPermissionDecision
  { .deny }

  private func ask(_ message: String, cancel: Bool) async -> Bool {
    guard let window else { return false }
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "好")
    if cancel { alert.addButton(withTitle: "取消") }
    return await alert.beginSheetModal(for: window) == .alertFirstButtonReturn
  }
}
