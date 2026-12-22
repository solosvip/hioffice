import AppKit
import ShellCore
import UserNotifications

/// 外壳本身：带起看板服务，开窗口，把「几件在等你」写到 Dock 图标上，来了新事发系统通知。
@MainActor final class Shell: NSObject, NSApplicationDelegate, @preconcurrency UNUserNotificationCenterDelegate {
  private lazy var office = OfficeWindow(retry: { [weak self] in self?.open() })
  private let service = BoardService(python: Settings.python, script: Settings.home.appending(path: "看板/服务.py"), arguments: Settings.serviceArguments)
  private var news = BoardNews()
  private var listening: Task<Void, Never>?
  private var ready: BoardService.Ready?
  /// 通知点得比网页开得早：先记着，网页能开了再去。
  private var wanted: String?
  /// 从命令行直接跑的没有应用标识，系统不给它发通知；放在后面自测时也不弹，免得打扰用户。
  private static let canNotify = Bundle.main.bundleIdentifier != nil && !Settings.behind

  func applicationWillFinishLaunching(_ notification: Notification) {
    NSWindow.allowsAutomaticWindowTabbing = false
    NSApp.mainMenu = MainMenu.make(target: office)
    if Self.canNotify { UNUserNotificationCenter.current().delegate = self }
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    service.onLost = { [weak self] in self?.open(after: .seconds(1)) }
    office.show()
    open()
    guard Self.canNotify else { return }
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge]) { _, _ in }
  }

  /// 带起服务、打开网页。服务自己停了也走这里：网页还在的话它会自己连回来，不用重开。
  private func open(after delay: Duration = .zero) {
    Task {
      try? await Task.sleep(for: delay)
      do {
        let ready = try await service.start()
        if self.ready != ready || !office.hasPage {
          self.ready = ready
          office.open(port: ready.port, item: wanted)
          wanted = nil
        }
        listen(port: ready.port)
      } catch {
        ready = nil
        NSApp.dockTile.badgeLabel = nil
        office.showFailure((error as? BoardService.Failure)?.said ?? error.localizedDescription)
      }
    }
  }

  /// 一直听着看板快照；断了每两秒再连。
  private func listen(port: Int) {
    listening?.cancel()
    listening = Task { [weak self] in
      let request = URLRequest(url: URL(string: "http://127.0.0.1:\(port)/api/events")!, timeoutInterval: 60)
      while !Task.isCancelled {
        if let (bytes, _) = try? await URLSession.shared.bytes(for: request) {
          var events = ServerEvents(), line = Data()
          do {
            // 不用 bytes.lines：它会吞掉空行，而空行正是「一件事收齐了」的记号
            for try await byte in bytes {
              guard byte == UInt8(ascii: "\n") else { line.append(byte); continue }
              if let (event, data) = events.take(String(decoding: line, as: UTF8.self)), event == "快照" { self?.heard(data) }
              line.removeAll(keepingCapacity: true)
            }
          } catch {}
        }
        if Task.isCancelled { return }
        NSApp.dockTile.badgeLabel = nil
        try? await Task.sleep(for: .seconds(2))
      }
    }
  }

  private func heard(_ data: String) {
    guard let board = try? JSONDecoder().decode(Board.self, from: Data(data.utf8)) else { return }
    NSApp.dockTile.badgeLabel = BoardNews.badge(board)
    for notice in news.take(board) { send(notice) }
  }

  private func send(_ notice: Notice) {
    guard Self.canNotify else { return }
    let content = UNMutableNotificationContent()
    (content.title, content.body) = (notice.title, notice.body)
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: notice.id, content: content, trigger: nil))
  }

  // 正看着 hioffice 时不弹：画面上「在等你」那一叠自己会冒出来
  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
    NSApp.isActive ? [] : [.banner, .list]
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
    let id = response.notification.request.identifier
    office.show()
    NSApp.activate()
    if let ready { office.open(port: ready.port, item: id) } else { wanted = id }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
    office.show()
    return false
  }

  func applicationWillTerminate(_ notification: Notification) {
    listening?.cancel()
    service.stop()
  }
}
