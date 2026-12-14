"""Check the files being published, independent of ignored local work and release builds."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

from verify_assets import ROOT, manifest, verify

SHOWCASE = ROOT / "packaging" / "showcase-manifest.json"
PRIVATE = {
    ".veylfit",
    ".veylfit-person",
    ".veylfit-closet",
    ".fitlogic",
    ".sqlite3",
    ".sqlite",
    ".db",
    ".pem",
    ".key",
    ".log",
    ".zip",
    ".bak",
    ".pfx",
    ".exe",
    ".dll",
    ".psd",
    ".nupkg",
}
BINARY = {
    ".glb",
    ".tflite",
    ".task",
    ".onnx",
    ".ico",
    ".png",
    ".webp",
    ".bmp",
    ".gif",
    ".jpeg",
    ".woff2",
    ".jpg",
    ".avif",
    ".heic",
    ".webm",
    ".mp4",
    ".zip",
    ".safetensors",
    ".wav",
    ".pdf",
    ".bin",
}
SENSITIVE = [
    ("本机路径", re.compile(r"(?i)(?:^|[\s('\"=])(?:[a-z]:[\\/]|/Users/|/home/)[^<>?\s]+", re.M)),
    ("内嵌位图", re.compile(r"(?i)data:image/(?:png|jpeg|webp);base64,[\w+/]{90}")),
    ("私钥", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    (
        "访问密钥",
        re.compile(r"(?:\bgh[pousr]_[A-Za-z0-9]{28,}|github_pat_[A-Za-z0-9_]{40,}|\bsk-[\w-]{30,})"),
    ),
    ("带凭证的 URL", re.compile(r"(?i)https?://[^ /\n:@]+:[^ /\n@]+@")),
]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, stderr=subprocess.DEVNULL)


def files():
    if (ROOT / ".git").exists():
        names = (
            git("ls-files", "-z", "--cached", "--others", "--exclude-standard").decode("utf-8").split("\0")
        )
        return {s for s in names if s and (ROOT / s).exists()}
    roots = ["src", "docs", "packaging", "licenses", "native", "tests", "ui"]
    paths = {f for f in ROOT.iterdir() if f.is_file()}
    for top in roots:
        paths.update(
            f
            for f in (ROOT / top).rglob("*")
            if f.is_file() and not {"node_modules", "__pycache__", ".cache"}.intersection(f.parts)
        )
    return {f.relative_to(ROOT).as_posix() for f in paths}


def sources():
    expected = json.loads(SHOWCASE.read_text("utf-8"))
    directory = ROOT / "docs" / "media"
    found = {p.relative_to(ROOT).as_posix() for p in directory.rglob("*") if p.is_file()}
    if not expected or set(expected) != found:
        raise ValueError("公开演示文件和清单不符，请核对 docs/media。")
    for name, entry in expected.items():
        p = ROOT / name
        if not re.fullmatch(r"docs/media/[a-z][a-z0-9-]*\.(?:webp|png|gif)(?:\.json)?", name):
            raise ValueError("演示媒体名称无效。")
        if p.is_symlink() or not p.resolve().is_relative_to(directory.resolve()):
            raise ValueError("禁止使用外部媒体链接。")
        data = p.read_bytes()
        if {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()} != entry:
            raise ValueError("公开演示内容需要重新审阅 " + name)
    return expected


def inspect(name, content, approved):
    path = PurePosixPath(name)
    suffix = path.suffix.lower()
    if suffix in PRIVATE or any(
        x in (".env", "private", "user_data", "node_modules", "__pycache__") for x in path.parts
    ):
        raise ValueError("公开文件包含私人数据或本地构建目录。")
    if suffix in BINARY:
        if name not in approved or hashlib.sha256(content).hexdigest() != approved[name]["sha256"]:
            raise ValueError("未审阅的二进制文件 " + name)
        return
    if b"\0" in content:
        raise ValueError("未知文件格式 " + name)
    try:
        raw = content.decode("utf-8-sig")
    except UnicodeError as exc:
        raise ValueError("非 UTF-8 资料需核实来源 " + name) from exc
    for reason, rule in SENSITIVE:
        match = rule.search(raw)
        if match:
            line = raw.count("\n", 0, match.start()) + 1
            raise ValueError(f"请检查 {reason}，位置 {name} 第 {line} 行")
    if suffix == ".svg" and re.search(r"<script|<foreignObject|(?:xlink:)?href=[\"'](?!#)", raw, re.I):
        raise ValueError("图稿含外部引用 " + name)


def history(approved):
    names = {}
    for line in (
        git("-c", "core.quotepath=false", "rev-list", "--objects", "--all").decode("utf-8").splitlines()
    ):
        sha, _, name = line.partition(" ")
        if name:
            names[sha] = name
    count = 0
    with subprocess.Popen(
        ["git", "cat-file", "--batch"], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE
    ) as pipe:
        for sha, name in names.items():
            pipe.stdin.write((sha + "\n").encode("ascii"))
            pipe.stdin.flush()
            _, kind, length = pipe.stdout.readline().split()
            data = pipe.stdout.read(int(length))
            pipe.stdout.read(1)
            if kind == b"blob":
                # Historical documentation used the stock Inno Setup install
                # location. The former font loader also used the system drive.
                # Exempt only these two exact strings in historical revisions.
                if name == "README.md":
                    data = data.replace(b"C:" + rb"\Program Files (x86)\Inno Setup 6\ISCC.exe", b"ISCC.exe")
                if name == "src/veylfit/shape_engine.py":
                    data = data.replace(b"C:" + b"/Windows/Fonts/msyh.ttc", b"msyh.ttc")
                if name == "index.html" and b'id="guide-data"' in data:
                    from verify_guide import verify as verify_demo

                    verify_demo(data, site=True)
                    data = re.sub(
                        rb"data:image/webp;base64,[A-Za-z0-9+/=]+", b"reviewed-illustration", data
                    )
                inspect(name, data, approved)
                count += 1
        pipe.stdin.close()
    return count


def check_links(name, contents, included):
    for ref in re.findall(r"\[[^\]\n]*\]\(([^)\s]+)\)", contents):
        url = urlsplit(ref)
        if url.scheme or not url.path:
            continue
        target = (ROOT / name).parent / unquote(url.path)
        if not target.resolve().is_relative_to(ROOT):
            raise ValueError("文档链接指向项目外 " + name)
        key = target.resolve().relative_to(ROOT).as_posix()
        if not target.is_dir() and key not in included:
            raise ValueError("找不到文档链接目标 " + name + " -> " + key)


def validate(with_history=False):
    verify()
    approved = {"src/veylfit/" + name: entry for name, entry in manifest().items()}
    approved.update(sources())
    names = files()
    if not set(approved) <= names:
        raise ValueError("部分已审阅资源未纳入源码。")
    # Inno also reads these directories. Never publish files hidden by gitignore.
    for folder in ("licenses", "docs/media"):
        for p in (ROOT / folder).rglob("*"):
            if p.is_file() and p.relative_to(ROOT).as_posix() not in names:
                raise ValueError("移出未纳入版本管理的安装程序素材后重试。")
    for name in sorted(names):
        p = ROOT / name
        if p.is_symlink() or not p.resolve().is_relative_to(ROOT):
            raise ValueError("禁止提交指向其他目录的文件。")
        content = p.read_bytes()
        inspect(name, content, approved)
        if p.suffix == ".md" and not name.startswith(("licenses/", "src/")):
            check_links(name, content.decode("utf-8-sig"), names)
    print(f"公开清单共 {len(names)} 个文件，已检查通用资产、公开图片、文档链接和隐私特征。")
    if with_history:
        print(f"另核对了 Git 历史中的 {history(approved)} 个文件版本。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--history", action="store_true")
    validate(parser.parse_args().history)
