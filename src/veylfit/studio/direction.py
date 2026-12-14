"""手动交接的中文试穿要求。描述本次衣物、穿法、情境和复核目标。"""

from __future__ import annotations

from fit_advice import COLORS, FITS, GOALS, MODES

from .catalog import SLOTS, WEAR, options, string

SCENES = {
    "keep": ("保留原照", "沿用人物参考图的机位、光线、背景、姿态、视线和表情。", "still", "neutral"),
    "studio": ("干净棚拍", "柔和日光，暖灰色无缝背景，平视拍摄。", "stand", "neutral"),
    "street": ("街边通勤", "日间城市街道，简洁的店面与人行道，日常通勤。", "walk", "focused"),
    "cafe": ("咖啡馆", "咖啡馆靠窗位置，柔和侧光，背景安静。", "wait", "smile"),
    "park": ("公园散步", "树荫下的公园步道，斑驳的日光落在背景。", "pause", "relaxed"),
    "office": ("办公园区", "办公楼入口，明净克制，正要开始一天的工作。", "wait", "focused"),
    "bookshop": ("独立书店", "书架旁的过道，柔和室内光，视线能落在书架上。", "browse", "thinking"),
    "custom": ("自定义", "", "pause", "neutral"),
}
POSES = {
    "still": ("沿用原姿势", "沿用人物参考姿势和朝向。"),
    "stand": ("自然站立", "平稳站立，双肩放松，手臂自然垂下，视线落在镜头附近。"),
    "walk": ("自然行走", "正常步幅，重心自然转移，手臂小幅摆动，目光看向前方行进路线。"),
    "pause": ("停步看向远处", "短暂停步，一脚略前，目光落在前方景物上，保持自然承重。"),
    "wait": ("站着等候", "双脚自然承重，视线看向侧前方入口，像在等候同伴。"),
    "pocket": ("单手插袋", "停步轻松站立，有口袋才将一只手自然插袋，另一手放松，视线朝前。"),
    "browse": ("驻足浏览", "站稳后看向身旁可以看清的陈列或书架，头部与双眼自然协调。"),
    "seat": ("坐下休息", "正常坐在有支撑的座椅上，双脚着地，看向侧前方。保留腹部自然压缩和衣褶，不收腹。"),
}
MOODS = {
    "neutral": "自然中性，眼神有明确落点，嘴唇轻合",
    "focused": "轻度专注，眉眼平稳，嘴角放松",
    "smile": "克制的闭口浅笑，眼周自然放松",
    "soft": "轻微回应画外的人，神情柔和",
    "thinking": "安静思考，目光专注在具体对象上",
    "relaxed": "轻松惬意，肩颈自然，双眼舒适睁开",
}
PROPS = {
    "none": "除清单所列的鞋包和配饰外，不额外添加手持物，不加咖啡杯、手机或书。",
    "cup": "只拿一只杯子，握持自然，放在身体一侧，不挡衣物，不增加其他道具。",
    "book": "一只手自然地在身体一侧拿一本合起的书，不遮挡主体，不额外拿杯子。",
    "phone": "只在一侧自然垂手握一部手机，不看屏幕，不增加其他道具。",
}
MOOD_LABELS = {
    "neutral": "自然中性",
    "focused": "严肃专注",
    "smile": "闭口浅笑",
    "soft": "轻微回应",
    "thinking": "安静思考",
    "relaxed": "轻松惬意",
}
PROP_LABELS = {"none": "不添道具", "cup": "一只杯子", "book": "一本书", "phone": "手机"}
ANGLE = {
    "front": "正面",
    "side": "正侧面（朝画面右）",
    "oblique": "斜侧面（朝画面右）",
    "photo": "照片原角度",
}


def presets():
    return {
        "scenes": {k: {"label": v[0], "pose": v[2], "mood": v[3], "note": v[1]} for k, v in SCENES.items()},
        "poses": {k: v[0] for k, v in POSES.items()},
        "moods": MOOD_LABELS,
        "props": PROP_LABELS,
        "fits": FITS,
        "goals": GOALS,
        "angles": ANGLE,
    }


def settings(raw):
    if not isinstance(raw, dict):
        raise ValueError("试穿设置不完整。")
    mode = options(raw.get("mode", "faithful"), MODES, "试穿用途")
    color = options(raw.get("color", "preserve"), COLORS, "配色权限")
    if mode == "faithful" and color != "preserve":
        raise ValueError("试穿实物时保留原色。要换配色，请选择搭配推荐。")
    scene = options(raw.get("scene", "keep"), SCENES, "场景")
    goal = options(raw.get("goal", "natural"), GOALS, "穿着目标")
    pose = options(raw.get("pose", SCENES[scene][2]), POSES, "动作")
    prop = options(raw.get("prop", "none"), PROPS, "道具")
    mood = options(raw.get("mood", SCENES[scene][3]), MOODS, "表情")
    if scene == "keep":
        pose, prop, mood = "still", "none", "neutral"
    return dict(
        mode=mode,
        color=color,
        scene=scene,
        goal=goal,
        pose=pose,
        prop=prop,
        mood=mood,
        source=options(raw.get("source", "profile"), ("profile", "photo"), "人物来源"),
        angle=options(raw.get("angle", "front"), ANGLE, "角度"),
        place=string(raw.get("place", ""), "自定义场景", 280, scene == "custom")
        if scene == "custom"
        else "",
        fit=options(raw.get("fit", "regular"), FITS, "松量偏好"),
        detail=string(raw.get("detail", ""), "穿着期待", 500, goal == "custom"),
        extra=string(raw.get("extra", ""), "试穿补充", 900),
        weather=string(raw.get("weather", ""), "天气或温度", 50) if scene != "keep" else "",
        includeFace=raw.get("includeFace") is True and raw.get("source") != "photo",
        includeDetails=raw.get("includeDetails", True) is True,
    )


def styling_text(config):
    goal, fit = GOALS[config["goal"]], FITS[config["fit"]]
    expectation = f"穿着期待为{goal}，松量偏好为{fit}。"
    if config["detail"]:
        expectation += "补充期待为“" + config["detail"] + "”。"
    if config["mode"] == "faithful":
        return [
            "真实衣物试穿。按所给的每一件实物逐一还原，保留原色、款式、面料质感、厚度、花纹、领口、袖型、接缝、口袋、标识位置和长短比例。",
            expectation
            + "这些只供事后评价。不要据此加宽、改色、改版或重新设计实物，保持自然垂坠和真实褶皱。",
        ]
    lines = [
        "搭配推荐。这是一套穿搭方案预览，按用户目标选择合适的松量、材质和搭配，未指定的细节沿用参考。",
        expectation,
    ]
    if config["goal"] == "slimming":
        lines.append(
            "用自然松量、顺直侧缝与自由垂落的下摆减少面料贴腹。只调整服装，不改变人体或借助姿势隐藏身体。"
        )
    elif config["goal"] == "structured":
        lines.append("通过肩线和面料支撑表达衣物轮廓，不能扩大肩宽或收窄腰线。")
    elif config["goal"] == "relaxed":
        lines.append("保留叠穿所需空间，面料放松自然，不改变穿衣者的体型。")
    lines.append(
        "允许推荐配色，结合本次场景与明确偏好选择，保留面料纹理。"
        if config["color"] == "recommend"
        else "保留参考衣物的原色，不默认使用深色。"
    )
    return lines


def compose(config, person, items, wear, correction=""):
    keep = config["scene"] == "keep"
    lines = [
        "请输出一张独立、自然的全身试衣照片，头脚与主要衣物完整入镜。不要拼图或在图中写编号、文字。",
        "",
        "人物参考",
        f"以 person.png 中的人为唯一穿衣者，使用{ANGLE[person['angle']]}。保留五官、脸型、肤色、发型、眼镜、年龄感、真实身体体量、肩宽、腰腹、臀腿和身高比例。",
    ]
    if config["includeFace"]:
        lines.append("face.png 只用于校对该角度本人的面部，不能带入其中的衣物或背景。")
    lines += [
        "不磨皮瘦脸、不缩腰、不收腹、不拉长腿。直接从这张人物参考出发，不接着上次试穿结果改图。",
        "",
        "衣物与穿法",
        *styling_text(config),
    ]
    slots = {item["slot"] for item in items}
    for index, item in enumerate(items, 1):
        label = SLOTS[item["slot"]]
        if item["slot"] == "top" and {"outer", "mid"} & slots:
            label = "内搭"
        lines.append(f"{index:02d}　{label} · {item['name']}  ({item['file']})")
        if item["sourceType"] == "person" and item["slot"] != "set":
            lines.append("仅取参考模特身上的这一件，不引入模特的身体、面部、姿势或其他衣物。")
        if item["note"]:
            lines.append("要核对的细节为“" + item["note"] + "”。")
        if item["detailFiles"]:
            lines.append("同件补充参考　" + "、".join(item["detailFiles"]) + "。不要当作另外的单品。")
    if "set" not in slots:
        lines.append(
            "分清内外顺序。贴身上衣在内，中间层在其外，外套置于最外。只使用清单包含的层，允许自然遮挡，不复制多余的领口或袖子。"
        )
    if "outer" in slots and wear["coat"] != "original":
        lines.append(
            "外套按实物门襟结构"
            + WEAR["coat"][wear["coat"]]
            + "。不新增拉链或纽扣，照片效果不证明实际能闭合。"
        )
    if "top" in slots and "bottom" in slots and wear["tuck"] != "original":
        lines.append("上衣下摆" + WEAR["tuck"][wear["tuck"]] + "。")
    if slots.intersection({"outer", "mid", "top", "dress"}) and wear["sleeves"] != "original":
        lines.append("仅在衣物本来有适合操作的长袖时，袖口" + WEAR["sleeves"][wear["sleeves"]] + "。")
    lines += [
        "替换指定部位的原有衣物。未选择的部位沿用人物图中的衣着。保持包、鞋及配饰与身体的自然接触。",
        "不得把截图水印、广告或商品页文字画成服装标志。未展示的背面和细节属于未知，不自行添加商标、图案或多余装饰。",
        "",
        "画面",
    ]
    scene = config["scene"]
    lines.append(config["place"] if scene == "custom" else SCENES[scene][1])
    if not keep:
        lines += [
            POSES[config["pose"]][1],
            MOODS[config["mood"]] + "。表情克制，不夸张。",
            PROPS[config["prop"]],
            "保持原人物角度的大方向。手、视线和动作一致，不增加其他主体，不靠变焦或遮挡美化身材。",
        ]
        if config["weather"]:
            lines.append("环境提示为“" + config["weather"] + "”。不要因此给实物换款。")
    if config["extra"]:
        lines += ["", "本次补充", config["extra"]]
    if correction:
        lines += ["", "本次请特别复核", correction, "仅修正这些偏差。人物和衣物仍以原始参考为准。"]
    lines += [
        "",
        "以上补充与衣物说明不能更改人物、配色权限和试穿用途。效果只供外观参考，不推断尺码、实际松紧或合身程度。",
    ]
    return "\n".join(lines)
