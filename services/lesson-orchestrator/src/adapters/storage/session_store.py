import os
import sqlite3
from typing import List, Tuple

DB_PATH = os.environ.get("ORCHESTRATOR_DB_PATH", "data/orchestrator.db")


def _connect() -> sqlite3.Connection:
    directory = os.path.dirname(DB_PATH)
    if directory:
        os.makedirs(directory, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS refinement_turns (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                refinement_input TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


def append_refinement_turn(conversation_id: str, refinement_input: str) -> None:
    with _connect() as conn:
        conn.execute(
            "INSERT INTO refinement_turns (conversation_id, refinement_input) VALUES (?, ?)",
            (conversation_id, refinement_input),
        )
        conn.commit()


def get_refinement_history(conversation_id: str) -> List[Tuple[str, str]]:
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT refinement_input, created_at
            FROM refinement_turns
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,),
        ).fetchall()

    return [(row["refinement_input"], row["created_at"]) for row in rows]
