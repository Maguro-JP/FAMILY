import unittest
from unittest import mock

from family import news
from family.news import NewsFeed

FEED = "<rss><channel><item><title>桜が咲きました</title></item></channel></rss>".encode()


class NewsFeedTest(unittest.TestCase):
    def test_keeps_the_headlines_when_a_later_fetch_fails_and_tries_again_soon(self):
        answers = [FEED, OSError("offline"), FEED.replace("咲き".encode(), "散り".encode())]

        def fetch(_url):
            answer = answers.pop(0)
            if isinstance(answer, Exception):
                raise answer
            return answer

        feed = NewsFeed("https://example.com/rss", fetch)
        start = 1_000_000.0
        with mock.patch.object(news.time, "time") as clock:
            clock.return_value = start
            self.assertEqual(feed.titles(), ["桜が咲きました"])
            clock.return_value = start + news.CACHE_SECONDS
            self.assertEqual(feed.titles(), ["桜が咲きました"])
            clock.return_value += news.RETRY_SECONDS
            self.assertEqual(feed.titles(), ["桜が散りました"])


if __name__ == "__main__":
    unittest.main()
