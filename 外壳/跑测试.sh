#!/bin/zsh
# 外壳的全部检查，由 工具/跑检查.sh 的「外壳」部分调用：漏装检查和许可检查自己的测试、现在有没有漏装、外壳的规则测试，
# 再在真的 Mac 上装一件到点的活、等它自己跑起来（看板/测试/真装一件.py），把翻 Rex 标签的系统脚本真跑一遍（Rex 是假的）；这两样和编译同时走。
# 最后三样只有 Mac 上跑得了；GitHub 上的机器不是 Mac，明说跳过，不装作跑过。
set -eu
here=${0:A:h}
python3 -B "$here/Tests/test_查包.py"
python3 -B "$here/Tests/test_查许可.py"
python3 -B "$here/查包.py" "$here/.."
if [[ $OSTYPE == darwin* ]]; then
  python3 -B "$here/../看板/测试/真装一件.py" & timer=$!
  python3 -B "$here/../看板/测试/test_总控.py" 系统脚本真跑 & flip=$!
  bad=0
  swift test --package-path "$here" --quiet || bad=1
  wait $timer || bad=1      # 编译没过也等它把装上的拿掉
  wait $flip || bad=1
  exit $bad
else
  print -r -- "跳过：外壳的规则测试、真装一件到点的活、翻标签的系统脚本只能在 Mac 上跑"
fi
