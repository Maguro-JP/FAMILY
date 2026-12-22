"""A save without a family in it must not replace a good one, and there is a way back from it."""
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


class DamagedSavesTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = SaveStore(Path(tmp.name, "home"))
        dist = Path(tmp.name, "dist")
        dist.mkdir()
        (dist / "index.html").write_text("<html>family</html>", encoding="utf-8")
        server = start_server(EchoWriter(), 0, dist, lan_port=0, news=NewsFeed("off"), store=self.store)
        self.addCleanup(server.server_close)
        self.addCleanup(server.close_family)
        self.base = f"http://127.0.0.1:{server.server_address[1]}"

    def get_name(self, path):
        with urllib.request.urlopen(self.base + path, timeout=5) as r:
            return json.loads(r.read())["familyName"]

    def post(self, path, data):
        request = urllib.request.Request(self.base + path, data, {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=5) as r:
                return r.status
        except urllib.error.HTTPError as error:
            return error.code

    def test_a_world_without_a_family_is_refused_and_changes_nothing(self):
        self.assertEqual(self.post("/api/save", saved_world("元")), 200)
        self.assertEqual(self.post("/api/previous", saved_world("前")), 200)
        for bad in (b"{broken", b"null", b"{}", b"[]", b'{"members": [], "minutes": 1}', b'{"members": [{}]}'):
            for path in ("/api/save", "/api/world", "/api/previous"):
                with self.subTest(path=path, bad=bad):
                    self.assertEqual(self.post(path, bad), 400)
        self.assertEqual(self.get_name("/api/world"), "元")
        self.assertEqual(self.get_name("/api/save"), "元")
        self.assertEqual(self.get_name("/api/previous"), "前")

    def test_a_current_file_without_a_family_falls_back_to_a_backup_and_is_kept_aside(self):
        self.store.save(saved_world("元"), manual=True)
        self.store.current.write_text("{}", encoding="utf-8")
        self.assertEqual(self.get_name("/api/save"), "元")
        self.assertEqual([p.read_text(encoding="utf-8") for p in self.store.dir.glob("replaced-*.json")], ["{}"])

    def test_a_backup_can_be_put_back_and_the_replaced_file_is_kept(self):
        self.store.save(saved_world("元"), manual=True)
        name = next(n for n in self.store.list_backups() if n.startswith("manual-"))
        self.store.save(saved_world("今"))
        self.assertEqual(self.post("/api/restore", json.dumps({"name": name}).encode()), 200)
        self.assertEqual(self.get_name("/api/save"), "元")
        self.assertEqual(self.get_name("/api/world"), "元")
        kept = [json.loads(p.read_bytes())["familyName"] for p in self.store.dir.glob("replaced-*.json")]
        self.assertEqual(kept, ["今"])

    def test_only_listed_backups_can_be_put_back(self):
        self.store.save(saved_world("元"))
        for name in ("../current.json", "none.json", "", None, 3):
            with self.subTest(name=name):
                self.assertEqual(self.post("/api/restore", json.dumps({"name": name}).encode()), 400)
        self.assertEqual(self.post("/api/restore", b"[]"), 400)
        self.assertEqual(self.get_name("/api/save"), "元")


if __name__ == "__main__":
    unittest.main()
