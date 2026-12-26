"""Saving the family to disk.

  saves/current.json          latest state (every minute, on manual save, and on exit)
  saves/previous.json         the family replaced last ("ひとつ前の家族")
  saves/backups/auto-*.json   one per real hour, newest 24 kept
  saves/backups/manual-*.json one per manual save, never removed automatically
  saves/replaced-*.json       a current.json that could not be read, or that a backup took the place of

Writes go to a temporary file first and are then renamed, so a crash while
writing never leaves a broken current.json. The folder is FAMILY_HOME, or a
per-user data folder by default.
"""
import errno
import json
import os
import sys
import threading
import time
from datetime import datetime
from pathlib import Path

AUTO_BACKUP_SECONDS = 60 * 60
AUTO_BACKUPS_KEPT = 24


def default_home():
    if os.environ.get("FAMILY_HOME"):
        return Path(os.environ["FAMILY_HOME"])
    if sys.platform == "win32":
        return Path(os.environ.get("LOCALAPPDATA", Path.home())) / "AIFamily"
    return Path.home() / ".local" / "share" / "ai-family"


REASONS = {
    errno.ENOSPC: "ディスクの空きがありません",
    errno.EACCES: "書き込みが許されていません",
    errno.EPERM: "書き込みが許されていません",
    errno.EROFS: "書き込みが許されていません",
    errno.ENOENT: "保存先のフォルダがありません",
    errno.EEXIST: "保存先のフォルダがありません",
    errno.ENOTDIR: "保存先のフォルダがありません",
    errno.EADDRINUSE: "同じ番号を、ほかのアプリが使っています",
}


def say_why(error):
    """The reason of an OSError in words the window can show."""
    return REASONS.get(error.errno, f"エラー番号 {error.errno}")


def require_family(data):
    """Raises ValueError unless the JSON is a world with a family in it.

    Asks for what `migrateWorld` (src/sim/family.ts) needs, so that nothing is kept that the window cannot
    open. A version newer than this app passes: the window offers its rescue page for it.
    """
    world = json.loads(data)
    members = world.get("members") if isinstance(world, dict) else None
    if not isinstance(members, list) or not any(isinstance(m, dict) and isinstance(m.get("role"), str) for m in members):
        raise ValueError("no family in this save")
    version = world.get("version")
    if not isinstance(world.get("minutes"), (int, float)) or not isinstance(version, int) or version < 1:
        raise ValueError("no family in this save")


def _write_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


class SaveStore:
    def __init__(self, home=None, clock=time.time):
        self.dir = Path(home or default_home()) / "saves"
        self.backups = self.dir / "backups"
        self.clock = clock
        self._lock = threading.Lock()
        self._last_backup = self._newest_auto_backup_time()
        self.problem = None  # why the last save failed; the window shows it until one succeeds

    @property
    def current(self):
        return self.dir / "current.json"

    def load(self):
        try:
            data = self.current.read_bytes()
            require_family(data)
            return data
        except OSError:
            return self._load_newest_backup()
        except ValueError:
            with self._lock:
                self._set_current_aside()  # the next autosave would overwrite it
            return self._load_newest_backup()

    def save(self, data, manual=False):
        """Writes current.json; adds an hourly backup, and a named one for manual saves."""
        require_family(data)  # before touching the file
        try:
            path = self._save(data, manual)
        except OSError as error:
            self.problem = say_why(error)
            raise
        self.problem = None
        return path

    def _save(self, data, manual):
        with self._lock:
            _write_atomic(self.current, data)
            stamp = self._stamp()
            if manual:
                _write_atomic(self.backups / f"manual-{stamp}.json", data)
            if self.clock() - self._last_backup >= AUTO_BACKUP_SECONDS:
                _write_atomic(self.backups / f"auto-{stamp}.json", data)
                self._last_backup = self.clock()
                self._prune()
        return str(self.current)

    @property
    def previous(self):
        return self.dir / "previous.json"

    def load_previous(self):
        try:
            data = self.previous.read_bytes()
            require_family(data)
            return data
        except (OSError, ValueError):
            return None

    def save_previous(self, data):
        require_family(data)  # before touching the file
        with self._lock:
            _write_atomic(self.previous, data)
        return str(self.previous)

    def restore(self, name):
        """Puts a listed backup in the place of current.json, which is kept aside. Returns the world."""
        if name not in self.list_backups():
            raise ValueError("no such backup")
        data = (self.backups / name).read_bytes()
        require_family(data)
        with self._lock:
            self._set_current_aside()
            _write_atomic(self.current, data)
        return data

    def _set_current_aside(self):
        if self.current.exists():
            os.replace(self.current, self.dir / f"replaced-{self._stamp()}.json")

    def _stamp(self):
        return datetime.fromtimestamp(self.clock()).strftime("%Y%m%d-%H%M%S")

    def list_backups(self):
        if not self.backups.is_dir():
            return []
        files = sorted(self.backups.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
        return [p.name for p in files]

    def _prune(self):
        autos = sorted(self.backups.glob("auto-*.json"))
        for old in autos[:-AUTO_BACKUPS_KEPT]:
            old.unlink(missing_ok=True)

    def _newest_auto_backup_time(self):
        autos = sorted(self.backups.glob("auto-*.json")) if self.backups.is_dir() else []
        return autos[-1].stat().st_mtime if autos else 0.0

    def _load_newest_backup(self):
        for name in self.list_backups():
            try:
                data = (self.backups / name).read_bytes()
                require_family(data)
                return data
            except (OSError, ValueError):
                continue
        return None
