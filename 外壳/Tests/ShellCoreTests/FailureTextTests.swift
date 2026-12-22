import Testing

@testable import ShellCore

@Suite("看板没开起来的那段话") struct FailureTextTests {
  @Test("一句一行，末尾不多空行") func lines() {
    #expect(sentencePerLine("端口被占着。退掉它，再点「再试一次」。\n") == "端口被占着。\n退掉它，再点「再试一次」。")
    #expect(sentencePerLine("python3 跑不起来") == "python3 跑不起来")
  }
}
