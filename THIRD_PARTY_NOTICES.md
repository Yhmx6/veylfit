# 第三方组件与素材

映衣间的 Windows 安装版包含通用资源和本机运行所需的组件。以下来源与许可独立于项目的 [PolyForm Noncommercial 1.0.0](LICENSE) 和[许可适用范围](LICENSE-SCOPE.md)。安装目录中可查阅本说明和 `licenses/` 原文。

## 人物建档与衣物图像

| 组件 | 用途 | 出处与随附许可 |
| --- | --- | --- |
| MakeHuman 标准男女网格及骨架 | 用于通用模板，未随附 MakeHuman 应用 | CC0，见[上游说明](https://www.makehumancommunity.org/about/license.html)和[模板声明](src/veylfit/templates/MakeHuman-LICENSE.ASSETS.md) |
| MediaPipe BlazePose GHUM / Pose Landmarker | 本机关节点与分割，也可帮助在照片上摆放衣物 | Apache-2.0，[模型卡](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf)和[随附声明](src/veylfit/face_assets/MediaPipe-LICENSE.txt) |
| MediaPipe BlazeFace Short Range | 查找候选面部区域，由本人检查 | Apache-2.0，[模型卡](https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20%28Short%20Range%29.pdf)和[随附声明](src/veylfit/face_assets/MediaPipe-LICENSE.txt) |
| U²-NetP | 用 OpenCV DNN 在本机识别显著主体，生成可编辑的衣物遮罩 | [U-2-Net](https://github.com/xuebinqin/U-2-Net) 与[作者对训练权重的说明](https://github.com/xuebinqin/U-2-Net/issues/208)，[Apache-2.0](licenses/studio/u2net/LICENSE.txt) |

U²-NetP 使用 [rembg 公开发布的 ONNX 权重](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx)，按上游发布文件原样分发。模型作者为 Qin 等，见[论文](https://arxiv.org/abs/2005.09007)。一并保留 [rembg 的 MIT 声明](licenses/studio/u2net/rembg-LICENSE.txt)。应用自行进行图像预处理、遮罩修整和颜色提取。未随安装程序提供 rembg 应用、训练集或训练服务。

## 搭配与桌面界面

- [React 与 React DOM](https://github.com/facebook/react) 19.3.1、Scheduler 0.28.0 和 [Lucide React](https://lucide.dev/license) 1.91.0 用于工作室与离线试搭手册。[合并声明](licenses/studio/frontend.txt)逐项保存 MIT、ISC 和图标原始许可。
- 展示字体 **Veylfit Display** 是从 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 制作并重新命名的标题子集。上游字体包含 Adobe 版权声明，随附 [SIL Open Font License 1.1](licenses/studio/notoserifsc/OFL.txt)。子集保留该许可和字体中的上游声明。[制作脚本](ui/art/subset_font.py)记录上游文件校验值、字形范围和变体轴调整。字体嵌入本机界面和单文件手册，不安装系统字体。
- [Microsoft.Web.WebView2 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) 提供 WinForms、Core 和 x64 Loader。保留 [Microsoft 许可](licenses/studio/webview2/LICENSE.txt) 与 [NOTICE](licenses/studio/webview2/NOTICE.txt)。Edge WebView2 Runtime 由系统单独提供。安装包不重新分发浏览器运行时。
- `ui/art/` 的衣物与标识由本项目绘制。29 件插画对应的原始符号和生成脚本记在同名 `.webp.json` 中。三张已有体型手绘选项图为项目通用示意。示例衣物、界面截图和演示手册未使用真人照片或第三方商品照。
- `src/veylfit/studio_assets/portraits/` 中的四组三联着装图与一张服装图由 OpenAI Imagegen 为本项目合成。人物均为虚构成年人。每份 WebP 旁附同名 JSON，记录来源与生成提示词。封面和试衣间界面实截图使用这些素材，只演示款式对照，不代表真人实测。

## 构建与分发

- Windows 版包含 Python、Tcl/Tk、NumPy、Pillow、MediaPipe、OpenCV、Matplotlib 等依赖。见 [Python 版本锁定](requirements-lock.txt)、[前端版本锁定](ui/package-lock.json)与 [licenses 目录](licenses/)。
- [PyInstaller](https://www.pyinstaller.org/en/stable/license.html) 用于构建应用，保留引导程序例外条款。esbuild、TypeScript、Playwright、Sharp、Prettier、FontTools 和 Brotli 用于开发或构建。
- 安装程序由 [Inno Setup](https://jrsoftware.org/isinfo.php) 制作，保留内置版权信息和[上游许可](licenses/studio/inno/LICENSE.txt)。[简体中文语言文件](packaging/languages/ChineseSimplified.isl)来自[官方仓库的固定版本](https://github.com/jrsoftware/issrc/blob/6ef32198ef1f7b7b375cd4b6b90896c2a58eb4c2/Files/Languages/ChineseSimplified.isl)。

[通用资源清单](packaging/assets-manifest.json)记录字节数和 SHA-256。安装后可在 `_internal` 里的 `templates`、`pose_assets`、`face_assets`、`shape_assets`、`studio_assets` 和 `studio_shell` 目录查看对应文件。
