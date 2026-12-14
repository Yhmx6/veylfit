"""安装自检只用色块与公开示例，不打开已有衣橱，不请求生成。"""

from pathlib import Path
from zipfile import ZipFile

from identity_flow import image_bytes
from PIL import Image

from . import images, jobs
from .workspace import Workspace


def run(folder, project=None):
    folder = Path(folder)
    work = Workspace(folder / "衣橱")
    try:
        if project is None:
            work.dispatch(
                "person.photo",
                {"data": image_bytes(Image.new("RGB", (360, 500), "#eaded1")), "confirm": True},
            )
        else:
            work.project = project
        sample = work.library.samples
        # A flattened public illustration forces the bundled OpenCV/ONNX
        # inference path. Transparent inputs intentionally bypass the model.
        jacket = work.library.media(sample["example-counter-jacket"]["asset"])
        flat = images.to_png(jacket, solid=True, edge=360)
        cut, _ = images.cutout(flat)
        assert images.decode(cut).mode == "RGBA"
        items = [
            {
                "piece": sample["example-counter-" + code],
                "slot": slot,
                "x": x,
                "y": 0.5,
                "w": 0.41,
                "h": 0.78,
            }
            for code, slot, x in (("jacket", "outer", 0.27), ("pants", "bottom", 0.73))
        ]
        saved = work.dispatch("looks.save", {"look": {"name": "两件搭配", "items": items}})
        work.dispatch("draft.save", {"look": saved})
        config = dict(source="profile" if project is not None else "photo", angle="front", scene="park")
        args = dict(look=saved, config=config)
        preview = work.dispatch("handoff.preview", args)
        out = folder / "试穿.zip"
        job = work.dispatch("handoff.export", dict(args, ticket=preview["ticket"]), out)["value"]
        with ZipFile(out) as z:
            assert set(z.namelist()) == {
                "person.png",
                "01-outer.png",
                "02-bottom.png",
                "manifest.json",
                "操作说明.txt",
                "试穿要求.txt",
            }
            assert b"measurements" not in z.read("manifest.json")
        result = work.dispatch(
            "result.add",
            dict(jobId=job, confirm=True, data=image_bytes(Image.new("RGB", (360, 500), "#446658"))),
        )["value"]
        checks = dict.fromkeys(jobs.checks_for(work.project.tryon_job(job)), "pass")
        checks["item0"] = "issue"
        work.dispatch("result.review", dict(jobId=job, resultId=result, checks=checks, note="合成验证"))
        name = folder / "复用.veylfit-person"
        work.dispatch("person.saveAs", {}, name)
        again = work.dispatch("person.open", {}, name)["jobs"][0]
        assert again["results"][0]["status"] == "issues"
        assert work.dispatch("handoff.preview", args)["previous"][0]["count"] == 1
        assert work.dispatch("job.recover", {"jobId": job})[0]["id"] == items[0]["piece"]["id"]
        return dict(
            items=len(items),
            example_count=len(sample),
            cutout_runtime="passed",
            storage="passed",
            minimal_handoff="passed",
            restore="passed",
            piece_review="passed",
            previous_match="passed",
            generation_used=False,
        )
    finally:
        work.close()
