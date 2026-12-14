"""整套试穿。可分享的交接单与本机的任务记录使用不同的字段集合。"""

from __future__ import annotations

import re
from copy import deepcopy
from pathlib import Path

from garment_workflow import result_status
from identity_flow import (
    archive_bytes,
    atomic_write,
    digest,
    image_bytes,
    manifest_bytes,
)
from person_profile import checksum

from . import advice, images
from .catalog import ALLOWED_SLOTS, CATEGORIES, SLOTS, WEAR, ident, num, options, stamp, string, uid
from .direction import compose, settings

SCHEMA = "veylfit.outfit-job.v2"
QUICK = "confirmed_photo"
BASIC = {"face": "脸部与发型", "body": "体型与比例", "limbs": "手部与四肢", "scene": "场景与道具"}
LEGACY_TYPE = {
    "T恤": "top",
    "衬衫": "top",
    "外套": "outer",
    "棉衣": "outer",
    "裤装": "bottom",
    "裙装": "bottom",
}


def set_photo(project, blob, confirm):
    if confirm is not True:
        raise ValueError("请先核对照片和使用授权。")
    key = project.add_asset(images.decode(blob, minimum=300))
    old = project.state.get("studio_photo")
    if old and old["asset"] == key:
        return old
    if old:
        forget_photo(project)
    current = dict(id=uid(), asset=key, approved=True, created=stamp())
    project.state["studio_photo"] = current
    project.event("photo_confirmed", photo_id=current["id"])
    return current


def forget_photo(project):
    old = project.state.pop("studio_photo", None)
    if not old:
        return False
    project.state.get("photo_alignment", {}).pop(old["asset"], None)
    project.event("photo_removed", photo_id=old["id"])
    # Audit events contain identifiers only. Snapshots, including historical ones,
    # take priority over cleanup; their original photos must remain available.
    used = old["asset"].encode("ascii") in manifest_bytes(project.state)
    if not used:
        project.assets.pop(old["asset"], None)
    return used


def check_photo(project):
    src = project.state.get("studio_photo")
    if src is not None:
        if src["approved"] is not True or src["asset"] not in project.assets:
            raise ValueError("直接参考照片记录不完整，请重新选图。")
        ident(src["id"])


def _person(project, cfg):
    if cfg["source"] == "photo":
        check_photo(project)
        photo = project.state.get("studio_photo")
        if not photo:
            raise ValueError("请先确认一张本人全身照。")
        desc = dict(
            source=QUICK,
            photo_id=photo["id"],
            angle="photo",
            asset=photo["asset"],
            baseline_label="已确认的单张照片",
            confirmed=photo["approved"],
        )
        return desc, None, None
    try:
        who = project.tryon_person()
        profile = project.profile_snapshot(require_ready=True)
    except ValueError as e:
        raise ValueError("请先完成人物确认，或选一张全身照直接参考。") from e
    if who["source"] == "fixed_baseline":
        baseline = project.fixed_baseline()
        view = baseline["views"].get(cfg["angle"])
        if not view:
            raise ValueError("当前人物没有这个角度的确认图，请重新选择。")
        who.update(angle=cfg["angle"], asset=view["asset"])
    else:
        who.update(angle="front", baseline_label="已确认的人物候选")
    binding = {k: profile[k] for k in ("profile_id", "revision", "content_hash")}
    face = None
    if cfg["includeFace"]:
        role = "face_front" if who["angle"] == "front" else "face_side"
        face = project.state["refs"][role]["asset"]
    return who, binding, face


def _integrity(job):
    return checksum(
        {k: v for k, v in job.items() if k not in ("results", "signature", "favorite", "hidden")}
    )


def _layout(row):
    return {k: row[k] for k in ("x", "y", "w", "h", "angle", "layer", "locked")}


def _recipe(plan):
    """Only the inputs actually used by the generator matter for repeat detection.

    Renaming a saved look, rearranging the board or pinning a shoe costs nothing
    and must not turn a previous result into an apparently new try-on.
    """
    return checksum({"inputs": plan["files"], "prompt": plan["prompt"]})


def previous_matches(project, plan):
    matches = []
    for job in reversed(project.state["tryon_jobs"]):
        if job.get("schema") != SCHEMA or job.get("recipe") != plan["recipe"]:
            continue
        results = job["results"]
        chosen = next((r for r in reversed(results) if r["status"] == "accepted"), None)
        sample = chosen or (results[-1] if results else {})
        matches.append(
            dict(
                id=job["id"],
                name=job["name"],
                created=job["created_at"],
                count=len(results),
                accepted=bool(chosen),
                asset=sample.get("asset"),
            )
        )
    return matches


def make_plan(library, project, look, config):
    data = library.validate_look(look)
    cfg = settings(config)
    who, binding, face = _person(project, cfg)
    cfg["angle"] = who["angle"]
    items, keys = [], {"person.png": who["asset"]}
    if face:
        keys["face.png"] = face
    for i, row in enumerate(data["items"], 1):
        p = row["piece"]
        prefix = f"{i:02d}-{row['slot']}"
        name = prefix + ".png"
        keys[name] = p["asset"]
        details = p["details"] if cfg["includeDetails"] else []
        detail_files = [prefix + f"-detail-{j}.png" for j in range(1, len(details) + 1)]
        keys.update(zip(detail_files, details))
        items.append(
            dict(
                name=p["name"],
                category=p["category"],
                slot=row["slot"],
                pieceId=p["id"],
                revision=p["revision"],
                sourceType=p["sourceType"],
                sourceKey=p["asset"],
                note=p["note"],
                color=p["color"],
                ownership=p["ownership"],
                file=name,
                detailFiles=detail_files,
                layout=_layout(row),
                sampleId=p["id"] if p["id"] in library.samples else None,
            )
        )
    prompt = compose(cfg, who, items, data["wear"])
    accepted = None
    if config.get("advice"):
        accepted = advice.validate(
            config["advice"], advice.binding(who, items, data["wear"], cfg), cfg["mode"]
        )
        if cfg["mode"] == "styling":
            prompt += (
                "\n服装建议摘录（只供本次方案参考）\n"
                + accepted["construction"]
                + "\n只能调整服饰。本人真实体型、此次选择的穿法与改色权限始终优先。"
            )
    plan = dict(
        person_source=who,
        profile_binding=binding,
        mode=cfg["mode"],
        settings=cfg,
        items=items,
        wear=data["wear"],
        paper=data["paper"],
        name=data["name"] or "未命名搭配",
        files=keys,
        prompt=prompt,
        advice=accepted,
    )
    plan["recipe"] = _recipe(plan)
    plan["ticket"] = checksum(plan)
    return plan


def file_titles(items, include_face):
    names = {"person.png": "本次人物图"}
    if include_face:
        names["face.png"] = "该角度的原始面部参考"
    for item in items:
        names[item["file"]] = item["name"]
        names.update({f: item["name"] + f" · 细节 {i}" for i, f in enumerate(item["detailFiles"], 1)})
    return names


def preview(plan, project):
    labels = file_titles(plan["items"], "face.png" in plan["files"])
    return dict(
        ticket=plan["ticket"],
        prompt=plan["prompt"],
        previous=previous_matches(project, plan),
        files=[
            dict(
                name=f,
                title=labels[f],
                asset=k,
                space="person" if f in ("person.png", "face.png") else "closet",
            )
            for f, k in plan["files"].items()
        ],
        textFiles=["试穿要求.txt", "操作说明.txt", "manifest.json"],
    )


class PictureFolder:
    """A fresh directory picked by the native shell. No path is stored in the archive."""

    def __init__(self, parent):
        self.parent = Path(parent)
        self.photos = None
        if not self.parent.is_dir():
            raise ValueError("请选择一个用于保存试穿素材的文件夹。")

    def write(self, public, files):
        name = "映衣间-试穿-" + ident(public["job_id"])[:8]
        for index in range(1000):
            folder = self.parent / (name if not index else f"{name}-{index + 1}")
            try:
                folder.mkdir()
                break
            except FileExistsError:
                continue
        else:
            raise ValueError("这里重名的任务较多，请换一个空文件夹。")
        photos = folder / "图片"
        created = []
        try:
            photos.mkdir()
            for filename, data in {**files, "manifest.json": manifest_bytes(public)}.items():
                image = bool(re.fullmatch(r"[a-z0-9-]+\.png", filename))
                if not image and filename not in ("试穿要求.txt", "操作说明.txt", "manifest.json"):
                    raise ValueError("素材文件名无效。")
                dest = (photos if image else folder) / filename
                with dest.open("xb") as stream:
                    created.append(dest)
                    stream.write(data)
        except Exception:
            for dest in created:
                dest.unlink(missing_ok=True)
            if photos.exists() and not any(photos.iterdir()):
                photos.rmdir()
            if not any(folder.iterdir()):
                folder.rmdir()
            raise
        self.photos = photos


def _write_package(path, job, blobs):
    """Write a positive list of necessary content. Never serialize the local job."""
    cfg = job["settings"]
    public = {
        "schema": "veylfit.outfit-handoff.v2",
        "job_id": job["id"],
        "mode": cfg["mode"],
        "view": job["person_source"]["angle"],
        "files": sorted(job["asset_hashes"]),
        "items": [{k: item[k] for k in ("slot", "file", "detailFiles")} for item in job["items"]],
    }
    files = {name: blobs[key] for name, key in job["asset_hashes"].items()}
    files["试穿要求.txt"] = job["prompt"].encode("utf-8")
    files["操作说明.txt"] = (
        "1. 解压后先核对图片及试穿要求，选择是否交给你信任的生图工具。\n"
        "2. 仅需提交本次图片和试穿要求，别提交人物档案或整个衣橱。图片可能包含个人信息。\n"
        "3. 保存生成的单张图片，在映衣间的试穿记录里找到 "
        + job["id"][:8]
        + "，导入并逐件检查。换款请从原人物图重新开始。\n"
        "此包由用户手动导出，应用未上传照片或调用生图服务。"
    ).encode("utf-8")
    if isinstance(path, PictureFolder):
        files["操作说明.txt"] = files["操作说明.txt"].replace(
            "解压后".encode(), "打开「图片」文件夹后".encode()
        )
        path.write(public, files)
    else:
        atomic_write(path, archive_bytes(public, files))


def _attach_job(project, job, additions, path):
    # Check the stored form before publishing a handoff; a failed write must not
    # leave phantom jobs or dangling references inside the project.
    ref = project.assets | additions
    validate_job(project, job, ref)
    from identity_flow import MAX_ARCHIVE, MAX_ENTRIES, MAX_RECORD

    size = len(manifest_bytes(project.state)) + len(manifest_bytes(job)) + 1024
    if (
        size > MAX_RECORD
        or len(ref) + len(project.resources) + 1 > MAX_ENTRIES
        or sum(map(len, ref.values())) + sum(map(len, project.resources.values())) + size > MAX_ARCHIVE
    ):
        raise ValueError("这个人物档案已接近容量上限。请先整理不需要的结果，或用新的档案继续。")
    _write_package(path, job, ref)
    project.assets.update(additions)
    project.state["tryon_jobs"].append(job)
    project.event("outfit_exported", job_id=job["id"])
    return job["id"]


def export(library, project, look, config, ticket, path):
    plan = make_plan(library, project, look, config)
    if plan.pop("ticket") != ticket:
        raise ValueError("图片或穿法刚刚有变化。请先看一遍更新后的清单再导出。")
    added, cards, pixels = {}, {}, set()
    for filename, source in plan.pop("files").items():
        if filename in ("person.png", "face.png"):
            cards[filename] = source
        else:
            # Keep the cleaned cutout for reuse on another machine. The hash
            # of its white-background version also catches a re-import as a result.
            data = images.to_png(library.media(source))
            pixels.add(digest(image_bytes(data)))
            cards[filename] = digest(data)
            added[cards[filename]] = data
    job_id = uid()
    front = plan["items"][0]
    job = dict(
        plan,
        schema=SCHEMA,
        id=job_id,
        created_at=stamp(),
        results=[],
        asset_hashes=cards,
        input_pixels=sorted(pixels),
        favorite=False,
        correction="",
        parent=None,
        garment_info=dict(name=plan["name"], revision=1, asset=cards[front["file"]]),
    )
    job["signature"] = _integrity(job)
    return _attach_job(project, job, added, path)


def copy_package(project, job_id, path):
    job = project.tryon_job(job_id)
    validate_job(project, job, project.assets)
    _write_package(path, job, project.assets)
    return job_id


def repair_plan(project, job_id, corrections):
    """A new attempt keeps all original references, even after profile changes."""
    previous = project.tryon_job(job_id)
    validate_job(project, previous, project.assets)
    text = string(corrections, "重试说明", 1600, True)
    revised = {k: deepcopy(v) for k, v in previous.items() if k not in ("results", "signature")}
    original = previous.get("original_prompt", previous["prompt"])
    revised.update(
        parent=job_id,
        correction=text,
        original_prompt=original,
        prompt=original + "\n\n本次请特别复核\n" + text + "\n仅修正这些偏差，人物和衣物仍以原始参考为准。",
        favorite=False,
    )
    revised["recipe"] = checksum({"original": previous.get("recipe"), "revised": revised["prompt"]})
    return revised


def retry(project, job_id, correction, ticket, path):
    job = repair_plan(project, job_id, correction)
    if checksum(job) != ticket:
        raise ValueError("修改要求已更新，请重新核对。")
    job.update(id=uid(), created_at=stamp(), results=[])
    job["signature"] = _integrity(job)
    return _attach_job(project, job, {}, path)


def recoverable(job):
    if job.get("schema") == SCHEMA:
        return [
            dict(
                it,
                asset=job["asset_hashes"][it["file"]],
                details=[job["asset_hashes"][n] for n in it["detailFiles"]],
            )
            for it in job["items"]
        ]
    old = job["garment_info"]
    return [legacy_piece(old)]


def legacy_piece(info):
    return dict(
        name=info["name"],
        category=LEGACY_TYPE.get(info["category"], "other"),
        note=info["notes"],
        asset=info["asset"],
        details=info["details"],
    )


def checks_for(job):
    if job.get("schema") != SCHEMA:
        return {"face": "脸部", "body": "体型", "garment": "衣物细节"}
    return dict(
        BASIC, **{f"item{i}": f"{i + 1:02d}  {item['name']}" for i, item in enumerate(job["items"])}
    )


def rollup(job, checks):
    fields = checks_for(job)
    if set(fields) != set(checks) or any(v not in ("issue", "pass", "pending") for v in checks.values()):
        raise ValueError("请核对每个检查项。")
    if job.get("schema") != SCHEMA:
        return deepcopy(checks)
    rest = [v for k, v in checks.items() if k not in ("face", "body")]
    merged = "issue" if "issue" in rest else "pass" if all(v == "pass" for v in rest) else "pending"
    return dict(face=checks["face"], body=checks["body"], garment=merged)


def review(project, job_id, result_id, checks, note):
    job = project.tryon_job(job_id)
    result = project.tryon_result(job_id, result_id)
    basic = rollup(job, checks)
    note = string(note, "备注", 2000)
    if job.get("schema") == SCHEMA:
        result["checks"] = deepcopy(checks)
    project.review_tryon_result(job_id, result_id, basic, note)
    result["reviewed_at"] = stamp()


def validate_job(project, job, assets):
    if job.get("schema") != SCHEMA:
        raise ValueError("这份旧记录可以查看或取回衣物。请在搭配台重新准备试穿。")
    ident(job["id"])
    if job.get("signature") != _integrity(job):
        raise ValueError("试穿要求或参考内容与原任务不符。")
    cfg = settings(job["settings"])
    who = job["person_source"]
    if cfg != job["settings"] or job["mode"] != cfg["mode"] or who["angle"] != cfg["angle"]:
        raise ValueError("试穿模式或角度不一致。")
    keys, items = job["asset_hashes"], job["items"]
    if not 1 <= len(items) <= 8 or len({p["slot"] for p in items}) != len(items):
        raise ValueError("试穿清单不完整。")
    if len({ident(p["pieceId"]) for p in items}) != len(items):
        raise ValueError("同一件单品不能重复放进试穿清单。")
    expected = file_titles(items, cfg["includeFace"])
    if set(keys) != set(expected) or any(k not in assets for k in keys.values()):
        raise ValueError("任务引用图片缺失。")
    if who["asset"] != keys["person.png"]:
        raise ValueError("人物图与本次任务不符。")
    if job.get("advice"):
        advice.validate(job["advice"], advice.binding(who, items, job["wear"], cfg), cfg["mode"])
    string(job["name"], "搭配名称", 60, True)
    for k, opts in WEAR.items():
        options(job["wear"][k], opts, "穿法")
    for i, item in enumerate(items, 1):
        options(item["slot"], SLOTS, "衣物位置")
        options(item["category"], CATEGORIES, "衣物品类")
        options(item["slot"], ALLOWED_SLOTS[item["category"]], "穿着位置")
        if (
            not re.fullmatch(r"[a-f0-9]{64}", item["sourceKey"])
            or type(item["revision"]) is not int
            or not 1 <= item["revision"] <= 10**9
        ):
            raise ValueError("单品版本或图片编号不正确。")
        if item.get("sampleId") != (item["pieceId"] if item["ownership"] == "sample" else None):
            raise ValueError("这条记录的示例单品来源不一致。")
        for coord, lo, hi in (
            ("x", 0, 1),
            ("y", 0, 1),
            ("w", 0.04, 1.5),
            ("h", 0.04, 1.5),
            ("angle", -180, 180),
            ("layer", 0, 100),
        ):
            num(item["layout"][coord], lo, hi, "衣物排版")
        prefix = f"{i:02d}-{item['slot']}"
        string(item["name"], "名称", 80, True)
        string(item["note"], "细节", 800)
        details = item["detailFiles"]
        if (
            item["file"] != prefix + ".png"
            or len(details) > 3
            or any(d != prefix + f"-detail-{j}.png" for j, d in enumerate(details, 1))
        ):
            raise ValueError("单品主图和细节图未正确绑定。")
    if who["source"] == QUICK:
        if (
            who.get("confirmed") is not True
            or cfg["source"] != "photo"
            or cfg["includeFace"]
            or job["profile_binding"] is not None
            or cfg["angle"] != "photo"
        ):
            raise ValueError("直接参考照片没有明确确认。")
    else:
        bound = job["profile_binding"]
        profiles = [project.state.get("person_profile"), *project.state.get("profile_history", [])]
        snap = next(
            (
                p
                for p in profiles
                if p and {k: p[k] for k in ("profile_id", "revision", "content_hash")} == bound
            ),
            None,
        )
        if not snap or snap["profile_id"] != project.state["project_id"] or cfg["source"] != "profile":
            raise ValueError("找不到本次试穿绑定的人物版本。")
        match = snap["confirmed_baselines"].get(who["angle"])
        if not match or match["asset"] != who["asset"]:
            raise ValueError("试穿底图不属于已确认的角度。")
        if cfg["includeFace"]:
            role = "face_front" if who["angle"] == "front" else "face_side"
            if snap["references"][role]["asset"] != keys["face.png"]:
                raise ValueError("补充面部参考与人物版本不一致。")
    # Preserve the exact wording at the time of export, even when a future
    # version improves the prompt template. The stored signature binds it.
    string(job["prompt"], "试穿要求", 24000, True)
    if job["garment_info"]["asset"] != keys[items[0]["file"]]:
        raise ValueError("清单首页图片不一致。")
    for r in job["results"]:
        if r["asset"] in keys.values() or r["asset"] not in assets:
            raise ValueError("试穿结果图片无效。")
        if "checks" in r and rollup(job, r["checks"]) != r["review"]:
            raise ValueError("逐件复核与整套状态不一致。")
        if r["status"] != result_status(r["review"]):
            raise ValueError("复核状态无效。")
