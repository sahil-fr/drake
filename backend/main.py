"""
FraudsWatchlist — Standalone FastAPI + Neon PostgreSQL Backend Service
Uses DATABASE_URL from the server environment and performs read-only schema inspection
without modifying or deleting existing records.
Run locally with: uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import os
import re
from contextlib import contextmanager
from typing import Iterator, Literal, Optional
from urllib.parse import urlparse

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

load_dotenv()

ReportCategory = Literal["scams", "impersonation", "appealed"]
DEFAULT_PROOF_URL = "https://t.me/FraudsWatchlist"
SAFE_IDENT_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]*$")

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
    if origin.strip()
]
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "").strip()


def quote_ident(name: str) -> str:
    if not SAFE_IDENT_RE.match(name):
        raise ValueError(f"Unsafe SQL identifier: {name}")
    return f'"{name}"'


def get_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DATABASE_URL environment variable is not configured.",
        )
    return url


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
def get_conn() -> Iterator[psycopg.Connection]:
    url = get_database_url()
    with psycopg.connect(url, row_factory=dict_row) as conn:
        yield conn


def pick_col(cols: set[str], candidates: list[str]) -> Optional[str]:
    lower_map = {c.lower(): c for c in cols}
    for cand in candidates:
        if cand in cols:
            return cand
        if cand.lower() in lower_map:
            return lower_map[cand.lower()]
    return None


def inspect_primary_table(conn: psycopg.Connection) -> tuple[Optional[str], dict[str, Optional[str]]]:
    rows = conn.execute(
        """
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        INNER JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
        WHERE c.table_schema = current_schema() AND t.table_type = 'BASE TABLE'
        ORDER BY c.table_name, c.ordinal_position
        """
    ).fetchall()

    grouped: dict[str, set[str]] = {}
    for r in rows:
        tname, cname = r["table_name"], r["column_name"]
        if SAFE_IDENT_RE.match(tname) and SAFE_IDENT_RE.match(cname):
            grouped.setdefault(tname, set()).add(cname)

    def score(name: str, cols: set[str]) -> int:
        s = 0
        ln = name.lower()
        if ln == "reports":
            s += 50
        elif "report" in ln:
            s += 30
        elif "scam" in ln:
            s += 20
        for key in (["uid", "telegram_uid", "user_id"], ["username", "telegram_username"], ["description", "details", "reason"]):
            if pick_col(cols, key):
                s += 15
        return s

    best_table: Optional[str] = None
    best_score = 0
    for name, cols in grouped.items():
        sc = score(name, cols)
        if sc > best_score:
            best_score = sc
            best_table = name

    if not best_table or best_score < 20:
        return None, {}

    cols = grouped[best_table]
    return best_table, {
        "id": pick_col(cols, ["id", "report_id"]),
        "report_no": pick_col(cols, ["report_no", "report_number", "case_id"]),
        "category": pick_col(cols, ["category", "report_type", "type"]),
        "status": pick_col(cols, ["status", "report_status", "moderation_status"]),
        "approved": pick_col(cols, ["approved", "is_approved", "verified"]),
        "appeal_status": pick_col(cols, ["appeal_status", "appeal_state"]),
        "display_name": pick_col(cols, ["display_name", "scammer_name", "name", "target_name"]),
        "username": pick_col(cols, ["username", "scammer_username", "telegram_username", "tg_username"]),
        "uid": pick_col(cols, ["uid", "telegram_uid", "tg_uid", "user_id", "scammer_uid", "telegram_id"]),
        "amount": pick_col(cols, ["amount", "scam_amount", "loss_amount", "amount_usd"]),
        "description": pick_col(cols, ["description", "details", "reason", "summary"]),
        "proof_link": pick_col(cols, ["proof_link", "proof_url", "proof", "evidence_url"]),
        "real_name": pick_col(cols, ["real_name", "original_name"]),
        "real_username": pick_col(cols, ["real_username", "original_username"]),
        "real_uid": pick_col(cols, ["real_uid", "original_uid"]),
        "imp_name": pick_col(cols, ["imp_name", "impersonator_name"]),
        "imp_username": pick_col(cols, ["imp_username", "impersonator_username"]),
        "imp_uid": pick_col(cols, ["imp_uid", "impersonator_uid"]),
        "created_at": pick_col(cols, ["created_at", "submitted_at", "timestamp"]),
    }


def map_row(row: dict, mapping: dict[str, Optional[str]]) -> dict:
    cat_raw = str(row.get(mapping["category"] or "") or "").lower()
    st_raw = str(row.get(mapping["status"] or "") or "").lower()
    ap_raw = str(row.get(mapping["appeal_status"] or "") or "").lower()
    if st_raw in ("appealed", "resolved") or ap_raw in ("appealed", "resolved", "approved") or "appeal" in cat_raw:
        category = "appealed"
    elif "imp" in cat_raw or (mapping["imp_uid"] and row.get(mapping["imp_uid"])):
        category = "impersonation"
    else:
        category = "scams"

    raw_id = row.get(mapping["id"] or "")
    raw_no = str(row.get(mapping["report_no"] or "") or "").strip()
    report_no = raw_no if raw_no.startswith("#") else (f"#{raw_no}" if raw_no else f"#{raw_id}")
    username = normalize_username(str(row.get(mapping["username"] or "") or ""))
    display_name = str(row.get(mapping["display_name"] or "") or "").strip() or username.lstrip("@") or "Unknown"

    return {
        "id": raw_id,
        "report_no": report_no,
        "category": category,
        "display_name": display_name,
        "username": username,
        "uid": str(row.get(mapping["uid"] or "") or ""),
        "amount": float(row.get(mapping["amount"] or "") or 0),
        "description": str(row.get(mapping["description"] or "") or ""),
        "proof_link": validate_http_url(str(row.get(mapping["proof_link"] or "") or "")),
        "status": str(row.get(mapping["status"] or "")) if mapping["status"] and row.get(mapping["status"]) is not None else None,
        "appeal_status": str(row.get(mapping["appeal_status"] or "")) if mapping["appeal_status"] and row.get(mapping["appeal_status"]) is not None else ("Resolved" if category == "appealed" else None),
        "real_name": row.get(mapping["real_name"]) if mapping["real_name"] else None,
        "real_username": row.get(mapping["real_username"]) if mapping["real_username"] else None,
        "real_uid": str(row.get(mapping["real_uid"])) if mapping["real_uid"] and row.get(mapping["real_uid"]) is not None else None,
        "imp_name": row.get(mapping["imp_name"]) if mapping["imp_name"] else None,
        "imp_username": row.get(mapping["imp_username"]) if mapping["imp_username"] else None,
        "imp_uid": str(row.get(mapping["imp_uid"])) if mapping["imp_uid"] and row.get(mapping["imp_uid"]) is not None else None,
        "created_at": str(row.get(mapping["created_at"] or "") or ""),
    }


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


app = FastAPI(title="FraudsWatchlist Neon PostgreSQL API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Admin-Key"],
)


@app.get("/api/health")
def health():
    with get_conn() as conn:
        table, _ = inspect_primary_table(conn)
        count = 0
        if table:
            count = conn.execute(f"SELECT COUNT(*) AS c FROM {quote_ident(table)}").fetchone()["c"]
    return {"status": "ok", "engine": "postgresql", "table": table, "reports_count": count}


@app.get("/api/reports")
def list_reports(
    category: Optional[ReportCategory] = Query(default=None),
    q: str = Query(default="", max_length=120),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=6, ge=1, le=50),
):
    with get_conn() as conn:
        table, mapping = inspect_primary_table(conn)
        if not table:
            raise HTTPException(status_code=404, detail="No reports table found in PostgreSQL schema.")

        conditions: list[str] = []
        params: list[object] = []

        if mapping["approved"]:
            conditions.append(f"{quote_ident(mapping['approved'])} = TRUE")
        elif mapping["status"]:
            conditions.append(
                f"LOWER(COALESCE({quote_ident(mapping['status'])}::text, '')) NOT IN ('pending', 'rejected', 'draft', 'denied', 'unverified')"
            )

        if category and mapping["category"]:
            if category == "impersonation":
                conditions.append(f"LOWER(COALESCE({quote_ident(mapping['category'])}::text, '')) LIKE %s")
                params.append("%imp%")
            elif category == "appealed":
                conditions.append(f"LOWER(COALESCE({quote_ident(mapping['category'])}::text, '')) LIKE %s")
                params.append("%appeal%")
            else:
                conditions.append(f"LOWER(COALESCE({quote_ident(mapping['category'])}::text, '')) LIKE %s")
                params.append("%scam%")

        query_text = q.strip()
        if query_text:
            like = f"%{query_text}%"
            bare = f"%{query_text.lstrip('@')}%"
            search_clauses = []
            for key in ("uid", "username", "display_name", "description", "report_no"):
                col = mapping.get(key)
                if col:
                    search_clauses.append(f"COALESCE({quote_ident(col)}::text, '') ILIKE %s")
                    params.append(bare if key == "uid" else like)
            if search_clauses:
                conditions.append(f"({' OR '.join(search_clauses)})")

        where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        order_col = mapping["created_at"] or mapping["id"]
        order_sql = f"ORDER BY {quote_ident(order_col)} DESC" if order_col else ""
        offset = (page - 1) * limit

        total = conn.execute(
            f"SELECT COUNT(*) AS c FROM {quote_ident(table)} {where_sql}", params
        ).fetchone()["c"]
        rows = conn.execute(
            f"SELECT * FROM {quote_ident(table)} {where_sql} {order_sql} LIMIT %s OFFSET %s",
            [*params, limit, offset],
        ).fetchall()

    total_pages = max(1, (total + limit - 1) // limit)
    return {
        "items": [map_row(dict(r), mapping) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": total_pages,
    }


@app.get("/api/stats")
def get_stats():
    with get_conn() as conn:
        table, mapping = inspect_primary_table(conn)
        if not table:
            raise HTTPException(status_code=404, detail="No reports table found in PostgreSQL schema.")

        conditions: list[str] = []
        if mapping["approved"]:
            conditions.append(f"{quote_ident(mapping['approved'])} = TRUE")
        elif mapping["status"]:
            conditions.append(
                f"LOWER(COALESCE({quote_ident(mapping['status'])}::text, '')) NOT IN ('pending', 'rejected', 'draft', 'denied', 'unverified')"
            )
        where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        rows = conn.execute(f"SELECT * FROM {quote_ident(table)} {where_sql}").fetchall()

    by_category = {"scams": 0, "impersonation": 0, "appealed": 0}
    total_amount = 0.0
    for r in rows:
        mapped = map_row(dict(r), mapping)
        by_category[mapped["category"]] += 1
        total_amount += float(mapped["amount"] or 0)

    total_reports = len(rows)
    return {
        "by_category": by_category,
        "live_total_reports": total_reports,
        "live_total_amount": round(total_amount, 2),
        "verified_reports": total_reports,
        "total_scam_reports": by_category["scams"],
        "lost_to_scams": round(total_amount, 2),
        "average_handling_time": "24 Hours",
    }
