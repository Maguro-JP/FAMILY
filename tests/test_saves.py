"""Disk saves: atomic writes, hourly backups, manual backups, recovery, save on exit."""
import json
import tempfile
import unittest
from pathlib import Path

from family.saves import AUTO_BACKUPS_KEPT, SaveStore
from family.server import AutoSaver, Snapshot
from tests.worlds import saved_world


class Clock:
    def __init__(self):
        self.now = 1_000_000.0

    def __call__(self):
        return self.now


class SaveStoreTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.clock = Clock()
        self.store = SaveStore(self.tmp.name, self.clock)

    def test_save_and_load(self):
        self.assertIsNone(self.store.load())
        self.store.save(saved_world(n=1))
        self.assertEqual(json.loads(self.store.load())["n"], 1)

    def test_rejects_broken_data_without_touching_the_file(self):
        self.store.save(saved_world(n=1))
        with self.assertRaises(ValueError):
            self.store.save(b"{broken")
        self.assertEqual(json.loads(self.store.load())["n"], 1)

    def test_rejects_a_world_the_window_could_not_read(self):
        self.store.save(saved_world())
        for unreadable in ({"members": [{"name": "役割なし"}]}, {"members": [None]}, {"version": None}, {"version": 0}):
            with self.subTest(unreadable), self.assertRaises(ValueError):
                self.store.save(saved_world(**unreadable))
        self.assertEqual(self.store.load(), saved_world())

    def test_hourly_backups_are_capped_and_manual_ones_kept(self):
        for i in range(AUTO_BACKUPS_KEPT + 5):
            self.clock.now += 3600
            self.store.save(saved_world(n=i))
        self.store.save(saved_world(), manual=True)
        names = self.store.list_backups()
        self.assertEqual(len([n for n in names if n.startswith("auto-")]), AUTO_BACKUPS_KEPT)
        self.assertEqual(len([n for n in names if n.startswith("manual-")]), 1)

    def test_no_extra_backup_within_the_hour(self):
        self.store.save(saved_world(n=1))
        self.clock.now += 60
        self.store.save(saved_world(n=2))
        self.assertEqual(len(self.store.list_backups()), 1)

    def test_recovers_from_a_damaged_current_file(self):
        self.store.save(saved_world(n=1))
        Path(self.store.current).write_text("{damaged", encoding="utf-8")
        self.assertEqual(json.loads(self.store.load())["n"], 1)


class AutoSaverTest(unittest.TestCase):
    def test_flushes_only_changes_and_on_stop(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = SaveStore(tmp)
            snapshot = Snapshot()
            saver = AutoSaver(snapshot, store, interval=3600)
            self.assertFalse(saver.flush())  # nothing yet
            snapshot.set(saved_world(n=1))
            self.assertTrue(saver.flush())
            self.assertFalse(saver.flush())  # unchanged
            snapshot.set(saved_world(n=2))
            saver.stop()  # closing the window saves the last state
            self.assertEqual(json.loads(store.load())["n"], 2)


if __name__ == "__main__":
    unittest.main()
