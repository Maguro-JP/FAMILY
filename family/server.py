"""Local HTTP server: serves the built page (dist/) and the word endpoints.

Listens on 127.0.0.1 only, so nothing is reachable from other machines.
Later this is the piece that grows into the shared server where families meet.

  GET  /llm/health    -> {"status": "loading|ready|unavailable", "model": str|null}
  POST /llm/generate  {"system": str, "user": str} -> {"text": str}
  GET  /*             -> files under dist/
"""
import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

MAX_INPUT_CHARS = 4000
DIST = Path(__file__).resolve().parent.parent / "dist"


def make_handler(writer, dist=DIST):
    dist = Path(dist).resolve()

    class Handler(BaseHTTPRequestHandler):
        def _send(self, status, data, content_type):
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _json(self, status, body):
            self._send(status, json.dumps(body, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

        def do_GET(self):
            if self.path == "/llm/health":
                status = getattr(writer, "status", "ready")
                self._json(200, {"status": status, "model": writer.name if status == "ready" else None})
                return
            self._static()

        def _static(self):
            relative = self.path.split("?", 1)[0].lstrip("/") or "index.html"
            target = (dist / relative).resolve()
            if dist not in target.parents and target != dist or not target.is_file():
                target = dist / "index.html"  # single page app; also blocks ../ escapes
            if not target.is_file():
                self._json(404, {"error": "dist/ がありません。npm run build を実行してください。"})
                return
            kind = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
            self._send(200, target.read_bytes(), kind)

        def do_POST(self):
            if self.path != "/llm/generate":
                self._json(404, {"error": "not found"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length) or b"{}")
                system = str(body.get("system", ""))[:MAX_INPUT_CHARS]
                user = str(body.get("user", ""))[:MAX_INPUT_CHARS]
            except (ValueError, json.JSONDecodeError):
                self._json(400, {"error": "invalid json"})
                return
            try:
                self._json(200, {"text": writer.generate(system, user)})
            except Exception as error:  # report, never crash the server
                self._json(503, {"error": str(error)})

        def log_message(self, *args):
            pass

    return Handler


def start_server(writer, port=0, dist=DIST):
    """Starts in a background thread. port=0 picks a free port."""
    import threading

    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(writer, dist))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server
