#!/bin/zsh
# 全部检查的统一入口。提交前钩子跑「快」，GitHub 上的 CI 跑全部（见 .github/workflows/检查.yml）。
#   工具/跑检查.sh          全部部分
#   工具/跑检查.sh 规则      只跑列出的部分
#   工具/跑检查.sh 快        提交前用：只查这次要提交的文件（几秒钟）
# 各部分：
#   规则    工具/提交前检查.py --all：文件行数、文档位置
#   电梯    原型/办公楼/测试/电梯规则.mjs：电梯开门、等人、满员、关门走、回来的规则（只用 node，不用开预览）
#   排队    原型/零件/测试/排队规则.mjs：拍板排队的定了、待定、搁置、轮转规则（只用 node，不用开预览）
#   在等你  原型/零件/测试/在等你规则.mjs：我的办公室「在等你」一叠的先后顺序（只用 node，不用开预览）
# 以后每做一个功能，把它的测试加成新的一部分（写进下面的 command 表和这段说明）。
# 任何一部分没过，退出码是 1，但会把列出的部分都跑完，最后汇总。
set -u
root=${0:A:h:h}
cd "$root"

if [[ ${1-} == 快 ]]; then
  exec python3 工具/提交前检查.py
fi

typeset -A command=(
  规则 "python3 工具/提交前检查.py --all"
  电梯 "node 原型/办公楼/测试/电梯规则.mjs"
  排队 "node 原型/零件/测试/排队规则.mjs"
  在等你 "node 原型/零件/测试/在等你规则.mjs"
)
parts=("$@")
(( $#parts )) || parts=(规则 电梯 排队 在等你)
failed=()
for part in $parts; do
  [[ -n ${command[$part]-} ]] || { print -r -- "不认识的部分：$part（可选：${(j: :)${(k)command}} 快）"; exit 2; }
  print -r -- "━━ $part"
  eval "${command[$part]}" || failed+=$part
done
if (( $#failed )); then
  print -r -- "━━ 没通过：${(j:、:)failed}"
  exit 1
fi
print -r -- "━━ 全部通过：${(j:、:)parts}"
