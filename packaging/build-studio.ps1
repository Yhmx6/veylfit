
param(
    [switch]$SkipInstall,
    [switch]$NativeOnly,
    [string]$SdkPackage
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$repo=Split-Path $PSScriptRoot -Parent
$dest=Join-Path $repo 'build\studio'
$download=Join-Path $repo 'build\dependencies'
$version='1.0.4402.50'
$expected='ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'
$null=New-Item -ItemType Directory -Force -Path $dest,$download

if(-not $SdkPackage) { $SdkPackage=Join-Path $download "Microsoft.Web.WebView2.$version.nupkg" }
if(-not (Test-Path -LiteralPath $SdkPackage)) {
    Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $SdkPackage -UseBasicParsing
}
if((Get-FileHash -Algorithm SHA256 -LiteralPath $SdkPackage).Hash -ne $expected) { throw 'Unexpected WebView2 SDK hash.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$package=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SdkPackage).Path)
try {
    foreach($entry in @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll')) {
        $file=Join-Path $dest ([IO.Path]::GetFileName($entry))
        [IO.Compression.ZipFileExtensions]::ExtractToFile($package.GetEntry($entry),$file,$true)
    }
    foreach($text in @('LICENSE.txt','NOTICE.txt')) {
        $source=$package.GetEntry($text).Open()
        try { $actual=Get-FileHash -InputStream $source -Algorithm SHA256 } finally { $source.Dispose() }
        if($actual.Hash -ne (Get-FileHash -LiteralPath (Join-Path $repo "licenses\studio\webview2\$text")).Hash) { throw "SDK $text mismatch" }
    }
} finally { $package.Dispose() }
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(-not (Test-Path -LiteralPath $compiler)) { throw '.NET Framework 4.x x64 compiler required.' }
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 ("/out:$dest\Veylfit.Studio.exe") ("/reference:$dest\Microsoft.Web.WebView2.Core.dll") ("/reference:$dest\Microsoft.Web.WebView2.WinForms.dll") /reference:System.Web.Extensions.dll ("/win32icon:$repo\src\veylfit\studio_assets\Veylfit.ico") ("/win32manifest:$repo\native\studio.manifest") "$repo\native\StudioShell.cs"
if ($LASTEXITCODE -ne 0) { throw 'Failed to build native shell.' }
if(-not $NativeOnly) {
    Push-Location (Join-Path $repo 'ui')
    try {
        if(-not $SkipInstall) {
            & npm.cmd ci --ignore-scripts --no-audit --no-fund
            if($LASTEXITCODE -ne 0){ throw 'Frontend installation failed.' }
        }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
        & node art/installer.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Installer artwork build failed.' }
        & npm.cmd run guide
        if ($LASTEXITCODE -ne 0) { throw 'Offline guide build failed.' }
    } finally { Pop-Location }
}
Write-Output 'Studio shell ready.'
