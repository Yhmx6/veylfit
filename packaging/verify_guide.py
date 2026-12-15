"""Check offline and web variants of the synthetic demo before distribution."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import re
from pathlib import Path

from verify_assets import ROOT, SOURCE, manifest


def verify(data: bytes, site: bool = False):
    html = data.decode("utf8")
    block = re.search(
        r'<script id="guide-data" type="application/json">(.*?)</script><script>(.*?)</script>', html, re.S
    )
    if (
        not block
        or html.count("</script>") != 2
        or any(s not in html for s in ("connect-src 'none'", "default-src 'none'", "form-action 'none'"))
    ):
        raise ValueError("手册必须使用受限的单文件资源。")
    contents = json.loads(block[1])
    script = base64.b64encode(hashlib.sha256(block[2].encode()).digest()).decode()
    if "script-src 'sha256-" + script + "'" not in html or contents.get("showcase") != site:
        raise ValueError("脚本来源校验或发布目标不符。")
    if set(contents) != {"showcase", "samples", "sources", "version", "notices"}:
        raise ValueError("手册数据包含意外字段。")
    approved = manifest()
    examples = json.loads((SOURCE / "studio_assets" / "examples.json").read_text("utf-8"))
    keys = set()
    if len(contents["samples"]) != len(examples):
        raise ValueError("示例条目数不符。")
    for piece, example in zip(contents["samples"], examples, strict=True):
        name = "studio_assets/pieces/" + example["id"].removeprefix("example-") + ".webp"
        key = approved[name]["sha256"]
        expected = dict(
            example,
            asset=key,
            original=key,
            revision=1,
            favorite=False,
            ownership="sample",
            details=[],
            sourceType="flat",
            archived=False,
            created="example",
            modified="example",
            brand="",
            purchase="",
            labelSize="",
        )
        if piece != expected:
            raise ValueError("手册只能引用随包提供的示例单品。")
        uri = contents["sources"][key]
        if (
            not uri.startswith("data:image/webp;base64,")
            or hashlib.sha256(base64.b64decode(uri.split(",", 1)[1], validate=True)).hexdigest() != key
        ):
            raise ValueError("手册内嵌衣物与来源声明不符。")
        keys.add(key)
    if set(contents["sources"]) != keys:
        raise ValueError("手册中出现额外图片。")
    font = approved["studio_assets/veylfit-display.woff2"]["sha256"]
    logo = hashlib.sha256((ROOT / "ui" / "art" / "mark.svg").read_bytes()).hexdigest()
    hashes = [
        hashlib.sha256(base64.b64decode(raw, validate=True)).hexdigest()
        for raw in re.findall(r"data:[a-zA-Z0-9+./-]+;base64,([a-zA-Z0-9+/=]+)", html)
    ]
    # The original 0.3.0 Pages commit predates the try-on photographs.
    portraits = [] if contents.get("version") == "0.3.0" else [
        approved[f"studio_assets/portraits/{name}.webp"]["sha256"]
        for name in ("walk", "cafe", "books", "studio", "pieces")
    ]
    if sorted(hashes) != sorted([*keys, font, logo, *portraits]):
        raise ValueError("手册包含未审查的内嵌文件。")
    for path in ("LICENSE", "licenses/studio/frontend.txt", "licenses/studio/notoserifsc/OFL.txt"):
        if (ROOT / path).read_text("utf-8").strip() not in contents["notices"].replace("\r\n", "\n"):
            raise ValueError("手册缺少完整原始声明 " + path)
    return len(keys)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", action="store_true")
    parser.add_argument("--file", type=Path)
    args = parser.parse_args()
    filename = args.file or (ROOT / "build" / ("site/index.html" if args.site else "guide/快速上手.html"))
    count = verify(filename.read_bytes(), args.site)
    print(f"已核对 {count} 件示例单品、试穿素材清单、标题子集、标志、脚本摘要及许可。")
