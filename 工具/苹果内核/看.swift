import AppKit
import JavaScriptCore
import WebKit

// 用 Mac 应用自己的网页内核打开一页，照步骤单走。怎么用、步骤单怎么写，见 跑.sh 开头。
// 窗口样子照 外壳/Sources/hioffice/OfficeWindow.swift；看板服务和「你在 Mac 应用里」的记号直接用外壳的代码。
// 只能测试用：下面标了「没公开」的几处，系统一更新就可能失灵，正式的应用不能带。

@main @MainActor enum Main {
  static func main() {
    setbuf(stdout, nil)
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)   // 不进程序坞，不抢前台
    let runner = Runner(plan: Plan(file: CommandLine.arguments[1]), shots: URL(filePath: CommandLine.arguments[2]))
    Task { exit(await runner.run() ? 0 : 1) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 240) { print("✗ 超过 4 分钟还没走完，停了"); exit(1) }
    app.run()
  }
}

/// 步骤单：一个 js 文件，最后一句是 { 页, 宽, 高, 先, 步 }。里面的函数原样送进网页里跑。
struct Plan {
  let page: String, size: NSSize, first: String?, steps: [[Any]]

  init(file: String) {
    let context = JSContext()!
    context.exceptionHandler = { _, error in print("步骤单读不懂：\(error!)（第 \(error!.forProperty("line")!) 行）"); exit(2) }
    context.setObject(context.evaluateScript(try! String(contentsOfFile: file, encoding: .utf8)), forKeyedSubscript: "单" as NSString)
    let text = context.evaluateScript("JSON.stringify(单, (_, v) => (typeof v === 'function' ? `(${v})()` : v))")!.toString()!
    let plan = (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any] ?? [:]
    page = ProcessInfo.processInfo.environment["PAGE"] ?? plan["页"] as! String
    size = NSSize(width: plan["宽"] as! Double, height: plan["高"] as! Double)
    (first, steps) = (plan["先"] as? String, plan["步"] as! [[Any]])
  }
}

@MainActor final class Runner {
  private let plan: Plan, shots: URL
  private let window: BackWindow, web: WKWebView, hands: Hands
  private let data = FileManager.default.temporaryDirectory.appending(path: "hioffice-苹果内核/资料-\(getpid())")
  private var failed = 0

  init(plan: Plan, shots: URL) {
    (self.plan, self.shots) = (plan, shots)
    let configuration = WKWebViewConfiguration(), scripts = configuration.userContentController
    configuration.preferences.tabFocusesLinks = true
    scripts.addUserScript(inAppMark())
    scripts.addUserScript(WKUserScript(source: Self.everyFrame, injectionTime: .atDocumentStart, forMainFrameOnly: false))
    if let first = plan.first { scripts.addUserScript(WKUserScript(source: first, injectionTime: .atDocumentStart, forMainFrameOnly: false)) }
    web = WKWebView(frame: NSRect(origin: .zero, size: plan.size), configuration: configuration)
    web.setValue(false, forKey: "drawsBackground")
    let paper = NSColor(srgbRed: 0xF6 / 255, green: 0xF5 / 255, blue: 0xF2 / 255, alpha: 1)
    web.underPageBackgroundColor = paper
    // 没公开：系统不给被挡住的窗口画画面，这里的窗口就在别人后面，要关掉这一条
    let occlusion = Selector(("_setWindowOcclusionDetectionEnabled:"))
    typealias Setter = @convention(c) (AnyObject, Selector, Bool) -> Void
    if web.responds(to: occlusion) { unsafeBitCast(web.method(for: occlusion), to: Setter.self)(web, occlusion, false) }

    window = BackWindow(contentRect: NSRect(origin: .zero, size: plan.size),
      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.backgroundColor = paper
    window.contentView = web
    window.setFrame(NSRect(origin: .zero, size: plan.size), display: true)
    hands = Hands(window: window, web: web)
    window.orderBack(nil)
    window.makeFirstResponder(web)
    NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: window)
  }

  func run() async -> Bool {
    let service = BoardService(python: Settings.python, script: Settings.home.appending(path: "看板/服务.py"), arguments: [
      "--样例", Settings.home.appending(path: "看板/测试/样例快照.json").path, "--端口", "0", "--资料", data.path])
    defer { service.stop(); try? FileManager.default.removeItem(at: data) }
    do {
      var target = URLComponents(string: "http://127.0.0.1:\(try await service.start().port)")!
      let parts = plan.page.split(separator: "?", maxSplits: 1).map(String.init)
      target.path = "/原型/\(parts[0])"
      target.query = parts.count > 1 ? parts[1] : nil
      web.load(URLRequest(url: target.url!))
    } catch { print("✗ 看板服务没开起来：\((error as? BoardService.Failure)?.said ?? "\(error)")"); return false }
    for step in plan.steps { await take(step) }
    let errors = await ask("return 收错(window)") as? [String] ?? ["网页没回话"]
    check("全程没有报错", errors.isEmpty, errors.joined(separator: "；"))
    print(failed == 0 ? "\n全部通过" : "\n\(failed) 条没通过")
    return failed == 0
  }

  private func take(_ step: [Any]) async {
    let text = { (i: Int) in step.count > i ? "\(step[i])" : "" }, number = { (i: Int) in step.count > i ? step[i] as? Double ?? 0 : 0 }
    switch text(0) {
    case "等": await pause(number(1))
    case "等到": let said = await wait(text(1), 20); if said != nil { check("等到 \(text(1))", false, "20 秒还是 \(said!)") }
    case "该": let said = await wait(text(2), 8); check(text(1), said == nil, said ?? "")
    case "问": print("  \(await ask("return await \(text(1))") ?? "没有")")
    case "拍": if let image = Camera.shoot(window: window.windowNumber) { Camera.save(image, to: file(text(1))) } else { check("拍 \(text(1))", false, "系统没给图") }
    case "按": if await hands.press(text(1)) { print("  按 \(text(1))：网页没说接住了，应用的窗口要是不管，系统会「咚」一声") }
    case "点": if let point = await spot(text(1)) { await hands.click(at: point) }
    case "拖": if let start = await spot(text(1)), let end = await spot(text(2)) { await hands.drag(from: start, to: end) }
    case "移": if let point = await spot(text(1)) { hands.move(to: point) }
    case "滑": if let point = await spot(text(1)) { await hands.swipe(at: point, dx: number(2), dy: number(3)) }
    case "大小": window.setFrame(NSRect(x: 0, y: 0, width: number(1), height: number(2)), display: true)
    case "量": await measure(text(1), step[2] as? [Any] ?? [], number(3))
    case "录": await record(text(1), step[2] as? [Any] ?? [], number(3))
    default: print("步骤单里有不认识的一步：\(text(0))"); exit(2)
    }
  }

  // —— 问网页、等网页 ——

  /// 每一层网页都先跑这一段：记下报错；钟拨到样例快照那一刻，「几分钟前」每次都一样
  private static let everyFrame = """
    window.__错 = [];
    // ResizeObserver 这一句是苹果内核自己的提醒（这一帧没来得及通知，下一帧补上），不是网页出错：只放过这一句
    addEventListener('error', (e) => { if (e.message?.startsWith('ResizeObserver loop completed with undelivered notifications')) return;
      __错.push(e.message || `没读到 ${e.target.src || e.target.href}`); }, true);
    addEventListener('unhandledrejection', (e) => __错.push(String(e.reason)));
    { const 说 = console.error; console.error = (...话) => { __错.push(话.join(' ')); 说(...话); }; }
    { const 钟 = Date, 差 = 1797919200000 - (window === top ? 钟.now() : top.__开始 ?? 钟.now());
      if (window === top) window.__开始 = 钟.now();
      window.Date = class extends 钟 { constructor(...x) { if (x.length) super(...x); else super(钟.now() + 差); } static now() { return 钟.now() + 差; } }; }
    if (window === top) {
      window.收错 = (w) => [...(w.__错 ?? []), ...Array.from({ length: w.length }, (_, i) => 收错(w[i])).flat()];
      window.正中 = (e) => { // 一个元素的正中在窗口里的哪儿；嵌在几层框里、框被缩放过都算得对
        if (!e || Array.isArray(e)) return e;
        const r = e.getBoundingClientRect(); let x = r.left + r.width / 2, y = r.top + r.height / 2;
        for (let w = e.ownerDocument.defaultView; w !== window; w = w.parent) {
          const 框 = w.frameElement, b = 框.getBoundingClientRect(), 比 = b.width / 框.offsetWidth;
          x = b.left + (框.clientLeft + x) * 比; y = b.top + (框.clientTop + y) * 比;
        }
        return [x, y];
      };
    }
    """

  private func ask(_ code: String) async -> Any? {
    do { return try await web.callAsyncJavaScript(code, contentWorld: .page) } catch {
      return "报错 \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error.localizedDescription)"
    }
  }

  /// 等到它说 true。等不到就把它最后说的带回来；等到了是 nil。
  private func wait(_ code: String, _ seconds: Double) async -> String? {
    let deadline = Date.now.addingTimeInterval(seconds)
    while true {
      let said = await ask("return await \(code)")
      if said as? Bool == true { return nil }
      if Date.now > deadline { return said.map { "\($0)" } ?? "没有" }
      await pause(0.1)
    }
  }

  private func spot(_ code: String) async -> CGPoint? {
    if let at = await ask("return 正中(await \(code))") as? [Double], at.count == 2 { return CGPoint(x: at[0], y: at[1]) }
    check("找得到 \(code)", false)
    return nil
  }

  private func check(_ what: String, _ good: Bool, _ said: String = "") {
    if !good { failed += 1 }
    print("\(good ? "✓" : "✗") \(what)\(good || said.isEmpty ? "" : "  · \(said)")")
  }

  private func file(_ name: String) -> URL {
    try? FileManager.default.createDirectory(at: shots, withIntermediateDirectories: true)
    return shots.appending(path: "\(name).png")
  }

  // —— 顺不顺、闪不闪 ——

  /// 做一步，数这段时间里画了几帧、隔多久一帧、花了多少处理器时间。电脑忙不忙差很多，所以把负载也写上
  private func measure(_ name: String, _ step: [Any], _ milliseconds: Double) async {
    _ = await ask("""
      window.__帧 = [performance.now()]; const 走 = () => { __帧.push(performance.now()); if (!window.__停) requestAnimationFrame(走); };
      window.__停 = false; requestAnimationFrame(走)
      """)
    let before = processorTime()
    if !step.isEmpty { await take(step) }
    await pause(milliseconds / 1000)
    let after = processorTime()
    let said = await ask("""
      window.__停 = true; const 隔 = __帧.slice(1).map((t, i) => t - __帧[i]).slice(1).sort((a, b) => a - b), 和 = 隔.reduce((a, b) => a + b, 0);
      return `${隔.length} 帧，平均 ${(和 / 隔.length).toFixed(1)}、一半在 ${隔[隔.length >> 1].toFixed(0)}、最长 ${隔.at(-1).toFixed(0)} 毫秒`
      """) ?? ""
    var load = [0.0]
    getloadavg(&load, 1)
    print("  \(name)：\(said)；处理器时间 网页 \(after.0 - before.0)、画图 \(after.1 - before.1) 毫秒；电脑负载 \(Int(load[0]))")
  }

  /// 网页那个进程、画图那个进程各花了多少处理器时间（毫秒）。进程号没公开
  private func processorTime() -> (Int, Int) {
    let used = ["_webProcessIdentifier", "_gpuProcessIdentifier"].map { key -> Int in
      let ps = Process(), out = Pipe()
      (ps.executableURL, ps.arguments, ps.standardOutput) = (URL(filePath: "/bin/ps"), ["-o", "cputime=", "-p", "\(web.value(forKey: key) ?? 0)"], out)
      try? ps.run()
      let said = String(decoding: out.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
      return Int(said.split(separator: ":").compactMap { Double($0) }.reduce(0) { $0 * 60 + $1 } * 1000)
    }
    return (used[0], used[1])
  }

  /// 做一步，从头录到尾，排成一大张存下来
  private func record(_ name: String, _ step: [Any], _ milliseconds: Double) async {
    let recorder = Recorder(window: window.windowNumber), start = ProcessInfo.processInfo.systemUptime
    await pause(0.12)
    let acted = ProcessInfo.processInfo.systemUptime
    if !step.isEmpty { await take(step) }
    await pause(milliseconds / 1000)
    let frames = recorder.stop(), worst = Recorder.flash(frames)
    if let sheet = Recorder.sheet(frames, since: acted - start) { Camera.save(sheet, to: file("录-\(name)")) }
    print("  录 \(name)：\(frames.count) 格；忽亮忽暗最厉害的是第 \(Int((worst.at - (acted - start)) * 1000)) 毫秒，占 \(String(format: "%.1f", worst.share * 100))%")
  }
}
