"""Real news headlines for the family's evening TV.

Only headlines (titles) are read from a public RSS feed, cached for 30 minutes.
Nothing is sent except the request itself. Set FAMILY_NEWS_RSS=off to disable;
without network the family simply watches the made-up news of their own world.
"""
import os
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET

DEFAULT_FEED = "https://www.nhk.or.jp/rss/news/cat0.xml"
CACHE_SECONDS = 30 * 60
MAX_TITLES = 10


def parse_titles(xml_bytes):
    root = ET.fromstring(xml_bytes)
    titles = [(item.findtext("title") or "").strip() for item in root.iter("item")]
    return [t for t in titles if t][:MAX_TITLES]


class NewsFeed:
    def __init__(self, url=None, fetch=None):
        self.url = url if url is not None else os.environ.get("FAMILY_NEWS_RSS", DEFAULT_FEED)
        self._fetch = fetch or self._download
        self._lock = threading.Lock()
        self._titles = []
        self._fetched_at = 0.0

    @property
    def enabled(self):
        return bool(self.url) and self.url.lower() != "off"

    def _download(self, url):
        request = urllib.request.Request(url, headers={"User-Agent": "ai-family/0.1"})
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.read(2 * 1024 * 1024)

    def titles(self):
        if not self.enabled:
            return []
        with self._lock:
            if time.time() - self._fetched_at < CACHE_SECONDS:
                return list(self._titles)
            self._fetched_at = time.time()  # also limits retries when offline
            try:
                self._titles = parse_titles(self._fetch(self.url))
            except Exception:
                self._titles = []
            return list(self._titles)
