import Foundation
import Testing

@testable import ShellCore

/// 用几行 Python 假装看板服务，验外壳怎么带起它、怎么收摊。
@MainActor @Suite("带起看板服务", .serialized) struct BoardServiceTests {
  private func service(_ code: String) throws -> BoardService {
    let script = FileManager.default.temporaryDirectory.appending(path: "hioffice-\(UUID().uuidString).py")
    try code.write(to: script, atomically: true, encoding: .utf8)
    return BoardService(python: URL(filePath: "/usr/bin/python3"), script: script, arguments: ["--端口", "0"])
  }

  private func alive(_ id: Int32) -> Bool { kill(id, 0) == 0 }

  @Test("等它说准备好了才往下走；收摊以后进程没了") func startAndStop() async throws {
    let service = try service("""
      import sys
      assert '--跟着外壳' in sys.argv
      print('{"端口": 5, "答题端口": 6, "进程": 1}', flush=True)
      sys.stdin.read()
      """)
    #expect(try await service.start() == BoardService.Ready(port: 5, answerPort: 6))
    let id = try #require(service.processID)
    #expect(alive(id))
    service.stop()
    #expect(!alive(id))
  }

  @Test("开不起来时把它报的错带回来") func failure() async throws {
    let service = try service("import sys\nsys.exit('端口 46200 被占着')")
    await #expect(throws: BoardService.Failure(said: "端口 46200 被占着")) { try await service.start() }
  }

  @Test("跑着跑着自己停了，会告诉外壳；外壳叫停的不算") func lost() async throws {
    let service = try service("import time\nprint('{\"端口\": 5, \"答题端口\": 6}', flush=True)\ntime.sleep(0.2)")
    await withCheckedContinuation { done in
      service.onLost = { done.resume() }
      Task { _ = try? await service.start() }
    }
    #expect(service.processID == nil)
  }
}
