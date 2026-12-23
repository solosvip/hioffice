#!/bin/zsh
# 全部检查的统一入口，GitHub 上的 CI 跑全部（见 .github/workflows/检查.yml）。
# 提交前由 .githooks/pre-commit 跑护栏套件那几秒的检查（行数、行宽、密钥，见 scripts/guard/git_hook.py），不经这里。
#   工具/跑检查.sh          全部部分（走查除外）
#   工具/跑检查.sh 规则      只跑列出的部分
# 各部分：
#   规则    护栏套件 scripts/check.py --base origin/main：从分叉起逐个提交查行数、行宽、密钥，文档登记、规则文件、
#           会话钩子登记、锁约定
#   间距    工具/查间距.py：样式里的间距和尺寸是不是 4 的倍数（不是的要在那一行写明为什么）
#   令牌    工具/生成令牌.py --核对：tokens.css 和 DESIGN.md 对不对得上；工具/查令牌.py：页面样式有没有写死颜色、字号、圆角
#   护栏    护栏套件自己的测试 tests/guard/，拆开同时跑（要起几百次 git，电脑忙时会慢，平时留给 GitHub 跑）
#   工具    工具/测试/：把测试拆开同时跑的 同时跑.py，有一条没过、文件坏了、一条都没找到时报不报；
#           查间距.py、查令牌.py 该报的报不报、该放过的放不放过；生成令牌.py 认不出的写法报不报
#   电梯    原型/办公楼/测试/电梯规则.mjs：电梯开门、等人、满员、关门走、回来的规则（只用 node，不用开预览）
#   排队    原型/零件/测试/排队规则.mjs：拍板排队的定了、待定、搁置、轮转规则（只用 node，不用开预览）
#   在等你  原型/零件/测试/在等你规则.mjs：我的办公室「在等你」一叠的先后顺序（只用 node，不用开预览）
#   长河    动态和日记那张图：长河摆位.mjs（前几天、今天、前面压不压、出不出格）、长河真数据.mjs --只规则（真数据怎么变成图上的事）；只用 node，不用开预览
#   用量    原型/零件/测试/用量规则.mjs：AI 用量今天还能用多少、什么算用快了、什么时候见底、没有数时怎么说（只用 node，不用开预览）
#   楼层页  原型/办公楼/测试/快照翻看板.mjs：真数据怎么变成楼层页上的人、楼层、在等你（只用 node，不用开预览）
#   早会    原型/零件/测试/真数据早会.mjs --只规则：真数据怎么变成早会上的组和进度（只用 node，不用开预览）
#   看板    看板/测试/，拆开同时跑：快照怎么合成、真数据怎么读、服务和答题那一页守不守得住（自己起假问答台，不碰真的）
#   外壳    外壳/跑测试.sh：应用里的网页缺不缺文件，外壳自己的规则（规则那段只有 Mac 上跑得了，GitHub 上放在 Mac 机器跑）
#   走查楼层、走查电梯、走查早会、走查长河、走查用量  开浏览器把楼层页、早会、动态和日记、AI 用量真的点一遍（前两个都是楼层页的，分开是为了在 GitHub 上同时跑）。
#           占电脑，要写明才跑，平时留给 GitHub 的 Mac 机器；
#           先装一次浏览器控制工具：npm ci --prefix 原型/办公楼/测试/pw
#   没收进来的：原型/办公楼/测试/答题面板.mjs 要本机装着问答台（sxx-ask 技能），GitHub 上跑不了，改答题前后在本机单独跑
# 以后每做一个功能，把它的测试加成新的一部分（写进下面的 command 表和这段说明）。
# 任何一部分没过，退出码是 1，但会把列出的部分都跑完，最后汇总。
set -u
root=${0:A:h:h}
cd "$root"

# 几份走查都要开浏览器画 3D，一台机器上只能一份份来；每份报用了几秒，慢了看得出是哪份
挨个走查() {
  local 份 从 没过=0
  for 份 in "$@"; do
    从=$SECONDS
    node "原型/办公楼/测试/$份.mjs" || 没过=1
    print -r -- "── $份 用了 $(( SECONDS - 从 )) 秒"
  done
  return $没过
}

typeset -A command=(
  规则 "python3 -B scripts/check.py --base origin/main"
  间距 "python3 -B 工具/查间距.py"
  令牌 "python3 -B 工具/生成令牌.py --核对 && python3 -B 工具/查令牌.py"
  护栏 "python3 -B 工具/同时跑.py tests/guard --从 . --一条一份"
  工具 "python3 -B -m unittest discover -s 工具/测试"
  电梯 "node 原型/办公楼/测试/电梯规则.mjs"
  排队 "node 原型/零件/测试/排队规则.mjs"
  在等你 "node 原型/零件/测试/在等你规则.mjs"
  长河 "node 原型/零件/测试/长河摆位.mjs && node 原型/零件/测试/长河真数据.mjs --只规则"
  用量 "node 原型/零件/测试/用量规则.mjs"
  楼层页 "node 原型/办公楼/测试/快照翻看板.mjs"
  早会 "node 原型/零件/测试/真数据早会.mjs --只规则"
  看板 "python3 -B 工具/同时跑.py 看板/测试"
  外壳 "zsh 外壳/跑测试.sh"
  走查楼层 '挨个走查 真数据楼层 总计划 窄窗样子 墙上的牌子'
  走查电梯 '挨个走查 电梯换人 电梯屏和标题'
  走查早会 "node 原型/零件/测试/真数据早会.mjs"
  走查长河 "node 原型/零件/测试/长河真数据.mjs"
  走查用量 "node 原型/零件/测试/用量真数据.mjs"
)
parts=("$@")
(( $#parts )) || parts=(规则 间距 令牌 护栏 工具 电梯 排队 在等你 长河 用量 楼层页 早会 看板 外壳)
failed=()
for part in $parts; do
  [[ -n ${command[$part]-} ]] || { print -r -- "不认识的部分：$part（可选：${(j: :)${(k)command}}）"; exit 2; }
done
# 各部分互不相干，同时跑；每部分说的话先记下，按上面的顺序一段一段打印，不混在一起
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
typeset -A pid
for part in $parts; do
  eval "${command[$part]}" >"$logs/$part" 2>&1 &
  pid[$part]=${!}   # 要带花括号：zsh 给带下标的变量赋值时不认 $!
done
for part in $parts; do
  wait ${pid[$part]} || failed+=$part
  print -r -- "━━ $part"
  cat "$logs/$part"
done
if (( $#failed )); then
  print -r -- "━━ 没通过：${(j:、:)failed}"
  exit 1
fi
print -r -- "━━ 全部通过：${(j:、:)parts}"
