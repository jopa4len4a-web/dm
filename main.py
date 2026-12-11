import asyncio, json, os, secrets, time
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from aiogram import Bot, Dispatcher
from aiogram.types import Message, WebAppInfo, InlineKeyboardMarkup, InlineKeyboardButton
from aiogram.filters import CommandStart
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

import payments
from core import (APP_NAME, BOT_TOKEN, WEBAPP_URL, ALLOW_DEMO, db, ensure_user, get_setting, set_setting,
                  credit, auth, is_admin, require_admin)

BOT = Bot(BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML)) if BOT_TOKEN else None
DP = Dispatcher()


@asynccontextmanager
async def lifespan(_):
    tasks = [asyncio.create_task(payments.poller())]
    if BOT:
        tasks.append(asyncio.create_task(DP.start_polling(BOT)))
    yield
    for t in tasks:
        t.cancel()
    if BOT:
        await BOT.session.close()


app = FastAPI(title=APP_NAME, lifespan=lifespan)
app.include_router(payments.router)


def user_row(uid):
    with db() as c:
        r = c.execute("SELECT * FROM users WHERE tg_id=?", (uid,)).fetchone()
        if not r:
            raise HTTPException(404, "User not found")
        return dict(r)


class LobbyCreate(BaseModel):
    title: str = "Новый стол"
    rules: str = "throw_in"
    deck: int = 36
    max_players: int = 2
    private: bool = False


class AmountRequest(BaseModel):
    amount: int
    note: str = ""


class SettingUpdate(BaseModel):
    key: str
    value: str


class CreditRequest(BaseModel):
    tg_id: int
    amount: int
    bucket: str = "bonus"
    reason: str = "admin_adjustment"


# ───────────── публичные страницы ─────────────
@app.get("/")
def index():
    return FileResponse("index.html")


@app.get("/api/config")
def config():
    return {"name": APP_NAME, "webapp_url": WEBAPP_URL, "demo_mode": ALLOW_DEMO}


@app.get("/api/me")
def me(uid: int = Depends(auth)):
    u = user_row(uid)
    with db() as c:
        refs = c.execute("SELECT COUNT(*) n FROM referrals WHERE inviter=?", (uid,)).fetchone()["n"]
    return {"id": uid, "username": u["username"], "first_name": u["first_name"], "lang": u["lang"],
            "balance": u["balance"], "bonus_balance": u["bonus_balance"], "referrals": refs,
            "is_admin": is_admin(uid),
            "referral_link": f"https://t.me/{os.getenv('BOT_USERNAME', 'DurakMasterGame')}?start={uid}"}


@app.post("/api/profile/lang")
def set_lang(data: dict, uid: int = Depends(auth)):
    lang = data.get("lang", "ru")
    if lang not in ("ru", "en"):
        raise HTTPException(400, "Unsupported language")
    with db() as c:
        c.execute("UPDATE users SET lang=? WHERE tg_id=?", (lang, uid))
    return {"ok": True}


# ───────────── лобби ─────────────
@app.get("/api/lobbies")
def lobbies(uid: int = Depends(auth)):
    with db() as c:
        rows = c.execute("""SELECT l.*,COUNT(s.tg_id) players FROM lobbies l
          LEFT JOIN seats s ON s.lobby_id=l.id WHERE l.status='waiting' AND l.private=0
          GROUP BY l.id ORDER BY l.created_at DESC""").fetchall()
    return [dict(r) for r in rows]


@app.post("/api/lobbies")
def create_lobby(data: LobbyCreate, uid: int = Depends(auth)):
    if data.deck not in (36, 52):
        raise HTTPException(400, "Deck must be 36 or 52")
    if data.rules not in ("throw_in", "transfer"):
        raise HTTPException(400, "Invalid rules")
    if data.max_players not in (2, 3, 4, 5, 6):
        raise HTTPException(400, "Invalid player count")
    lid = secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)",
                  (lid, uid, data.title[:40], data.rules, data.deck, data.max_players, int(data.private), "waiting", int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)", (lid, uid, 0))
    return {"ok": True, "id": lid}


@app.post("/api/lobbies/{lid}/join")
def join_lobby(lid: str, uid: int = Depends(auth)):
    with db() as c:
        l = c.execute("SELECT * FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not l or l["status"] != "waiting":
            raise HTTPException(404, "Lobby unavailable")
        n = c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?", (lid,)).fetchone()["n"]
        if n >= l["max_players"]:
            raise HTTPException(409, "Table is full")
        c.execute("INSERT OR IGNORE INTO seats VALUES(?,?,?)", (lid, uid, n))
        n = c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?", (lid,)).fetchone()["n"]
        if n >= 2:
            c.execute("UPDATE lobbies SET status='playing' WHERE id=?", (lid,))
            state = {"phase": "dealing", "message": "Игроки собраны. Игровой движок подключается на следующем этапе.", "players": n}
            c.execute("INSERT OR REPLACE INTO games VALUES(?,?,?,?)", (secrets.token_urlsafe(8), lid, json.dumps(state), int(time.time())))
    return {"ok": True, "players": n}


@app.get("/api/lobbies/{lid}")
def lobby_detail(lid: str, uid: int = Depends(auth)):
    with db() as c:
        l = c.execute("SELECT * FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not l:
            raise HTTPException(404, "Not found")
        seats = c.execute("SELECT s.seat,u.tg_id,u.username,u.first_name FROM seats s JOIN users u ON u.tg_id=s.tg_id WHERE s.lobby_id=? ORDER BY s.seat", (lid,)).fetchall()
    return {"lobby": dict(l), "players": [dict(x) for x in seats]}


@app.post("/api/queue/join")
def queue_join(uid: int = Depends(auth)):
    with db() as c:
        row = c.execute("""SELECT l.id FROM lobbies l LEFT JOIN seats s ON s.lobby_id=l.id
          WHERE l.status='waiting' AND l.private=0 AND l.max_players=2
          GROUP BY l.id HAVING COUNT(s.tg_id)=1 ORDER BY l.created_at LIMIT 1""").fetchone()
    if row:
        return join_lobby(row["id"], uid)
    lid = secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)", (lid, uid, "Быстрая игра", "throw_in", 36, 2, 0, "waiting", int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)", (lid, uid, 0))
    return {"ok": True, "waiting": True, "id": lid}


# ───────────── заявки на бонусы ─────────────
@app.post("/api/requests/{kind}")
def create_request(kind: str, data: AmountRequest, uid: int = Depends(auth)):
    if kind not in ("bonus_credit", "bonus_debit"):
        raise HTTPException(400, "Unsupported request")
    if not 1 <= data.amount <= 1000000:
        raise HTTPException(400, "Invalid amount")
    rid = secrets.token_urlsafe(8)
    with db() as c:
        c.execute("INSERT INTO requests VALUES(?,?,?,?,?,'pending',?,NULL)",
                  (rid, uid, kind, data.amount, data.note[:300], int(time.time())))
    return {"ok": True, "request_id": rid, "status": "pending"}


@app.get("/api/requests")
def my_requests(uid: int = Depends(auth)):
    with db() as c:
        rows = c.execute("SELECT id,kind,amount,note,status,created_at FROM requests WHERE tg_id=? ORDER BY created_at DESC LIMIT 50", (uid,)).fetchall()
    return [dict(r) for r in rows]


# ───────────── админка ─────────────
SETTING_KEYS = ("maintenance", "referral_bonus", "daily_bonus", "welcome_text")


@app.get("/api/admin/overview")
def admin_overview(uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        users = c.execute("SELECT COUNT(*) n FROM users").fetchone()["n"]
        lobbies_n = c.execute("SELECT COUNT(*) n FROM lobbies WHERE status='waiting'").fetchone()["n"]
        pending = c.execute("SELECT COUNT(*) n FROM requests WHERE status='pending'").fetchone()["n"]
        req = c.execute("SELECT * FROM requests WHERE status='pending' ORDER BY created_at DESC LIMIT 100").fetchall()
    return {"users": users, "waiting_lobbies": lobbies_n, "pending_requests": pending, "requests": [dict(x) for x in req]}


@app.get("/api/admin/settings")
def admin_get_settings(uid: int = Depends(auth)):
    require_admin(uid)
    return {k: get_setting(k) for k in SETTING_KEYS}


@app.post("/api/admin/settings")
def admin_setting(data: SettingUpdate, uid: int = Depends(auth)):
    require_admin(uid)
    if data.key not in SETTING_KEYS:
        raise HTTPException(400, "Setting not allowed")
    set_setting(data.key, data.value[:500])
    return {"ok": True}


@app.post("/api/admin/credit")
def admin_credit(data: CreditRequest, uid: int = Depends(auth)):
    require_admin(uid)
    if data.bucket not in ("balance", "bonus") or abs(data.amount) > 1000000:
        raise HTTPException(400, "Invalid adjustment")
    with db() as c:
        credit(c, data.tg_id, data.amount, data.bucket, data.reason, uid)
    return {"ok": True}


@app.post("/api/admin/requests/{rid}/resolve")
def resolve_request(rid: str, data: dict, uid: int = Depends(auth)):
    require_admin(uid)
    status = data.get("status")
    if status not in ("approved", "rejected"):
        raise HTTPException(400, "Invalid status")
    with db() as c:
        r = c.execute("SELECT * FROM requests WHERE id=? AND status='pending'", (rid,)).fetchone()
        if not r:
            raise HTTPException(404, "Request not found")
        if status == "approved":
            delta = r["amount"] if r["kind"] == "bonus_credit" else -r["amount"]
            credit(c, r["tg_id"], delta, "bonus", r["kind"], uid)
        c.execute("UPDATE requests SET status=?,handled_by=? WHERE id=?", (status, uid, rid))
    return {"ok": True}


@app.get("/api/admin/users")
def admin_users(q: str = "", uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        rows = c.execute("SELECT tg_id,username,first_name,balance,bonus_balance,created_at FROM users WHERE CAST(tg_id AS TEXT) LIKE ? OR username LIKE ? ORDER BY created_at DESC LIMIT 100", (f"%{q}%", f"%{q}%")).fetchall()
    return [dict(r) for r in rows]


@app.websocket("/ws/lobby/{lid}")
async def lobby_ws(ws: WebSocket, lid: str):
    await ws.accept()
    try:
        while True:
            await ws.send_json({"type": "heartbeat", "lobby_id": lid, "server_time": int(time.time())})
            await asyncio.sleep(15)
    except WebSocketDisconnect:
        pass


@DP.message(CommandStart())
async def start(message: Message):
    payload = (message.text or "").split(maxsplit=1)
    ref = int(payload[1]) if len(payload) > 1 and payload[1].isdigit() else None
    u = message.from_user
    ensure_user(u.id, u.username or "", u.first_name or "", u.language_code or "ru", ref)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="Открыть игру", web_app=WebAppInfo(url=WEBAPP_URL))]])
    await message.answer("Добро пожаловать в <b>DurakMaster</b>.", reply_markup=kb)


# Раздаём ТОЛЬКО папку static (раньше отдавалась вся директория, включая БД и исходники).
app.mount("/static", StaticFiles(directory="static"), name="static")
