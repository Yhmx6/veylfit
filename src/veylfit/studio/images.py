"""衣物图像在内存中旋正、提取主体和估色。没有网络访问或原文件写入。"""

from __future__ import annotations

import base64
import binascii
from functools import lru_cache
from hashlib import sha256
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

from .catalog import RESOURCES

MAX_FILE = 30 * 1024**2
MAX_PIXELS = 25_000_000
MODEL_HASH = "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"


def digest(blob: bytes):
    return sha256(blob).hexdigest()


def unpack(data) -> bytes:
    if isinstance(data, bytes) and len(data) <= MAX_FILE:
        return data
    if not isinstance(data, str) or len(data) > MAX_FILE * 4 // 3 + 160:
        raise ValueError("图片不得超过 30 MiB。")
    try:
        raw = base64.b64decode(data.partition(",")[2] if data.startswith("data:") else data, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("无法读取图片内容。请重新选择本机的 JPG、PNG 或 WebP。") from exc
    if not raw or len(raw) > MAX_FILE:
        raise ValueError("图片为空或超过 30 MiB。")
    return raw


def decode(blob, *, minimum=32, edge=2400):
    if not isinstance(blob, bytes) or not 0 < len(blob) <= MAX_FILE:
        raise ValueError("请选择不超过 30 MiB 的图片。")
    try:
        with Image.open(BytesIO(blob)) as src:
            if src.format not in ("JPEG", "PNG", "WEBP") or getattr(src, "is_animated", False):
                raise ValueError("请选择单张静态 JPG、PNG 或 WebP。")
            if min(src.size) < minimum or src.width * src.height > MAX_PIXELS:
                raise ValueError(f"短边至少 {minimum} 像素，整张不超过 2500 万像素。")
            src.draft("RGB", (edge, edge))
            mode = "RGBA" if "A" in src.getbands() or "transparency" in src.info else "RGB"
            im = ImageOps.exif_transpose(src).convert(mode)
            im.thumbnail((edge, edge), Image.Resampling.LANCZOS)
            if min(im.size) < 2:
                raise ValueError("图片过窄，请先裁切出需要的衣物。")
            if mode == "RGBA" and im.getchannel("A").getbbox() is None:
                raise ValueError("图片完全透明，请恢复可见区域。")
            return Image.frombytes(mode, im.size, im.tobytes())
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as exc:
        raise ValueError("图片损坏或格式不支持。请改用 JPG、PNG 或 WebP。") from exc


def encoded(im, format="PNG", **opts):
    buf = BytesIO()
    im.save(buf, format=format, **opts)
    result = buf.getvalue()
    if len(result) > MAX_FILE:
        raise ValueError("处理后的图片超过 30 MiB，请缩小原图。")
    return result


def garment(blob):
    # Normalise once, including transparent pixels. Display edits use separate keys.
    im = decode(blob)
    return encoded(im, "WEBP", lossless=True, method=2)


def to_png(blob, *, edge=2000, solid=False):
    im = decode(blob, minimum=2, edge=edge)
    if solid and im.mode == "RGBA":
        rgb = Image.new("RGB", im.size, "white")
        rgb.paste(im, mask=im.getchannel("A"))
        im = rgb
    return encoded(im, compress_level=3)


def thumbnail(blob, size=320):
    if size not in (128, 320, 640, 960, 1600, 2400):
        raise ValueError("图片预览规格无效。")
    im = decode(blob, minimum=2, edge=size)
    result = encoded(im, "WEBP", lossless=size >= 1600, quality=91, method=2)
    return data_url(result)


def data_url(data, mime="image/webp"):
    return f"data:{mime};base64," + base64.b64encode(data).decode("ascii")


@lru_cache(maxsize=1)
def _net():
    import cv2
    import numpy as np

    weights = (RESOURCES / "u2netp.onnx").read_bytes()
    if digest(weights) != MODEL_HASH:
        raise ValueError("抠图组件校验失败。请恢复原图或重新安装。")
    cv2.setNumThreads(4)
    model = cv2.dnn.readNetFromONNX(np.frombuffer(weights, dtype=np.uint8))
    model.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
    # OpenCV 5's graph engine runs this network on CPU and ignores target hints.
    return model


def cutout(blob):
    """Preserve canvas coordinates so the restore brush maps back to the original."""
    import cv2
    import numpy as np

    im = decode(blob, minimum=2, edge=1800)
    if im.mode == "RGBA" and im.getchannel("A").getextrema()[0] < 128:
        return blob, "原图已有透明背景。"
    rgb = np.asarray(im.convert("RGB"))
    # U²-NetP saliency on RGB pixels, then retain original garment colour.
    scaled = cv2.resize(rgb, (320, 320), interpolation=cv2.INTER_AREA).astype("float32")
    scaled /= max(float(scaled.max()), 1.0)
    scaled -= np.array((0.485, 0.456, 0.406), dtype="float32")
    scaled /= np.array((0.229, 0.224, 0.225), dtype="float32")
    try:
        net = _net()
        net.setInput(scaled.transpose(2, 0, 1)[None])
        prob = net.forward(net.getUnconnectedOutLayersNames())[0].squeeze()
    except (OSError, cv2.error) as exc:
        raise ValueError("暂时无法自动抠图。可以用原图或手动裁切。") from exc
    if not np.isfinite(prob).all() or float(np.ptp(prob)) < 0.08:
        return blob, "主体不够清晰，已保留原图。可先裁切，再试一次。"
    mask = (prob - prob.min()) / np.ptp(prob)
    coverage = float((mask > 0.5).mean())
    if not 0.009 < coverage < 0.966:
        return blob, "未找到完整衣物，已保留原图。"
    a = cv2.resize(mask, im.size, interpolation=cv2.INTER_LINEAR)
    alpha = np.clip((a - 0.22) / 0.56, 0, 1)
    alpha = (alpha * alpha * (3 - 2 * alpha) * 255).round().astype("uint8")
    im.putalpha(Image.fromarray(alpha))
    marginal = (
        coverage < 0.07
        or coverage > 0.85
        or (np.hstack([mask[0], mask[-1], mask[:, 0], mask[:, -1]]) > 0.5).mean() > 0.05
    )
    return encoded(im, "WEBP", lossless=True, method=2), (
        "衣物可能贴近边缘，请检查轮廓。" if marginal else "请看一眼边缘，可随时恢复原图。"
    )


def dominant_color(blob):
    """Return a suggested swatch, never change the colour of the image itself."""
    import numpy as np

    im = decode(blob, minimum=2, edge=128).convert("RGBA")
    px = np.asarray(im)
    alpha = px[..., 3] > 170
    h, w = alpha.shape
    if np.all(alpha):
        border = np.concatenate((px[0], px[-1], px[:, 0], px[:, -1]))[:, :3]
        wall = np.median(border, axis=0)
        delta = np.max(np.abs(px[:, :, :3].astype(float) - wall), axis=2)
        if np.mean(delta > 16) > 0.07:
            alpha &= delta > 16
        else:
            alpha = np.zeros((h, w), dtype=bool)
            alpha[h // 5 : 4 * h // 5, w // 5 : 4 * w // 5] = True
    values = px[alpha, :3].astype("int32")
    if len(values) < 4:
        return "#909090"
    q = values // 32
    bins = q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2]
    centre = np.median(values[bins == np.bincount(bins).argmax()], axis=0)
    near = values[np.max(np.abs(values - centre), axis=1) < 38]
    return "#" + "".join(f"{int(v):02x}" for v in np.median(near, axis=0))


def trimmed(blob):
    im = decode(blob, minimum=2)
    if im.mode != "RGBA":
        return blob
    box = im.getchannel("A").point(lambda x: 255 if x > 15 else 0).getbbox()
    if not box or min(box[2] - box[0], box[3] - box[1]) < 32:
        raise ValueError("保留区域太小，请恢复一部分衣物。")
    return encoded(im.crop(box), "WEBP", lossless=True, method=2)
