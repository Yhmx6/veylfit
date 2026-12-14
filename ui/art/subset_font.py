"""Recreate the display subset from the reviewed Noto Serif SC variable font.

Developer-only tool. Requires fonttools 4.68.0 and brotli 1.2.1.
Usage: python subset_font.py path/to/NotoSerifSC.ttf
Upstream: https://github.com/google/fonts/tree/main/ofl/notoserifsc
See licenses/studio/notoserifsc/OFL.txt. The subset stays under SIL OFL 1.1.
"""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE_SHA = "050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9"
TEXT = """
映衣间 · Veylfit 搭配台 我的衣橱 示例衣橱 搭配册 试穿记录 人物 档案
买之前，先看看这件衣服穿在“你”身上、放进你的生活里是什么样。
换一件 外套 试一整套 多件 一衣多搭 比色 选衣 保存 当前 新搭配 未命名搭配
秋日漫步 林间小路 午后咖啡 海边的风 花园小聚 周一早晨 日常搭配 大衣 春夏秋冬
年月日 星期 周末 周二三四五六 通勤 约会 旅行 户外 运动 书店 看展 书房 上班
衣帽间 私人 工作室 版 号 款 鞋包 全身照 上衣 下装 包袋 鞋履 连身 配饰 披肩
挑衣服 换一件 试一套 再穿一次 离线试搭 试衣 说明 使用 入门 指南 还原 把喜欢的留在这里
先选一张照片，或继续建档 已确认的单张参考 体型与面部 两张着装全身照
填写基本资料 保存草稿 整体体型 手臂 胸腹 躯干 臀腿 肩颈 四围两长，知道多少填多少 腰围
核对这次的体型估计 需要重新检查资料 身体 面部参考 体量 数字 校准 正面 正侧面 人脸
双角度已固定 三候选比较 工作区显示遇到问题 查看你的形象 继续完善档案 单张参考已就绪
本机 更换 无需生图 演示 安排穿着 试穿清单 对照 生活场景 不同颜色 可反复使用 模式
。 ， 、 ？ （ ） №
"""


def create(path: Path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE_SHA:
        raise ValueError("请先核对上游文件来源与版本。")
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 25]
    options.name_languages = ["*"]
    options.layout_features = ["kern", "liga", "locl", "ccmp"]
    job = subset.Subsetter(options=options)
    job.populate(
        text=TEXT
        + (ROOT / "ui" / "art" / "items.json").read_text("utf-8")
        + "".join(chr(i) for i in range(32, 127))
    )
    job.subset(font)
    instantiateVariableFont(font, {"wght": (500, 610, 740)}, inplace=True)
    names = font["name"]
    # Keep original attribution and licensing. Only the subset's display name changes.
    replacements = {
        1: "Veylfit Display",
        2: "Regular",
        3: "Veylfit Display OFL subset 1.0",
        4: "Veylfit Display",
        6: "VeylfitDisplay",
        16: "Veylfit Display",
        17: "Regular",
        25: "VeylfitDisplay",
    }
    for rec in list(names.names):
        if rec.nameID in replacements:
            names.setName(replacements[rec.nameID], rec.nameID, rec.platformID, rec.platEncID, rec.langID)
    for glyph in "映衣间搭配册":
        if ord(glyph) not in font.getBestCmap():
            raise ValueError("展示字体缺少必要汉字。")
    font.flavor = "woff2"
    target = ROOT / "src" / "veylfit" / "studio_assets" / "veylfit-display.woff2"
    font.save(target)
    print(len(font.getBestCmap()), "glyphs", target.stat().st_size, "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("font", type=Path)
    create(parser.parse_args().font)
