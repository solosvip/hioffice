import Foundation

/// 看板快照里外壳要用的那几样（整份的样子见 看板/快照.py 开头）。
public struct Board: Decodable, Sendable {
  public struct Group: Decodable, Sendable {
    public let name: String
    public let waiting: [Waiting]
    enum CodingKeys: String, CodingKey { case name = "名", waiting = "在等你" }
  }

  public struct Waiting: Decodable, Sendable {
    public let id: String
    public let question: String
    public let urgent: Bool
    public let version: Int
    enum CodingKeys: String, CodingKey { case id = "号", question = "问", urgent = "急", version = "版本" }
  }

  public let connected: Bool
  public let waitingCount: Int
  public let alerts: String
  public let groups: [Group]
  enum CodingKeys: String, CodingKey { case connected = "连上", waitingCount = "等你几件", alerts = "提醒", groups = "组" }
}

/// 一条系统通知。
public struct Notice: Equatable, Sendable {
  public let id: String
  public let title: String
  public let body: String
}

/// Dock 图标上写几、来了新事该叫哪几条。
/// 刚打开时已经在等的不叫（数字上看得到）；同一件只叫一次，AI 追问（版本变了）算新的一次；
/// 问答台连不上的那份快照不算数：连回来以后，断开前就在等的不会再叫一遍。
public struct BoardNews: Sendable {
  private var seen: Set<String>?

  public init() {}

  /// 连不上时不写数字：写 0 或旧数都是骗人。
  public static func badge(_ board: Board) -> String? {
    board.connected && board.waitingCount > 0 ? String(board.waitingCount) : nil
  }

  public mutating func take(_ board: Board) -> [Notice] {
    guard board.connected else { return [] }
    let now = board.groups.flatMap { group in group.waiting.map { (group.name, $0) } }
    defer { seen = (seen ?? []).union(now.map { Self.key($0.1) }) }
    guard let seen, board.alerts != "静音" else { return [] }
    return now.filter { !seen.contains(Self.key($0.1)) && ($0.1.urgent || board.alerts == "全部") }
      .map { name, item in Notice(id: item.id, title: item.version > 1 ? "\(name) 追问了一件事" : "\(name) 有事要你定", body: item.question) }
  }

  private static func key(_ item: Board.Waiting) -> String { "\(item.id)@\(item.version)" }
}
