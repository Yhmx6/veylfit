# Build with packaging/build.ps1, from the repository root.
import sys
from pathlib import Path
from PyInstaller.utils.hooks import collect_all, copy_metadata
root=Path(SPECPATH).parent
sys.path.insert(0,str(root/'packaging'))
from verify_assets import manifest,verify,verify_shell,SHELL_FILES

src=root/'src'/'veylfit'
shell=root/'build'/'studio'
verify(src)
verify_shell(shell)
mp_data,mp_bins,mp_hidden=collect_all('mediapipe')
datas=list(mp_data)
for name in manifest():
    datas.append((str(src/name),str(Path(name).parent)))
for name in SHELL_FILES:
    datas.append((str(shell/name),str(Path('studio_shell')/Path(name).parent)))
datas += [(str(root/'THIRD_PARTY_NOTICES.md'),'.'),(str(root/'licenses'),'licenses')]
datas += [(str(root/name),'.') for name in ('LICENSE','LICENSE.zh-CN.md','LICENSE-SCOPE.md','COMMERCIAL.md')]
for package in ('mediapipe','numpy','pillow','pyinstaller'):
    datas+=copy_metadata(package)
a=Analysis([str(src/'main.py')],pathex=[str(src)],binaries=mp_bins,datas=datas,
           hiddenimports=mp_hidden+['diagnostics','measurement_fit','studio.desktop','studio.workspace'],
           excludes=['IPython','notebook','pandas','scipy','pytest'],noarchive=False)
a.datas=[item for item in a.datas if 'matplotlib/mpl-data/sample_data/' not in item[0].replace('\\','/')]
pyz=PYZ(a.pure)
exe=EXE(pyz,a.scripts,[],exclude_binaries=True,name='Veylfit',console=False,debug=False,strip=False,upx=False,
        icon=str(src/'studio_assets'/'Veylfit.ico'),version=str(root/'packaging'/'version_info.txt'))
coll=COLLECT(exe,a.binaries,a.datas,strip=False,upx=False,name='Veylfit')
