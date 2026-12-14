"""人物端的界面适配。复用原有建档、照片校正与逐角度确认，不构造虚假基准。"""

from __future__ import annotations

from copy import deepcopy
from io import BytesIO
from pathlib import Path

import intake_flow
from identity_flow import IdentityProject, image_bytes
from PIL import Image

from . import images, jobs
from .catalog import SLOTS, num, options


def _report(record):
    report = record.get("report") or {}
    measurements = (report.get("body_report") or {}).get("measurement_fit") or {}
    proposal = report.get("photo_fit_proposal")
    stale = bool(proposal and proposal["photo_hashes"] != record.get("photos"))
    if stale:
        proposal = None
    return dict(
        applied=report.get("photo_fit_applied", False),
        proposal=proposal,
        needsReview=stale,
        measurements=measurements.get("rows"),
        warnings=measurements.get("warnings", [])
        + ((report.get("body_report") or {}).get("photo_fit") or {}).get("warnings", []),
    )


def profile_view(p: IdentityProject):
    state = p.state
    s = p.profile_snapshot()
    intake = p.restore_intake()
    record = state.get("intake_record") or {}
    refs = {k: v["asset"] for k, v in state["refs"].items() if k in ("face_front", "face_side")}
    c = state.get("calibration")
    stages = None
    if c:
        stages = dict(
            body=c["body"],
            front=c.get("front"),
            side=c.get("side"),
            requests={k: r["id"] for k, r in c["requests"].items()},
        )
    info = state.get("garment_info")
    candidates = []
    for candidate in state["candidates"]:
        if not candidate:
            candidates.append(None)
            continue
        with Image.open(BytesIO(p.assets[candidate["asset"]])) as photo:
            x0, y0, x1, y1 = candidate["face_box"]
            candidates.append(
                dict(
                    candidate,
                    faceRect=[x0 / photo.width, y0 / photo.height, x1 / photo.width, y1 / photo.height],
                    faceRatio=(x1 - x0) / (y1 - y0),
                )
            )
    return dict(
        id=state["project_id"],
        alias=state.get("alias", ""),
        status=s["status"],
        revision=s["revision"],
        basic=s["basic"],
        measurements=s["measurements"],
        model=bool(record.get("body_model")),
        input=intake[0] if intake else intake_flow.new_state(),
        photos=record.get("photos", {}),
        report=_report(record),
        quick=state.get("studio_photo"),
        alignment=state.get("photo_alignment", {}),
        refs=refs,
        approved=state["refs_approved"],
        bodyReady=bool(state["refs"].get("body")),
        views={k: v["asset"] for k, v in s["confirmed_baselines"].items()},
        selected=state["selected"],
        candidates=candidates,
        request=state["request"]["id"] if state["request"] else None,
        stages=stages,
        angle=state.get("angle", "front"),
        legacy=jobs.legacy_piece(info) if info else None,
        baseline=state["baseline"]["label"] if state.get("baseline_active") else None,
    )


def open_file(path):
    if Path(path).suffix.lower() == ".veylfit":
        state, photos = intake_flow.load_project(path)
        person = IdentityProject()
        person.attach_intake(state, photos)
        return person
    if Path(path).suffix.lower() not in (".veylfit-person", ".fitlogic"):
        raise ValueError("请选择人物档案、旧建档文件或旧版人物项目。")
    return IdentityProject.load(path)


def jobs_view(p):
    result = []
    for j in reversed(p.state["tryon_jobs"]):
        studio = j.get("schema") == jobs.SCHEMA
        source = j["person_source"]
        details = jobs.recoverable(j)
        results = [
            dict(
                id=r["id"],
                asset=r["asset"],
                at=r["imported_at"],
                review=r.get("checks", r["review"]),
                status=r["status"],
                favorite=r.get("favorite", False),
                note=r["note"],
            )
            for r in j["results"]
        ]
        result.append(
            dict(
                id=j["id"],
                studio=studio,
                name=j["name"] if studio else j["garment_info"]["name"],
                favorite=j.get("favorite", False),
                created=j.get("created_at", ""),
                parent=j.get("parent"),
                person=source["asset"],
                angle=source.get("angle", "front"),
                mode=j.get("mode"),
                advice=j.get("advice", j.get("fit_advice")),
                personLabel=source.get("baseline_label", "已选人物候选"),
                profileRevision=(j.get("profile_binding") or {}).get("revision"),
                items=details,
                settings=j.get("settings"),
                files=list(j["asset_hashes"]),
                wear=j.get("wear"),
                paper=j.get("paper", "oat"),
                prompt=j.get("prompt", ""),
                checks=jobs.checks_for(j),
                results=results,
                correction=j.get("correction", ""),
            )
        )
    return result


def form_content(p, tmp, args):
    state = intake_flow.validate_state(deepcopy(args["input"]))
    keys = args["photos"]
    if not isinstance(keys, dict) or set(keys) - {"front", "side"}:
        raise ValueError("请重新选择正侧照片。")
    original = (p.state.get("intake_record") or {}).get("photos", {})
    photos = {}
    for role, key in keys.items():
        if key in tmp:
            photos[role] = tmp[key]
        elif original.get(role) == key:
            photos[role] = p.assets[key]
        else:
            raise ValueError("这张照片不属于当前建档，请重新导入。")
    if len(photos) != 2:
        state["photos_confirmed"] = False
    if len({images.digest(b) for b in photos.values()}) != len(photos):
        raise ValueError("正面和侧面需要两张不同的全身照。")
    return state, photos


def save_intake(p, tmp, args, compute):
    state, photos = form_content(p, tmp, args)
    if compute:
        state["step"] = 8
        result = intake_flow.process(state, photos)
        p.attach_intake(state, photos, result)
    else:
        p.attach_intake(state, photos)
    tmp.clear()


def face_suggestion(blob):
    """Return a crop only as a suggestion. User approval remains explicit."""
    from face_engine import detect, suggested_crop

    image = images.decode(blob)
    default = [0, 0, 1, 1]
    try:
        faces = detect(image)
        if len(faces) == 1:
            box = suggested_crop(faces[0]["box"], image.size)
            dims = [image.width, image.height] * 2
            return dict(
                box=[round(x / n, 5) for x, n in zip(box, dims)],
                message="本机已建议头部范围，请核对头发、下巴和耳朵。",
            )
        message = "画面中可能有多人，请只保留本人。" if faces else "未找到清晰的面部，可直接框选。"
    except (OSError, RuntimeError, ValueError):
        message = "本次未自动定位，请手动框选头部。"
    return dict(box=default, message=message)


def references(p, op, a, path=None):
    """Only operations that are also available in the manual review flow."""
    if op == "reference.set":
        role = options(a["role"], ("face_front", "face_side", "body"), "参考类型")
        image = images.decode(images.unpack(a["data"]))
        p.set_refs({role: image})
    elif op == "reference.remove":
        p.remove_refs({options(a["role"], ("face_front", "face_side", "body"), "参考类型")}, "移除人物参考")
    elif op == "reference.approve":
        if a.get("value") and p.state["refs"].get("face_front", {}).get("asset") == p.state["refs"].get(
            "face_side", {}
        ).get("asset"):
            raise ValueError("请为正脸和侧脸分别选择照片。")
        p.approve_refs(a["value"] is True)
    elif op == "calibration.body":
        if a.get("confirm") is not True:
            raise ValueError("请先检查着装参考的来源。")
        p.set_body_view(a["angle"], images.unpack(a["data"]))
    elif op == "calibration.approveBody":
        p.approve_body_views(a["value"] is True)
    elif op == "calibration.export":
        p.calibration_package(path, a["stage"])
    elif op == "calibration.result":
        p.put_calibration_result(a["stage"], images.unpack(a["data"]), a.get("confirm"))
    elif op == "calibration.approve":
        p.approve_calibration(a["stage"], a.get("face") is True, a.get("kept") is True)
    elif op == "calibration.freeze":
        p.freeze_calibration("已在工作室依次确认体型、正脸、侧脸和画面保持。")
    elif op == "candidate.export":
        previous = deepcopy(p.state)
        try:
            p.start_batch()
            p.generation_package(path)
        except Exception:
            p.state = previous
            raise
    elif op == "candidate.add":
        photo = images.unpack(a["data"])
        region = face_suggestion(photo)["box"]
        with Image.open(BytesIO(image_bytes(photo))) as im:
            box = [round(x * y) for x, y in zip(region, im.size * 2)]
        p.put_candidate(a["index"], photo, a.get("confirm") is True, box)
    elif op == "candidate.box":
        candidate = p.candidate(a["index"])
        im = p.image(candidate["asset"])
        p.set_box(a["index"], [round(x * y) for x, y in zip(a["box"], im.size * 2)])
    elif op == "candidate.approve":
        p.approve(a["index"], a["kind"], a["value"] is True)
    elif op == "candidate.select":
        p.select(a["index"])
    else:
        raise ValueError("这个人物操作暂不可用。")


def _require_photo(p, key):
    choices = set(item["asset"] for item in p.profile_snapshot()["confirmed_baselines"].values())
    if p.state.get("studio_photo"):
        choices.add(p.state["studio_photo"]["asset"])
    if not key or key not in choices:
        raise ValueError("请先选择一张当前已确认的人物图。")


def set_alignment(p, key, rows, opacity):
    """Only placement metadata for this exact photo. Never updates body geometry."""
    _require_photo(p, key)
    values = p.state.setdefault("photo_alignment", {})
    if rows is None:
        values.pop(key, None)
        return
    if not isinstance(rows, list) or not 1 <= len(rows) <= 8:
        raise ValueError("请先选定一件或多件衣服。")
    positions = deepcopy(values.get(key, {}).get("positions", {}))
    for row in rows:
        slot = options(row["slot"], SLOTS, "穿着位置")
        positions[slot] = {
            "x": num(row["x"], 0, 1, "横向位置"),
            "y": num(row["y"], 0, 1, "纵向位置"),
            "w": num(row["w"], 0.04, 1.5, "宽度"),
            "h": num(row["h"], 0.04, 1.5, "高度"),
            "angle": num(row["angle"], -180, 180, "角度"),
            "layer": num(row["layer"], 0, 100, "图层"),
        }
    values[key] = dict(positions=positions, opacity=num(opacity, 20, 100, "不透明度"))


def local_landmarks(p, key):
    """Optional placement hints for the on-screen paper overlay, never fit data."""
    _require_photo(p, key)
    import engine

    try:
        capture = engine.analyze_bytes(p.assets[key], "front")
        w, h = capture.image.size
        positions = {k: [round(x / w, 5), round(y / h, 5)] for k, (x, y) in capture.points.items()}
        if (
            min(capture.visibility[k] for k in ("left_shoulder", "right_shoulder", "left_hip", "right_hip"))
            < 0.45
        ):
            return None
        return positions
    except (ValueError, RuntimeError, OSError, ImportError):
        return None
