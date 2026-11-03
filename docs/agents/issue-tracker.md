# 工单系统：本地 Markdown

本仓库的规格和工单都是 `.scratch/` 下的 Markdown 文件。

## 约定

- 一个功能一个文件夹：`.scratch/<功能简称>/`
- 规格写在 `.scratch/<功能简称>/spec.md`
- 实施工单一单一个文件：`.scratch/<功能简称>/issues/<两位编号>-<简称>.md`，编号从 `01` 起；不把多张工单合在一个文件里
- 分诊状态写在每张工单文件顶部的 `Status:` 行（取值见 `triage-labels.md`）
- 评论和讨论记录追加在文件末尾的 `## Comments` 标题下

## 技能说「发布到工单系统」时

在 `.scratch/<功能简称>/` 下新建文件（文件夹不存在就建）。

## 技能说「取对应的工单」时

读给出路径的文件。用户一般会直接给路径或编号。

## 领航（`/matt-11-wayfinder`）用法

**地图**是一个文件，每张**子工单**一个文件。

- **地图**：`.scratch/<事项>/map.md`，正文分 Notes / Decisions-so-far / Fog 三块。
- **子工单**：`.scratch/<事项>/issues/NN-<简称>.md`，编号从 `01` 起，正文写要回答的问题。`Type:` 行记工单类型（`research` / `prototype` / `grilling` / `task`）；`Status:` 行记 `claimed` / `resolved`。
- **阻塞**：顶部一行 `Blocked by: NN, NN`。列出的文件全部 `resolved` 才算解除阻塞。
- **前沿**：扫 `.scratch/<事项>/issues/` 里未关闭、未阻塞、未认领的文件，编号最小的先做。
- **认领**：动手前先把 `Status:` 改成 `claimed` 并保存。
- **解决**：在 `## Answer` 标题下写答案，`Status:` 改成 `resolved`，再在 `map.md` 的 Decisions-so-far 里追加一行要点和链接。
