"""SQLite persistence layer for RetinaAI screening records."""

from __future__ import annotations

from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3
from typing import Any, Iterator


class ScreeningDatabase:
    """Thread-safe SQLite wrapper storing non-PII retinal screening records."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def init_db(self) -> None:
        """Create schema and indexes if they do not exist."""
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS screenings (
                    id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    predicted_grade INTEGER NOT NULL,
                    grade_name TEXT NOT NULL,
                    confidence REAL NOT NULL,
                    probabilities_json TEXT NOT NULL,
                    image_width INTEGER NOT NULL,
                    image_height INTEGER NOT NULL,
                    image_format TEXT NOT NULL,
                    file_size_bytes INTEGER NOT NULL,
                    inference_time_ms REAL NOT NULL,
                    has_thumbnail INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_screenings_created_at ON screenings(created_at DESC);"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_screenings_grade ON screenings(predicted_grade);"
            )

    def check_health(self) -> bool:
        """Verify SQLite connectivity."""
        try:
            with self._connect() as conn:
                conn.execute("SELECT 1;").fetchone()
            return True
        except sqlite3.Error:
            return False

    @staticmethod
    def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "filename": row["filename"],
            "predicted_grade": int(row["predicted_grade"]),
            "grade_name": row["grade_name"],
            "confidence": float(row["confidence"]),
            "probabilities": json.loads(row["probabilities_json"]),
            "image_width": int(row["image_width"]),
            "image_height": int(row["image_height"]),
            "image_format": row["image_format"],
            "file_size_bytes": int(row["file_size_bytes"]),
            "inference_time_ms": float(row["inference_time_ms"]),
            "has_thumbnail": bool(row["has_thumbnail"]),
            "created_at": row["created_at"],
        }

    def insert_screening(self, record: dict[str, Any]) -> dict[str, Any]:
        """Insert a completed screening record."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO screenings (
                    id, filename, predicted_grade, grade_name, confidence,
                    probabilities_json, image_width, image_height, image_format,
                    file_size_bytes, inference_time_ms, has_thumbnail, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    record["id"],
                    record["filename"],
                    record["predicted_grade"],
                    record["grade_name"],
                    record["confidence"],
                    json.dumps(record["probabilities"]),
                    record["image_width"],
                    record["image_height"],
                    record["image_format"],
                    record["file_size_bytes"],
                    record["inference_time_ms"],
                    1 if record.get("has_thumbnail") else 0,
                    record["created_at"],
                ),
            )
        return record

    def list_screenings(
        self,
        search: str | None = None,
        grade: int | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        limit: int = 25,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        """List screenings with optional search, grade, and date filters."""
        clauses: list[str] = []
        params: list[Any] = []

        if search:
            term = f"%{search.strip()}%"
            clauses.append("(id LIKE ? OR filename LIKE ?)")
            params.extend([term, term])

        if grade is not None:
            clauses.append("predicted_grade = ?")
            params.append(grade)

        if date_from:
            clauses.append("substr(created_at, 1, 10) >= ?")
            params.append(date_from.strip())

        if date_to:
            clauses.append("substr(created_at, 1, 10) <= ?")
            params.append(date_to.strip())

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        with self._connect() as conn:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM screenings {where_sql};",
                params,
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0

            rows = conn.execute(
                f"""
                SELECT * FROM screenings
                {where_sql}
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?;
                """,
                [*params, limit, offset],
            ).fetchall()

        return [self._row_to_dict(r) for r in rows], total

    def get_screening(self, screening_id: str) -> dict[str, Any] | None:
        """Fetch a single screening by ID."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM screenings WHERE id = ?;",
                (screening_id,),
            ).fetchone()
        return self._row_to_dict(row) if row else None

    def delete_screening(self, screening_id: str) -> bool:
        """Delete a single screening record. Returns True if a row was deleted."""
        with self._connect() as conn:
            cursor = conn.execute(
                "DELETE FROM screenings WHERE id = ?;",
                (screening_id,),
            )
            return cursor.rowcount > 0

    def clear_screenings(self) -> int:
        """Delete all screening records and return count removed."""
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM screenings;")
            return int(cursor.rowcount)

    def get_all_for_export(self) -> list[dict[str, Any]]:
        """Return all screening records ordered newest first for export."""
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM screenings ORDER BY created_at DESC;"
            ).fetchall()
        return [self._row_to_dict(r) for r in rows]

    def get_grade_summary(self, class_names: list[str]) -> tuple[int, list[dict[str, Any]], str | None]:
        """Compute total count, grade distribution, and latest timestamp from real records."""
        with self._connect() as conn:
            total_row = conn.execute(
                "SELECT COUNT(*) AS cnt, MAX(created_at) AS latest FROM screenings;"
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0
            latest = total_row["latest"] if total_row else None

            grouped = conn.execute(
                """
                SELECT predicted_grade, COUNT(*) AS cnt, AVG(confidence) AS avg_conf
                FROM screenings
                GROUP BY predicted_grade;
                """
            ).fetchall()

        by_grade = {
            int(r["predicted_grade"]): {
                "count": int(r["cnt"]),
                "avg_confidence": float(r["avg_conf"]) if r["avg_conf"] is not None else None,
            }
            for r in grouped
        }

        summary = []
        for idx, label in enumerate(class_names):
            entry = by_grade.get(idx, {"count": 0, "avg_confidence": None})
            cnt = entry["count"]
            pct = round((cnt / total) * 100.0, 2) if total > 0 else 0.0
            summary.append(
                {
                    "grade": idx,
                    "label": label,
                    "count": cnt,
                    "percentage": pct,
                    "avg_confidence": (
                        round(entry["avg_confidence"], 4)
                        if entry["avg_confidence"] is not None
                        else None
                    ),
                }
            )

        return total, summary, latest

    def get_daily_volume(self) -> list[dict[str, Any]]:
        """Aggregate screening volume by UTC date."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt
                FROM screenings
                GROUP BY day
                ORDER BY day ASC;
                """
            ).fetchall()
        return [{"date": r["day"], "count": int(r["cnt"])} for r in rows]

    def get_aggregate_averages(self) -> tuple[float | None, float | None]:
        """Return average model confidence and inference latency across stored screenings."""
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT AVG(confidence) AS avg_conf, AVG(inference_time_ms) AS avg_ms
                FROM screenings;
                """
            ).fetchone()
        if not row:
            return None, None
        avg_conf = round(float(row["avg_conf"]), 4) if row["avg_conf"] is not None else None
        avg_ms = round(float(row["avg_ms"]), 2) if row["avg_ms"] is not None else None
        return avg_conf, avg_ms
