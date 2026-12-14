"""本地指令入口。窗口选择文件，网页只传衣物、任务与受限的交互参数。"""

from __future__ import annotations

import os
import sqlite3
from collections import OrderedDict
from copy import deepcopy
from pathlib import Path
from zipfile import BadZipFile

import intake_flow
from identity_flow import IdentityProject, atomic_write

from . import VERSION, advice, backup, images, jobs, person
from .catalog import CATEGORIES, SLOTS, WEAR, options, string, uid
from .direction import presets
from .library import Library
from .shortcut import Shortcut

FILES = {
    "person.open": {".veylfit-person", ".veylfit", ".fitlogic"},
    "person.saveAs": {".veylfit-person"},
    "closet.backup": {".veylfit-closet"},
    "closet.restore": {".veylfit-closet"},
    "handoff.export": {".zip"},
    "handoff.copy": {".zip"},
    "handoff.retry": {".zip"},
    "calibration.export": {".zip"},
    "candidate.export": {".zip"},
    "advice.export": {".zip"},
    "board.image": {".png"},
    "result.save": {".png"},
    "planner.list": {".txt"},
}


def local_directory():
    return Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Veylfit" / "studio"


def guarded_path(op, native_path):
    if not native_path:
        raise ValueError("请选择文件位置。")
    path = Path(native_path)
    if not path.is_absolute() or path.suffix.lower() not in FILES[op]:
        raise ValueError("文件格式不符，请使用对话框建议的扩展名。")
    root = Path(__file__).resolve().parents[1]
    if root.name == "_internal":
        root = root.parent
    if op not in ("person.open", "closet.restore") and path.resolve().is_relative_to(root):
        raise ValueError("请把档案存放在程序目录以外，避免升级时被移除。")
    return path


def safe_error(exc):
    if isinstance(exc, PermissionError):
        return "无法读写这个位置。请关闭占用文件的程序，或改存到其他文件夹。"
    if isinstance(exc, FileNotFoundError):
        return "找不到原文件，请重新选择。"
    if isinstance(exc, BadZipFile):
        return "档案未下载完整或已经损坏。请换一份备份，当前工作仍保留。"
    if isinstance(exc, sqlite3.Error):
        return "衣橱暂时无法写入。请检查剩余空间、目录权限和其他正在运行的映衣间窗口。"
    if isinstance(
        exc, (UnicodeError, KeyError, IndexError, TypeError, AttributeError, OverflowError, RecursionError)
    ):
        return "这份资料的内容不完整。请检查文件格式，或打开最近的备份。"
    if isinstance(exc, ValueError) and isinstance(exc.args[0] if exc.args else None, str):
        text = str(exc)
        if not any(x in text for x in (":\\", ":/", "Traceback")) and any(
            "\u4e00" <= c <= "\u9fff" for c in text
        ):
            return text[:340]
    if isinstance(exc, OSError):
        return "文件操作没有完成。请检查可用空间、文件内容和读写权限。"
    return "这次操作没有完成。请检查输入后重试，或另存当前档案。"


class Workspace:
    """Every command is executed on the same Python thread, outside the UI loop."""

    def __init__(self, folder=None):
        self.library = Library(folder or local_directory())
        self.shortcut = Shortcut(self.library.folder)
        self.project = IdentityProject()
        self.person_path = None
        self.source_name = ""
        self.dirty = False
        self.temporary = {}
        self.exported_folders = {}
        self.cache = OrderedDict()
        self.epoch = uid()

    def close(self):
        self.library.close()
        self.cache.clear()
        self.temporary.clear()

    def profile(self):
        return dict(
            person.profile_view(self.project),
            dirty=self.dirty,
            shortcut=self.shortcut.summary(self.person_path, self.project.state["project_id"]),
            filename=self.source_name,
            canSave=bool(self.person_path),
            epoch=self.epoch,
        )

    def context(self):
        result = person.jobs_view(self.project)
        for job in result:
            job["hasFolder"] = job["id"] in self.exported_folders
        return dict(person=self.profile(), jobs=result)

    def bootstrap(self):
        return dict(
            self.library.bootstrap(),
            version=VERSION,
            **self.context(),
            choices=dict(categories=CATEGORIES, slots=SLOTS, wear=WEAR, **presets()),
        )

    def load(self, path=None, *, intake=False, expected=None):
        # Do all decoding first, so a bad file cannot replace the active project.
        p = person.open_file(path) if path else IdentityProject()
        if expected and p.state["project_id"] != expected:
            raise ValueError("这个位置已换成另一份档案。请手动打开并重新核对。")
        person.profile_view(p)
        person.jobs_view(p)
        self.project = p
        self.source_name = Path(path).name if path else ""
        # A 0.2.x file is never overwritten by plain Save on its first migration.
        self.person_path = (
            Path(path)
            if path
            and Path(path).suffix.lower() == ".veylfit-person"
            and p.state.get("workspace_version") == VERSION
            else None
        )
        self.dirty = bool(intake or (path and Path(path).suffix.lower() == ".veylfit"))
        self.temporary.clear()
        self.exported_folders.clear()
        self.cache.clear()
        self.epoch = uid()
        return self.context()

    def save(self, path):
        target = guarded_path("person.saveAs", path)
        previous = self.project.state.get("workspace_version")
        self.project.state["workspace_version"] = VERSION
        try:
            self.project.save(target)
        except Exception:
            if previous is None:
                self.project.state.pop("workspace_version", None)
            else:
                self.project.state["workspace_version"] = previous
            raise
        self.source_name, self.person_path, self.dirty = target.name, target, False
        return self.context()

    def media(self, a):
        space = options(a["space"], ("closet", "person", "staging", "shape"), "图片来源")
        key, size = a["key"], a.get("size", 320)
        if not isinstance(key, str) or len(key) > 110:
            raise ValueError("图片编号不正确。")
        if type(size) is not int:
            raise ValueError("预览尺寸无效。")
        cache_key = (space, key, size)
        if cache_key in self.cache:
            self.cache.move_to_end(cache_key)
            return self.cache[cache_key]
        if space == "shape":
            import shape_artwork

            family, part, index = key.split("/")
            im = shape_artwork.cards(family, (360, 324))[part, int(index)]
            blob = images.encoded(im)
        elif space == "closet":
            blob = self.library.media(key)
        elif space == "person":
            # The UI must never expose the background body reference.
            if key == self.project.state["refs"].get("body", {}).get("asset"):
                raise ValueError("后台体型参考仅用于校准，不在界面展示。")
            blob = self.project.assets[key]
        else:
            blob = self.temporary[key]
        url = images.thumbnail(blob, size)
        if size <= 640:
            self.cache[cache_key] = url
            if len(self.cache) > 150:
                self.cache.popitem(last=False)
        return url

    def _person_action(self, op, a, path):
        project = self.project
        if op == "person.rename":
            project.state["alias"] = string(a["alias"], "档案称呼", 36)
        elif op == "person.photo":
            jobs.set_photo(project, images.unpack(a["data"]), a.get("confirm"))
        elif op == "person.forget":
            jobs.forget_photo(project)
            self.cache.clear()
        elif op == "person.align":
            person.set_alignment(project, a["key"], a.get("positions"), a.get("opacity", 100))
        elif op in ("intake.save", "intake.process"):
            person.save_intake(project, self.temporary, a, op == "intake.process")
        elif op == "result.add":
            key = project.import_tryon_result(a["jobId"], images.unpack(a["data"]), a.get("confirm"))
            return key
        elif op == "result.review":
            jobs.review(project, a["jobId"], a["resultId"], a["checks"], a.get("note", ""))
        elif op == "result.favorite":
            project.tryon_result(a["jobId"], a["resultId"])["favorite"] = a["value"] is True
        elif op == "job.favorite":
            project.tryon_job(a["jobId"])["favorite"] = a["value"] is True
        elif op in ("job.remove", "result.remove"):
            if a.get("confirm") is not True:
                raise ValueError("请先确认要移除的记录。")
            job = project.tryon_job(a["jobId"])
            if op == "result.remove":
                result = project.tryon_result(a["jobId"], a["resultId"])
                job["results"].remove(result)
                keys = {result["asset"]}
            else:
                project.state["tryon_jobs"].remove(job)
                keys = {r["asset"] for r in job["results"]}
                if job.get("schema") == jobs.SCHEMA:
                    keys.update(job["asset_hashes"].values())
            from identity_flow import manifest_bytes

            remaining = manifest_bytes(project.state)
            for key in keys:
                if key.encode("ascii") not in remaining:
                    project.assets.pop(key, None)
            self.cache.clear()
        elif op in ("handoff.export", "handoff.folder"):
            return jobs.export(self.library, project, a["look"], a["config"], a["ticket"], path)
        elif op == "handoff.retry":
            return jobs.retry(project, a["jobId"], a["correction"], a["ticket"], path)
        else:
            person.references(project, op, a, path)
        return None

    def dispatch(self, op, args=None, native_path=None):
        """No eval, dynamic handler names or arbitrary file-system operations."""
        a = {} if args is None else args
        if not isinstance(a, dict) or not isinstance(op, str):
            raise ValueError("操作内容无效。")
        if a.get("epoch") is not None and self.epoch != a["epoch"]:
            raise ValueError("已切换到其他人物档案，请在当前档案重试。")
        path = guarded_path(op, native_path) if op in FILES else None
        if op in ("handoff.folder", "handoff.folderCopy"):
            if not native_path or not Path(native_path).is_absolute():
                raise ValueError("请在系统对话框中选择保存位置。")
            path = jobs.PictureFolder(native_path)
        lib = self.library
        p = self.project
        if op == "bootstrap":
            return self.bootstrap()
        if op == "media.get":
            return self.media(a)
        if op == "closet.read":
            return lib.material()
        if op == "closet.stage":
            return lib.prepare(images.unpack(a["data"]), a.get("name", ""), a.get("cut", True))
        if op == "closet.cancel":
            lib.pending.clear()
            return True
        if op == "closet.cutout":
            return lib.reprocess(a["key"])
        if op == "closet.brush":
            return lib.edit_image(images.unpack(a["data"]))
        if op == "closet.save":
            return lib.save_pieces(a["pieces"])
        if op == "closet.change":
            lib.change_pieces(a["ids"], a["changes"])
            return lib.material()
        if op == "closet.delete":
            if a.get("confirm") is not True:
                raise ValueError("请确认删除范围。")
            info = lib.delete(a["kind"], a["id"])
            self.cache.clear()
            return info
        if op == "closet.backup":
            return backup.save(lib, path)
        if op == "closet.restore":
            counts = backup.restore(lib, path)
            self.cache.clear()
            return dict(counts=counts, library=lib.bootstrap())
        if op == "draft.save":
            lib.store_draft(a["look"], a.get("base"), a.get("editing"))
            return True
        if op == "looks.save":
            return lib.save_look(a["look"], a.get("id"), a.get("revision"))
        if op == "looks.update":
            return lib.update_look(a["id"], favorite=a.get("favorite"), name=a.get("name"))
        if op == "plan.save":
            return lib.schedule(a["lookId"], a["day"], a["kind"], a.get("note", ""), a.get("id"))
        if op == "planner.list":
            atomic_write(path, string(a["text"], "清单", 80000, True).encode("utf-8-sig"))
            return True
        if op == "board.image":
            # Raster data is a user-triggered export of the actual canvas.
            image = images.decode(images.unpack(a["data"]), edge=4096)
            atomic_write(path, images.encoded(image))
            return True
        if op == "person.open":
            return self.load(path)
        if op == "person.openShortcut":
            path, expected = self.shortcut.target(a["id"])
            return self.load(guarded_path("person.open", path), expected=expected)
        if op in ("person.pin", "person.unpin"):
            if a.get("confirm") is not True:
                raise ValueError("请先确认是否更改本机常用档案。")
            if op == "person.pin":
                self.shortcut.pin(self.person_path, p.state["project_id"], a.get("id"))
            else:
                self.shortcut.forget(a["id"])
            return self.context()
        if op == "person.new":
            return self.load()
        if op in ("person.save", "person.saveAs"):
            return self.save(path or self.person_path)
        if op == "intake.photo":
            source = intake_flow.photo_bytes(images.unpack(a["data"]))
            key = images.digest(source)
            role = options(a["role"], intake_flow.ROLES, "照片角度")
            self.temporary = {k: b for k, b in self.temporary.items() if k in a.get("keep", [])}
            self.temporary[key] = source
            return dict(role=role, key=key)
        if op == "intake.validate":
            state = deepcopy(a["input"])
            basic = intake_flow.basic_values(state)
            if a.get("measures"):
                import measurement_fit

                measurement_fit.validate(
                    intake_flow.parse_measures(state["measurements"]), basic["height_cm"]
                )
            return basic
        if op == "face.propose":
            return person.face_suggestion(images.unpack(a["data"]))
        if op == "person.anchors":
            return person.local_landmarks(p, a["key"])
        if op == "handoff.preview":
            return jobs.preview(jobs.make_plan(lib, p, a["look"], a["config"]), p)
        if op in ("advice.export", "advice.import", "advice.preview"):
            cfg = dict(a["config"], advice=None, includeFace=False, includeDetails=False)
            plan = jobs.make_plan(lib, p, a["look"], cfg)
            if op == "advice.import":
                return advice.parse(a["json"], plan)
            if op == "advice.preview":
                return dict(
                    advice.request(plan), files=jobs.preview(plan, p)["files"], ticket=plan["ticket"]
                )
            if plan["ticket"] != a.get("ticket"):
                raise ValueError("参考内容已变化，请重新核对。")
            advice.package(lib, p, plan, path)
            return True
        if op in ("handoff.copy", "handoff.folderCopy"):
            key = jobs.copy_package(p, a["jobId"], path)
            if isinstance(path, jobs.PictureFolder):
                self.exported_folders[key] = path.photos
                return self.context()
            return key
        if op == "handoff.show":
            folder = self.exported_folders.get(a["jobId"])
            if not folder or not folder.is_dir():
                raise ValueError("已导出的文件夹被移动或删除。可以从原任务再次导出。")
            os.startfile(folder)
            return True
        if op == "handoff.revision":
            from person_profile import checksum

            new = jobs.repair_plan(p, a["jobId"], a["correction"])
            return dict(prompt=new["prompt"], ticket=checksum(new))
        if op == "result.save":
            result = p.tryon_result(a["jobId"], a["resultId"])
            atomic_write(path, p.assets[result["asset"]])
            return True
        if op == "job.recover":
            if a.get("jobId"):
                items = jobs.recoverable(p.tryon_job(a["jobId"]))
            else:
                items = [jobs.legacy_piece(p.garment_info())]
            return lib.recover(items, p.assets)
        if op.startswith(
            (
                "calibration.",
                "reference.",
                "candidate.",
                "person.",
                "result.",
                "job.",
                "intake.",
                "handoff.",
            )
        ):
            # Metadata is small. Reuse immutable image byte strings during rollback.
            prior = deepcopy(p.state), p.assets.copy(), p.resources.copy()
            try:
                value = self._person_action(op, a, path)
                if isinstance(path, jobs.PictureFolder):
                    self.exported_folders[value] = path.photos
                self.dirty = True
                return dict(self.context(), value=value)
            except Exception:
                p.state, p.assets, p.resources = prior
                raise
        raise ValueError("不支持这个操作，请重新打开映衣间。")
