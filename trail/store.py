"""Everything the game remembers, in one SQLite file: what a grown-up approved, how well the player knows each fact, and the game."""

import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS reviews (ref TEXT PRIMARY KEY, status TEXT NOT NULL, fingerprint TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS progress (fact TEXT PRIMARY KEY, record TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS answers (id INTEGER PRIMARY KEY, fact TEXT NOT NULL, day TEXT NOT NULL, result TEXT NOT NULL,
  chose TEXT NOT NULL, clue TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS game (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);
"""


class Store:
    def __init__(self, folder: Path):
        self.folder = Path(folder)
        self.lock = threading.RLock()
        self.db = sqlite3.connect(self.folder / "geography.db", check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.executescript(SCHEMA)

    @contextmanager
    def change(self):
        """One change at a time, and all of it or none of it."""
        with self.lock:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                yield
            except BaseException:
                self.db.execute("ROLLBACK")
                raise
            self.db.execute("COMMIT")

    def reviews(self) -> dict[str, dict]:
        with self.lock:
            return {r["ref"]: dict(r) for r in self.db.execute("SELECT * FROM reviews")}

    def review(self, ref: str, status: str, fingerprint: str, at: str) -> None:
        self.db.execute("INSERT OR REPLACE INTO reviews VALUES (?, ?, ?, ?)", (ref, status, fingerprint, at))

    def progress(self) -> dict[str, dict]:
        with self.lock:
            return {r["fact"]: json.loads(r["record"]) for r in self.db.execute("SELECT * FROM progress")}

    def set_progress(self, fact: str, record: dict) -> None:
        self.db.execute("INSERT OR REPLACE INTO progress VALUES (?, ?)", (fact, json.dumps(record)))

    def add_answer(self, fact: str, day: str, result: str, chose: str, clue: str) -> None:
        self.db.execute("INSERT INTO answers (fact, day, result, chose, clue) VALUES (?, ?, ?, ?, ?)", (fact, day, result, chose, clue))

    def answers(self) -> list[dict]:
        with self.lock:
            return [dict(r) for r in self.db.execute("SELECT fact, day, result, chose, clue FROM answers ORDER BY id")]

    def game(self) -> dict | None:
        with self.lock:
            row = self.db.execute("SELECT state FROM game").fetchone()
            return json.loads(row["state"]) if row else None

    def save_game(self, state: dict) -> None:
        self.db.execute("INSERT OR REPLACE INTO game VALUES (1, ?)", (json.dumps(state),))

    def start_over(self) -> str:
        """Forgets the game and what was learned, and keeps the reviews. A copy of the old database stays beside it."""
        name = f"before-restart-{datetime.now():%Y%m%d-%H%M%S-%f}.db"
        with self.lock:
            copy = sqlite3.connect(self.folder / name)
            self.db.backup(copy)
            copy.close()
        with self.change():
            for table in ("progress", "answers", "game"):
                self.db.execute(f"DELETE FROM {table}")
        return name
