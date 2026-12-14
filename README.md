[![映衣间 Veylfit · 换一件，看看一整套](docs/media/cover.webp)](https://yhmx6.github.io/veylfit/)

# 映衣间 · Veylfit

> 买之前，先看看这件衣服穿在“你”身上、放进你的生活里是什么样。

[**在线试搭**](https://yhmx6.github.io/veylfit/)　·　[**下载 Windows 版**](https://github.com/Yhmx6/veylfit/releases/download/v0.3.0/Veylfit-Setup-0.3.0-windows-x64.exe)　·　[离线试搭手册](https://github.com/Yhmx6/veylfit/releases/download/v0.3.0/Veylfit-Guide-0.3.0.html)　·　[使用说明](docs/Windows使用说明.md)　·　[版本与校验](https://github.com/Yhmx6/veylfit/releases/tag/v0.3.0)

映衣间是一个 Windows 个人衣橱和虚拟试衣工具。把自己的衣服和想买的单品放在一起，固定常穿的裤子和鞋，换几件外套看看。喜欢的组合可以整套存下来，下次接着搭。

**不必先准备照片。** 在线试搭和离线手册内置 29 件原创单品、6 套示例。挑一件，点“对照”，再把喜欢的版本下载成穿搭卡。个人衣橱、照片与试穿记录由桌面版保管。

![Windows 工作室实际界面，左侧选外套，中间看整套平铺图，右侧调整穿法和保存](docs/media/board.webp)

## 只换一件，其他都留着

卡其短风衣和酒红夹克，哪件更配这条深蓝牛仔裤？左右两套里，同号标记会指向发生变化的衣服。可以换回原款、另存两套，也能把两版放进同一张对照图。

![两套并排，01 号标记分别指向卡其风衣和酒红夹克，其余四件相同](docs/media/compare.webp)

| 把衣服放进来 | 把搭配留下来 |
| --- | --- |
| [![示例衣橱和筛选](docs/media/closet.webp)](docs/media/closet.webp) | [![六套示例搭配](docs/media/collection.webp)](docs/media/collection.webp) |
| 拖入或粘贴照片，本机抠图，也能从一张购物图拆出几件衣服。按颜色、季节、标签、已拥有或想买查找。 | 一套最多 8 件，记住穿着层次、位置和穿法。看一件衣服搭过什么，或从日历找回某天穿过的那套。 |

## 先看搭配，再决定要不要试穿

- **一衣多搭**　固定想穿的那件，选场合和季节，用衣橱里的单品试几种组合。[查看组合示例](docs/media/options.webp)
- **在本人照上比色**　同一张照片上可以换单件、换整套、并排看。调整一次摆放位置，下次还能沿用。平面比色只看颜色和构图。
- **准备整套试穿**　用一张本人着装全身照，或打开已确认角度的档案。选穿法、地点、动作、表情和道具，逐图核对本次交接内容。[查看场景设置](docs/media/scenes.webp)
- **核对和复用**　收到结果后导回原任务，比较版本并逐件标记问题。下次可以带着当时的衣物与穿法再试一次。已有相同要求的任务会先提示回看。

**选衣、平铺、对照和照片比色都在本机完成，不消耗生图额度。** 想看生成的上身照片时，需要自行把选定图片和要求交给外部工具，再把结果导回。映衣间不自动上传或代付。外部服务可能收费。

## Windows 0.3.0 · 搭配工作室测试版

适用于 Windows 10 / 11 x64。安装包内含 Python 和本机处理资源，工作室使用 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。保留经典建档与单件试穿入口。安装程序**尚未签名**，请从[发布页](https://github.com/Yhmx6/veylfit/releases/tag/v0.3.0)获取并核对 [SHA-256](https://github.com/Yhmx6/veylfit/releases/download/v0.3.0/SHA256SUMS.txt)。

| 想保留的内容 | 保存方法 |
| --- | --- |
| 单品、搭配、当前草稿、穿着日历 | 当前用户的本机衣橱。换电脑前，从设置备份为 `.veylfit-closet` |
| 人物、照片、确认版本、试穿与复核记录 | 单独保存为 `.veylfit-person`。可打开旧版人物档案、`.veylfit` 和 `.fitlogic` |
| 只想展示给朋友的一套衣服 | 导出平铺穿搭卡或对照 PNG，分享前检查图里的名称与原图内容 |

衣橱备份、人物文件和交接包内容不同，均需妥善保管。完整建档的几何路径目前仅验证成年男性。实物试穿默认要求保留衣服原色、版型与用户真实体型，结果仍需本人核对。照片、模型与比色图都不能保证实际尺码、松紧或合身效果。[了解数据去向](docs/隐私与资产边界.md)

## 项目资料

[使用说明](docs/Windows使用说明.md) · [同类产品研究与路线](docs/同类产品研究与路线.md) · [产品需求](docs/PRD-产品需求文档.md) · [技术方案](docs/产品与技术方案.md) · [界面设计](DESIGN.md) · [开发与构建](docs/开发与构建.md) · [发布验收](docs/发布验收-0.3.0.md) · [更新记录](CHANGELOG.md)

欢迎用[示例衣物反馈问题](https://github.com/Yhmx6/veylfit/issues)。请勿上传真实人像、身体数据、档案、备份或试穿包。

项目原创代码、构建脚本、测试和文档按 [PolyForm Noncommercial 1.0.0](LICENSE) 提供。第三方组件、模型与字体保留各自许可。[中文说明](LICENSE.zh-CN.md) · [适用范围](LICENSE-SCOPE.md) · [第三方声明](THIRD_PARTY_NOTICES.md) · [商业联系](COMMERCIAL.md)
