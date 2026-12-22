import Foundation

/// 看板的本机服务（看板/服务.py）：外壳带起来，外壳一走它就停。
/// 它拿着外壳给的标准输入：外壳退出或崩了，那一头就断，它自己收摊（服务的 --跟着外壳）。
@MainActor public final class BoardService {
  public struct Ready: Decodable, Sendable, Equatable {
    public let port: Int
    public let answerPort: Int
    enum CodingKeys: String, CodingKey { case port = "端口", answerPort = "答题端口" }
  }

  public struct Failure: Error, Equatable { public let said: String }

  private let python: URL
  private let script: URL
  private let arguments: [String]
  private var process: Process?
  private var input: Pipe?
  private var output = Data()
  private var complaints = Data()
  private var waiting: CheckedContinuation<Ready, any Error>?
  /// 好好跑着却自己停了（不是外壳叫停的）。
  public var onLost: (() -> Void)?

  public init(python: URL, script: URL, arguments: [String]) {
    (self.python, self.script, self.arguments) = (python, script, arguments)
  }

  public var processID: Int32? { process?.processIdentifier }

  /// 开跑，等它说准备好了；没开起来就把它报的错带回来。
  public func start() async throws -> Ready {
    let process = Process(), input = Pipe(), out = Pipe(), errors = Pipe()
    process.executableURL = python
    process.arguments = ["-B", script.path, "--跟着外壳"] + arguments
    process.environment = ProcessInfo.processInfo.environment.merging(["PYTHONUTF8": "1", "PYTHONUNBUFFERED": "1"]) { $1 }
    (process.standardInput, process.standardOutput, process.standardError) = (input, out, errors)
    (output, complaints) = (Data(), Data())
    out.fileHandleForReading.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      if data.isEmpty { handle.readabilityHandler = nil }
      Task { @MainActor in self?.heard(data) }
    }
    errors.fileHandleForReading.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      if data.isEmpty { handle.readabilityHandler = nil }
      Task { @MainActor in self?.complained(data) }
    }
    process.terminationHandler = { [weak self] ended in
      let id = ended.processIdentifier
      Task { @MainActor in self?.ended(id) }
    }
    do { try process.run() } catch { throw Failure(said: "\(python.path) 跑不起来：\(error.localizedDescription)") }
    (self.process, self.input) = (process, input)
    return try await withCheckedThrowingContinuation { waiting = $0 }
  }

  /// 收摊：先断开那一头让它自己停，两秒还没停就直接结束它。
  public func stop() {
    guard let process else { return }
    self.process = nil
    try? input?.fileHandleForWriting.close()
    let deadline = Date.now.addingTimeInterval(2)
    while process.isRunning, Date.now < deadline { usleep(20_000) }
    if process.isRunning { process.terminate() }
  }

  private func heard(_ data: Data) {
    guard let waiting else { return }
    output += data
    guard let end = output.firstIndex(of: UInt8(ascii: "\n")) else { return }
    self.waiting = nil
    if let ready = try? JSONDecoder().decode(Ready.self, from: output[..<end]) { waiting.resume(returning: ready) } else {
      waiting.resume(throwing: Failure(said: String(decoding: output[..<end], as: UTF8.self)))
    }
  }

  private func complained(_ data: Data) { complaints = Data((complaints + data).suffix(4000)) }

  private func ended(_ id: Int32) {
    if let waiting {
      self.waiting = nil
      process = nil
      let said = String(decoding: complaints, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
      waiting.resume(throwing: Failure(said: said.isEmpty ? "看板服务一开就停了" : said))
    } else if process?.processIdentifier == id {   // 外壳叫停的，stop() 里已经放手了，不算
      process = nil
      onLost?()
    }
  }
}
