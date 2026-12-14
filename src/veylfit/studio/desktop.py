"""Desktop transport. A single private pair of child-process pipes, no listening socket."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from . import VERSION
from .library import encode
from .workspace import Workspace, safe_error


def shell_path():
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS) / "studio_shell" / "Veylfit.Studio.exe"
    return Path(__file__).resolve().parents[3] / "build" / "studio" / "Veylfit.Studio.exe"


def handle(workspace, packet):
    seq = packet.get("id")
    try:
        op = packet["op"]
        if type(seq) is not int or not 0 <= seq < 2**31:
            raise ValueError("请求编号无效。")
        raw = packet["args"]
        args = json.loads(raw) if isinstance(raw, str) else raw
        result = workspace.dispatch(op, args, packet.get("path"))
        return dict(id=seq, ok=True, result=result)
    except Exception as exc:
        return dict(id=seq, ok=False, error=safe_error(exc))


def run_shell(workspace, *, probe=False, capture=None):
    exe = shell_path()
    if not (exe.is_file() and (exe.parent / "web" / "index.html").is_file()):
        raise FileNotFoundError("请先构建搭配工作区。")
    argv = [str(exe), "--probe" if probe else "--studio"]
    if probe and capture:
        argv.append(str(Path(capture).resolve()))
    runtime = {}
    with subprocess.Popen(
        argv,
        cwd=exe.parent,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    ) as proc:
        try:
            for line in proc.stdout:
                request = json.loads(line)
                if "system" in request:
                    if request["system"] == "ready":
                        runtime["webview"] = request.get("version", "")
                    else:
                        runtime["failure"] = request.get("type", "Error")
                    continue
                reply = handle(workspace, request)
                proc.stdin.write((encode(reply) + "\n").encode("utf-8"))
                proc.stdin.flush()
        except BrokenPipeError:
            pass
        finally:
            proc.stdin.close()
            proc.stdout.close()
        rc = proc.wait()
    if rc or (probe and not runtime.get("webview")):
        raise RuntimeError(f"工作室窗口未正常启动（{rc}，{runtime.get('failure', 'WebView2')}）。")
    return runtime


def probe(output, capture=None):
    """Check the real production WebView in a disposable wardrobe, never the user's."""
    dest = Path(output)
    dest.parent.mkdir(parents=True, exist_ok=True)
    if capture:
        Path(capture).parent.mkdir(parents=True, exist_ok=True)
    status = {"version": VERSION, "status": "failed"}
    try:
        with TemporaryDirectory(prefix="veylfit-studio-") as home:
            workspace = Workspace(home)
            try:
                status.update(run_shell(workspace, probe=True, capture=capture))
                status.update(
                    status="passed",
                    examples=len(workspace.library.samples),
                    user_data="isolated",
                    surface="workspace",
                )
            finally:
                workspace.close()
    except Exception as exc:
        status["failure"] = safe_error(exc) if not isinstance(exc, RuntimeError) else str(exc)
        raise
    finally:
        dest.write_text(json.dumps(status, ensure_ascii=False, indent=2), encoding="utf-8")
    return status


def start(path=None):
    workspace = Workspace()
    try:
        if path:
            workspace.load(Path(path).resolve())
        run_shell(workspace)
    finally:
        workspace.close()
