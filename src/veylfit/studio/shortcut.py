"""One opt-in local shortcut. Never follow the target at startup or export the shortcut."""

from __future__ import annotations

import json
import re
from pathlib import Path

from identity_flow import atomic_write

from .catalog import uid


class Shortcut:
    def __init__(self, home):
        self.file = Path(home) / "pinned-person.json"

    def read(self):
        try:
            if self.file.stat().st_size > 65536:
                return None
            record = json.loads(self.file.read_bytes())
            for field in ("id", "project"):
                if not re.fullmatch(r"[0-9a-f]{32}", record[field]):
                    return None
            path = Path(record["file"])
            if not path.is_absolute() or path.suffix.lower() != ".veylfit-person":
                return None
            return record
        except (KeyError, ValueError, TypeError, OSError, RecursionError):
            return None

    def summary(self, current, project):
        record = self.read()
        if record is None:
            return None
        path = Path(record["file"])
        return dict(
            id=record["id"], filename=path.name, active=current == path and project == record["project"]
        )

    def require(self, previous):
        record = self.read()
        if (record or {}).get("id") != previous:
            raise ValueError("常用档案已更新，请重新打开档案菜单。")
        return record

    def pin(self, current, project, previous):
        if not current or not current.is_file():
            raise ValueError("请先把这份人物档案保存到本机。")
        self.require(previous)
        data = dict(file=str(current), id=uid(), project=project)
        atomic_write(self.file, json.dumps(data, ensure_ascii=False).encode("utf-8"))

    def forget(self, previous):
        self.require(previous)
        self.file.unlink(missing_ok=True)

    def target(self, previous):
        record = self.require(previous)
        if not record:
            raise ValueError("这里没有常用档案。")
        path = Path(record["file"])
        if not path.is_file():
            raise ValueError("常用档案已移动或暂时不可用。请重新选择文件，再设置为常用。")
        return path, record["project"]
