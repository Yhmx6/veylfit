"""Portable wardrobe backup. Import JSON + checked image bytes, never an external database."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from .catalog import (
    asset_keys,
    ident,
    look_assets,
    look_data,
    stamp,
    string,
    validate_piece,
)
from .images import MAX_FILE, decode, digest
from .library import Library, encode, validate_plan

SCHEMA = "veylfit.wardrobe.v1"
MAX_TOTAL = 4 * 1024**3
MAX_MANIFEST = 48 * 1024**2
MAX_ASSETS = 18000


def inventory(data):
    used = {key for piece in data["pieces"] for key in asset_keys(piece)}
    for look in data["looks"]:
        used.update(look_assets(look))
    for plan in data["plans"]:
        used.update(look_assets(plan["look"]))
    if data.get("draft"):
        for prop in ("look", "base"):
            if data["draft"].get(prop):
                used.update(look_assets(data["draft"][prop]))
    return used


def save(library: Library, path):
    target = Path(path)
    data = dict(library.material(), draft=library.find("draft", "current"), schema=SCHEMA, created=stamp())
    manifest = encode(data).encode("utf-8")
    keys = sorted(inventory(data) - set(library.art))
    if len(keys) > MAX_ASSETS or len(manifest) > MAX_MANIFEST:
        raise ValueError("衣橱超过单份备份容量，请联系维护者。")
    size = len(manifest)
    with NamedTemporaryFile(dir=target.parent, prefix=".veylfit-closet-", delete=False) as tmp:
        temporary = Path(tmp.name)
    try:
        with ZipFile(temporary, "w", allowZip64=True) as z:
            z.writestr("wardrobe.json", manifest, compress_type=ZIP_DEFLATED)
            for key in keys:
                blob = library.media(key)
                size += len(blob)
                if size > MAX_TOTAL:
                    raise ValueError("衣橱超过单份备份的 4 GiB 上限，未覆盖旧备份。")
                z.writestr("media/" + key + ".webp", blob, compress_type=ZIP_STORED)
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)
    return {k: len(data[k]) for k in ("pieces", "looks", "plans")}


def _check(z, library):
    files = z.infolist()
    names = {f.filename for f in files}
    if (
        len(files) > MAX_ASSETS + 1
        or len(names) != len(files)
        or "wardrobe.json" not in names
        or z.getinfo("wardrobe.json").file_size > MAX_MANIFEST
        or sum(f.file_size for f in files) > MAX_TOTAL
    ):
        raise ValueError("衣橱备份结构无效或文件过大。")
    for f in files:
        if f.filename == "wardrobe.json":
            continue
        if f.file_size > MAX_FILE or not re.fullmatch(r"media/[0-9a-f]{64}\.webp", f.filename):
            raise ValueError("衣橱备份有未识别的文件。")
    m = json.loads(z.read("wardrobe.json"))
    if not isinstance(m, dict) or m.get("schema") != SCHEMA:
        raise ValueError("这不是受支持的映衣间衣橱备份。")
    for bucket in ("pieces", "looks", "plans"):
        rows = m[bucket]
        if (
            not isinstance(rows, list)
            or len(rows) > 30000
            or len({ident(r["id"]) for r in rows}) != len(rows)
        ):
            raise ValueError("衣橱记录编号重复或总数超限。")
        for r in rows:
            if r["id"].startswith("example-"):
                raise ValueError("不能覆盖内置衣物。")
            if bucket == "pieces":
                validate_piece(r)
                if r["ownership"] == "sample":
                    raise ValueError("示例单品不能作为个人单品恢复。")
            elif bucket == "plans":
                validate_plan(r)
            else:
                look_data(r)
                if type(r["revision"]) is not int or r["revision"] < 1:
                    raise ValueError("搭配版本无效。")
                for key in ("created", "modified"):
                    string(r[key], "记录时间", 64, True)
    if m.get("draft"):
        draft = m["draft"]
        look_data(draft["look"], allow_empty=True)
        if draft.get("base"):
            look_data(draft["base"], allow_empty=True)
    missing = inventory(m) - {name[6:-5] for name in names if name.startswith("media/")} - set(library.art)
    if missing:
        raise ValueError("备份缺少搭配所用的图片，已保留当前衣橱。")
    return m


def restore(library: Library, path):
    """A single transaction adds missing records. Existing edits and drafts win conflicts."""
    counts = {"pieces": 0, "looks": 0, "plans": 0, "skipped": 0, "draft": False}
    if Path(path).stat().st_size > MAX_TOTAL + 16 * 1024**2:
        raise ValueError("备份文件过大。")
    with ZipFile(path) as z, library.con:
        m = _check(z, library)
        # Use names as keys, never extract a member to the file system.
        for k in inventory(m) - set(library.art):
            data = z.read("media/" + k + ".webp")
            if digest(data) != k:
                raise ValueError("有一张衣物照片校验失败，未更改当前衣橱。")
            if not library.exists(k):
                decode(data, minimum=2, edge=64)
                library.con.execute("INSERT INTO media VALUES(?,?)", (k, data))
        for bucket, kind in (("pieces", "piece"), ("looks", "look"), ("plans", "plan")):
            for row in m[bucket]:
                if library.find(kind, row["id"]):
                    counts["skipped"] += 1
                    continue
                if kind == "look":
                    row = dict(
                        look_data(row),
                        id=row["id"],
                        revision=row["revision"],
                        created=row["created"],
                        modified=row["modified"],
                    )
                if kind == "plan":
                    row = dict(
                        id=row["id"],
                        lookId=row["lookId"],
                        day=row["day"],
                        kind=row["kind"],
                        look=look_data(row["look"]),
                        note=row.get("note", ""),
                        created=row["created"],
                    )
                library.put(kind, row)
                counts[bucket] += 1
        draft = m.get("draft")
        if draft and not library.find("draft", "current"):
            library.put(
                "draft",
                dict(
                    id="current",
                    look=look_data(draft["look"], allow_empty=True),
                    base=look_data(draft["base"], allow_empty=True) if draft.get("base") else None,
                    editing=draft.get("editing")
                    if draft.get("editing") and library.find("look", draft["editing"])
                    else None,
                ),
            )
            counts["draft"] = True
        library.prune()
    return counts
