// swift-tools-version: 6.2
import PackageDescription

// hioffice 的 Mac 外壳（ADR-0006）：AppKit 加系统自带的网页内核。
// 不用开窗口就能定的规则放 ShellCore，测试跑它；窗口、菜单、通知在 hioffice。
let package = Package(
  name: "HiofficeShell",
  platforms: [.macOS(.v26)],
  products: [.executable(name: "hioffice", targets: ["hioffice"])],
  targets: [
    .target(name: "ShellCore"),
    .executableTarget(name: "hioffice", dependencies: ["ShellCore"]),
    .testTarget(name: "ShellCoreTests", dependencies: ["ShellCore"]),
  ]
)
