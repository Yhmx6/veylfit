"""映衣间 Windows 入口。无生图接口、私人模板或共享凭据。"""

import os
import sys
import traceback
from pathlib import Path

HOME = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Veylfit"
os.environ.setdefault("MPLCONFIGDIR", str(HOME / "cache" / "matplotlib"))


def argument(key):
    if key in sys.argv:
        return Path(sys.argv[sys.argv.index(key) + 1])
    return None


def message(title, detail, confirm=False):
    import tkinter as tk
    from tkinter import messagebox

    root = tk.Tk()
    root.withdraw()
    try:
        if confirm:
            return messagebox.askyesno(title, detail, parent=root)
        return messagebox.showerror(title, detail, parent=root)
    finally:
        root.destroy()


def main():
    if "--self-test" in sys.argv:
        from diagnostics import run

        run(argument("--self-test"), argument("--test-intake"))
        return
    if "--studio-check" in sys.argv:
        from studio.desktop import probe

        probe(argument("--studio-check"), argument("--studio-capture"))
        return
    classic = any(x in sys.argv for x in ("--classic", "--check-startup", "--review-photo-fit"))
    if not classic:
        from studio.desktop import shell_path, start
        from studio.workspace import safe_error

        if shell_path().exists() and os.name == "nt":
            try:
                start(argument("--person") or argument("--project"))
                return
            except RuntimeError as exc:
                reason = str(exc)
            except Exception as exc:
                reason = safe_error(exc)
            again = message(
                "无法打开搭配工作室",
                reason
                + "\n\n请确认已安装 Microsoft Edge WebView2 运行时。是否先使用经典界面打开人物建档和单件试穿？",
                True,
            )
            if not again:
                return
        elif getattr(sys, "frozen", False):
            if not message("缺少工作室组件", "请重新安装映衣间。是否先使用经典界面？", True):
                return
    if "--classic" in sys.argv:
        sys.argv.remove("--classic")
    from desktop_app import main as desktop

    desktop()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Log module names and line numbers, not file paths, commands or photo data.
        frames = [
            f"{Path(x.filename).name} {x.lineno} {x.name}" for x in traceback.extract_tb(exc.__traceback__)
        ]
        try:
            (HOME / "logs").mkdir(parents=True, exist_ok=True)
            (HOME / "logs" / "last-error.txt").write_text(
                "\n".join([type(exc).__name__, *frames]), encoding="utf-8"
            )
        except OSError:
            pass
        if not any(x in sys.argv for x in ("--self-test", "--check-startup", "--studio-check")):
            message(
                "映衣间启动未完成", "请检查安装是否完整，或从开始菜单打开经典界面。错误位置已记录在本机。"
            )
        elif sys.stderr:
            print(type(exc).__name__, " | ".join(frames), file=sys.stderr)
        raise SystemExit(1)
