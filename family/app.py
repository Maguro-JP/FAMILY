"""AI FAMILY desktop window.

Opens the page in a PySide6 window (Qt WebEngine), the same toolkit MovieMaker uses.
  python -m family.app            window + Qwen
  python -m family.app --echo     window without the model (fixed lines)
  python -m family.app --serve    no window; open the printed URL in a browser
"""
import argparse
import os
import sys

from .server import start_server
from .single import AlreadyRunning, claim
from .words import DEFAULT_MODEL, EchoWriter, LazyWriter, QwenWriter


def main(argv=None):
    parser = argparse.ArgumentParser(description="AI FAMILY")
    parser.add_argument("--model", default=os.environ.get("FAMILY_MODEL", DEFAULT_MODEL))
    parser.add_argument("--echo", action="store_true", help="do not load a model")
    parser.add_argument("--serve", action="store_true", help="server only, no window")
    parser.add_argument("--port", type=int, default=0)
    args = parser.parse_args(argv)

    try:
        lock = claim()  # held until the process ends
    except AlreadyRunning:
        return say_already_open(window=not args.serve)

    writer = EchoWriter() if args.echo else LazyWriter(lambda: QwenWriter(args.model))
    server = start_server(writer, args.port)
    url = f"http://127.0.0.1:{server.server_address[1]}/"
    print(f"AI FAMILY: {url}", flush=True)

    if args.serve:
        try:
            import time
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            server.close_family()  # save once more on Ctrl+C
            return 0

    from PySide6.QtCore import QUrl
    from PySide6.QtWebEngineWidgets import QWebEngineView
    from PySide6.QtWidgets import QApplication

    app = QApplication(sys.argv)
    view = QWebEngineView()
    view.setWindowTitle("AI FAMILY")
    view.resize(1280, 820)
    view.load(QUrl(url))
    view.show()
    code = app.exec()
    server.close_family()  # the window closed: save the last state to disk
    if lock:
        lock.close()
    return code


def say_already_open(window):
    text = "AI FAMILY はもう開いています。開いているウィンドウを使ってください。"
    print(text, flush=True)
    if window:
        from PySide6.QtWidgets import QApplication, QMessageBox

        app = QApplication(sys.argv)  # noqa: F841  the message needs it alive
        QMessageBox.information(None, "AI FAMILY", text)
    return 1


if __name__ == "__main__":
    sys.exit(main())
