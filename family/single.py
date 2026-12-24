"""Lets one app at a time use a save folder: two would overwrite each other's family every minute.

The lock belongs to the process, so the system frees it even after a crash.
"""
import os
from pathlib import Path

from .saves import default_home

if os.name == "nt":
    import msvcrt

    def _lock(file):
        msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
else:
    import fcntl

    def _lock(file):
        fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)


class AlreadyRunning(Exception):
    """Another app has this save folder open."""


def claim(home=None):
    """Returns an open file to keep for as long as the app runs, or None where the folder takes no lock file."""
    folder = Path(home or default_home())
    try:
        folder.mkdir(parents=True, exist_ok=True)
        file = open(folder / "running.lock", "w")
    except OSError:
        return None  # the window shows why nothing can be saved
    try:
        _lock(file)
    except OSError as error:
        file.close()
        raise AlreadyRunning(str(folder)) from error
    return file
