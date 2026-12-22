#!/bin/zsh
# 做出能双击打开的 hioffice.app：编译外壳、放进看板服务和网页、做图标、签名。
#   外壳/打包.sh        做好放在 外壳/build/hioffice.app
#   外壳/打包.sh 装     再装进「应用程序」（正开着的那个先退出）
# 版本号取 版本管理.md 里最新的一条。签名用本机钥匙串里自己的证书；只在自己电脑上用，不送苹果公证。
set -euo pipefail
here=${0:A:h} root=${0:A:h:h}
app=$here/build/hioffice.app
version=$(grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+' "$root/版本管理.md" | sort -uV | tail -1)

cd "$here"
swift build -c release --quiet
rm -rf "${app:?}"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$(swift build -c release --show-bin-path)/hioffice" "$app/Contents/MacOS/hioffice"

# 看板服务和网页：只装跑起来要用的，测试、截图、没选中的方案不装
res=$app/Contents/Resources
rsync -a --exclude '测试/' --exclude '__pycache__/' --exclude '.*' "$root/看板" "$res/"
rsync -a --exclude '测试/' --exclude '.*' --exclude '*.zip' "$root/原型/办公楼" "$root/原型/我的办公室" "$res/原型/"
mkdir -p "$res/原型/零件/进度"
rsync -a --exclude '.*' "$root/原型/零件/进度/M" "$res/原型/零件/进度/"
cp "$root/原型/零件/调一调.js" "$root/原型/零件/调一调.css" "$res/原型/零件/"
python3 -B "$here/查包.py" "$res"

set=$here/build/图标.iconset
rm -rf "${set:?}"; mkdir -p "$set"
for size in 16 32 128 256 512; do
  sips -z $size $size "$here/图标/图标.png" --out "$set/icon_${size}x${size}.png" > /dev/null
  sips -z $((size * 2)) $((size * 2)) "$here/图标/图标.png" --out "$set/icon_${size}x${size}@2x.png" > /dev/null
done
iconutil -c icns "$set" -o "$res/hioffice.icns"
rm -rf "${set:?}"

cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>local.hioffice</string>
  <key>CFBundleName</key><string>hioffice</string>
  <key>CFBundleExecutable</key><string>hioffice</string>
  <key>CFBundleIconFile</key><string>hioffice</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>${version#v}</string>
  <key>CFBundleVersion</key><string>${version#v}</string>
  <key>CFBundleDevelopmentRegion</key><string>zh_CN</string>
  <key>LSMinimumSystemVersion</key><string>26.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSDocumentsFolderUsageDescription</key><string>看一眼每个 AI 干活的文件夹属于哪个项目，好把它放到对的楼层。只看，不改里面的任何东西。</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST

# 同一个证书签，系统才认得还是它，通知的许可不用每次重给；没有证书就临时签
identity=$(security find-identity -v -p codesigning | grep -E 'Developer ID Application|Apple Development' | sort -t'"' -k2r | head -1 | awk '{print $2}')
codesign --force --timestamp=none --options runtime --sign "${identity:--}" "$app" 2> /dev/null
codesign --verify --strict "$app"
print -r -- "做好了：$app（$version，$(du -sh "$app" | cut -f1 | tr -d ' ')）"

if [[ ${1-} == 装 ]]; then
  target=/Applications/hioffice.app
  if [[ -d $target && $(defaults read "$target/Contents/Info" CFBundleIdentifier) != local.hioffice ]]; then
    print -u2 -- "$target 不是这个应用，没有动它"; exit 1
  fi
  pkill -TERM -f "^$target/Contents/MacOS/hioffice" && sleep 1 || true
  rm -rf "${target:?}"
  ditto "$app" "$target"
  print -r -- "装好了：$target"
fi
