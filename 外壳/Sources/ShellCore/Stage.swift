import AppKit

/// 窗口里摆东西的那块地：网页铺满，出了事另盖一页。两页并排放着，不把盖的那页套进网页视图里——
/// 套在里面的话，读屏和自动化只认得网页的内容，那一页的字读不到、按钮按不到。
public final class Stage: NSView {
  private let page: NSView
  private let cover: NSView

  public init(page: NSView, cover: NSView) {
    self.page = page
    self.cover = cover
    super.init(frame: NSRect(x: 0, y: 0, width: 1440, height: 900))
    for view in [page, cover] {
      view.frame = bounds
      view.autoresizingMask = [.width, .height]
      addSubview(view)
    }
    cover.isHidden = true
  }

  public required init?(coder: NSCoder) { nil }

  /// 盖着的时候网页一起收起来：读屏不会读到后面那张旧页面。拿开时把键盘还给网页。
  public var covered: Bool {
    get { !cover.isHidden }
    set {
      let wasAway = page.isHidden
      cover.isHidden = !newValue
      page.isHidden = newValue
      if wasAway, !newValue { window?.makeFirstResponder(page) }
    }
  }
}
