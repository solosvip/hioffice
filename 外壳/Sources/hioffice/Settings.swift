import Foundation

/// 外壳跑起来要知道的几样。开发和测试时用环境变量换掉，平时都用装在应用里的那份。
enum Settings {
  private static let environment = ProcessInfo.processInfo.environment

  /// 放着 看板/ 和 原型/ 的文件夹：HIOFFICE_HOME，默认是应用自己的资源。
  static let home = environment["HIOFFICE_HOME"].map { URL(filePath: $0) } ?? Bundle.main.resourceURL ?? Bundle.main.bundleURL

  /// 另外交给看板服务的参数，一行一个：HIOFFICE_SERVICE_ARGS。
  static let serviceArguments = environment["HIOFFICE_SERVICE_ARGS"].map { $0.split(separator: "\n").map(String.init) } ?? []

  /// 测试时窗口放在所有窗口后面，不抢用户的前台：HIOFFICE_BEHIND=1。
  static let behind = environment["HIOFFICE_BEHIND"] == "1"

  /// 用户自己装的 Python 优先，没有才用系统带的。
  static let python = ["/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/usr/bin/python3"]
    .first { FileManager.default.isExecutableFile(atPath: $0) }.map { URL(filePath: $0) } ?? URL(filePath: "/usr/bin/python3")
}
