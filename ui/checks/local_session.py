"""The UI smoke test drives the real Python controller in a disposable directory."""

import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src" / "veylfit"))
from studio.desktop import handle
from studio.library import encode
from studio.workspace import Workspace

with TemporaryDirectory(prefix="veylfit-ui-") as name:
    out = Path(name)
    workspace = Workspace(out)
    try:
        for raw in sys.stdin.buffer:
            request = json.loads(raw)
            op = request["op"]
            # Test fixture paths are chosen by the test, not by page content.
            paths = {
                "board.image": "card.png",
                "closet.backup": "backup.veylfit-closet",
                "closet.restore": "backup.veylfit-closet",
                "person.saveAs": "demo.veylfit-person",
                "person.open": "demo.veylfit-person",
                "handoff.export": "outfit.zip",
                "handoff.retry": "retry.zip",
                "handoff.copy": "copy.zip",
                "result.save": "result.png",
                "planner.list": "packing.txt",
            }
            request["path"] = str(out / paths[op]) if op in paths else None
            reply = handle(workspace, request)
            if op == "handoff.export" and reply["ok"]:
                with ZipFile(out / "outfit.zip") as z:
                    files = z.namelist()
                    assert "person.png" in files and "试穿要求.txt" in files
                    assert "body_model.glb" not in files and "人物档案.json" not in files
                    assert b"age_years" not in z.read("manifest.json")
            if op == "board.image" and reply["ok"]:
                assert (out / "card.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
            sys.stdout.buffer.write((encode(reply) + "\n").encode("utf8"))
            sys.stdout.buffer.flush()
    finally:
        workspace.close()
