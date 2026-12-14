param(
    [Parameter(Mandatory=$true)][string]$InnoCompiler,
    [string]$Python = 'python',
    [switch]$SkipInstall,
    [switch]$SkipFreeze
)
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
$env:PYTHONDONTWRITEBYTECODE='1'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
if(-not $SkipInstall){
    & $Python -m pip install -r requirements-lock.txt
    if($LASTEXITCODE -ne 0){throw 'Dependency installation failed'}
}
& $Python -m pip check
if($LASTEXITCODE -ne 0){throw 'Dependency verification failed'}
& $Python packaging/verify_assets.py
if($LASTEXITCODE -ne 0){throw 'Assets differ from manifest'}
& $Python packaging/verify_licenses.py
if($LASTEXITCODE -ne 0){throw 'Project license verification failed'}
& $Python -m unittest discover -s tests -v
if($LASTEXITCODE -ne 0){throw 'Tests failed'}
if(-not $SkipFreeze){
    & "$PSScriptRoot\build-studio.ps1" -SkipInstall:$SkipInstall
    & $Python -m PyInstaller --noconfirm packaging/veylfit.spec
    if($LASTEXITCODE -ne 0){throw 'Application build failed'}
}
& $Python packaging/verify_licenses.py --bundle dist/Veylfit/_internal
if($LASTEXITCODE -ne 0){throw 'Bundled license verification failed'}
& $Python packaging/verify_assets.py --bundle dist/Veylfit/_internal
if($LASTEXITCODE -ne 0){throw 'Bundled assets differ from manifest'}
& $Python packaging/verify_public.py
if($LASTEXITCODE -ne 0){throw 'Public file verification failed'}
& $Python packaging/verify_guide.py
if($LASTEXITCODE -ne 0){throw 'Guide verification failed'}
& $InnoCompiler packaging/installer.iss
if($LASTEXITCODE -ne 0){throw 'Installer build failed'}
& $Python packaging/release.py
if($LASTEXITCODE -ne 0){throw 'Release checksums failed'}
