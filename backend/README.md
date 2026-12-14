# FraudsWatchlist Backend & Telegram Bot Sync

The Mini App ships with a live full-stack Express + SQLite backend (`server.ts`) running out of the box, plus this standalone Python FastAPI + SQLite + Telegram Bot implementation.

## Quick Start (Python FastAPI + Bot)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

# 1. Start the FastAPI + SQLite REST server on port 8000
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# 2. In a second terminal, start the Telegram bot sync worker
export BOT_TOKEN="your-telegram-bot-token"
export ADMIN_TELEGRAM_IDS="123456789"
export API_BASE_URL="http://localhost:8000"
python backend/bot_sync.py
```

## Admin Bot Commands

```text
/addreport @scammer | 8747938526 | 280 | https://t.me/FraudsWatchlist/142 | Took payment and blocked buyer
/addreport @fake_mm | 7180377183 | 0 | https://t.me/FraudsWatchlist/143 | Impersonating @laugh | category=impersonation | name=Laugh MM | real_name=Laugh MM | real_username=@laugh | real_uid=6414906297
/appeal 12
/stats
```
