"""衣橱的记录约定。单品类型、实际穿法和画布位置彼此独立。"""

from __future__ import annotations

import colorsys
import math
import re
from copy import deepcopy
from datetime import date, datetime, timezone
from pathlib import Path
from uuid import uuid4

RESOURCES = Path(__file__).resolve().parents[1] / "studio_assets"
CATEGORIES = {
    "top": "上衣",
    "outer": "外套",
    "bottom": "下装",
    "dress": "连身",
    "shoes": "鞋履",
    "bag": "包袋",
    "extra": "配饰",
    "set": "整套参考",
    "other": "待分类",
}
SLOTS = {
    "outer": "外套",
    "mid": "中间层",
    "top": "上衣",
    "bottom": "下装",
    "dress": "连身",
    "shoes": "鞋履",
    "bag": "包袋",
    "extra": "配饰",
    "extra2": "配饰",
    "set": "整套参考",
}
ALLOWED_SLOTS = {
    "top": ("top", "mid", "outer"),
    "outer": ("outer", "mid", "top"),
    "bottom": ("bottom",),
    "dress": ("dress",),
    "shoes": ("shoes",),
    "bag": ("bag",),
    "extra": ("extra", "extra2"),
    "set": ("set",),
    "other": tuple(SLOTS),
}
PAPERS = {"oat": "燕麦", "white": "霜白", "mist": "雾绿", "rose": "藕粉", "ink": "墨灰"}
WEAR = {
    "coat": {"original": "照原图", "open": "敞开", "closed": "合上"},
    "tuck": {"original": "照原图", "loose": "自然垂下", "tucked": "塞进裤腰"},
    "sleeves": {"original": "照原图", "down": "自然放下", "rolled": "卷起"},
}
MAX_PIECES = 8
DRESSING_SLOTS = {"top", "mid", "outer", "bottom", "dress", "set"}
CATEGORIES_BY_NAME = (
    ("set", "全套|整套|全身搭配|outfit"),
    ("dress", "连衣|连身|连体|长洋装|dress|jumpsuit|romper"),
    ("shoes", "鞋|靴|凉拖|sneaker|loafer|boots?|trainer|shoes?|sandal|heel"),
    ("bag", "背包|挎包|提包|手袋|托特|腋下包|包袋|腰包|单肩包|双肩包|帆布包|手拿包|包$|bag|purse|tote"),
    (
        "extra",
        "墨镜|丝巾|围巾|腰带|帽|领带|项链|耳环|手表|手套|袜|belt|hat|watch|scarf|glasses|necklace|cap\\b|sock",
    ),
    ("bottom", "裤|半裙|短裙|长裙|百褶裙|裙$|pants?|trousers?|denim jeans|jeans|skirt|shorts|leggings"),
    (
        "outer",
        "外套|夹克|外衣|大衣|风衣|西装|西服|羽绒|开衫|皮衣|棉衣|冲锋衣|jacket|blazer|coat|cardigan|parka",
    ),
    (
        "top",
        "衬衫|衣衫|毛衣|短袖|长袖|上衣|卫衣|针织|背心|吊带|[tＴ]恤|打底|shirt|sweater|tee|polo|blouse|tank|top|hoodie",
    ),
)
NEUTRALS = {"黑色", "白色", "灰色", "米色"}
SEASONS = ("春", "夏", "秋", "冬")


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def uid():
    return uuid4().hex


def string(value, title, limit=100, required=False):
    if not isinstance(value, str) or len(value) > limit or "\x00" in value:
        raise ValueError(f"{title}不能超过 {limit} 个字。")
    value = value.strip()
    if required and not value:
        raise ValueError(f"请填写{title}。")
    return value


def check_day(value, empty=True):
    if empty and value in ("", None):
        return ""
    try:
        day = date.fromisoformat(value).isoformat()
        if day == value:
            return day
    except (TypeError, ValueError):
        pass
    raise ValueError("请选择有效日期。")


def options(value, choices, label):
    if not isinstance(value, str) or value not in choices:
        raise ValueError(f"请重新选择{label}。")
    return value


def tags(values, label="标签"):
    if not isinstance(values, list) or len(values) > 12:
        raise ValueError(f"最多使用 12 个{label}。")
    return list(dict.fromkeys(string(x, label, 30, True) for x in values))


def num(n, lo, hi, label):
    if type(n) not in (int, float) or not math.isfinite(n) or not lo <= n <= hi:
        raise ValueError(f"{label}超出范围，请重新调整。")
    return round(n, 5)


def ident(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", value):
        raise ValueError("衣橱中的记录编号无效。")
    return value


def color_name(hexcolor):
    if not isinstance(hexcolor, str) or not re.fullmatch(r"#[0-9A-Fa-f]{6}", hexcolor):
        raise ValueError("请重新选择衣物颜色。")
    r, g, b = (int(hexcolor[i : i + 2], 16) / 255 for i in (1, 3, 5))
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h = h * 360
    if v < 0.17:
        return "黑色"
    if s < 0.105:
        return "白色" if v > 0.86 else "灰色"
    if 20 <= h < 62 and s < 0.39 and v > 0.66:
        return "米色"
    if 10 < h < 48 and v < 0.74:
        return "棕色"
    if (h >= 320 or h < 12) and v > 0.79 and s < 0.62:
        return "粉色"
    if h < 15 or h >= 343:
        return "红色"
    if h < 44:
        return "橙色"
    if h < 68:
        return "黄色"
    if h < 173:
        return "绿色"
    if h < 197:
        return "青色"
    if h < 257:
        return "蓝色"
    return "紫色" if h < 315 else "粉色"


def guess_name(label):
    """只解释用户提供的文件名，不为没有信息的照片编造品类。"""
    raw = str(label).replace("\\", "/").split("/")[-1]
    raw = raw.rsplit(".", 1)[0][:70].strip().replace("_", " ")
    category = next((k for k, rx in CATEGORIES_BY_NAME if re.search(rx, raw, re.I)), "other")
    if (
        not raw
        or re.fullmatch(
            r"(?i)(?:img|dscf?|image|pxl|wx|mmexport|screenshot|微信图片|屏幕截图)?[\s\d._()-]+", raw
        )
        or re.fullmatch(r"(?i)[\da-f-]{16,}", raw)
    ):
        raw = ""
    return raw, category


def piece_data(data):
    if not isinstance(data, dict):
        raise ValueError("请检查单品资料。")
    result = {
        "name": string(data.get("name", ""), "单品名称", 80, True),
        "category": options(data.get("category"), CATEGORIES, "品类"),
        "color": data.get("color", "#909090"),
        "brand": string(data.get("brand", ""), "品牌", 60),
        "note": string(data.get("note", ""), "衣物细节", 800),
        "labelSize": string(data.get("labelSize", ""), "衣物尺码", 32),
        "purchase": check_day(data.get("purchase")),
        "tags": tags(data.get("tags", [])),
        "seasons": tags(data.get("seasons", []), "季节"),
        "sourceType": options(data.get("sourceType", "flat"), ("flat", "person", "other"), "照片类型"),
        "ownership": options(data.get("ownership", "owned"), ("owned", "wish", "sample"), "归属"),
        "favorite": data.get("favorite") is True,
        "archived": data.get("archived") is True,
        "original": data.get("original"),
        "asset": data.get("asset"),
        "details": data.get("details", []),
    }
    result["tone"] = color_name(result["color"])
    if any(x not in SEASONS for x in result["seasons"]):
        raise ValueError("季节选项无效。")
    if not isinstance(result["details"], list) or len(result["details"]) > 3:
        raise ValueError("每件衣物最多添加三张细节图。")
    for k in asset_keys(result):
        if not isinstance(k, str) or not re.fullmatch(r"[0-9a-f]{64}", k):
            raise ValueError("图片编号无效，请重新导入。")
    details = result["details"]
    if len(set(details)) != len(details) or {result["original"], result["asset"]}.intersection(details):
        raise ValueError("主图和细节图不能重复。")
    return result


def asset_keys(piece):
    return [piece["original"], piece["asset"], *piece["details"]]


def validate_piece(piece):
    p = piece_data(piece)
    ident(piece["id"])
    if type(piece["revision"]) is not int or not 1 <= piece["revision"] <= 10**9:
        raise ValueError("单品版本无效。")
    for key in ("created", "modified"):
        string(piece[key], "保存时间", 64, True)
    if any(piece.get(k) != v for k, v in p.items()) or set(piece) - set(p) != {
        "id",
        "revision",
        "created",
        "modified",
    }:
        raise ValueError("单品资料格式有误。")
    return piece


def look_data(data, *, allow_empty=False):
    """A saved look is a snapshot. Live library edits are never applied implicitly."""
    if not isinstance(data, dict):
        raise ValueError("搭配内容无效。")
    items = data.get("items")
    if not isinstance(items, list) or len(items) > MAX_PIECES:
        raise ValueError(f"每套最多放 {MAX_PIECES} 件。")
    if not items and not allow_empty:
        raise ValueError("先从衣橱选择一件衣服。")
    clean, slots, used = [], set(), set()
    for row in items:
        p = validate_piece(row["piece"])
        slot = options(row["slot"], ALLOWED_SLOTS[p["category"]], "穿着位置")
        if slot in slots or p["id"] in used:
            raise ValueError("本套中有重复的衣服或位置，请先换下原来的一件。")
        slots.add(slot)
        used.add(p["id"])
        clean.append(
            {
                "piece": deepcopy(p),
                "slot": slot,
                "locked": row.get("locked") is True,
                "x": num(row["x"], 0, 1, "横向位置"),
                "y": num(row["y"], 0, 1, "纵向位置"),
                "w": num(row["w"], 0.04, 1.5, "衣物宽度"),
                "h": num(row["h"], 0.04, 1.5, "衣物高度"),
                "angle": num(row.get("angle", 0), -180, 180, "展示角度"),
                "layer": int(num(row.get("layer", 0), 0, 100, "图层")),
            }
        )
    if "dress" in slots and slots.intersection(("top", "bottom")):
        raise ValueError("本套同时选了连身和分体衣物，请选择一种穿法。")
    if "set" in slots and slots.intersection(("top", "dress", "bottom", "mid", "outer")):
        raise ValueError("整套参考已包含衣身，请先换下其他上衣和下装。")
    wear = data.get("wear", {})
    return {
        "name": string(data.get("name", ""), "搭配名称", 60),
        "note": string(data.get("note", ""), "搭配笔记", 500),
        "tags": tags(data.get("tags", [])),
        "favorite": data.get("favorite") is True,
        "paper": options(data.get("paper", "oat"), PAPERS, "画布底色"),
        "items": clean,
        "wear": {k: options(wear.get(k, "original"), v, "穿法") for k, v in WEAR.items()},
    }


def look_assets(look):
    return {k for row in look.get("items", []) for k in asset_keys(row["piece"])}
