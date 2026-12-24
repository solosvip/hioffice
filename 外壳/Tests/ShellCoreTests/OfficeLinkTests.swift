import Foundation
import Testing

@testable import ShellCore

@Suite("办公室窗口往哪儿去") struct OfficeLinkTests {
  private func address(_ port: Int, _ fragment: String? = nil) -> URL {
    var url = URLComponents(string: "http://127.0.0.1:\(port)")!
    url.path = OfficeLink.home
    url.fragment = fragment
    return url.url!
  }

  @Test("还没装过页面：整页打开；要设置带上 #设置，要某一件带上 #查看=") func firstOpen() {
    #expect(OfficeLink.step(to: .home, port: 4700, current: nil) == .load(address(4700)))
    #expect(OfficeLink.step(to: .settings, port: 4700, current: nil) == .load(address(4700, "设置")))
    #expect(OfficeLink.step(to: .item("12"), port: 4700, current: nil) == .load(address(4700, "查看=12")))
  }

  @Test("已经在这一页：只改 #，不重新加载；什么都不指就留着") func samePage() {
    for current in [address(4700), address(4700, "查看=3")] {
      #expect(OfficeLink.step(to: .settings, port: 4700, current: current) == .hash("设置"))
      #expect(OfficeLink.step(to: .item("12"), port: 4700, current: current) == .hash("查看=12"))
      #expect(OfficeLink.step(to: .home, port: 4700, current: current) == .stay)
    }
  }

  @Test("窗口里是楼层页、或者看板换了端口：整页打开") func otherPage() {
    let floors = URL(string: "http://127.0.0.1:4700/%E5%8E%9F%E5%9E%8B/%E5%8A%9E%E5%85%AC%E6%A5%BC/index.html")!
    #expect(OfficeLink.step(to: .settings, port: 4700, current: floors) == .load(address(4700, "设置")))
    #expect(OfficeLink.step(to: .settings, port: 4701, current: address(4700)) == .load(address(4701, "设置")))
  }
}
