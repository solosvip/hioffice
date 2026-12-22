import Foundation

/// 把看板服务的实时推送（一行一行来）拼成一件件事；`: ping` 那种注释行不算。
public struct ServerEvents: Sendable {
  private var event = "message"
  private var data: [String] = []

  public init() {}

  /// 吃进一行；一件事收齐了（遇到空行）就给出来。
  public mutating func take(_ line: String) -> (event: String, data: String)? {
    if line.isEmpty {
      defer { event = "message"; data = [] }
      return data.isEmpty ? nil : (event, data.joined(separator: "\n"))
    }
    if line.hasPrefix(":") { return nil }
    let parts = line.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
    let value = parts.count > 1 ? String(parts[1].hasPrefix(" ") ? parts[1].dropFirst() : parts[1]) : ""
    switch parts[0] {
    case "event": event = value
    case "data": data.append(value)
    default: break
    }
    return nil
  }
}
