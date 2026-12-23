#!/bin/bash
# 把看板服务和网页装进应用：只装跑起来要用的，测试、截图、没选中的方案不装。用法：bash 外壳/装网页.sh <应用的 Resources 文件夹>
# 我的办公室用了零件库的哪几块，照它自己写的装（查包.py --哪几块），这里不另记一份：以前手写着只装「各组进度」，后来加的「动态和日记」就漏了。
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd -P)
root=$(dirname "$here")
res=$1

mkdir -p "$res/原型/零件"
rsync -a --exclude '测试/' --exclude '__pycache__/' --exclude '.*' "$root/看板" "$res/"
rsync -a --exclude '测试/' --exclude '.*' --exclude '*.zip' "$root/原型/办公楼" "$root/原型/我的办公室" "$res/原型/"
cp "$root/原型/零件/调一调.js" "$root/原型/零件/调一调.css" "$res/原型/零件/"

装() {   # 零件库里的一个文件夹，没有就算了（不是每个零件都有公用的）
  [[ -d "$root/原型/零件/$1" ]] || return 0
  local up; up=$(dirname "$1")
  mkdir -p "$res/原型/零件/$up"
  rsync -a --exclude '测试/' --exclude '.*' "$root/原型/零件/$1" "$res/原型/零件/$up/"
}
装 共用
python3 -B "$here/查包.py" --哪几块 "$root" | while read -r block; do   # 比如「动态日记/D」
  装 "$block"
  装 "$(dirname "$block")/共用"
done
python3 -B "$here/查包.py" "$res"
