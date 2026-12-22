import Foundation

/// 看板没开起来时那段话怎么排：一句一行。整段塞进定宽的框里，会把末尾两个字甩到下一行。
public func sentencePerLine(_ said: String) -> String {
  said.replacingOccurrences(of: "。", with: "。\n").trimmingCharacters(in: .whitespacesAndNewlines)
}
