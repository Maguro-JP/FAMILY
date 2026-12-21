"""Local HTTP servers.

Main server (127.0.0.1 only, used by the window on this PC):
  GET  /llm/health    -> {"status": "loading|ready|unavailable", "model": str|null}
  POST /llm/generate  {"system": str, "user": str} -> {"text": str}
  POST /api/world     latest world JSON from the window (kept in memory)
  GET  /api/world     latest world JSON (204 until the window has sent one)
  POST /api/lan/start opens the watch server on the home network -> {"url": str}
  POST /api/lan/stop  closes it
  GET  /*             files under dist/

Watch server (all interfaces, only while switched on from the window):
  GET only. /api/world needs ?k=<key>; the page and its assets need nothing.
  No /llm, no writes. This read-only shape is what a shared server would serve later.
"""
import json
import mimetypes
import secrets
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

MAX_INPUT_CHARS = 4000
MAX_WORLD_BYTES = 2 * 1024 * 1024
LAN_PORT = 8770
DIST = Path(__file__).resolve().parent.parent / "dist"


class Snapshot:
    """Latest world sent by the window. Watchers read it; nothing else writes it."""

    def __init__(self):
        self._lock = threading.Lock()
        self._data = None

    def set(self, data):
        with self._lock:
            self._data = data

    def get(self):
        with self._lock:
            return self._data


def lan_address():
    """The address other devices on the home network can reach.

    Connecting a UDP socket sends no packets; it only asks the OS which
    interface would be used.
    """
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("192.0.2.1", 80))  # documentation range, never contacted
        return probe.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        probe.close()


class BaseHandler(BaseHTTPRequestHandler):
    dist = DIST
    snapshot: Snapshot

    def _send(self, status, data, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _json(self, status, body):
        self._send(status, json.dumps(body, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def _world(self):
        data = self.snapshot.get()
        if data is None:
            self.send_response(204)
            self.end_headers()
        else:
            self._send(200, data, "application/json; charset=utf-8")

    def _static(self, path):
        dist = Path(self.dist).resolve()
        relative = path.lstrip("/") or "index.html"
        target = (dist / relative).resolve()
        if dist not in target.parents or not target.is_file():
            target = dist / "index.html"  # single page app; also blocks ../ escapes
        if not target.is_file():
            self._json(404, {"error": "dist/ がありません。npm run build を実行してください。"})
            return
        kind = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self._send(200, target.read_bytes(), kind)

    def _body(self, limit):
        length = int(self.headers.get("Content-Length", "0"))
        if length > limit:
            raise ValueError("too large")
        return self.rfile.read(length)

    def log_message(self, *args):
        pass


def make_handler(writer, dist=DIST, snapshot=None, lan=None):
    snapshot = snapshot or Snapshot()

    class Handler(BaseHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path == "/llm/health":
                status = getattr(writer, "status", "ready")
                self._json(200, {"status": status, "model": writer.name if status == "ready" else None})
            elif path == "/api/world":
                self._world()
            else:
                self._static(path)

        def do_POST(self):
            path = urlsplit(self.path).path
            if path == "/llm/generate":
                self._generate()
            elif path == "/api/world":
                try:
                    data = self._body(MAX_WORLD_BYTES)
                    json.loads(data)
                except (ValueError, json.JSONDecodeError):
                    self._json(400, {"error": "invalid world"})
                    return
                snapshot.set(data)
                self._json(200, {"ok": True})
            elif path == "/api/lan/start" and lan is not None:
                try:
                    self._json(200, {"url": lan.start()})
                except OSError as error:
                    self._json(500, {"error": str(error)})
            elif path == "/api/lan/stop" and lan is not None:
                lan.stop()
                self._json(200, {"ok": True})
            else:
                self._json(404, {"error": "not found"})

        def _generate(self):
            try:
                body = json.loads(self._body(MAX_INPUT_CHARS * 8) or b"{}")
                system = str(body.get("system", ""))[:MAX_INPUT_CHARS]
                user = str(body.get("user", ""))[:MAX_INPUT_CHARS]
            except (ValueError, json.JSONDecodeError):
                self._json(400, {"error": "invalid json"})
                return
            try:
                self._json(200, {"text": writer.generate(system, user)})
            except Exception as error:  # report, never crash the server
                self._json(503, {"error": str(error)})

    Handler.dist = dist
    Handler.snapshot = snapshot
    return Handler


def make_watch_handler(snapshot, key, dist=DIST):
    class WatchHandler(BaseHandler):
        def do_GET(self):
            parts = urlsplit(self.path)
            if parts.path == "/api/world":
                given = parse_qs(parts.query).get("k", [""])[0]
                if not secrets.compare_digest(given, key):
                    self._json(403, {"error": "forbidden"})
                    return
                self._world()
            elif parts.path.startswith("/llm") or parts.path.startswith("/api"):
                self._json(404, {"error": "not found"})
            else:
                self._static(parts.path)

    WatchHandler.dist = dist
    WatchHandler.snapshot = snapshot
    return WatchHandler


class LanWatch:
    """Opens and closes the read-only watch server on the home network."""

    def __init__(self, snapshot, dist=DIST, port=LAN_PORT, host="0.0.0.0"):
        self.snapshot = snapshot
        self.dist = dist
        self.port = port
        self.host = host
        self.server = None
        self.url = None
        self._lock = threading.Lock()

    def start(self):
        with self._lock:
            if self.server:
                return self.url
            key = secrets.token_urlsafe(12)  # a new key each time, so old links stop working
            self.server = ThreadingHTTPServer((self.host, self.port), make_watch_handler(self.snapshot, key, self.dist))
            threading.Thread(target=self.server.serve_forever, daemon=True).start()
            self.url = f"http://{lan_address()}:{self.server.server_address[1]}/?k={key}"
            return self.url

    def stop(self):
        with self._lock:
            if self.server:
                self.server.shutdown()
                self.server.server_close()
            self.server = None
            self.url = None


def start_server(writer, port=0, dist=DIST, lan_port=LAN_PORT):
    """Starts in a background thread. port=0 picks a free port."""
    snapshot = Snapshot()
    lan = LanWatch(snapshot, dist, lan_port)
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(writer, dist, snapshot, lan))
    server.lan = lan
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server
