"""The previous family stays on disk, so a restart on another port can still bring it back."""
import json
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from family.news import NewsFeed
from family.saves import SaveStore
from family.server import start_server
from family.words import EchoWriter
from tests.worlds import saved_world


def call(url, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data, {"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=5) as r:
        return r.status, r.read()


class PreviousFamilyTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dist = Path(self.tmp.name, "dist")
        self.dist.mkdir()
        (self.dist / "index.html").write_text("<html>family</html>", encoding="utf-8")

    def serve(self):
        store = SaveStore(Path(self.tmp.name, "home"))
        server = start_server(EchoWriter(), 0, self.dist, lan_port=0, news=NewsFeed("off"), store=store)
        self.addCleanup(server.server_close)
        return server, f"http://127.0.0.1:{server.server_address[1]}"

    def test_previous_family_survives_a_restart(self):
        server, base = self.serve()
        self.assertEqual(call(base + "/api/previous")[0], 204)
        call(base + "/api/previous", json.loads(saved_world("前")))
        call(base + "/api/save", json.loads(saved_world("今")))
        server.close_family()

        server, base = self.serve()
        self.addCleanup(server.close_family)
        self.assertEqual(json.loads(call(base + "/api/previous")[1])["familyName"], "前")
        self.assertEqual(json.loads(call(base + "/api/save")[1])["familyName"], "今")

    def test_watch_server_does_not_expose_it(self):
        server, base = self.serve()
        self.addCleanup(server.close_family)
        call(base + "/api/previous", json.loads(saved_world("前")))
        url = json.loads(call(base + "/api/lan/start", {})[1])["url"]
        port, key = url.split("?k=")[0].rsplit(":", 1)[1].strip("/"), url.split("?k=")[1]
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            call(f"http://127.0.0.1:{port}/api/previous?k={key}")
        self.assertEqual(ctx.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
