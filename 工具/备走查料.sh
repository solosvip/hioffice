#!/bin/bash
# 给走查备一包东西：画网页用的浏览器、它要的系统库、控制浏览器的工具放 ~/walk，中文字体放系统找字体的地方。只在 GitHub 的 Linux 机器上用。
# 为什么不用机器自带的 Chrome：它在一块很慢的盘上，刚开机头一回打开要从盘里读，快的 1 秒、慢的 18 秒（2026-12-23 量过二十多台），
# 一轮用二十多台，总会撞上慢的。这一包存在 GitHub 上，取下来就在内存里，头一回打开不到半秒。
# 平时不跑：检查.yml 里存着的包对得上就直接取。这份文件或 package-lock.json 改了，包的名字（walk- 后面那串）要跟着换，没换「工具」那份检查会说。
set -euo pipefail
cd "$(dirname "$0")/.."
kit=$HOME/walk fonts=$HOME/.local/share/fonts/zh
rm -rf "$kit" "$fonts"
mkdir -p "$kit/lib" "$fonts"
# 字体从它自己的仓库取那一个文件。不走系统的软件源：那边要下整整一包（61 MB，这个字体只占 19 MB），慢的时候一秒只给 366 KB，一台能等三分钟
curl -fsSL --retry 5 --retry-all-errors --connect-timeout 10 --speed-limit 200000 --speed-time 10 -o "$fonts/NotoSansCJK-Regular.ttc" \
  https://raw.githubusercontent.com/notofonts/noto-cjk/Sans2.004/Sans/OTC/NotoSansCJK-Regular.ttc &
cp 原型/办公楼/测试/pw/package.json 原型/办公楼/测试/pw/package-lock.json "$kit/"
npm ci --prefix "$kit" --no-audit --no-fund --silent
PLAYWRIGHT_BROWSERS_PATH=$kit/browsers node "$kit/node_modules/playwright-core/cli.js" install chromium-headless-shell
shell=$(ls "$kit"/browsers/chromium_headless_shell-*/chrome-linux/headless_shell)
# 每台机器都要下载这一包，网慢的机器全耗在这上头，能小就小：剥掉浏览器里调试用的符号（306 MB 剩 178 MB），录像用的那件也不要
strip "$shell"
rm -rf "$kit"/browsers/ffmpeg-*
# 它要的系统库也一起带走（最底下那几个和系统绑在一起的除外）
ldd "$shell" | awk '$3 ~ "^/" { print $3 }' | grep -Ev '/lib(c|m|dl|pthread|rt)\.so' | xargs -I{} cp -L {} "$kit/lib/"
wait
echo "b76b0433203017ca80401b2ee0dd69350349871c4b19d504c34dbdd80541690a  $fonts/NotoSansCJK-Regular.ttc" | sha256sum -c --quiet
fc-cache # 有哪些字体先理一遍，存下来，浏览器头一回开就不用再理
