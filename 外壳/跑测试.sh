#!/bin/zsh
# 外壳的全部检查，由 工具/跑检查.sh 的「外壳」部分调用：漏装检查和许可检查自己的测试、现在有没有漏装、外壳的规则测试。
# 最后一样要系统的 AppKit，只有 Mac 上跑得了；GitHub 上的机器不是 Mac，明说跳过，不装作跑过。
set -eu
here=${0:A:h}
python3 -B "$here/Tests/test_查包.py"
python3 -B "$here/Tests/test_查许可.py"
python3 -B "$here/查包.py" "$here/.."
if [[ $OSTYPE == darwin* ]]; then
  swift test --package-path "$here" --quiet
else
  print -r -- "跳过：外壳的规则测试只能在 Mac 上跑"
fi
