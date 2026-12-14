"""
FraudsWatchlist — Telegram Bot Command Sync Worker (@fraudswatchlistbot)
Parses admin commands and persists verified reports directly to the backend REST API.

Supported commands:
  /addreport @username | uid | amount | proof_link | description [| category=scams|impersonation|appealed | name=Display Name]
  /appeal <report_id>
  /stats

Environment variables:
  BOT_TOKEN          - Telegram bot token from @BotFather
  API_BASE_URL       - Backend base URL (default: http://localhost:8000)
  ADMIN_TELEGRAM_IDS - Comma-separated numeric Telegram user IDs allowed to run admin commands
  ADMIN_API_KEY      - Optional shared secret matching backend ADMIN_API_KEY
"""

from __future__ import annotations

import logging
import os
from urllib.parse import urlparse

import httpx
from dotenv import load_dotenv
from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes

load_dotenv()

logging.basicConfig(
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger("fraudswatchlist.bot")

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:8000").rstrip("/")
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "").strip()
ADMIN_IDS = {
    int(uid.strip())
    for uid in os.getenv("ADMIN_TELEGRAM_IDS", "").split(",")
    if uid.strip().isdigit()
}
VALID_CATEGORIES = {"scams", "impersonation", "appealed"}


def is_authorized(user_id: int | None) -> bool:
    if not ADMIN_IDS:
        return True
    return user_id is not None and user_id in ADMIN_IDS


def auth_headers() -> dict[str, str]:
    if not ADMIN_API_KEY:
        return {}
    return {"X-Admin-Key": ADMIN_API_KEY}


def parse_addreport_payload(text: str) -> dict:
    body = text.split(None, 1)[1] if len(text.split(None, 1)) > 1 else ""
    parts = [p.strip() for p in body.split("|") if p.strip()]
    if len(parts) < 5:
        raise ValueError(
            "Usage:\n/addreport @username | uid | amount | proof_link | description\n"
            "Optional trailing fields: | category=scams|impersonation|appealed | name=Display Name"
        )

    raw_user, raw_uid, raw_amount, raw_proof, raw_desc, *extras = parts

    username = "" if raw_user.upper() == "N/A" else f"@{raw_user.lstrip('@')}"
    display_name = raw_user.lstrip("@") or "Unknown"
    category = "scams"
    extra_fields: dict[str, str] = {}

    for item in extras:
        if "=" not in item:
            continue
        k, v = item.split("=", 1)
        k = k.strip().lower()
        v = v.strip()
        if k == "category" and v in VALID_CATEGORIES:
            category = v
        elif k == "name" and v:
            display_name = v
        elif k in {"real_name", "real_username", "real_uid", "imp_name", "imp_username", "imp_uid"} and v:
            extra_fields[k] = v

    try:
        amount = max(0.0, float(raw_amount.replace("$", "").replace(",", "")))
    except ValueError as exc:
        raise ValueError("Amount must be a valid number (e.g. 280).") from exc

    parsed_url = urlparse(raw_proof)
    if parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
        raise ValueError("proof_link must be a valid http(s) URL (e.g. https://t.me/FraudsWatchlist/123).")

    return {
        "category": category,
        "display_name": display_name,
        "username": username,
        "uid": raw_uid,
        "amount": round(amount, 2),
        "proof_link": raw_proof,
        "description": raw_desc,
        **extra_fields,
    }


async def addreport_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not update.effective_user:
        return
    if not is_authorized(update.effective_user.id):
        await update.message.reply_text("Access denied. Admin privileges required.")
        return

    try:
        payload = parse_addreport_payload(update.message.text or "")
    except ValueError as err:
        await update.message.reply_text(str(err))
        return

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            f"{API_BASE_URL}/api/reports",
            json=payload,
            headers=auth_headers(),
        )

    if resp.status_code == 201:
        data = resp.json()
        await update.message.reply_text(
            f"Report {data['report_no']} published to FraudsWatchlist.\n"
            f"Category: {data['category']}\n"
            f"User: {data['display_name']} {data['username']}\n"
            f"UID: {data['uid']} | Amount: ${data['amount']:g}"
        )
    else:
        await update.message.reply_text(f"Failed to save report (HTTP {resp.status_code}): {resp.text}")


async def appeal_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not update.effective_user:
        return
    if not is_authorized(update.effective_user.id):
        await update.message.reply_text("Access denied. Admin privileges required.")
        return

    if not context.args or not context.args[0].isdigit():
        await update.message.reply_text("Usage: /appeal <report_id>")
        return

    report_id = int(context.args[0])
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.patch(
            f"{API_BASE_URL}/api/reports/{report_id}/status",
            json={"category": "appealed"},
            headers=auth_headers(),
        )

    if resp.status_code == 200:
        data = resp.json()
        await update.message.reply_text(f"Report {data['report_no']} marked as Appealed / Resolved.")
    else:
        await update.message.reply_text(f"Could not update report (HTTP {resp.status_code}): {resp.text}")


async def stats_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message:
        return
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"{API_BASE_URL}/api/stats")

    if resp.status_code == 200:
        s = resp.json()
        await update.message.reply_text(
            f"FraudsWatchlist Live Stats\n"
            f"Verified Reports: {s['verified_reports']:,}+\n"
            f"Lost to Scams: ${s['lost_to_scams']:,}\n"
            f"Active Scams: {s['by_category']['scams']} | "
            f"Impersonations: {s['by_category']['impersonation']} | "
            f"Appealed: {s['by_category']['appealed']}"
        )
    else:
        await update.message.reply_text("Unable to fetch live statistics.")


def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("Set BOT_TOKEN in your environment before running backend/bot_sync.py.")

    application = Application.builder().token(BOT_TOKEN).build()
    application.add_handler(CommandHandler("addreport", addreport_handler))
    application.add_handler(CommandHandler("appeal", appeal_handler))
    application.add_handler(CommandHandler("stats", stats_handler))

    logger.info("FraudsWatchlist bot sync listening -> %s", API_BASE_URL)
    application.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
