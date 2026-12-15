#define AppVersion "0.3.1"
[Setup]
AppId={code:VeylfitId}
AppName=映衣间 · Veylfit
AppVersion={#AppVersion}
AppPublisher=Yhmx6
AppPublisherURL=https://github.com/Yhmx6/veylfit
AppSupportURL=https://github.com/Yhmx6/veylfit/issues
AppUpdatesURL=https://github.com/Yhmx6/veylfit/releases
DefaultDirName={localappdata}\Programs\Veylfit{code:InstallSuffix}
DefaultGroupName=映衣间 Veylfit{code:InstallSuffix}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\release
OutputBaseFilename=Veylfit-Setup-{#AppVersion}-windows-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
WizardImageFile=..\build\branding\wardrobe.png
WizardSmallImageFile=..\build\branding\badge.png
SetupIconFile=..\src\veylfit\studio_assets\Veylfit.ico
DisableWelcomePage=no
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\Veylfit.exe
VersionInfoVersion={#AppVersion}.0
VersionInfoCompany=Yhmx6
VersionInfoDescription=映衣间 · Veylfit 搭配工作室
CloseApplications=yes
SetupLogging=no
AllowNoIcons=yes
LicenseFile=..\LICENSE
LanguageDetectionMethod=uilanguage
UsePreviousLanguage=no
ShowLanguageDialog=no

[Languages]
Name: "zhcn"; MessagesFile: "languages\ChineseSimplified.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[Messages]
zhcn.WelcomeLabel1=欢迎使用映衣间
zhcn.WelcomeLabel2=按自己的样子试衣。走路、坐下、伸手取书，看看换一件衣服有什么不同。%n%n即将安装映衣间 {#AppVersion}。可先体验虚拟示例，再用自己的照片和衣橱。生图需要手动交接，软件不会替你上传。%n%n工作区使用 Microsoft Edge WebView2 运行时。也可以从开始菜单打开经典界面。

[CustomMessages]
zhcn.OpenApp=打开映衣间
zhcn.Classic=映衣间 · 经典界面
en.OpenApp=Open Veylfit
en.Classic=Veylfit - Classic
zhcn.Manual=映衣间 · 使用说明
en.Manual=Veylfit - Guide

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked

[Files]
Source: "..\dist\Veylfit\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\build\guide\Windows使用说明.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\docs\Windows使用说明.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\docs\隐私与资产边界.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\build\guide\快速上手.html"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\docs\media\*"; DestDir: "{app}\docs\media"; Flags: ignoreversion
Source: "..\packaging\assets-manifest.json"; DestDir: "{app}\packaging"; Flags: ignoreversion
Source: "..\packaging\showcase-manifest.json"; DestDir: "{app}\packaging"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE.zh-CN.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE-SCOPE.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\COMMERCIAL.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\guide\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\licenses\*"; DestDir: "{app}\licenses"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\映衣间 Veylfit"; Filename: "{app}\Veylfit.exe"; Check: NotTestInstall
Name: "{group}\{cm:Classic}"; Filename: "{app}\Veylfit.exe"; Parameters: "--classic"; Check: NotTestInstall
Name: "{group}\{cm:Manual}"; Filename: "{app}\docs\快速上手.html"; Check: NotTestInstall
Name: "{autodesktop}\映衣间 Veylfit"; Filename: "{app}\Veylfit.exe"; Tasks: desktopicon; Check: NotTestInstall

[Run]
Filename: "{app}\Veylfit.exe"; Description: "{cm:OpenApp}"; Flags: nowait postinstall skipifsilent

[Code]
// 测试实例独立注册和安装，不写日常快捷方式。常规安装沿用 0.2.x 标识。
function NotTestInstall(): Boolean;
begin
  Result := ExpandConstant('{param:VeylfitIsolated|0}') <> '1';
end;

function InstallSuffix(Param: String): String;
begin
  if NotTestInstall() then Result := '' else Result := 'Isolated';
end;

function VeylfitId(Param: String): String;
begin
  if NotTestInstall() then
    Result := '{2F92DC94-F6A9-4B80-BFA0-CB6A97B75DC8}'
  else
    Result := '{0A3B2D21-3212-4112-9EB7-5F3D57573B6D}';
end;
