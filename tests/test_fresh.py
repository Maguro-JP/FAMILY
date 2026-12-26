import os
import tempfile
import unittest
from pathlib import Path

from family.fresh import is_fresh


class FreshTest(unittest.TestCase):
    def test_asks_for_a_build_when_there_is_none_or_a_source_is_newer(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, built = Path(tmp, "src", "ui", "App.tsx"), Path(tmp, "dist", "index.html")
            for file in (source, built):
                file.parent.mkdir(parents=True)
            source.touch()
            self.assertFalse(is_fresh(tmp))
            built.touch()
            os.utime(source, (1000, 1000))
            os.utime(built, (2000, 2000))
            self.assertTrue(is_fresh(tmp))
            os.utime(source, (3000, 3000))
            self.assertFalse(is_fresh(tmp))
            os.utime(source, (1000, 1000))
            Path(tmp, "tsconfig.json").touch()  # it changes the build too
            self.assertFalse(is_fresh(tmp))


if __name__ == "__main__":
    unittest.main()
