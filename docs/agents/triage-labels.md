# 分诊标签

工程技能用五个固定的分诊角色。本表把角色对应到本仓库工单里实际写的字符串（写在工单文件的 `Status:` 行）。

| 技能里的角色 | 本仓库写法 | 含义 |
| --- | --- | --- |
| `needs-triage` | `needs-triage` | 需要先评估 |
| `needs-info` | `needs-info` | 等提出人补充信息 |
| `ready-for-agent` | `ready-for-agent` | 已说清楚，AI 可以直接做 |
| `ready-for-human` | `ready-for-human` | 需要人来做或人来定 |
| `wontfix` | `wontfix` | 不做 |

技能提到某个角色时，用本表右边那一栏的写法。
