import AppKit

/// 菜单栏。编辑那几样没有就粘贴不了；其余只放用得着的。
@MainActor enum MainMenu {
  static func make(target: OfficeWindow) -> NSMenu {
    let bar = NSMenu()
    add(to: bar, "hioffice", [
      item("关于 hioffice", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator(),
      item("设置…", #selector(OfficeWindow.openSettings(_:)), ",", target: target), .separator(),
      item("隐藏 hioffice", #selector(NSApplication.hide(_:)), "h"),
      item("隐藏其他", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
      item("全部显示", #selector(NSApplication.unhideAllApplications(_:))), .separator(),
      item("退出 hioffice", #selector(NSApplication.terminate(_:)), "q"),
    ])
    add(to: bar, "编辑", [
      item("撤销", Selector(("undo:")), "z"), item("重做", Selector(("redo:")), "z", [.command, .shift]), .separator(),
      item("剪切", #selector(NSText.cut(_:)), "x"), item("复制", #selector(NSText.copy(_:)), "c"),
      item("粘贴", #selector(NSText.paste(_:)), "v"), item("全选", #selector(NSText.selectAll(_:)), "a"),
    ])
    add(to: bar, "显示", [
      item("我的办公室", #selector(OfficeWindow.goHome(_:)), "1", target: target),
      item("重新载入", #selector(OfficeWindow.reloadPage(_:)), "r", target: target),
      .separator(),
      item("实际大小", #selector(OfficeWindow.actualSize(_:)), "0", target: target),
      item("放大", #selector(OfficeWindow.zoomIn(_:)), "=", target: target),
      item("缩小", #selector(OfficeWindow.zoomOut(_:)), "-", target: target), .separator(),
      item("进入全屏幕", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
    ])
    let windows = add(to: bar, "窗口", [
      item("最小化", #selector(NSWindow.performMiniaturize(_:)), "m"), item("缩放", #selector(NSWindow.performZoom(_:))),
      item("关闭窗口", #selector(NSWindow.performClose(_:)), "w"),
    ])
    NSApp.windowsMenu = windows
    return bar
  }

  @discardableResult private static func add(to bar: NSMenu, _ title: String, _ items: [NSMenuItem]) -> NSMenu {
    let menu = NSMenu(title: title), holder = NSMenuItem()
    items.forEach(menu.addItem)
    holder.submenu = menu
    bar.addItem(holder)
    return menu
  }

  private static func item(_ title: String, _ action: Selector, _ key: String = "", _ modifiers: NSEvent.ModifierFlags = .command, target: AnyObject? = nil)
    -> NSMenuItem
  {
    let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
    item.keyEquivalentModifierMask = key.isEmpty ? [] : modifiers
    item.target = target
    return item
  }
}
