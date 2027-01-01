"""Checks the local server path end to end without loading a model."""
import json
import tempfile
import time
import unittest
import urllib.request
from pathlib import Path
from unittest import mock

from family import app
from family.server import start_server
from family.words import EchoWriter, LazyWriter
from tests.worlds import saved_world


def get(url):
    with urllib.request.urlopen(url, timeout=5) as r:
        return r.status, r.read()


def post(url, body):
    req = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read())


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.dist = tempfile.TemporaryDirectory()
        Path(self.dist.name, "index.html").write_text("<html>family</html>", encoding="utf-8")
        Path(self.dist.name, "a.js").write_text("ok", encoding="utf-8")

    def tearDown(self):
        self.dist.cleanup()

    def serve(self, writer):
        from family.news import NewsFeed

        from family.saves import SaveStore

        self.home = tempfile.TemporaryDirectory()
        self.addCleanup(self.home.cleanup)
        server = start_server(writer, 0, self.dist.name, lan_port=0, news=NewsFeed("off"), store=SaveStore(self.home.name))
        self.server = server
        self.addCleanup(server.close_family)
        return f"http://127.0.0.1:{server.server_address[1]}"

    def test_health_and_generate(self):
        base = self.serve(EchoWriter())
        self.assertEqual(json.loads(get(base + "/llm/health")[1]), {"status": "ready", "model": "echo"})
        self.assertEqual(post(base + "/llm/generate", {"system": "s", "user": "u"})["text"], "「テストのセリフです」")

    def test_static_files_and_no_escape(self):
        base = self.serve(EchoWriter())
        self.assertEqual(get(base + "/a.js")[1], b"ok")
        self.assertIn(b"family", get(base + "/")[1])
        self.assertIn(b"family", get(base + "/../../etc/passwd")[1])

    def test_failed_model_reports_unavailable(self):
        def broken():
            raise RuntimeError("no torch")

        writer = LazyWriter(broken)
        time.sleep(0.2)
        base = self.serve(writer)
        self.assertEqual(json.loads(get(base + "/llm/health")[1])["status"], "unavailable")
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            post(base + "/llm/generate", {"system": "s", "user": "u"})
        self.assertEqual(ctx.exception.code, 503)

    def test_started_without_a_model_the_page_is_left_to_its_own_lines(self):
        class Started(Exception):
            pass

        with mock.patch("family.app.claim"), mock.patch("family.app.start_server", side_effect=Started) as start:
            with self.assertRaises(Started):
                app.main(["--serve", "--echo"])
        base = self.serve(start.call_args.args[0])
        self.assertEqual(json.loads(get(base + "/llm/health")[1]), {"status": "unavailable", "model": None})

    def test_world_snapshot_and_lan_watch(self):
        base = self.serve(EchoWriter())
        self.assertEqual(urllib.request.urlopen(base + "/api/world", timeout=5).status, 204)
        post(base + "/api/world", json.loads(saved_world("テスト")))
        self.assertEqual(json.loads(get(base + "/api/world")[1])["familyName"], "テスト")

        url = post(base + "/api/lan/start", {})["url"]
        self.addCleanup(self.server.lan.stop)
        key = url.split("?k=")[1]
        port = url.split(":")[2].split("/")[0]
        watch = f"http://127.0.0.1:{port}"
        self.assertEqual(json.loads(get(f"{watch}/api/world?k={key}")[1])["familyName"], "テスト")
        self.assertIn(b"family", get(watch + "/")[1])
        for bad in ("/api/world", "/api/world?k=wrong", "/api/world?k=%E3%81%82"):
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                get(watch + bad)
            self.assertEqual(ctx.exception.code, 403)
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            get(watch + "/llm/health")
        self.assertEqual(ctx.exception.code, 404)
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            post(watch + "/api/world", {"version": 2})
        self.assertEqual(ctx.exception.code, 501)  # watchers cannot write

        post(base + "/api/lan/stop", {})
        with self.assertRaises(OSError):
            get(f"{watch}/api/world?k={key}")


if __name__ == "__main__":
    unittest.main()


class ManualSaveTest(ServerTest):
    def test_manual_save_round_trip(self):
        base = self.serve(EchoWriter())
        self.assertEqual(urllib.request.urlopen(base + "/api/save", timeout=5).status, 204)
        saved = post(base + "/api/save", json.loads(saved_world("保存")))["saved"]
        self.assertTrue(saved.endswith("current.json"))
        self.assertEqual(json.loads(get(base + "/api/save")[1])["familyName"], "保存")
        self.assertTrue(any(n.startswith("manual-") for n in json.loads(get(base + "/api/backups")[1])["backups"]))


class SaveProblemTest(ServerTest):
    def test_the_window_hears_why_the_file_was_not_written_until_it_is(self):
        base = self.serve(EchoWriter())
        saves = self.server.saver.store.dir
        saves.write_text("a file where the folder should be", encoding="utf-8")
        post(base + "/api/world", json.loads(saved_world(n=1)))
        self.assertFalse(self.server.saver.flush())
        reason = post(base + "/api/world", json.loads(saved_world(n=2)))["saveError"]
        self.assertTrue(reason and not reason.isascii(), reason)

        saves.unlink()
        self.assertTrue(self.server.saver.flush())
        self.assertIsNone(post(base + "/api/world", json.loads(saved_world(n=3)))["saveError"])


class NewsTest(unittest.TestCase):
    def test_parse_and_cache(self):
        from family.news import NewsFeed

        calls = []
        rss = b"<rss><channel><item><title>A</title></item><item><title> B </title></item></channel></rss>"

        def fetch(url):
            calls.append(url)
            return rss

        feed = NewsFeed("http://example.invalid/rss", fetch)
        self.assertEqual(feed.titles(), ["A", "B"])
        self.assertEqual(feed.titles(), ["A", "B"])
        self.assertEqual(len(calls), 1)  # cached

    def test_offline_and_off(self):
        from family.news import NewsFeed

        def broken(url):
            raise OSError("offline")

        self.assertEqual(NewsFeed("http://example.invalid/rss", broken).titles(), [])
        self.assertEqual(NewsFeed("off").titles(), [])
