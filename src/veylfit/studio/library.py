"""A shared, local SQLite wardrobe. Person files never live in this database."""

from __future__ import annotations

import json
import re
import sqlite3
from copy import deepcopy
from datetime import date
from pathlib import Path
from typing import Iterable

from . import images
from .catalog import (
    CATEGORIES,
    RESOURCES,
    asset_keys,
    check_day,
    color_name,
    guess_name,
    ident,
    look_assets,
    look_data,
    options,
    piece_data,
    stamp,
    string,
    uid,
)


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def examples():
    """Public illustration library, kept separate from personal clothes and backups."""
    pieces, assets = {}, {}
    source = json.loads((RESOURCES / "examples.json").read_text("utf-8"))
    for record in source:
        key = ident(record.pop("id"))
        blob = (RESOURCES / "pieces" / (key.removeprefix("example-") + ".webp")).read_bytes()
        digest = images.digest(blob)
        assets[digest] = blob
        p = piece_data(dict(record, ownership="sample", original=digest, asset=digest))
        pieces[key] = dict(p, id=key, revision=1, created="example", modified="example")
    return pieces, assets


def require_revision(item, rev):
    if type(rev) is not int or item["revision"] != rev:
        raise ValueError("内容已有更新。请重新打开后再保存，避免覆盖其他改动。")


def validate_plan(row):
    ident(row["id"])
    check_day(row["day"], False)
    options(row["kind"], ("planned", "worn"), "记录类型")
    if row["kind"] == "worn" and row["day"] > date.today().isoformat():
        raise ValueError("未来的日期只能安排计划。")
    string(row.get("note", ""), "穿着笔记", 300)
    string(row["created"], "记录时间", 64, True)
    ident(row["lookId"])
    look_data(row["look"])
    return row


class Library:
    def __init__(self, location: Path):
        self.folder = Path(location)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.con = sqlite3.connect(self.folder / "wardrobe.sqlite3", timeout=4)
        self.con.execute("PRAGMA foreign_keys=ON")
        self.con.execute("PRAGMA secure_delete=ON")
        self.con.execute("PRAGMA busy_timeout=4000")
        version = self.con.execute("PRAGMA user_version").fetchone()[0]
        if version not in (0, 1):
            self.con.close()
            raise ValueError("衣橱由更新的映衣间创建，请升级软件后打开。")
        with self.con:
            self.con.executescript("""
                CREATE TABLE IF NOT EXISTS media (
                    sha TEXT PRIMARY KEY, content BLOB NOT NULL
                ) WITHOUT ROWID;
                CREATE TABLE IF NOT EXISTS records (
                    kind TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL,
                    PRIMARY KEY(kind, id)
                ) WITHOUT ROWID;
                PRAGMA user_version=1;
            """)
        self.samples, self.art = examples()
        self.pending: dict[str, bytes] = {}

    def close(self):
        self.pending.clear()
        self.con.close()

    def staged(self, blob):
        sha = images.digest(blob)
        if sha not in self.pending and sum(map(len, self.pending.values())) + len(blob) > 360 * 1024**2:
            raise ValueError("这批图片占用较多空间。请先保存已准备好的衣物，再继续添加。")
        self.pending[sha] = blob
        return sha

    def media(self, sha):
        if sha in self.art:
            return self.art[sha]
        if sha in self.pending:
            return self.pending[sha]
        row = self.con.execute("SELECT content FROM media WHERE sha=?", (sha,)).fetchone()
        if not row or images.digest(row[0]) != sha:
            raise ValueError("暂时找不到这张衣物图片。请从衣橱备份恢复或重新导入。")
        return row[0]

    def exists(self, sha):
        return (
            sha in self.art
            or self.con.execute("SELECT 1 FROM media WHERE sha=?", (sha,)).fetchone() is not None
        )

    def keep(self, keys: Iterable[str]):
        for key in set(keys):
            if not self.exists(key):
                data = self.pending.get(key)
                if not data or images.digest(data) != key:
                    raise ValueError("临时预览已关闭，请重新选择衣物图片。")
                self.con.execute("INSERT OR IGNORE INTO media VALUES (?, ?)", (key, data))

    def rows(self, kind):
        return [
            json.loads(v) for (v,) in self.con.execute("SELECT body FROM records WHERE kind=?", (kind,))
        ]

    def find(self, kind, key):
        if kind == "piece" and key in self.samples:
            return deepcopy(self.samples[key])
        row = self.con.execute(
            "SELECT body FROM records WHERE kind=? AND id=?", (kind, ident(key))
        ).fetchone()
        return json.loads(row[0]) if row else None

    def get(self, kind, key):
        found = self.find(kind, key)
        if not found:
            raise ValueError("记录已被移除。请返回列表重新选择。")
        return found

    def put(self, kind, body):
        self.con.execute(
            "INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body",
            (kind, ident(body["id"]), encode(body)),
        )

    def material(self):
        return {
            "pieces": sorted(self.rows("piece"), key=lambda p: p["created"], reverse=True),
            "looks": sorted(self.rows("look"), key=lambda p: p["modified"], reverse=True),
            "plans": sorted(self.rows("plan"), key=lambda p: (p["day"], p["created"])),
        }

    def bootstrap(self):
        return dict(
            self.material(), samples=list(self.samples.values()), draft=self.find("draft", "current")
        )

    def prepare(self, blob, filename="", suggest=True):
        original = images.garment(blob)
        original_key = self.staged(original)
        duplicate = next(
            (p for p in self.rows("piece") if original_key in (p["asset"], p["original"])), None
        )
        notice = ""
        active = original
        if suggest:
            try:
                active, notice = images.cutout(original)
                if active != original or images.decode(active).mode == "RGBA":
                    active = images.trimmed(active)
            except (ValueError, OSError, ImportError):
                notice, active = "自动抠图未完成，已保留原图。可以手动裁切。", original
        key = self.staged(active)
        color = images.dominant_color(active)
        name, category = guess_name(filename)
        if not name:
            name = color_name(color) + (CATEGORIES[category] if category != "other" else "单品")
        draft = piece_data(
            dict(name=name, category=category, color=color, original=original_key, asset=key)
        )
        return dict(piece=draft, duplicate=duplicate["id"] if duplicate else None, notice=notice)

    def reprocess(self, key):
        blob, notice = images.cutout(self.media(key))
        return dict(asset=self.staged(blob), notice=notice, color=images.dominant_color(blob))

    def edit_image(self, blob):
        # A manually cropped / brush-edited layer. The original stays untouched.
        edited = images.trimmed(images.garment(blob))
        return dict(asset=self.staged(edited), color=images.dominant_color(edited))

    def save_pieces(self, values):
        if not isinstance(values, list) or not 1 <= len(values) <= 50:
            raise ValueError("一次可以保存 1 到 50 件衣服。")
        saved = []
        with self.con:
            existing = {p["original"]: p["id"] for p in self.rows("piece")}
            for item in values:
                data = piece_data(item)
                if data["ownership"] == "sample" or item.get("id") in self.samples:
                    raise ValueError("示例单品保留原样。请导入自己的衣物后编辑。")
                old = self.get("piece", item["id"]) if item.get("id") else None
                if old:
                    require_revision(old, item.get("revision"))
                if (not old or old["original"] != data["original"]) and data["original"] in existing:
                    if not item.get("allowDuplicate"):
                        raise ValueError("衣橱里已有这张图，请使用已有衣物或确认作为另一件保存。")
                self.keep(asset_keys(data))
                now = stamp()
                p = dict(
                    data,
                    id=old["id"] if old else uid(),
                    revision=(old["revision"] + 1 if old else 1),
                    created=old["created"] if old else now,
                    modified=now,
                )
                existing[p["original"]] = p["id"]
                self.put("piece", p)
                saved.append(p)
        self.pending.clear()
        return saved

    def change_pieces(self, keys, patch):
        fields = {"archived", "favorite", "ownership", "category", "seasons", "tags"}
        if not keys or not patch or set(patch) - fields or patch.get("ownership") == "sample":
            raise ValueError("请选择要整理的单品和属性。")
        with self.con:
            for key in set(keys):
                if key in self.samples:
                    raise ValueError("示例不计入个人衣橱，不能批量修改。")
                p = self.get("piece", key)
                p.update(piece_data(dict(p, **patch)))
                if set(patch).intersection({"category", "tags", "seasons"}):
                    p["revision"] += 1
                p["modified"] = stamp()
                self.put("piece", p)

    def validate_look(self, raw, draft=False):
        result = look_data(raw, allow_empty=draft)
        if not all(self.exists(k) for k in look_assets(result)):
            raise ValueError("搭配中的图片已经移除，请重新选择单品。")
        return result

    def store_draft(self, current, base=None, editing=None):
        entry = dict(
            id="current",
            look=self.validate_look(current, True),
            base=self.validate_look(base, True) if base else None,
            editing=ident(editing) if editing and self.find("look", editing) else None,
        )
        with self.con:
            self.put("draft", entry)

    def save_look(self, raw, target=None, revision=None):
        data = self.validate_look(raw)
        if not data["name"]:
            raise ValueError("给这套搭配起个名字。")
        with self.con:
            now = stamp()
            old = self.get("look", target) if target else None
            if old:
                require_revision(old, revision)
            result = dict(
                data,
                id=target or uid(),
                revision=(revision + 1 if old else 1),
                created=old["created"] if old else now,
                modified=now,
            )
            self.put("look", result)
        return result

    def update_look(self, key, *, favorite=None, name=None):
        with self.con:
            look = self.get("look", key)
            if type(favorite) is bool:
                look["favorite"] = favorite
            if name is not None:
                look["name"] = string(name, "搭配名称", 60, True)
                look["modified"] = stamp()
                look["revision"] += 1
            self.put("look", look)
        return look

    def schedule(self, look_id, day, kind, note="", plan_id=None):
        with self.con:
            old = self.get("plan", plan_id) if plan_id else None
            if old and old["lookId"] != look_id:
                raise ValueError("这条穿着安排不属于当前搭配。")
            source = old["look"] if old else self.get("look", look_id)
            entry = dict(
                id=plan_id or uid(),
                lookId=look_id,
                day=day,
                kind=kind,
                look=look_data(source),
                created=old["created"] if old else stamp(),
                note=string(note, "穿着笔记", 300),
            )
            validate_plan(entry)
            if kind == "worn":
                current = {p["id"]: p["ownership"] for p in self.rows("piece")}
                if any(
                    current.get(row["piece"]["id"], row["piece"]["ownership"]) == "wish"
                    for row in entry["look"]["items"]
                ):
                    raise ValueError("这套还有想买的单品。请先在衣橱标为已拥有，或只记为计划。")
            duplicate = next(
                (
                    row
                    for row in self.rows("plan")
                    if (row["lookId"], row["day"], row["kind"]) == (look_id, day, kind)
                    and row["id"] != entry["id"]
                ),
                None,
            )
            if duplicate:
                raise ValueError("这一天已经记录过同一套搭配。")
            self.put("plan", entry)
        return entry

    def used_media(self):
        used = {k for p in self.rows("piece") for k in asset_keys(p)}
        for look in self.rows("look"):
            used.update(look_assets(look))
        for entry in self.rows("plan"):
            used.update(look_assets(entry["look"]))
        draft = self.find("draft", "current")
        if draft:
            for key in ("look", "base"):
                if draft.get(key):
                    used.update(look_assets(draft[key]))
        return used

    def prune(self):
        used = self.used_media()
        removed = [k for (k,) in self.con.execute("SELECT sha FROM media") if k not in used]
        self.con.executemany("DELETE FROM media WHERE sha=?", ((k,) for k in removed))

    def delete(self, kind, key):
        options(kind, ("piece", "look", "plan"), "记录类型")
        if key in self.samples:
            raise ValueError("不能删除示例单品。")
        row = self.get(kind, key)
        if kind == "piece" and not row["archived"]:
            raise ValueError("请先将衣物归档，再到已归档列表删除。")
        with self.con:
            self.con.execute("DELETE FROM records WHERE kind=? AND id=?", (kind, key))
            if kind == "look":
                draft = self.find("draft", "current")
                if draft and draft.get("editing") == key:
                    self.put("draft", dict(draft, editing=None))
            self.prune()
        return {"keptByLook": kind == "piece" and self.exists(row["asset"])}

    def recover(self, archived_items, media):
        """Return the worn version without rolling back the user's live wardrobe."""
        previous = self.rows("piece")
        used = set()
        result = []
        with self.con:
            for source in archived_items:
                if source.get("sampleId") in self.samples:
                    result.append(self.samples[source["sampleId"]])
                    continue
                original_id = source.get("pieceId")
                current = next((p for p in previous if p["id"] == original_id), None)
                if (
                    current
                    and current["asset"] == source.get("sourceKey")
                    and current["revision"] == source["revision"]
                ):
                    result.append(current)
                    used.add(current["id"])
                    continue
                blob = images.garment(media[source["asset"]])
                key = images.digest(blob)
                if self.exists(source.get("sourceKey", "")):
                    existing = self.media(source["sourceKey"])
                    if images.digest(images.to_png(existing)) == source["asset"]:
                        key = source["sourceKey"]
                if not self.exists(key):
                    self.staged(blob)
                details = [self.staged(images.garment(media[k])) for k in source.get("details", [])]
                details = list(dict.fromkeys(k for k in details if k != key))
                self.keep([key, *details])
                p = piece_data(
                    dict(
                        name=source["name"][:80] or "旧档单品",
                        category=source["category"],
                        color=source.get("color") or images.dominant_color(blob),
                        note=source.get("note", "")[:800],
                        original=key,
                        asset=key,
                        ownership=source.get("ownership", "owned"),
                        details=details,
                        sourceType=source.get("sourceType", "flat"),
                    )
                )
                now = stamp()
                # Reusing a picture alone is insufficient. Two pieces cut from
                # one listing can have different roles, names or required details.
                duplicate = next(
                    (
                        q
                        for q in previous
                        if q["id"] not in used
                        and all(
                            q[k] == p[k]
                            for k in ("asset", "name", "category", "note", "details", "sourceType")
                        )
                    ),
                    None,
                )
                if current and current["revision"] != source["revision"]:
                    # A historical snapshot stays on the board. Only a missing
                    # item is reintroduced into the personal catalogue.
                    saved = dict(
                        p,
                        id=current["id"],
                        revision=source["revision"],
                        created=current["created"],
                        modified=now,
                    )
                elif duplicate:
                    saved = duplicate
                else:
                    retain = (
                        original_id
                        and not current
                        and original_id not in used
                        and re.fullmatch(r"[0-9a-f]{32}", original_id)
                    )
                    saved = dict(
                        p,
                        id=original_id if retain else uid(),
                        revision=source["revision"] if retain else 1,
                        created=now,
                        modified=now,
                    )
                    self.put("piece", saved)
                used.add(saved["id"])
                result.append(saved)
        self.pending.clear()
        return result
