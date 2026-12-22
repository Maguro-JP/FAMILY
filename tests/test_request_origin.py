"""The window's server must refuse requests that come from other sites' pages.

Listening on 127.0.0.1 is not enough: a page open in this PC's browser can send
requests here too (Origin names that page), and a DNS name that is re-pointed to
127.0.0.1 can even read the answers (Host names that site).
"""
import http.client
import json
import tempfile
import unittest
from pathlib import Path

from family.news import NewsFeed
from family.saves import SaveStore
from family.server import start_server
from family.words import EchoWriter

WORLD = json.dumps({"version": 3, "familyName": "home"}).encode()
OTHER = json.dumps({"version": 3, "familyName": "other"}).encode()


class RequestOriginTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        dist = Path(folder.name, "dist")
        dist.mkdir()
        (dist / "index.html").write_text("<html>family</html>", encoding="utf-8")
        self.store = SaveStore(Path(folder.name, "home"))
        self.server = start_server(EchoWriter(), 0, dist, lan_port=0, news=NewsFeed("off"), store=self.store)
        self.addCleanup(self.server.close_family)

    def send(self, method, path, body=None, port=None, **headers):
        port = port or self.server.server_address[1]
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            connection.request(method, path, body, headers)
            response = connection.getresponse()
            return response.status, response.read()
        finally:
            connection.close()

    def test_other_sites_cannot_write_save_or_publish(self):
        self.assertEqual(self.send("POST", "/api/world", WORLD)[0], 200)
        for headers in (
            {"Host": "evil.example", "Origin": "https://evil.example"},  # name re-pointed to 127.0.0.1
            {"Origin": "https://evil.example"},  # a page sending straight to 127.0.0.1
            {"Origin": "null"},  # data: pages and sandboxed frames
            {"Origin": "http://localhost.evil.example"},
        ):
            for path in ("/api/world", "/api/save", "/api/lan/start", "/api/lan/stop", "/llm/generate"):
                with self.subTest(path=path, headers=headers):
                    self.assertEqual(self.send("POST", path, OTHER, **headers)[0], 403)
        self.assertEqual(self.send("GET", "/api/world")[1], WORLD)
        self.assertIsNone(self.store.load())
        self.assertIsNone(self.server.lan.url)

    def test_other_host_names_cannot_read(self):
        self.send("POST", "/api/world", WORLD)
        for host in ("evil.example", "127.0.0.1.evil.example:8765", "192.0.2.1", "[broken"):
            for path in ("/api/world", "/api/save", "/api/backups", "/api/news", "/llm/health", "/"):
                with self.subTest(path=path, host=host):
                    status, body = self.send("GET", path, Host=host)
                    self.assertEqual(status, 403)
                    self.assertNotIn(b"home", body)

    def test_this_pc_is_accepted_on_any_port(self):
        # `npm run dev` serves the page from port 5173, so ports are not compared.
        for name in ("127.0.0.1", "localhost", "[::1]"):
            for headers in (
                {"Host": name},
                {"Host": f"{name}:5173"},
                {"Host": "127.0.0.1:8765", "Origin": f"http://{name}:5173"},
            ):
                with self.subTest(headers=headers):
                    self.assertEqual(self.send("GET", "/api/world", **headers)[0] // 100, 2)
                    self.assertEqual(self.send("POST", "/api/world", WORLD, **headers)[0], 200)

    def test_phone_page_still_opens_by_lan_address(self):
        self.send("POST", "/api/world", WORLD)
        url = json.loads(self.send("POST", "/api/lan/start")[1])["url"]
        port = self.server.lan.server.server_address[1]
        path = "/api/world?" + url.split("?")[1]
        status, body = self.send("GET", path, port=port, Host=f"192.0.2.1:{port}")
        self.assertEqual((status, body), (200, WORLD))


if __name__ == "__main__":
    unittest.main()
