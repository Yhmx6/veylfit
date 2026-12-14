"""选用的外部文字建议。导出和导回都由使用者发起，不调用任何服务。"""

from __future__ import annotations

import json

from fit_advice import COLORS, FITS, GOALS, MODES
from identity_flow import archive_bytes, atomic_write
from person_profile import checksum

from . import images
from .catalog import SLOTS, options, string
from .direction import POSES, SCENES

SCHEMA = "veylfit.outfit-advice.v2"


def binding(who, items, wear, config):
    return checksum(
        {
            "person": who["asset"],
            "angle": who["angle"],
            "wear": wear,
            "reference": who.get("baseline_id") or who.get("candidate_id") or who.get("photo_id"),
            "items": [[x[k] for k in ("slot", "pieceId", "revision", "sourceKey")] for x in items],
            "context": {
                key: config[key]
                for key in ("mode", "goal", "detail", "color", "scene", "place", "pose", "weather")
            },
        }
    )


def request(plan):
    cfg, rows = plan["settings"], plan["items"]
    token = binding(plan["person_source"], rows, plan["wear"], cfg)
    template = dict(
        schema=SCHEMA,
        binding=token,
        recommended="regular",
        mode=plan["mode"],
        reason="说明观察到的依据和不确定的地方",
        construction="说明衣身、肩袖、下摆与叠穿关系",
        retail_size=None,
        size_basis="unknown",
    )
    lines = [
        "这是一次文字咨询。请根据人物照片与各件衣物，只返回一个符合返回格式的 JSON 对象，不要生成图片。",
        "保留 schema、binding、mode、retail_size 和 size_basis 的原值。",
        "recommended 只填 relaxed（略宽松）、regular（常规）或 slim（偏修身）中的一个。",
        "reason 简述依据，construction 描述肩袖、胸腹、下摆和叠穿。不要根据身材替本人选择审美，不作健康判断。",
        "不知道实物尺码表，不能声称适合某个码数、推断厘米值或保证合身。仅依据图片中能看见的内容。",
        "用途为"
        + MODES[plan["mode"]]
        + "。目标为"
        + GOALS[cfg["goal"]]
        + "。"
        + COLORS[cfg["color"]]
        + "。",
        "场景为" + (cfg["place"] or SCENES[cfg["scene"]][0]) + "，" + POSES[cfg["pose"]][0] + "。",
    ]
    if cfg["detail"]:
        lines.append("本人补充　" + cfg["detail"])
    if cfg["weather"]:
        lines.append("天气提示　" + cfg["weather"])
    if cfg["mode"] == "faithful":
        lines.append("只评价这些实物的可见结构。用户期待不允许作为改色、改变剪裁、增减真实松量的指令。")
    else:
        lines.append("允许提出服装方案。只有配色权限明确允许时才可以提出不同颜色，保持人体比例和体量。")
    for piece in rows:
        lines.append(
            piece["file"] + "　" + SLOTS[piece["slot"]] + "　" + piece["name"] + "　" + piece["note"]
        )
    return dict(template=template, prompt="\n".join(lines))


def package(library, project, plan, path):
    item = request(plan)
    files = {"person.png": project.assets[plan["person_source"]["asset"]]}
    for row in plan["items"]:
        files[row["file"]] = images.to_png(library.media(row["sourceKey"]))
    files["判断要求.txt"] = item["prompt"].encode()
    files["返回格式.json"] = json.dumps(item["template"], ensure_ascii=False, indent=2).encode()
    atomic_write(
        path, archive_bytes({"schema": "veylfit.advice-handoff.v2", "files": sorted(files)}, files)
    )


def validate(data, expected, mode):
    if not isinstance(data, dict) or data.get("schema") != SCHEMA or data.get("binding") != expected:
        raise ValueError("建议与本次人物、衣物或场景不符，请使用当前搭配导出的判断包。")
    if data.get("mode") != mode:
        raise ValueError("建议与当前用途不符，请核对实物试穿和搭配推荐。")
    if data.get("retail_size") is not None or data.get("size_basis") != "unknown":
        raise ValueError("不能从照片确认实物尺码，请移除尺码判断。")
    return dict(
        schema=SCHEMA,
        binding=expected,
        mode=mode,
        retail_size=None,
        size_basis="unknown",
        recommended=options(data.get("recommended"), FITS, "建议松量"),
        reason=string(data.get("reason"), "建议理由", 1600, True),
        construction=string(data.get("construction"), "衣物表现", 1600, True),
    )


def parse(value, plan):
    text = string(value, "返回内容", 16000, True).lstrip("\ufeff")
    if text.startswith("\x60\x60\x60") and text.endswith("\x60\x60\x60"):
        text = text[3:-3].strip()
        if text[:4].lower() == "json":
            text = text[4:].strip()
    try:
        result = json.loads(text)
    except (TypeError, ValueError) as exc:
        raise ValueError("没有读到完整 JSON。请只粘贴返回对象，保留大括号和引号。") from exc
    return validate(result, request(plan)["template"]["binding"], plan["mode"])
