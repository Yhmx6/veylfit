---
name: "映衣间 · Veylfit"
description: "Windows 搭配工作室的衣橱、平铺画布与试穿记录。"
colors:
  wine: "#772738"
  wine-dark: "#5f1626"
  wine-tint: "#f6e9e6"
  pine: "#205e4b"
  pine-tint: "#e4eee8"
  amber: "#815014"
  amber-tint: "#f8efd9"
  danger: "#a72e2f"
  danger-tint: "#f9e9e8"
  ink: "#272323"
  soft: "#5e5751"
  muted: "#70675f"
  paper: "#fffdfa"
  canvas: "#fcfaf6"
  oat: "#f8f3e9"
  linen: "#f5f1e9"
  pure: "#fff"
  faint: "#f1ede6"
  rule: "#e2dbd1"
  rule-dark: "#cfc5b9"
typography:
  display:
    fontFamily: "Veylfit Display, Georgia, Noto Serif CJK SC, Source Han Serif SC, STSong, Songti SC, SimSun, serif"
    fontSize: "1.86rem"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "0.065em"
  look-title:
    fontFamily: "Veylfit Display, Georgia, Noto Serif CJK SC, Source Han Serif SC, STSong, Songti SC, SimSun, serif"
    fontSize: "1.79rem"
    fontWeight: 600
    lineHeight: 1.38
    letterSpacing: "0.065em"
  headline:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "1.27rem"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "0em"
  title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "1.065rem"
    fontWeight: 650
    lineHeight: 1.32
    letterSpacing: "0em"
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.8125rem"
    lineHeight: 1.55
    letterSpacing: "0em"
  button:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.895rem"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "0em"
  field:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.90625rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  piece-number:
    fontFamily: "Georgia, serif"
    fontSize: "0.832rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.04em"
rounded:
  ticket: "4px"
  option: "5px"
  control: "7px"
  search: "8px"
  toolbar: "10px"
  menu: "11px"
  dialog: "15px"
spacing:
  tight: "4px"
  icon: "8px"
  small-gap: "10px"
  row: "12px"
  stack: "20px"
  tall-gap: "30px"
components:
  button-primary:
    backgroundColor: "{colors.wine}"
    textColor: "{colors.pure}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.wine-dark}"
  button-default:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-default-hover:
    backgroundColor: "{colors.faint}"
  button-quiet:
    textColor: "{colors.soft}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.pure}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-icon:
    width: "36px"
    height: "36px"
    textColor: "{colors.soft}"
    rounded: "{rounded.control}"
  button-icon-hover:
    textColor: "{colors.wine}"
    backgroundColor: "{colors.wine-tint}"
  field:
    backgroundColor: "{colors.pure}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    typography: "{typography.field}"
    padding: "10px 12px"
  navigation:
    backgroundColor: "{colors.paper}"
  navigation-current:
    textColor: "{colors.wine}"
  tag-label:
    textColor: "{colors.soft}"
    rounded: "{rounded.option}"
    padding: "4px 9px"
  rack-card:
    rounded: "{rounded.control}"
    textColor: "{colors.ink}"
  rack-card-selected:
    textColor: "{colors.wine}"
  chip-sample:
    width: "38px"
    height: "42px"
    rounded: "{rounded.ticket}"
  piece-number:
    width: "31px"
    height: "24px"
    rounded: "{rounded.ticket}"
    typography: "{typography.piece-number}"
  piece-number-marked:
    backgroundColor: "{colors.wine}"
    textColor: "{colors.pure}"
  segmented:
    backgroundColor: "{colors.faint}"
    rounded: "{rounded.control}"
    padding: "3px"
  segmented-selected:
    backgroundColor: "{colors.pure}"
    textColor: "{colors.wine}"
    rounded: "{rounded.option}"
  dialog:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
---

# Design System: 映衣间 · Veylfit

## Overview

**Creative North Star: "衣帽间的寄衣牌"**

在映衣间，用户可以把常穿的裤子和鞋留在画布上，只换一件外套。暖白纸面衬出衣物轮廓，枣红标出当前选择。画布旁的编号与清单里的色票一一对应，方便从整套搭配找到具体单品。

搭配名称用宋体，换款、保存和试穿等操作用简短的中文动词。平铺图旁保留原款和新款的缩略图，看过差别再决定还原或另存。

**Key Characteristics**

- 单品图保留原色和长宽比，示例衣物与个人衣橱分开标明。
- 编号负责配对，色票取自单品，名称补足颜色无法表达的信息。
- 选中、锁定和焦点各有标记，缩小窗口后仍能挑衣、保存和准备试穿。

## Colors

界面以暖白和深墨为主，衣物本身提供大部分色彩。色名与 `ui/src/styles.css` 的同名变量对应。

### Primary

枣红（`wine`）用于主操作、当前页和选中的衣物编号。主按钮悬停时加深（`wine-dark`），清单选中行只铺浅底（`wine-tint`），让色票仍能独立辨认。

### Secondary

松绿（`pine`）标记锁定、确认及未变化的件数。琥珀色（`amber`）提醒用户留意，警示红（`danger`）用于异常和删除等操作。成组提示用相应的浅底色并写明原因。

### Neutral

暖白纸（`paper`）铺在导航和清单下，米白（`canvas`）托住衣橱，燕麦色（`oat`）衬托默认平铺图。亚麻色（`linen`）承接辅助内容，浅灰米（`faint`）区分分段控件，纯白（`pure`）用于输入区和分段选中项。

深墨（`ink`）写名称和正文，暖灰（`soft`）写次要操作，浅墨（`muted`）写件数及说明。分区用浅线（`rule`），可输入的边界用深线（`rule-dark`）。

**The 编号配对 Rule.** 画布编号和清单色票共用单品序号。色票显示衣物本色，选中状态交给边框、勾选和行底色。

## Typography

本地字体 Veylfit Display 来自 Noto Serif SC 的标题子集。自定义名称可能用到子集外的字，保留宋体回退。正文依次使用 Segoe UI 系列、微软雅黑系列等系统字体。

- **页面与搭配名**　`display` 和 `look-title` 共用疏朗的字距。窗口变窄时缩小搭配名，为工具留出空间。
- **栏与组**　`headline` 区分衣橱和清单，`title` 标出组内功能。件数与名称同排，降低字重和对比度。
- **正文与辅助信息**　`body` 用于说明，段落最长约 72ch。`label` 用于附注。数值采用等宽数字，衣物编号和对照字母用 Georgia。

**The 标题与操作分工 Rule.** 品牌和搭配名保留宋体笔画，工具、表单和状态说明用无衬线体。

## Layout

Windows 桌面应用在本地 WebView2 中显示工作室。顶部导航常驻，工作区占余下高度。紧密文字间距用 `tight`，横向操作用 `row`，纵向分组用 `stack`。衣橱图库随宽度增减列数。

| 工作区视口 | 搭配台的变化 |
| --- | --- |
| 宽度至少 1140px | 左栏为双列衣橱（262–400px），右栏为本套清单（293–398px）。各栏独立滚动，画布占中间余量，可收起清单。 |
| 宽度 880–1139px | 衣橱常驻，清单从右侧展开。保存和准备试穿移到画布下方。 |
| 宽度至多 879px | 画布占满工作区宽度，挑衣和清单分别打开左右侧栏。 |
| 宽度至多 700px | 对照图从并排改为上下排列，每套保留对应的单品说明。 |
| 宽度至多 590px | 隐去品牌标志，保留五项文字导航。对话框可占满窗口。 |

窗口较矮时先压缩侧栏和变化条的留白。高度至多 690px 时顶栏缩至 58px。弹窗正文单独滚动，标题和操作区保留在视野内。

## Elevation & Depth

菜单、画布工具条和短消息使用轻投影（`lift`）。对话框与抽屉使用更宽的投影（`floating`）和半透明遮罩。衣物拖动时加深投影，放下后恢复。

**The 阴影跟随轮廓 Rule.** 衣物的投影沿透明边缘展开。固定栏用细线分隔，浮动工具和对话框才需要整块投影。

## Shapes

按钮、输入框与衣物缩略图用小圆角（`control`），弹窗用较大的圆角（`dialog`），贴边抽屉用直角。清单色票两侧各有一个半圆缺口，内圈细线勾出寄衣牌。圆形用于勾选标记和画布底色选项。

## Components

### 操作与反馈

主按钮用枣红底白字，保存或取消用描边按钮，浏览示例等次要操作用透明按钮。常规按钮最小高度为 42px。按下时略微变暗，禁用时降低不透明度。通用键盘焦点为外移 3px 的实线框，导航焦点向内收。

字段使用独立标签。输入时边框变枣红，外侧出现柔和光圈。错误用图标与文字说明，草稿写入失败时保留重试操作。

### 导航和穿法

主导航用 3px 底线标记当前页，品类用 2px 底线。穿法使用分段按钮，白底、枣红粗字和浅投影共同标记当前选项。普通衣物标签只展示属性。

### 衣橱和清单

缩略图完整容纳衣物，悬停时略微放大。选中后显示 2px 枣红描边、右上角勾选和加重名称。清单在色票旁列出部位与名称，按底色明暗切换编号字色。锁定项显示锁形图标，换款前需要解锁。

### 平铺与对照

画布按可用宽高等比缩放。选中衣物时用虚线框和相邻的编号定位，深底画布改用浅色虚线。对照视图用 A、B 区分两套搭配，可切换原排版、平铺或叠放。平铺与对照都在本机完成。

控件颜色过渡为 160ms，进入画布的衣物用 220ms 轻微下落并淡入。系统启用减少动效时，动画与过渡近乎即时完成。

## Do's and Don'ts

### Do

- **Do** 让用户能凭同一个编号从平铺图找到清单里的单品，再核对名称和色样。
- **Do** 把原款、当前款和还原操作放在一起，保留另存搭配的入口。
- **Do** 给纯图标按钮提供可读名称，键盘操作时显示焦点。

### Don't

- **Don't** 不要用界面强调色覆盖衣物原色，或只靠颜色区分选中项。
- **Don't** 不要给无对应对象的标题和步骤添加寄衣牌编号。
- **Don't** 不要把本机平铺或照片比色标成上身效果，也不要把手动导出写成自动生图。
