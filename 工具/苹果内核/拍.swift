import AppKit

/// 拍自己的窗口：系统真正合成出来的画面，虚化、三维都在；被别的窗口挡着也拍得到。自己拍自己，不要录屏权限。
enum Camera {
  private typealias Capture = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
  /// 新系统的开发包里不给直接叫这个函数了，它还在，按名字找
  private static let capture = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage").map { unsafeBitCast($0, to: Capture.self) }

  static func shoot(window: Int, sharp: Bool = true) -> CGImage? {
    let onlyThisWindow: UInt32 = 1 << 3, noShadow: UInt32 = 1 << 0, fullPixels: UInt32 = 1 << 3, onePerPoint: UInt32 = 1 << 4
    return capture?(.null, onlyThisWindow, UInt32(window), noShadow | (sharp ? fullPixels : onePerPoint))?.takeRetainedValue()
  }

  static func save(_ image: CGImage, to file: URL) {
    try? NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])?.write(to: file)
  }
}

/// 一直拍，拍到叫停：翻页、长大这种一晃而过的，录下来一格一格看。
final class Recorder: @unchecked Sendable {
  struct Frame { let at: Double, image: CGImage }
  private let window: Int
  private let lock = NSLock()
  private var frames: [Frame] = []
  private var running = true

  init(window: Int) {
    self.window = window
    let start = ProcessInfo.processInfo.systemUptime
    Thread.detachNewThread { [self] in
      while lock.withLock({ running }) {
        let at = ProcessInfo.processInfo.systemUptime - start
        if let image = Camera.shoot(window: window, sharp: false) { lock.withLock { frames.append(Frame(at: at, image: image)) } }
      }
    }
  }

  func stop() -> [Frame] { lock.withLock { running = false; return frames } }

  /// 排成一大张：动手前一格，之后匀着挑，一共不过 20 格，每格左上角写着第几毫秒。
  static func sheet(_ all: [Frame], since start: Double, columns: Int = 4, width: Int = 640) -> CGImage? {
    let after = all.drop { $0.at < start }, step = max(1, Double(after.count) / 19)
    let frames = all.prefix { $0.at < start }.suffix(1) + stride(from: 0, to: Double(after.count), by: step).map { after[after.startIndex + Int($0)] }
    guard let first = frames.first?.image else { return nil }
    let height = width * first.height / first.width, rows = (frames.count + columns - 1) / columns, gap = 8
    guard let paper = CGContext(data: nil, width: columns * (width + gap), height: rows * (height + gap), bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    paper.setFillColor(gray: 0.45, alpha: 1)
    paper.fill(CGRect(x: 0, y: 0, width: paper.width, height: paper.height))
    NSGraphicsContext.current = NSGraphicsContext(cgContext: paper, flipped: false)
    for (i, frame) in frames.enumerated() {
      let cell = CGRect(x: i % columns * (width + gap), y: paper.height - (i / columns + 1) * (height + gap), width: width, height: height)
      paper.draw(frame.image, in: cell)
      NSAttributedString(string: " \(Int(((frame.at - start) * 1000).rounded())) ", attributes: [
        .font: NSFont.monospacedDigitSystemFont(ofSize: 22, weight: .bold), .foregroundColor: NSColor.white, .backgroundColor: NSColor.black,
      ]).draw(at: CGPoint(x: cell.minX, y: cell.maxY - 28))
    }
    return paper.makeImage()
  }

  /// 有没有闪：每一格里，比开头和结尾都亮出（或都暗下）一截的地方占多大。返回最严重的那格。
  static func flash(_ frames: [Frame]) -> (at: Double, share: Double) {
    guard let first = frames.first.map(small), let last = frames.last.map(small) else { return (0, 0) }
    return frames.map { frame in
      let now = small(frame), off = now.indices.filter { i in
        Int(now[i]) > Int(max(first[i], last[i])) + 24 || Int(now[i]) + 24 < Int(min(first[i], last[i]))
      }
      return (frame.at, Double(off.count) / Double(now.count))
    }.max { $0.1 < $1.1 } ?? (0, 0)
  }

  /// 缩成 96×64 的黑白小图，每点一个亮度
  private static func small(_ frame: Frame) -> [UInt8] {
    var dots = [UInt8](repeating: 0, count: 96 * 64)
    dots.withUnsafeMutableBytes {
      let paper = CGContext(data: $0.baseAddress, width: 96, height: 64, bitsPerComponent: 8, bytesPerRow: 96,
        space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)
      paper?.interpolationQuality = .medium
      paper?.draw(frame.image, in: CGRect(x: 0, y: 0, width: 96, height: 64))
    }
    return dots
  }
}
