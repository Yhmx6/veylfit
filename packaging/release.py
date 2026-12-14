"""Stage only the installer, the standalone guide and their checksums."""

from __future__ import annotations

import hashlib
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STAGE = ROOT / "release"


def version():
    v = json.loads((ROOT / "ui" / "package.json").read_text("utf-8"))["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", v):
        raise ValueError("无效的工作室版本。")
    for name, marker in {
        "packaging/installer.iss": f'#define AppVersion "{v}"',
        "packaging/version_info.txt": f"StringStruct('ProductVersion','{v}')",
        "src/veylfit/studio/__init__.py": f'VERSION = "{v}"',
    }.items():
        if marker not in (ROOT / name).read_text("utf-8"):
            raise ValueError("请先同步版本 " + name)
    return v


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def main():
    v = version()
    installer = STAGE / f"Veylfit-Setup-{v}-windows-x64.exe"
    guide = STAGE / f"Veylfit-Guide-{v}.html"
    with installer.open("rb") as f:
        if f.read(2) != b"MZ":
            raise ValueError("没有找到 Windows 安装程序。")
    source = ROOT / "build" / "guide" / "快速上手.html"
    page = source.read_text("utf-8")
    if (
        f'"version":"{v}"' not in page
        or "connect-src 'none'" not in page
        or "PolyForm Noncommercial License 1.0.0" not in page
        or page.count("data:image/webp;base64,") < 29
    ):
        raise ValueError("请重新构建离线试搭手册。")
    shutil.copyfile(source, guide)
    report = "".join(f"{sha(path)}  {path.name}\n" for path in (installer, guide))
    (STAGE / "SHA256SUMS.txt").write_bytes(report.encode("ascii"))
    print(report, end="")


if __name__ == "__main__":
    main()
