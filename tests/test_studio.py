"""Small acceptance examples for the personal desktop workflow, no real photographs."""

import json
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src" / "veylfit"))

from identity_flow import image_bytes
from PIL import Image
from studio import check
from studio.workspace import Workspace


class StudioFlow(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.work = Workspace(self.root / "closet")
        self.call = self.work.dispatch

    def tearDown(self):
        self.work.close()
        self.temp.cleanup()

    def test_local_outfit_roundtrip(self):
        self.assertTrue(check.run(self.root / "flow")["previous_match"] == "passed")

    def test_closet_and_calendar_keep_saved_versions(self):
        pending = self.call(
            "closet.stage",
            dict(name="便装夹克.png", data=image_bytes(Image.new("RGB", (128, 175), "#89514b")), cut=False),
        )
        p = self.call("closet.save", {"pieces": [pending["piece"]]})[0]
        row = dict(piece=p, x=0.5, y=0.5, w=0.55, h=0.6, slot="outer")
        saved = self.call("looks.save", {"look": {"name": "一件夹克", "items": [row]}})
        self.call("plan.save", dict(lookId=saved["id"], kind="planned", day="2026-05-20"))
        self.call("closet.save", {"pieces": [dict(p, name="改名后")]})
        path = self.root / "备份.veylfit-closet"
        self.call("closet.backup", {}, path)
        restored = Workspace(self.root / "renewed")
        try:
            material = restored.dispatch("closet.restore", {}, path)["library"]
            self.assertEqual(material["pieces"][0]["name"], "改名后")
            self.assertEqual(material["plans"][0]["look"]["items"][0]["piece"]["name"], "便装夹克")
            self.assertEqual(restored.dispatch("closet.restore", {}, path)["counts"]["skipped"], 3)
        finally:
            restored.close()

    def test_original_references_and_export_privacy(self):
        photo = image_bytes(Image.new("RGB", (320, 460), "#aaccee"))
        self.call("person.photo", dict(data=photo, confirm=True))
        shirt = self.work.library.samples["example-counter-tee"]
        look = {
            "name": "仅限本机",
            "note": "不带入交接包",
            "items": [dict(piece=shirt, slot="top", x=0.5, y=0.5, w=0.5, h=0.7)],
        }
        cfg = dict(source="photo", scene="cafe")
        prefs = dict(look=look, config=cfg)
        preview = self.call("handoff.preview", prefs)
        self.assertIn("不加咖啡杯", preview["prompt"])
        with self.assertRaises(ValueError):
            self.call(
                "handoff.export",
                dict(prefs, config=dict(cfg, scene="street"), ticket=preview["ticket"]),
                self.root / "stale.zip",
            )
        self.assertFalse((self.root / "stale.zip").exists())
        with self.assertRaises(ValueError):
            self.call("handoff.preview", dict(prefs, config=dict(cfg, color="recommend")))
        job = self.call("handoff.folder", dict(prefs, ticket=preview["ticket"]), self.root)["value"]
        exported = self.work.exported_folders[job]
        self.assertEqual({p.name for p in exported.iterdir()}, {"person.png", "01-top.png"})
        self.assertNotIn("不带入交接包", (exported.parent / "试穿要求.txt").read_text("utf8"))
        with self.assertRaises(ValueError):
            self.call("result.add", dict(jobId=job, data=photo, confirm=True))
        with self.assertRaises(ValueError):
            self.call(
                "result.add", dict(jobId=job, data=(exported / "01-top.png").read_bytes(), confirm=True)
            )

    def test_reuse_and_a_single_opt_in_shortcut(self):
        photo = image_bytes(Image.new("RGB", (315, 468), "#bbc3af"))
        self.call("person.photo", dict(data=photo, confirm=True))
        pending = self.call(
            "closet.stage",
            dict(name="便装夹克.png", data=image_bytes(Image.new("RGB", (128, 175), "#89514b")), cut=False),
        )
        piece = self.call("closet.save", {"pieces": [dict(pending["piece"], note="保留翻领")]})[0]
        look = dict(items=[dict(piece=piece, slot="outer", x=0.5, y=0.5, w=0.8, h=0.8)])
        request = dict(look=look, config=dict(source="photo"))
        preview = self.call("handoff.preview", request)
        job = self.call("handoff.export", dict(request, ticket=preview["ticket"]), self.root / "first.zip")[
            "value"
        ]
        self.call("closet.save", {"pieces": [dict(piece, name="改名后", note="双排扣")]})
        local = self.root / "试搭.veylfit-person"
        self.assertIsNone(self.call("person.saveAs", {}, local)["person"]["shortcut"])
        pin = self.call("person.pin", dict(confirm=True))["person"]["shortcut"]
        self.assertEqual(pin["filename"], local.name)
        self.call("person.new")
        self.assertFalse(self.call("bootstrap")["jobs"])
        self.call("person.openShortcut", {"id": pin["id"]})
        historic = self.call("job.recover", {"jobId": job})[0]
        self.assertEqual((historic["name"], historic["note"]), ("便装夹克", "保留翻领"))
        self.assertEqual([x["name"] for x in self.call("closet.read")["pieces"]], ["改名后"])
        self.assertIsNone(self.call("person.unpin", dict(id=pin["id"], confirm=True))["person"]["shortcut"])
        self.assertTrue(local.exists())

    def test_manual_text_advice_is_scoped(self):
        self.call(
            "person.photo", dict(data=image_bytes(Image.new("RGB", (320, 430), "#ccccbb")), confirm=True)
        )
        piece = self.work.library.samples["example-counter-jacket"]
        look = dict(items=[dict(piece=piece, slot="outer", x=0.5, y=0.5, w=0.8, h=0.9)])
        settings = dict(source="photo", mode="styling", goal="relaxed")
        prefs = dict(look=look, config=settings)
        preview = self.call("advice.preview", prefs)
        path = self.root / "文字建议.zip"
        self.call("advice.export", dict(prefs, ticket=preview["ticket"]), path)
        with ZipFile(path) as z:
            sample = json.loads(z.read("返回格式.json"))
        reply = dict(sample, recommended="relaxed", reason="留足活动空间", construction="上衣下摆保持自然")
        accepted = self.call("advice.import", dict(prefs, json=json.dumps(reply)))
        result = self.call("handoff.preview", dict(prefs, config=dict(settings, advice=accepted)))
        self.assertIn(reply["construction"], result["prompt"])
        with self.assertRaises(ValueError):
            self.call(
                "handoff.preview", dict(prefs, config=dict(settings, mode="faithful", advice=accepted))
            )


if __name__ == "__main__":
    unittest.main()
