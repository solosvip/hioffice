#!/bin/zsh
# 查做好的应用能不能问用户「许不许 hioffice 控制 Rex」：外壳/查许可.sh <应用>。打包时自己会跑。
# 要两样：Info.plist 里写给用户看的用途、签名里的许可（没有它，系统不让应用弹窗问用户）。少一样「去看」就翻不过去，用户那头还没有一句报错。
set -uo pipefail
app=$1
use=$(plutil -extract NSAppleEventsUsageDescription raw "$app/Contents/Info.plist" 2> /dev/null) || use=
if [[ -z $use ]]; then print -u2 -- "$app 没写控制 Rex 的用途（NSAppleEventsUsageDescription），「去看」会翻不过去"; exit 1; fi
may=$(codesign -d --entitlements - --xml "$app" 2> /dev/null | plutil -extract 'com\.apple\.security\.automation\.apple-events' raw - 2> /dev/null)
if [[ $may != true ]]; then
  print -u2 -- "$app 的签名里没有控制别的应用的许可（com.apple.security.automation.apple-events），「去看」会翻不过去"; exit 1
fi
