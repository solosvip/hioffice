import WebKit

/// 告诉网页「你在 Mac 应用里」：样式按 `.in-app` 给左上角那三个系统按钮让地方。
/// 看板的页面一层套一层（我的办公室里嵌着早会），每一层都要知道；别处来的内容（答题那一页、原型）不动。
@MainActor public func inAppMark() -> WKUserScript {
  // 跨着来源读最外层的 origin 会直接报错，正好就是「别处来的」
  let script = "try { if (top.origin === self.origin) document.documentElement.classList.add('in-app') } catch {}"
  return WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: false)
}
