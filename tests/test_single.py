import tempfile
import unittest
from pathlib import Path

from family.single import AlreadyRunning, claim


class SingleAppTest(unittest.TestCase):
    def test_a_second_app_on_the_same_saves_is_turned_away_until_the_first_ends(self):
        with tempfile.TemporaryDirectory() as home:
            first = claim(home)
            with self.assertRaises(AlreadyRunning):
                claim(home)
            first.close()
            claim(home).close()

    def test_a_folder_that_cannot_be_made_does_not_stop_the_app(self):
        with tempfile.TemporaryDirectory() as home:
            blocked = Path(home, "file")
            blocked.touch()
            self.assertIsNone(claim(blocked / "home"))


if __name__ == "__main__":
    unittest.main()
