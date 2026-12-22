# Mac 应用用 Swift 外壳装网页

看板做成 Mac 应用：外壳用 Swift（AppKit 加系统自带的 WKWebView），里面照旧是网页（用户 2026-12-22 定）。外壳只管系统那一层：窗口、Dock 图标上的待办数字、系统通知、把看板的本机服务带起来。画面和业务都在网页和本机服务里，不用 Swift 重写。

## Considered Options

- 装成 Chrome 应用：几乎不用做，但离不开 Chrome，通知也归 Chrome 管。
- Electron：自带一个浏览器内核，内存和体积都大；同一台电脑上的 Easelapp 刚从它换到这个做法。
- 全用 Swift 重写：3D 画面和面板都要重做，手机也看不了。

## Consequences

- 网页要在系统自带的内核里验，不能只在 Chrome 里验。
- 网页内核没有「在图标上写数字」这个能力，待办数字和通知由外壳自己做。
