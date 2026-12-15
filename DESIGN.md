---
name: "映衣间 · Veylfit"
description: "用同角度、同尺度的左右双图比较衣服，保留人物自然的身形和动作。"
colors:
  fit-pine: "#19483e"
  fit-forest: "#113c33"
  fit-tint: "#e6eee9"
  fit-ink: "#1e2925"
  fit-label: "#665f57"
  fit-ground: "#faf9f6"
  wine: "#772738"
  wine-dark: "#5f1626"
  wine-tint: "#f6e9e6"
  pine: "#205e4b"
  pine-tint: "#e4eee8"
  amber: "#815014"
  amber-tint: "#f8efd9"
  danger: "#a72e2f"
  danger-tint: "#f9e9e8"
  paper: "#fffdfa"
  canvas: "#fcfaf6"
  oat: "#f8f3e9"
  pure: "#fff"
  ink: "#272323"
  soft: "#5e5751"
  muted: "#70675f"
  faint: "#f1ede6"
  rule: "#e2dbd1"
  rule-dark: "#cfc5b9"
  fit-track: "#edece7"
typography:
  display:
    fontFamily: "Veylfit Display, Georgia, Noto Serif CJK SC, Source Han Serif SC, STSong, Songti SC, SimSun, serif"
    fontSize: "clamp(2rem, 2.75vw, 2.8rem)"
    fontWeight: 640
    lineHeight: 1.28
    letterSpacing: "0.08em"
  headline:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 620
    lineHeight: 1.32
    letterSpacing: "0em"
  title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "1rem"
    fontWeight: 640
    lineHeight: 1.32
    letterSpacing: "0.025em"
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  intro:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.96rem"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "0em"
  label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  note:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.865rem"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "0em"
  button:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.895rem"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "0em"
  segment:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0em"
  segment-selected:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 650
    lineHeight: 1.45
    letterSpacing: "0em"
  side-letter:
    fontFamily: "Veylfit Display, Georgia, Noto Serif CJK SC, Source Han Serif SC, STSong, Songti SC, SimSun, serif"
    fontSize: "1.15rem"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "0em"
  field:
    fontFamily: "Segoe UI Variable Text, Segoe UI, Microsoft YaHei UI, Microsoft YaHei, PingFang SC, sans-serif"
    fontSize: "0.90625rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  look-title:
    fontFamily: "Veylfit Display, Georgia, Noto Serif CJK SC, Source Han Serif SC, STSong, Songti SC, SimSun, serif"
    fontSize: "1.79rem"
    fontWeight: 600
    lineHeight: 1.38
    letterSpacing: "0.065em"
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
  photo-small: "8px"
  segment-track: "9px"
  tile: "10px"
  photo: "13px"
  dialog: "15px"
spacing:
  inset: "3px"
  tight: "4px"
  pair-mobile: "7px"
  icon: "8px"
  small-gap: "10px"
  row: "12px"
  pair: "13px"
  section-gap: "14px"
  mobile-margin: "16px"
  stack: "20px"
components:
  button-fit-primary:
    backgroundColor: "{colors.fit-pine}"
    textColor: "{colors.pure}"
    typography: "{typography.button}"
    rounded: "{rounded.tile}"
    padding: "8px 13px"
  button-fit-primary-hover:
    backgroundColor: "{colors.fit-forest}"
  button-fit-default:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.fit-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.tile}"
    padding: "8px 13px"
  button-fit-default-hover:
    backgroundColor: "{colors.faint}"
  fit-segmented:
    backgroundColor: "{colors.fit-track}"
    rounded: "{rounded.segment-track}"
    padding: "3px"
  fit-segment:
    typography: "{typography.segment}"
    rounded: "{rounded.control}"
    padding: "5px 16px"
  fit-segment-selected:
    backgroundColor: "{colors.pure}"
    textColor: "{colors.fit-forest}"
    typography: "{typography.segment-selected}"
    rounded: "{rounded.control}"
    padding: "5px 16px"
  fit-swap:
    width: "44px"
    height: "44px"
    textColor: "{colors.fit-pine}"
    backgroundColor: "{colors.pure}"
  fit-swap-hover:
    backgroundColor: "{colors.fit-tint}"
  fit-photo:
    rounded: "{rounded.photo}"
  fit-side-letter:
    width: "35px"
    height: "35px"
    typography: "{typography.side-letter}"
    rounded: "{rounded.photo-small}"
  fit-swatch:
    rounded: "{rounded.tile}"
  fit-swatch-selected:
    textColor: "{colors.fit-forest}"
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
  dialog:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
---

# Design System: 映衣间 · Veylfit

## Overview

**Creative North Star: "同尺度试衣画册"**

左右两幅竖图定格在同一个人迈步的瞬间。左边穿短袖，右边换外套，一眼就能看出下摆落在哪里、腰侧的布料怎样垂下。两图之间留一道暖白窄缝，款名紧跟各自的照片，交换键居于两个款名之间。

同一组对照保留人物自然的身形和姿势。大码坐姿看腰腹的褶皱，圆肩前倾时看抬手后衣摆提起多少，站立时看肩缝和自然肩线的关系。说明只写值得观察的衣物细节，不给体态打分。

**Key Characteristics:**

- 同一角度、等宽双图、同步取景，手机上也能同时看到两款。
- A、B 标明左右位置，松绿外圈和加重的款名提示接下来会换哪一边。
- 画面旁写明图像来源。示例标出 AI，个人对照标出已导回的图片。

## Colors

照片和衣物提供主要色彩。试衣间局部色取自 [试衣间样式](ui/src/fitting.css)，品牌、工作区和反馈色取自 [通用样式](ui/src/styles.css)。

### Primary

- **深松绿**（`fit-pine`）标出当前小样、替换侧和试衣间主按钮，也用于这里的键盘焦点。**深林绿**（`fit-forest`）用于选项文字和主按钮悬停。**浅松绿**（`fit-tint`）衬托悬停的交换键。
- **工作区松绿**（`pine`、`pine-tint`）沿用在搭配台的锁定与确认状态。两组绿色各有使用范围。

### Secondary

- **枣红**（`wine`）贯穿品牌、桌面当前页、网页的 Windows 版入口和搭配台主操作。工具按钮悬停时用深枣红（`wine-dark`），选中清单行用淡枣红（`wine-tint`）。
- **琥珀色**（`amber`、`amber-tint`）提示需要留意的内容。**警示红**（`danger`、`danger-tint`）对应错误和删除。提示须配合具体文字。

### Neutral

- **画册暖白**（`fit-ground`）衬托两幅照片，**墨绿黑**（`fit-ink`）写标题，**暖灰褐**（`fit-label`）写图像来源、缩略图名称和观察提示。浅灰分段底（`fit-track`）托起白色选项。
- **纸白**（`paper`）用于顶栏、弹窗和描边按钮，**米白**（`canvas`）与**燕麦色**（`oat`）用于衣橱和默认平铺底。**纯白**（`pure`）用于输入区、选中分段和深底按钮文字。
- 工作区用深墨（`ink`）、灰褐（`soft`）和浅墨（`muted`）区分名称、次要操作和附注。浅底（`faint`）用于悬停和禁用输入框，分区细线（`rule`）浅于字段边线（`rule-dark`）。

**The 选中标记 Rule.** 让强调色落在外圈、字母和款名上，衣服保留原色。A 和 B 都有对应款式，只有待替换的一边显示松绿外圈。

## Typography

本地宋体子集 Veylfit Display 用于试衣标题、品牌、搭配名与图上字母。缺字时沿用 Georgia、思源宋体和系统宋体等回退。按键、图注和字段使用 Segoe UI、微软雅黑或苹方。界面以 16px 为根字号，数字采用等宽排列。

- **试衣标题**（`display`）随可用宽度变化。在宽屏矮窗口中分两档缩至 2rem 和 1.72rem。搭配名（`look-title`）沿用较小的宋体字级。
- **场景与分组**（`headline`、`title`）依次标识“走在街头”和“人物与动作”。窄屏保留动作名称，隐藏右侧的大标题和引言。
- **说明与图注**（`body`、`intro`、`label`、`note`）分开处理。引言最多占 29em，观察提示留出两行，矮窗口和窄屏取消这一预留。
- **操作与标记**（`button`、`field`、`segment`、`segment-selected`）用较紧的行高。照片上的字母（`side-letter`）和画布单品编号（`piece-number`）各有对应的实物与名称。

**The 款名跟图 Rule.** 款名始终跟随所在侧的照片。手机隐藏图注里重复的字母，保留图上字母、换侧按钮和衣物小样上的对应标记。

## Layout

[试衣间](ui/src/Fitting.tsx) 的外层布局随窗口折叠，内部始终是等宽双列。两幅图各用同一竖幅比例（557∶941），桌面间隔 13px，窄屏间隔 7px。桌面根据对照区可用高度限制图宽，场景栏和图片组等宽。操作区用细线隔开人物与衣物，示例中四个动作排成一行，三件衣服另起一行。

| 试衣间视口 | 画面和操作 |
| --- | --- |
| 宽度至少 851px | 内容居中，常规上限 1450px。右栏宽 310–410px，左栏占其余空间。栏间距 32–78px，右栏组间距 16–34px。 |
| 宽度至少 851px，高度至多 805px | 右栏改为 302–352px，组间距缩至 14px，主操作最小高度降至 44px。高度至多 675px 时组间距再缩至 10px。 |
| 宽度至多 850px | 内容改为单列，最宽 650px。先显示场景、来源和取景按钮，再放双图与图注，接着是动作、换款和操作区。左右各留至少 16px，兼顾安全区，允许纵向滚动。 |
| 宽度至多 430px | 收紧图上留白和分段按钮，动作缩略图间隔 11px。宽度至多 355px 时进一步压缩分段按钮的水平内边距。 |

[网页与离线手册](ui/src/Guide.tsx) 共用试衣间。进入示例搭配台后，宽度至多 1100px 时右侧说明让位给下方操作，至多 860px 时衣物栏按需展开，平铺对照改为上下两行。

[Windows 工作区](ui/src/App.tsx) 顶栏常驻。[搭配台](ui/src/board.css) 在宽屏上由衣橱、画布和本套清单组成。宽度至多 1139px 时清单改为侧栏，至多 879px 时衣橱也按需展开。工作区以 4px 连接紧密信息，以 12px 排列常规行，以 20px 分隔纵向分组。

## Elevation & Depth

对照图贴在暖白底上，动作与衣物区用细线分开。缩略图默认只有极细轮廓，未选中时悬停出现灰绿边。选中时先留出 2px 底色，再画 2px 松绿外圈。分段按钮的白色选项有轻微投影，键盘焦点另有清晰实线。

搭配台菜单和画布工具条用轻投影（`lift`），抽屉和对话框用较宽的投影（`floating`）及半透明遮罩。平铺单品沿透明轮廓投影，拖动时加深。

**The 同步取景 Rule.** 两边共用一个取景状态。切换肩背或腰腹时同时改变放大倍数和取景中心，落座与抬手各有自己的取景位置。核对两侧的肩缝或下摆时，不需要分别调节画面。

## Shapes

竖幅照片常规圆角 13px，窄屏收至 10px，小屏再收至 8px。动作与衣物小样、试衣间下方按钮共用 10px 圆角。分段控件外框 9px、内项 7px。交换键和缩放标记为圆形，A、B 放在浅底圆角方块里。

工作区按钮、输入框和衣橱缩略图共用 7px 圆角。对话框使用 15px 圆角，贴边抽屉为直角。清单色票的两侧有半圆缺口，内圈和序号对应画布上的单品。

## Components

### 同角度对照

每幅图左上角标明 A 或 B，右下角显示缩放图标。点图从全身进入肩背，再点一次回全身。分段按钮还可切到腰腹，Esc 可退出局部查看。图下居中的圆形交换键（44px）互换左右款式，字母仍指向原来的位置。

示例图切换时从 55% 不透明度淡入（230ms），同步缩放过渡为 340ms。开启减少动态效果时，动画和过渡近乎即时结束。

### 人物、动作与换款

公开示例有四位虚构成年人，每人对应一个动作和三件预制款式。走路看衣摆和垂坠，落座看腰腹褶皱，抬手看背部弧度与下摆，站立看肩缝。场景名旁注明“AI 虚拟示例”。

先点图注或“左侧 A / 右侧 B”，再选小样，也可直接横滑一侧照片。初始替换右侧 B。选到另一边已在用的款式时，两边交换。切换动作后恢复全身和右侧选择。选项通过 `aria-pressed` 表达状态，款名变化由读屏软件播报。

Windows 版有导回结果时，可将“本人参考”和同一张参考照、同一角度的结果放在同一组。原图等比放入图框，选择区改为“选择对照图”，可回到试穿记录核对。此处不显示示例动作栏。

### 按钮、导航与字段

- **试衣间操作。** 深松绿主按钮搭配纸白描边按钮。网页提供“体验搭配台”和“关于示例”。桌面根据档案状态提供“建立我的形象”或“选择衣物”，旁边可打开档案。常规最小高度 50px，窄屏为 48px。
- **顶栏。** 桌面依次为试衣间、搭配台、衣橱、搭配册、试穿记录和人物，当前页以枣红粗字和 3px 底线标识。网页顶栏保留使用指引和 Windows 版入口，宽度至多 860px 时收起版本信息，至多 650px 时再收起仓库链接。
- **工作区操作。** 常规按钮最小高度 42px，主操作用枣红，次要操作用描边或透明底。按下时略微变暗，禁用时变淡。输入框上方有独立标签，聚焦时出现枣红边线与浅色外圈。
- **焦点。** 常规按钮用外移 3px 的实线框。试衣间按钮跟随深松绿，照片、动作和款式按钮将焦点框外移 5px，避开选中环。桌面导航焦点向内收。

### 衣橱与搭配台

衣橱缩略图完整容纳单品，选中时同时显示枣红描边、勾选与加重名称。画布上的编号对应清单里的同号色票。锁定项带锁形图标，换款前先解锁。平铺对照展示两套衣物的颜色、款式与排布，试穿记录另行展示手动导回的结果。

## Do's and Don'ts

### Do

- **Do** 在两侧保留相同的取景和尺度，交换款式后核对图注与小样上的 A、B 是否仍然对应。
- **Do** 用具体的动作提示观察衣物，例如坐下时看腰侧褶皱，抬手时看衣摆的变化。
- **Do** 给横滑换款保留可点选的替代方式，让键盘焦点与当前选中项都能辨认。
- **Do** 把图像来源放在场景名旁，区分 AI 虚拟示例、本人参考和已导回的图片。

### Don't

- **Don't** 不要为了显瘦而收窄身形、拉直圆肩或抹平自然的肩高差。
- **Don't** 不要让手机上的两幅试衣图分到上下两屏，也不要单独放大一侧来突出某件衣服。
- **Don't** 不要把平铺图或预制示例当作尺码与合身保证，也不要把手动导出、导回写成自动生图。
