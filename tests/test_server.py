"""Checks the local server path end to end without loading a model."""
import json
import tempfile
import time
import unittest
import urllib.request
from pathlib import Path

from family.server import start_server
from family.words import EchoWriter, LazyWriter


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
        server = start_server(writer, 0, self.dist.name)
        self.addCleanup(server.shutdown)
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


if __name__ == "__main__":
    unittest.main()
