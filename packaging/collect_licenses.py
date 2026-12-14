from pathlib import Path
import importlib.metadata as md
import shutil, sys

ROOT = Path(__file__).resolve().parents[1]
out = ROOT / "licenses"
out.mkdir(exist_ok=True)
locked = [
    line.split("==")[0]
    for line in (ROOT / "requirements-lock.txt").read_text("utf-8").splitlines()
    if "==" in line
]
for dist in map(md.distribution, locked):
    name = dist.metadata["Name"]
    target = out / name
    target.mkdir(exist_ok=True)
    for item in dist.files or []:
        if any(
            x in item.name.lower() for x in ("license", "copying", "notice")
        ) and item.suffix.lower() not in (".py", ".pyc", ".so", ".pyd"):
            source = dist.locate_file(item)
            if source.is_file():
                dest = target / str(item).replace("/", "_").replace("\\", "_")
                shutil.copyfile(source, dest)
    if not any(target.iterdir()):
        target.rmdir()
for candidate in (
    Path(sys.base_prefix) / "LICENSE.txt",
    Path(sys.base_prefix) / "tcl/tcl8.6/license.terms",
    Path(sys.base_prefix) / "tcl/tk8.6/license.terms",
):
    if candidate.is_file():
        shutil.copyfile(candidate, out / (candidate.parent.name + "-" + candidate.name))
print("Collected license notices for the locked dependencies. The asset allowlist is managed separately.")
