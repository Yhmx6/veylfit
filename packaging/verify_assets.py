"""Verify reviewed source assets byte for byte, both before and after freezing."""

import argparse
import json
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src" / "veylfit"
FOLDERS = ("templates", "face_assets", "shape_assets", "pose_assets", "studio_assets")
SHELL_FILES = (
    "Veylfit.Studio.exe",
    "Microsoft.Web.WebView2.Core.dll",
    "Microsoft.Web.WebView2.WinForms.dll",
    "WebView2Loader.dll",
    "web/index.html",
    "web/app.css",
    "web/app.js",
)


def manifest():
    return json.loads((ROOT / "packaging" / "assets-manifest.json").read_text("utf-8"))


def verify(root=SOURCE):
    expected = manifest()
    paths = {
        p.relative_to(root).as_posix(): p
        for folder in FOLDERS
        for p in (root / folder).rglob("*")
        if p.is_file()
    }
    if set(paths) != set(expected):
        raise ValueError("通用资源集合与已审阅清单不一致，请单独核对来源。")
    for key, p in paths.items():
        if p.is_symlink() or not p.resolve().is_relative_to(root.resolve()):
            raise ValueError("资源目录不能包含指向外部的文件。")
        data = p.read_bytes()
        if {"bytes": len(data), "sha256": sha256(data).hexdigest()} != expected[key]:
            raise ValueError(f"资源校验失败 {key}")
    return len(expected)


def verify_shell(root):
    listing = {f.relative_to(root).as_posix() for f in root.rglob("*") if f.is_file()}
    if listing != set(SHELL_FILES):
        raise ValueError(f"桌面壳文件列表异常，共 {len(listing)} 个条目")
    for name in SHELL_FILES:
        if (root / name).read_bytes() != (ROOT / "build" / "studio" / name).read_bytes():
            raise ValueError(f"工作室文件与编译结果不符 {name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bundle", type=Path)
    args = parser.parse_args()
    count = verify(args.bundle or SOURCE)
    if args.bundle:
        verify_shell(args.bundle / "studio_shell")
    print(f"已核对 {count} 个通用资源。" + (" 工作室文件与编译结果一致。" if args.bundle else ""))
