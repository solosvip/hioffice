---
version: alpha
name: 我的办公室
description: 一个人的总控台：3D 办公室在底，毛玻璃面板浮在上面，颜色主要用来说状态。
colors:
  primary: "#1b1d22"
  primary-hover: "color-mix(in srgb, #1b1d22 82%, #ffffff)"
  on-primary: "#ffffff"
  surface: "#f6f5f2"
  surface-dim: "#e9e7e2"
  surface-container: "#ffffff"
  surface-container-low: "rgba(255, 255, 255, 0.78)"
  surface-glass-day: "rgba(246, 245, 242, 0.62)"
  surface-glass-night: "rgba(222, 230, 246, 0.72)"
  surface-answer: "color-mix(in srgb, #f6f5f2 93%, transparent)"
  glass-rim: "rgba(255, 255, 255, 0.7)"
  on-surface: "#1b1d22"
  on-surface-variant: "#50555e"
  on-surface-muted: "#6f747d"
  outline: "rgba(24, 26, 32, 0.08)"
  fill: "rgba(24, 26, 32, 0.05)"
  fill-hover: "rgba(24, 26, 32, 0.08)"
  fill-strong: "rgba(24, 26, 32, 0.12)"
  working: "#23b26d"
  on-working-container: "#1e563e"
  working-container: "color-mix(in srgb, #23b26d 14%, #ffffff)"
  working-container-high: "color-mix(in srgb, #23b26d 35%, #ffffff)"
  waiting: "#f4a21f"
  on-waiting-container: "#7d5921"
  waiting-container: "color-mix(in srgb, #f4a21f 20%, #ffffff)"
  waiting-container-low: "color-mix(in srgb, #f4a21f 12%, #ffffff)"
  done: "#2f7cf6"
  idle: "#b8bdc6"
  stalled: "#8a8f99"
  error: "#ef4d4d"
  on-error: "#ffffff"
  error-strong: "#bc4143"
  on-error-container: "#90373a"
  error-container: "color-mix(in srgb, #ef4d4d 10%, #ffffff)"
  group-coral: "#ec7d52"
  group-apricot: "#f39b45"
  group-lemon: "#f1c347"
  group-matcha: "#9cc25c"
  group-mint: "#3dbd8a"
  group-teal: "#2fb3c4"
  group-ocean: "#4a8de6"
  group-haze: "#8ea8d8"
  group-grape: "#8d72e4"
  group-lavender: "#b79deb"
  group-peach: "#f09aa6"
  group-cherry: "#e35d5f"
  group-cocoa: "#a8764f"
  group-oat: "#e5d2b2"
  group-cloud: "#f3f1ec"
typography:
  display-lg:
    fontFamily: '"SF Pro Display", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 30px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0em
  display-md:
    fontFamily: '"SF Pro Display", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 26px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0em
  headline-md:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.01em
  title-lg:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 17px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0em
  title-md:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0em
  title-md-name:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 15px
    fontWeight: 650
    lineHeight: 20px
    letterSpacing: 0em
  title-sm-name:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 13px
    fontWeight: 650
    lineHeight: 20px
    letterSpacing: 0em
  body-lg:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-md:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0em
  label-lg:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 13px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0em
rounded:
  sm: 10px
  md: 14px
  lg: 20px
  xl: 24px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  gutter: 8px
  margin: 16px
  margin-narrow: 12px
  column-width: 320px
  sidebar-min: 360px
  sidebar-max: 520px
  content-max: 820px
  panel-max: 680px
  control-height: 44px
  control-height-compact: 36px
  sheet-height: 236px
motion:
  duration:
    state-change: 180ms
    surface-enter: 280ms
    surface-exit: 300ms
  timingFunction:
    surface-enter: "cubic-bezier(0.2, 1.1, 0.4, 1)"
    move: "cubic-bezier(0.2, 0.9, 0.3, 1)"
    pop: "cubic-bezier(0.3, 1.5, 0.5, 1)"
components:
  panel:
    backgroundColor: "{colors.surface-glass-day}"
    rounded: "{rounded.lg}"
    padding: 12px
  dialog:
    backgroundColor: "{colors.surface-answer}"
    rounded: "{rounded.xl}"
    width: "{spacing.content-max}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: "{spacing.control-height-compact}"
    padding: 12px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-large:
    height: "{spacing.control-height}"
    padding: 16px
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: "{spacing.control-height-compact}"
    padding: 12px
  button-secondary-hover:
    backgroundColor: "{colors.fill-hover}"
  button-glass:
    backgroundColor: "{colors.surface-glass-day}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: "{spacing.control-height}"
    padding: 16px
  button-glass-pressed:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  button-close:
    textColor: "{colors.on-surface-muted}"
    rounded: "{rounded.full}"
    size: "{spacing.control-height-compact}"
  button-close-hover:
    backgroundColor: "{colors.fill-hover}"
    textColor: "{colors.on-surface}"
  list-row:
    typography: "{typography.title-sm-name}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
    padding: 8px
  list-row-hover:
    backgroundColor: "{colors.fill-hover}"
  list-row-selected:
    backgroundColor: "{colors.fill}"
  card:
    backgroundColor: "{colors.surface-container}"
    rounded: "{rounded.md}"
    padding: 12px
  status-dot:
    rounded: "{rounded.full}"
    size: 8px
  pill-waiting:
    backgroundColor: "{colors.waiting-container}"
    textColor: "{colors.on-waiting-container}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    height: 20px
    padding: 8px
  pill-risk:
    backgroundColor: "{colors.error-strong}"
    textColor: "{colors.on-error}"
    rounded: "{rounded.full}"
    height: 16px
  pill-count:
    backgroundColor: "{colors.fill-strong}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    height: 20px
  need-card:
    backgroundColor: "{colors.waiting-container-low}"
    rounded: "{rounded.lg}"
    padding: 12px
  need-card-risk:
    backgroundColor: "{colors.error-container}"
  banner:
    backgroundColor: "{colors.surface-glass-day}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    height: "{spacing.control-height}"
    padding: 16px
  state-card:
    backgroundColor: "{colors.surface-glass-day}"
    typography: "{typography.title-lg}"
    rounded: "{rounded.xl}"
    padding: 24px
  input-reply:
    backgroundColor: "{colors.surface-container}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    height: "{spacing.control-height}"
    padding: 12px
  name-tag:
    backgroundColor: "{colors.surface-container}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    height: 24px
    padding: 8px
  head-badge:
    rounded: "{rounded.full}"
    size: 32px
  bubble:
    backgroundColor: "{colors.surface-glass-day}"
    rounded: "{rounded.lg}"
    padding: 16px
    width: 248px
  toast:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    padding: 8px
---

# 我的办公室 · 视觉规范

> 界面风格的唯一真源：先改这里，再跑 `python3 工具/生成令牌.py`，页面引用的 `原型/办公楼/tokens.css` 就跟着变。
> 用户 2026-12-22 看过样张定下（问答台事号 20261222-193926-18ad 的 9 题、20261222-205315-1c02 的样张和提交按钮）。
> 格式是 `@google/design.md` 0.4.0。lint 会报几条对比度警告（灰胶囊、关闭叉悬停、件数牌）：它把半透明的底当成实色算，
> 真叠在玻璃或白底上都够深；没被 components 引用的颜色也会报，那是给页面直接用的。

## Overview

一屏就是一个办公室：3D 画面铺底，信息浮在毛玻璃面板上，面板之间露出场景。安静、轻、暖白；
颜色几乎只用来回答一个问题，「现在要不要我管」：橙是在等你，绿是在干活（进度里做完的那截也是绿），蓝是刚做完、可以看了，红是出错或高危，灰是没动静。
用大白话写字，不出现工程用语。

## Colors

- **墨 `primary`**：正文和强调按钮（黑色胶囊）。每件事只放一个，同一件事里别的按钮用灰的。
- **纸 `surface` / `surface-dim`**：页面底；天色会在它上面渐变（`daylight.js`，四组天空色不进令牌）。
- **回答框 `surface-answer`**：几乎不透（用户定），看不清背后的人，字好读。
- **玻璃 `surface-glass-day` / `-night`**：其余浮层只用这一套，底色按光照在两者之间渐变；模糊 `blur(30px) saturate(1.6)`。
- **状态色** `working` `waiting` `done` `idle` `stalled` `error`：只做圆点、图标、底色块，**不直接当小字颜色**。`done` 的蓝也是键盘选中的框和回答框里「推荐」的颜色。
  要写字用配套的 `on-*-container` 深色；跟着 `--st` 变的字统一写「状态色 45% 兑墨」，橙色那档正好等于 `on-waiting-container`。橙底上只用这一种深浅。
- **组色** `group-*`：和小人调色板一一对应，只表示「哪一组」，不表示状态。
- 3D 场景里家具、墙地、灯光的颜色是美术，不进令牌。场景里表达状态的颜色跟页面一致（画布里引用不了令牌，墙上大屏的绿和橙抄在 `office/bigscreen.js`，改颜色时一起改）。

## Typography

- 中文字重最多 **600**；只有夹英文的名字（项目名、窗口名）用 **650**（`title-*-name`）。再往上 Mac 应用里会换成更粗的苹方。
- 纯数字（时钟、件数、楼层号）可以用 700，走数字字体 `"SF Pro Display"`，并开等宽数字。
- 名字两种大小（用户定）：名单里 `title-sm-name` 13，卡片和弹框顶上 `title-md-name` 15。这两个名字是命名词表外按同一构词法补的。
- 网页里「没内容」的卡片标题一律 `title-lg` 17（用户定）；Mac 应用自己画的那页 22。
- 页面默认 `body-lg`。时间戳和次要说明 `label-sm`。不用半像素字号。
- 圆圈和圆牌里的数字（楼层号、几分之几）可以小到 10，那是记号，不是要读的字；用的地方写「令牌例外」。

## Layout

- 间距和尺寸只用 4 的倍数：4 / 8 / 12 / 16 / 20 / 24 / 32（用户定）。`工具/查间距.py` 会查，真有理由的在那一行写「间距例外：为什么」。
- 同一块里从上到下的左边、右边各落在一条线上；行高也写成 4 的倍数，不留半个像素。
- 浮层离窗口边 `margin` 16，两页一样（用户定）；同一栏里上下两块之间 `gutter` 8。窄屏（760 以下）离边 12。
- 楼层页：左右两栏各 320，中间留给场景；总计划在底部正中；提醒条在顶栏下面正中。
- 我的办公室：一屏看全，整页不往下滚（用户 2026-12-23 定）。会场一直在左边；右边是一块浮着的玻璃，就是早会自己的侧栏，宽 360–520；外沿竖着五张标签（进行中、动态、用量、出问题、定时）；随身话筒站在会场底下正中；在会场里打开一件事来答时，它沉到窗口底下让开，不压着「提交给 AI」那一排，要用时按斜杠照样叫得出来，关了题自己回来。
- 会场（用户 2026-12-24 定，不要半圆）：舞台在最上面；下面一个分类一块圆角长方形的地，淡淡的 `fill`，从上往下摞，分类圆牌一直在左边。组员站在组长右手边，像拍集体照，高的在后、矮的在前，谁的眼睛也不挡。镜头不带远近，地上画的和网页元素严丝合缝：同一排人的脚、头顶的牌子、名字牌各在一条线上，上下几块的列也对得齐。顶上固定留 100 给「在等你」那一叠，有没有人在等，会场都不上下挪。
- 会场放不下时，按这个次序让：名字牌小一号 → 不写做完几项 → 人缩小一点（最多到七成四）→ 矮的窗口里人少的两块并排 → 上下滚，哪头还有没看到的，哪头最后 32 淡掉，顶上拖窗口的那 28 空着。又高又窄的窗口一律一块一块往下摞。名字截短了，停上去看全名。
- 点了谁，他从脚下的传送门沉下去、从台上的门里冒出来，不在地上走；一秒出头站稳，两秒里门都合上。台上原来那位同时回座位，人来人走、换了分类也走门；地和别的人平着滑到新位置。电脑设了「减弱动态效果」就直接换。
- 翻到用量、出问题、定时，都站在同一块玻璃上（用户 2026-12-23：极简版这几页好看，标准版也照它）：一样宽、一样高、排成一栏、不画小人头像，白卡离玻璃边一律 16。会场、玻璃、别的标签都不动，只有里面的字换：旧的淡掉、新的淡进来，同一下。玻璃太窄时里面整块先缩小，最多缩到 0.86（再小字就看不清）；内容更高就在玻璃里滚。
- 这三页的题头一个尺寸（`原型/零件/共用/题头.css`），翻来翻去名字、那句话、白卡都在原处：名字一行 40 高，右头能站一样东西（「任务｜脚本」、图例，窄了图例在这 40 里折成两行）；隔 8 是一句 20 高，还没话说时也占着；再隔 16 是白卡。卡片外面的字左边都和名字对齐。
- 右下角一个小开关「标准 / 极简」（用户 2026-12-23 定），和标签同一列。极简不放小人（头像也不画），左边铺满长河，从顶上 28 以下开始、到话筒上面为止，放不下就在里面滚：哪头还有没看到的，哪头最后 32 淡掉，滚到头全露出来；顶上「在等你」那一叠收掉。两版的右边一模一样。点「动态」也是拨到极简：长河从右边铺到左边，开关同时滑过去，这张标签在原地换成「会场」，再点就换回小人；五张标签从头到尾一张不挪，数字键也不变。换过来换过去右边都停在「进行中」；左边一刻不空，新的画好了旧的才淡掉。
- 开关上面隔 8 是齿轮，和它同一列，点它（或 Mac 菜单的 ⌘,）开「设置」：左边的会场淡掉，换成一栋楼，右边照旧是「进行中」。再点齿轮、按 Esc，回到开之前那一页；点哪张标签也是离开。窗口矮到标签会顶到齿轮时，标签都收矮一点（最多 8），件数离名字从 8 收到 4；上下排时齿轮站在开关左边。
- 「设置」里那栋楼（用户 2026-12-23 从三种样子里挑的「一栋楼」）：上下是几楼，左右是哪一类，「没分类」单独一栋在右边，中间那条缝用来加一类；住着人的屋子亮着灯，灯从下往上一层层亮，名字跟着自己那层的灯出来。字先保证名字写得全，整栋楼一个写法：平常小人在左、字在右，长名字折两行（先断在空格和连字号后面，再断在词和词之间）；放不下整栋楼一起小一号；再放不下就字在上、小人在下，楼层高一点。字和小人左右照看上去的位置摆，哪一列里都离柱子一样远，不越靠边越歪。楼比窗口高就在里面滚，招牌留在顶上不动，滚上来的楼层到招牌那儿淡掉。招牌上沿离窗口顶 37，让开 Mac 应用里拖窗口的那 28。
- 会场和玻璃平时左右排。窗口不到 1000 宽、又偏高（宽不到高的 1.25 倍）时才上下排：会场在上、玻璃在下，标签贴着玻璃底边（用户 2026-12-23 定）。
- 弹框摆在两栏中间，最宽 820，高度跟着内容走。
- 窗口最小 960×640（Mac 应用）；浏览器里窄于 760 时两栏合成底部抽屉。
- Mac 应用里左上角 78×28 是系统按钮，左上那组控件让开 72；顶上 28 高的带子用来拖窗口。

## Elevation & Depth

| 名字 | 值 | 用途 |
| --- | --- | --- |
| `shadow-1` | `0 1px 2px rgba(24,26,32,.05), 0 6px 20px rgba(24,26,32,.07)` | 玻璃上的白卡、名字牌 |
| `shadow-2` | `0 2px 6px rgba(24,26,32,.08), 0 14px 40px rgba(24,26,32,.1)` | 悬停抬起、飘字 |
| `shadow-glass` | `0 0 0 1px rgba(24,26,32,.05), 0 2px 6px rgba(24,26,32,.08), 0 14px 40px rgba(24,26,32,.12)` | 浮在场景上的面板 |
| `shadow-badge` | `0 1px 2px rgba(24,26,32,.12), 0 6px 14px rgba(24,26,32,.12)` | 头顶状态牌 |

玻璃面板另带 1px `glass-rim` 亮边。层级从低到高：场景 → 两栏 → 顶栏 → 气泡和总计划 → 提醒条 → 弹框 → 铺满查看。

## Shapes

行内小按钮和小方块 `sm`，行和卡片 `md`；大框两种（用户定）：固定摆着的面板 `lg` 20，弹出来盖在上面的 `xl` 24；按钮、小牌、横条一律胶囊 `full`，圆点和关闭叉正圆。

## Motion

| 场合 | 时长 | 缓动 |
| --- | --- | --- |
| 悬停、变色、按下 | `state-change` 180ms | `move` |
| 弹框、面板、提醒条出现（淡入加上移 10px 左右） | `surface-enter` 280ms | `surface-enter` |
| 收起 | `surface-exit` 300ms | `move` |
| 状态牌、打勾弹一下 | 340–420ms | `pop` |
| 卡片换位置 | 520ms | `move` |

呼吸和转圈是循环动画，只给「正在进行」用。系统开了减少动态效果时全部关掉。

## Components

判据：重复两次以上、带交互状态、或以后明显会反复用。样子以上面 `components` 和现有页面为准。类名带 ★ 的只有一份，写在 `原型/办公楼/parts.css`，哪一页要用就引它，只补写自己摆在哪、多宽；没带的写在各自那一页里。

| 零件 | 类名 | 用途 | 状态 | 说明 |
| --- | --- | --- | --- | --- |
| `panel` 玻璃面板 | 楼层页 `.card-p`，早会 `.side` | 两栏的卡、早会右栏 | 默认、收起/展开、空、加载 | — |
| `dialog` 弹框 | `.answer`；示例里 `.ask` | 查看并回答 | 默认、加载、错误、交出后 | — |
| `button-primary` 黑胶囊 | `.go` ★ | 查看、提交 | 默认、悬停、按下、焦点 | 按下缩到 0.97；禁用整体 40% 透明。回答框的「提交给 AI」样子也是它，44 高（用户定）；那颗在问答台自己的网页里，类名不归这边，样式写在 `看板/答题/嵌入.css` |
| `button-secondary` 灰胶囊 | `.ghost-s` ★ | 下一个、次要操作 | 默认、悬停、焦点 | 按下、禁用同上 |
| `button-glass` 玻璃胶囊 | `.ghost` | 回我的办公室、顶栏 | 默认、悬停、选中 | 按下、禁用同上 |
| `button-close` 圆关闭叉 | `.x` ★ | 关弹框、气泡 | 默认、悬停、焦点 | 看着 36，能点的范围补到 44 |
| `list-row` 列表行 | `.row`、`.floor`、`.log` | 楼层、人、流水 | 默认、悬停、选中、不可点 | — |
| `card` 白卡 | `.card` | 早会项目卡 | 默认、悬停抬起、按下、焦点 | — |
| `status-dot` / `head-badge` | `.dot` ★、`.fig-badge` | 状态圆点、头顶牌 | 干活、等你、做完、空闲、出错；看不出的圆点画空心 | 头顶牌 32，挂在头顶正上方 8。早会里同一排组长的牌子挂在一条线上，不看各人多高；组员的小一号（`.mini`，20），贴着头的右上角；人小了它也小（最小 14），往角外让一点，不盖谁的眼睛；在忙的组员不挂。点牌子就是点他 |
| `pill-waiting` / `pill-risk` / `pill-count` | `.pl-pip`、`.tag.risk` ★、`.n`；灰的 `.tag` ★ 写楼层号，黑的 `.tag.lead` ★ 写「组长」 | 小牌 | 默认、数字为 0 时变淡 | — |
| `need-card` 等你的事 | 楼层页 `.need`，早会 `.pb-need` | 浅橙块加查看 | 默认、高危 | — |
| `banner` 顶上提示条 | 楼层页 `.state-banner`，早会 `.link-banner`；提醒 `.notice` | 连不上、断开、提醒 | 提醒、错误、连接中 | — |
| `state-card` 状态卡 | 楼层页 `.state-card`，早会 `.empty-card` | 没人、没项目、打不开 | 加载、空、错误 | — |
| 进度条 / 圆点 / 圆环 | 分段条 `.track` ★，圆点 `.pl-dots`，圆环 `.ring` | 总计划做到哪 | 做完、在做、没做 | 写法见下 |
| `input-reply` 回复框 | `.ask-reply` | 写一句话 | 默认、焦点 | 禁用整体 40% 透明 |
| `name-tag` / 座位牌 | `.name-tag`、`.seat` | 3D 里的名字 | 默认、悬停、发言中、在等你 | — |
| `bubble` 小人气泡 | `.bubble` | 点小人看它在干嘛 | 默认、带按钮、跟着走 | — |
| 指着小人冒的小条 | `.point` | 早会里鼠标停在小人上 | 没有、在说、正在切 | 黑底白字，离他头顶 8，跟着他走，左右不出画面；头顶放不下（会碰着「在等你」那一叠，或出画面上沿）翻到他脚下 8。手不动、人挪走了，换成现在指着的那个。最多三行：名字和怎样了多久、为什么停、点一下会怎样。不挡鼠标，点下去还是点到他；指着头顶的牌子也冒 |
| 一叠「在等你」 | `.waits` 里的 `.w-card` | 早会顶上 | 单张、多张、高危、要去终端点头、离开 | 要去终端点头的，按钮写「切过去」，「下一个」不翻到它 |
| 底部抽屉（窄屏） | `.panels`，页签 `.tabs` | 两栏合一 | 收起、拉开、页签选中 | — |
| `toast` 飘字 | `.toast` | 有进展冒一句 | 出现、消失 | — |
| 带「撤销」的飘字 | `#say`（`零件/设置/共用/冒一句.js`） | 改了一样东西，说改成了什么 | 能撤、只说一声、没成 | 和 `toast` 一个颜色的黑胶囊，站在左边那块底下正中；「撤销」看着 28 高，点得到 44。能撤的留 6 秒，没成的 4 秒，只说一声的 2.4 秒；停在上面不走 |
| 齿轮 | `#gear` | 开「设置」 | 默认、悬停、按下、开着、焦点 | 40 见方，点得到 48；开着时是一片白、图转 45°，和开关里选中的那格一个样。停上去往左冒一条：名字、一句话、⌘, |
| 招牌 | `.sign` | 那栋楼上的一类 | 默认、悬停、拖着、改名、焦点 | 36 高的白牌，点名字当场改名，悬停右上角冒出叉，拖着调先后（键盘按住 Alt 按左右键）；一格窄于 108 时只写名字。「没分类」是灰的，不能动 |
| 项目小卡 | `#pc`（`零件/设置/共用/小卡.js`） | 点一间屋子冒出来：归哪一类、搬到几楼、收掉 | 默认、起新类名、没成、焦点 | 玻璃底，跟着那间屋子走；几楼像电梯按钮，住着人的灰、空着的只有框、自己那层是黑的 |
| 「现在」线 | `.now` | 时间轴上标此刻 | 现在、今天（翻到前几天时，点了回今天） | 黑胶囊宽 40、高 24，和两边的字同一行；2 宽的竖线从它底下正中垂下来，两边各空 28 |
| 零点线 | `.midnight` | 今天的河画最近 24 小时，零点分开昨天和今天 | — | 1 宽的 `fill-strong` 细线，「今天」两个字骑在它顶上正中；不用它清空画面 |
| 藏起来的眼睛 | `.eye` | 长河里收走一个项目 | 平时没有、停在名字上、悬停、焦点 | 线条 1.5 的 16 小图，和名字一行、右边对齐进度条；悬停垫一片 24 的灰，能点的补到 44。名字长的先让开 24 |
| 「藏了几个」那一行 | `.hid` | 长河白卡最底下 | 没藏时没有、收着、点开、全藏了 | 32 高的小胶囊，图标和名字左边对齐；点开后名字从河的左边起头，一行放不下就横着滑。全藏了居中摆 |
| 二选一小开关 | `#mode`、`零件/共用/拨片.js` | 标准 / 极简；定时那一页的任务 / 脚本 | 选中、没选中、悬停、焦点 | 灰槽里一片白滑过去；一格 36 高，能点的补到 44。右下角那个竖着、宽 40（上下排时横过来），手机那么窄（不到 600）不放，点第二张标签来回换。定时那个横着，一格至少 64 宽，哪边有要管的，字后面跟一个小红数字（和标签上那种一样） |
| 样例行 | `.row.eg` | 定时页「任务」一件都没有时 | 默认、悬停、键盘焦点 | 和装上以后的那一行一个样，只是淡；指上去亮起来。点一下那句话进话筒，不替他发 |
| 边上的标签 | `.tab` | 我的办公室右边翻页，第二张换左边 | 没翻到、悬停、翻到、焦点 | 名字竖着，照没翻到时露出的那 44 居中，翻到时字不挪；翻到的那张和玻璃是同一片。件数 20 高，从没有到有轻轻冒出来，变了只换字。第二张在左边是会场时写「动态」、铺着长河时写「会场」：两样字叠在一处，一淡一现，哪张都不挪。上下排时横过来 |

键盘焦点只有一种：2 宽的蓝 `done`，胶囊、叉、卡片套在外面 2；一整行的、贴着边会被裁掉的，往里收 2。不用黑的，黑胶囊外面套黑圈看不出来。

正在切：按下「切过去」、还没切成的那一会儿，字换成「正在切」，前面转一个 12 的小圈，不能连点，旁边的东西不跟着挪（底子在 `parts.css`）；挤在一排里的小按钮只留那一圈。

进度：一项一段（或一点）。做完 `working` 实色；在做 `working-container-high` 浅绿；没做 `fill-strong`。圆环、圆点、分段条都一样。

## Do's and Don'ts

- 颜色、圆角、阴影、字号只引用令牌，不在页面里写数（`工具/查令牌.py` 会拦）；真有理由的在那一行写「令牌例外：为什么」。
- 灰只有三档：底 `fill`、鼠标放上去 `fill-hover`、要看得见的 `fill-strong`。
- 新的浮层直接用玻璃那一套，不另调透明度和模糊。
- 可点的东西至少 44px 高；看着小的按钮（36）用透明区域把点击范围补到 44。
- 状态色不直接当小字颜色；蓝色小字在白底上偏浅，长文字别用。
- 中文不写超过 600 的字重。
- 数据小图形（方块、刻度、细条）往细里做：几个像素大、不描边，靠深浅分档——实色是已经有的，同色淡淡的是还能用的，还没轮到的只点一个小点。地方有富余就匀行距，不把图形放大去填满（用户 2026-12-23：「太粗糙、太大、线条太粗，显得很蠢」）。
- 拿不到真数据时说清楚「没有 / 连不上」，不放示例内容顶替。
- 不从没人用的旧样式里抄（清单见 `盘点.md` 第九节）。
