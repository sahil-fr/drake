"""
FraudsWatchlist — Standalone FastAPI + SQLite Backend Service
Run locally with: uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator, Literal, Optional
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

ReportCategory = Literal["scams", "impersonation", "appealed"]
DEFAULT_PROOF_URL = "https://t.me/FraudsWatchlist"

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("SQLITE_DB_PATH", str(BASE_DIR / "fraudswatchlist.db"))).resolve()
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
    if origin.strip()
]
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "").strip()


def normalize_username(raw: Optional[str]) -> str:
    if not raw:
        return ""
    cleaned = "".join(raw.strip().split())
    if not cleaned or cleaned.upper() == "N/A":
        return ""
    handle = cleaned.lstrip("@")[:64]
    return f"@{handle}" if handle else ""


def validate_http_url(raw: Optional[str], fallback: str = DEFAULT_PROOF_URL) -> str:
    if not raw or not raw.strip():
        return fallback
    parsed = urlparse(raw.strip())
    if parsed.scheme in ("http", "https") and parsed.netloc:
        return raw.strip()
    return fallback


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_no TEXT NOT NULL,
                category TEXT NOT NULL CHECK(category IN ('scams', 'impersonation', 'appealed')),
                display_name TEXT NOT NULL,
                username TEXT NOT NULL DEFAULT '',
                uid TEXT NOT NULL,
                amount REAL NOT NULL DEFAULT 0,
                description TEXT NOT NULL,
                proof_link TEXT NOT NULL DEFAULT 'https://t.me/FraudsWatchlist',
                real_name TEXT,
                real_username TEXT,
                real_uid TEXT,
                imp_name TEXT,
                imp_username TEXT,
                imp_uid TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_reports_uid ON reports(uid)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_reports_username ON reports(username)")

        count = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
        if count == 0:
            seed_reports = [
                (
                    "#34195",
                    "scams",
                    "x f v o z",
                    "@xfvoz",
                    "8818089459",
                    0,
                    "SCAMMER: ex-@mus1cfy (reported before) changed name & pfp. Offered same item via 2 accounts; 1st went offline as 2nd texted. Vouches show old name, likely bought. Chat wiped. Do not deal.",
                    "https://t.me/FraudsWatchlist",
                    None,
                    None,
                    None,
                    None,
                    None,
                    None,
                ),
                (
                    "#34194",
                    "scams",
                    "Zefew | IG Unbans",
                    "@opposing",
                    "6254198258",
                    0,
                    "Tried using a fake @will middleman in a private group chat to intercept an account transfer.",
                    "https://t.me/FraudsWatchlist",
                    None,
                    None,
                    None,
                    None,
                    None,
                    None,
                ),
                (
                    "#34193",
                    "scams",
                    "$",
                    "@scawwycomboss",
                    "8747938526",
                    280,
                    "Sent payment for an account he had listed; blocked buyer immediately after funds cleared.",
                    "https://t.me/FraudsWatchlist",
                    None,
                    None,
                    None,
                    None,
                    None,
                    None,
                ),
                (
                    "#34187",
                    "impersonation",
                    "Laugh MM",
                    "",
                    "7180377183",
                    0,
                    "Cloned display name and avatar of verified middleman Laugh MM (@laugh) with blank username.",
                    "https://t.me/FraudsWatchlist",
                    "Laugh MM",
                    "@laugh",
                    "6414906297",
                    "Laugh MM",
                    "N/A",
                    "7180377183",
                ),
                (
                    "#34182",
                    "appealed",
                    "Nodosum",
                    "@officialised",
                    "6899833005",
                    0,
                    "Dispute over middleman recommendation was reviewed and resolved by both parties.",
                    "https://t.me/FraudsWatchlist",
                    None,
                    None,
                    None,
                    None,
                    None,
                    None,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO reports (
                    report_no, category, display_name, username, uid, amount, description, proof_link,
                    real_name, real_username, real_uid, imp_name, imp_username, imp_uid
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_reports,
            )


class ReportCreate(BaseModel):
    report_no: Optional[str] = Field(default=None, max_length=24)
    category: ReportCategory = "scams"
    display_name: str = Field(..., min_length=1, max_length=120)
    username: str = Field(default="", max_length=64)
    uid: str = Field(..., min_length=1, max_length=40)
    amount: float = Field(default=0, ge=0)
    description: str = Field(..., min_length=3, max_length=2000)
    proof_link: str = Field(default=DEFAULT_PROOF_URL, max_length=512)
    real_name: Optional[str] = Field(default=None, max_length=120)
    real_username: Optional[str] = Field(default=None, max_length=64)
    real_uid: Optional[str] = Field(default=None, max_length=40)
    imp_name: Optional[str] = Field(default=None, max_length=120)
    imp_username: Optional[str] = Field(default=None, max_length=64)
    imp_uid: Optional[str] = Field(default=None, max_length=40)

    @field_validator("username")
    @classmethod
    def _norm_user(cls, v: str) -> str:
        return normalize_username(v)

    @field_validator("proof_link")
    @classmethod
    def _val_proof(cls, v: str) -> str:
        return validate_http_url(v, DEFAULT_PROOF_URL)


class StatusUpdate(BaseModel):
    category: ReportCategory


def verify_admin(
    authorization: Optional[str] = Header(default=None),
    x_admin_key: Optional[str] = Header(default=None),
) -> None:
    if not ADMIN_API_KEY:
        return
    bearer = authorization[7:].strip() if authorization and authorization.startswith("Bearer ") else ""
    if bearer == ADMIN_API_KEY or (x_admin_key and x_admin_key.strip() == ADMIN_API_KEY):
        return
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or missing admin API key.")


app = FastAPI(title="FraudsWatchlist API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Admin-Key"],
)

init_db()


@app.get("/api/health")
def health():
    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
    return {"status": "ok", "engine": "sqlite", "reports_count": count}


@app.get("/api/reports")
def list_reports(
    category: Optional[ReportCategory] = Query(default=None),
    q: str = Query(default="", max_length=120),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=50),
):
    conditions: list[str] = []
    params: list[object] = []

    if category:
        conditions.append("category = ?")
        params.append(category)

    query_text = q.strip()
    if query_text:
        like = f"%{query_text}%"
        bare_like = f"%{query_text.lstrip('@')}%"
        conditions.append(
            "(uid LIKE ? OR username LIKE ? OR display_name LIKE ? OR description LIKE ? "
            "OR report_no LIKE ? OR real_username LIKE ? OR real_uid LIKE ? OR imp_username LIKE ? OR imp_uid LIKE ?)"
        )
        params.extend([bare_like, like, like, like, like, like, bare_like, like, bare_like])

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    offset = (page - 1) * limit

    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) FROM reports {where_sql}", params).fetchone()[0]
        rows = conn.execute(
            f"SELECT * FROM reports {where_sql} ORDER BY id DESC LIMIT ? OFFSET ?",
            [*params, limit, offset],
        ).fetchall()

    total_pages = max(1, (total + limit - 1) // limit)
    return {
        "items": [dict(r) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": total_pages,
    }


@app.post("/api/reports", status_code=status.HTTP_201_CREATED)
def create_report(payload: ReportCreate):
    with get_db() as conn:
        max_id = conn.execute("SELECT COALESCE(MAX(id), 0) FROM reports").fetchone()[0]
        report_no = payload.report_no or f"#{34190 + max_id + 1}"

        real_name = payload.real_name if payload.category == "impersonation" else None
        real_username = (
            normalize_username(payload.real_username) or "N/A"
            if payload.category == "impersonation"
            else None
        )
        real_uid = payload.real_uid if payload.category == "impersonation" else None
        imp_name = (payload.imp_name or payload.display_name) if payload.category == "impersonation" else None
        imp_username = (
            (normalize_username(payload.imp_username) or payload.username or "N/A")
            if payload.category == "impersonation"
            else None
        )
        imp_uid = (payload.imp_uid or payload.uid) if payload.category == "impersonation" else None

        cur = conn.execute(
            """
            INSERT INTO reports (
                report_no, category, display_name, username, uid, amount, description, proof_link,
                real_name, real_username, real_uid, imp_name, imp_username, imp_uid
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_no,
                payload.category,
                payload.display_name.strip(),
                payload.username,
                payload.uid.strip(),
                round(payload.amount, 2),
                payload.description.strip(),
                payload.proof_link,
                real_name,
                real_username,
                real_uid,
                imp_name,
                imp_username,
                imp_uid,
            ),
        )
        created = conn.execute("SELECT * FROM reports WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(created)


@app.patch("/api/reports/{report_id}/status", dependencies=[Depends(verify_admin)])
def update_report_status(report_id: int, payload: StatusUpdate):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Report not found.")
        conn.execute("UPDATE reports SET category = ? WHERE id = ?", (payload.category, report_id))
        updated = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    return dict(updated)


@app.delete("/api/reports/{report_id}", dependencies=[Depends(verify_admin)])
def delete_report(report_id: int):
    with get_db() as conn:
        cur = conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Report not found.")
    return {"deleted": True, "id": report_id}


@app.get("/api/stats")
def get_stats():
    by_category = {"scams": 0, "impersonation": 0, "appealed": 0}
    live_total_reports = 0
    live_total_amount = 0.0

    with get_db() as conn:
        rows = conn.execute(
            "SELECT category, COUNT(*) as cnt, COALESCE(SUM(amount), 0) as amt FROM reports GROUP BY category"
        ).fetchall()

    for row in rows:
        cat = row["category"]
        if cat in by_category:
            by_category[cat] = int(row["cnt"])
        live_total_reports += int(row["cnt"])
        live_total_amount += float(row["amt"] or 0)

    return {
        "by_category": by_category,
        "live_total_reports": live_total_reports,
        "live_total_amount": round(live_total_amount, 2),
        "verified_reports": 5376 + live_total_reports,
        "total_scam_reports": 19124 + live_total_reports,
        "lost_to_scams": round(2873038 + live_total_amount),
        "average_handling_time": "24 Hours",
    }
