import os, json, hmac, hashlib, secrets, sqlite3, time
from urllib.parse import parse_qsl
from typing import Optional
from fastapi import FastAPI, HTTPException, Header, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from aiogram import Bot, Dispatcher
from aiogram.types import Message, WebAppInfo, InlineKeyboardMarkup, InlineKeyboardButton
from aiogram.filters import CommandStart
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

APP_NAME = "DurakMaster"
DB = os.getenv("DATABASE_PATH", "durakmaster.db")
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://hhhzcgex.bothost.tech")
ADMIN_IDS = {int(x) for x in os.getenv("ADMIN_IDS", "").split(",") if x.strip().isdigit()}
BOT = Bot(BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML)) if BOT_TOKEN else None
DP = Dispatcher()
app = FastAPI(title=APP_NAME)

def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          tg_id INTEGER PRIMARY KEY, username TEXT, first_name TEXT, lang TEXT DEFAULT 'ru',
          balance INTEGER DEFAULT 1000, bonus_balance INTEGER DEFAULT 0,
          referrer INTEGER, created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS lobbies(
          id TEXT PRIMARY KEY, owner INTEGER, title TEXT, rules TEXT, deck INTEGER,
          max_players INTEGER, private INTEGER DEFAULT 0, status TEXT DEFAULT 'waiting',
          created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS seats(
          lobby_id TEXT, tg_id INTEGER, seat INTEGER, PRIMARY KEY(lobby_id,tg_id)
        );
        CREATE TABLE IF NOT EXISTS games(
          id TEXT PRIMARY KEY, lobby_id TEXT, state TEXT, updated_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS requests(
          id TEXT PRIMARY KEY, tg_id INTEGER, kind TEXT, amount INTEGER, note TEXT,
          status TEXT DEFAULT 'pending', created_at INTEGER, handled_by INTEGER
        );
        CREATE TABLE IF NOT EXISTS ledger(
          id INTEGER PRIMARY KEY AUTOINCREMENT, tg_id INTEGER, amount INTEGER,
          bucket TEXT, reason TEXT, actor INTEGER, created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE IF NOT EXISTS referrals(
          id INTEGER PRIMARY KEY AUTOINCREMENT, inviter INTEGER, invited INTEGER UNIQUE,
          created_at INTEGER
        );
        """)
        defaults = {
          "maintenance":"0", "referral_bonus":"100", "daily_bonus":"25",
          "max_players_default":"2", "welcome_text":"Добро пожаловать в DurakMaster"
        }
        for k,v in defaults.items():
            c.execute("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)",(k,v))

init_db()

def get_setting(key, default=""):
    with db() as c:
        row=c.execute("SELECT value FROM settings WHERE key=?",(key,)).fetchone()
        return row["value"] if row else default

def verify_init_data(init_data: str):
    if not BOT_TOKEN:
        return None
    data = dict(parse_qsl(init_data, keep_blank_values=True))
    received = data.pop("hash", None)
    if not received: return None
    check = "\\n".join(f"{k}={v}" for k,v in sorted(data.items()))
    secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    calculated = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(calculated, received): return None
    if int(time.time()) - int(data.get("auth_date","0")) > 86400: return None
    try: return json.loads(data["user"])
    except Exception: return None

def ensure_user(tg_id, username="", first_name="", lang="ru", referrer=None):
    with db() as c:
        c.execute("""INSERT OR IGNORE INTO users(tg_id,username,first_name,lang,referrer,created_at)
                     VALUES(?,?,?,?,?,?)""",(tg_id,username,first_name,lang,referrer,int(time.time())))
        c.execute("UPDATE users SET username=?,first_name=? WHERE tg_id=?",(username,first_name,tg_id))
        if referrer and referrer != tg_id:
            exists=c.execute("SELECT 1 FROM referrals WHERE invited=?",(tg_id,)).fetchone()
            inviter=c.execute("SELECT 1 FROM users WHERE tg_id=?",(referrer,)).fetchone()
            if not exists and inviter:
                c.execute("INSERT INTO referrals(inviter,invited,created_at) VALUES(?,?,?)",(referrer,tg_id,int(time.time())))
                bonus=int(get_setting("referral_bonus","100"))
                c.execute("UPDATE users SET bonus_balance=bonus_balance+? WHERE tg_id=?",(bonus,referrer))
                c.execute("INSERT INTO ledger(tg_id,amount,bucket,reason,actor,created_at) VALUES(?,?,?,?,?,?)",
                          (referrer,bonus,"bonus","referral",0,int(time.time())))

def current_user(x_telegram_init_data: Optional[str], x_demo_user: Optional[str]):
    if x_telegram_init_data:
        u=verify_init_data(x_telegram_init_data)
        if u: 
            ensure_user(int(u["id"]),u.get("username",""),u.get("first_name",""),u.get("language_code","ru"))
            return int(u["id"])
    # Local preview only. Disable demo identity in production.
    if os.getenv("ALLOW_DEMO_AUTH","1") == "1" and x_demo_user and x_demo_user.isdigit():
        uid=int(x_demo_user); ensure_user(uid,"demo_user","Demo","ru"); return uid
    raise HTTPException(401,"Telegram authorization required")

def user_row(uid):
    with db() as c:
        r=c.execute("SELECT * FROM users WHERE tg_id=?",(uid,)).fetchone()
        if not r: raise HTTPException(404,"User not found")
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

def auth(x_telegram_init_data: Optional[str] = Header(None), x_demo_user: Optional[str] = Header(None)):
    return current_user(x_telegram_init_data,x_demo_user)

@app.get("/")
def index(): return FileResponse("index.html")

@app.get("/api/config")
def config():
    return {"name":APP_NAME,"webapp_url":WEBAPP_URL,"demo_mode":os.getenv("ALLOW_DEMO_AUTH","1")=="1"}

@app.get("/api/me")
def me(uid: int = __import__("fastapi").Depends(auth)):
    u=user_row(uid)
    with db() as c:
        refs=c.execute("SELECT COUNT(*) n FROM referrals WHERE inviter=?",(uid,)).fetchone()["n"]
    return {"id":uid,"username":u["username"],"first_name":u["first_name"],"lang":u["lang"],
            "balance":u["balance"],"bonus_balance":u["bonus_balance"],"referrals":refs,
            "referral_link":f"https://t.me/{os.getenv('BOT_USERNAME','DurakMasterGame')}?start={uid}"}

@app.post("/api/profile/lang")
def set_lang(data: dict, uid: int = __import__("fastapi").Depends(auth)):
    lang=data.get("lang","ru")
    if lang not in ("ru","en"): raise HTTPException(400,"Unsupported language")
    with db() as c: c.execute("UPDATE users SET lang=? WHERE tg_id=?",(lang,uid))
    return {"ok":True}

@app.get("/api/lobbies")
def lobbies(uid: int = __import__("fastapi").Depends(auth)):
    with db() as c:
        rows=c.execute("""SELECT l.*,COUNT(s.tg_id) players FROM lobbies l
          LEFT JOIN seats s ON s.lobby_id=l.id WHERE l.status='waiting' AND l.private=0
          GROUP BY l.id ORDER BY l.created_at DESC""").fetchall()
    return [dict(r) for r in rows]

@app.post("/api/lobbies")
def create_lobby(data: LobbyCreate, uid: int = __import__("fastapi").Depends(auth)):
    if data.deck not in (36,52): raise HTTPException(400,"Deck must be 36 or 52")
    if data.rules not in ("throw_in","transfer"): raise HTTPException(400,"Invalid rules")
    if data.max_players not in (2,3,4,5,6): raise HTTPException(400,"Invalid player count")
    lid=secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)",
          (lid,uid,data.title[:40],data.rules,data.deck,data.max_players,int(data.private),"waiting",int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)",(lid,uid,0))
    return {"ok":True,"id":lid}

@app.post("/api/lobbies/{lid}/join")
def join_lobby(lid: str, uid: int = __import__("fastapi").Depends(auth)):
    with db() as c:
        l=c.execute("SELECT * FROM lobbies WHERE id=?",(lid,)).fetchone()
        if not l or l["status"]!="waiting": raise HTTPException(404,"Lobby unavailable")
        n=c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?",(lid,)).fetchone()["n"]
        if n>=l["max_players"]: raise HTTPException(409,"Table is full")
        c.execute("INSERT OR IGNORE INTO seats VALUES(?,?,?)",(lid,uid,n))
        n=c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?",(lid,)).fetchone()["n"]
        if n>=2:
            c.execute("UPDATE lobbies SET status='playing' WHERE id=?",(lid,))
            state={"phase":"dealing","message":"Игроки собраны. Игровой движок подключается на следующем этапе.","players":n}
            c.execute("INSERT OR REPLACE INTO games VALUES(?,?,?,?)",(secrets.token_urlsafe(8),lid,json.dumps(state),int(time.time())))
    return {"ok":True,"players":n}

@app.get("/api/lobbies/{lid}")
def lobby_detail(lid: str, uid: int = __import__("fastapi").Depends(auth)):
    with db() as c:
        l=c.execute("SELECT * FROM lobbies WHERE id=?",(lid,)).fetchone()
        if not l: raise HTTPException(404,"Not found")
        seats=c.execute("SELECT s.seat,u.tg_id,u.username,u.first_name FROM seats s JOIN users u ON u.tg_id=s.tg_id WHERE s.lobby_id=? ORDER BY s.seat",(lid,)).fetchall()
    return {"lobby":dict(l),"players":[dict(x) for x in seats]}

@app.post("/api/queue/join")
def queue_join(uid: int = __import__("fastapi").Depends(auth)):
    with db() as c:
        row=c.execute("""SELECT l.id FROM lobbies l LEFT JOIN seats s ON s.lobby_id=l.id
          WHERE l.status='waiting' AND l.private=0 AND l.max_players=2
          GROUP BY l.id HAVING COUNT(s.tg_id)=1 ORDER BY l.created_at LIMIT 1""").fetchone()
    if row: return join_lobby(row["id"],uid)
    lid=secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)",(lid,uid,"Быстрая игра","throw_in",36,2,0,"waiting",int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)",(lid,uid,0))
    return {"ok":True,"waiting":True,"id":lid}

@app.post("/api/requests/{kind}")
def create_request(kind: str, data: AmountRequest, uid: int = __import__("fastapi").Depends(auth)):
    if kind not in ("bonus_credit","bonus_debit"): raise HTTPException(400,"Unsupported request")
    if not 1 <= data.amount <= 1000000: raise HTTPException(400,"Invalid amount")
    rid=secrets.token_urlsafe(8)
    with db() as c:
        c.execute("INSERT INTO requests VALUES(?,?,?,?,?,'pending',?,NULL)",
          (rid,uid,kind,data.amount,data.note[:300],int(time.time())))
    return {"ok":True,"request_id":rid,"status":"pending"}

@app.get("/api/requests")
def my_requests(uid: int = __import__("fastapi").Depends(auth)):
    with db() as c:
        rows=c.execute("SELECT id,kind,amount,note,status,created_at FROM requests WHERE tg_id=? ORDER BY created_at DESC LIMIT 50",(uid,)).fetchall()
    return [dict(r) for r in rows]

def require_admin(uid):
    if uid not in ADMIN_IDS: raise HTTPException(403,"Admin only")

@app.get("/api/admin/overview")
def admin_overview(uid: int = __import__("fastapi").Depends(auth)):
    require_admin(uid)
    with db() as c:
        users=c.execute("SELECT COUNT(*) n FROM users").fetchone()["n"]
        lobbies=c.execute("SELECT COUNT(*) n FROM lobbies WHERE status='waiting'").fetchone()["n"]
        pending=c.execute("SELECT COUNT(*) n FROM requests WHERE status='pending'").fetchone()["n"]
        req=c.execute("SELECT * FROM requests WHERE status='pending' ORDER BY created_at DESC LIMIT 100").fetchall()
    return {"users":users,"waiting_lobbies":lobbies,"pending_requests":pending,"requests":[dict(x) for x in req]}

@app.post("/api/admin/settings")
def admin_setting(data: SettingUpdate, uid: int = __import__("fastapi").Depends(auth)):
    require_admin(uid)
    allowed={"maintenance","referral_bonus","daily_bonus","welcome_text"}
    if data.key not in allowed: raise HTTPException(400,"Setting not allowed")
    with db() as c: c.execute("INSERT OR REPLACE INTO settings VALUES(?,?)",(data.key,data.value[:500]))
    return {"ok":True}

@app.post("/api/admin/credit")
def admin_credit(data: CreditRequest, uid: int = __import__("fastapi").Depends(auth)):
    require_admin(uid)
    if data.bucket not in ("balance","bonus") or abs(data.amount)>1000000: raise HTTPException(400,"Invalid adjustment")
    col="balance" if data.bucket=="balance" else "bonus_balance"
    with db() as c:
        c.execute(f"UPDATE users SET {col}=MAX(0,{col}+?) WHERE tg_id=?",(data.amount,data.tg_id))
        c.execute("INSERT INTO ledger(tg_id,amount,bucket,reason,actor,created_at) VALUES(?,?,?,?,?,?)",
                  (data.tg_id,data.amount,data.bucket,data.reason,uid,int(time.time())))
    return {"ok":True}

@app.post("/api/admin/requests/{rid}/resolve")
def resolve_request(rid: str, data: dict, uid: int = __import__("fastapi").Depends(auth)):
    require_admin(uid)
    status=data.get("status")
    if status not in ("approved","rejected"): raise HTTPException(400,"Invalid status")
    with db() as c:
        r=c.execute("SELECT * FROM requests WHERE id=? AND status='pending'",(rid,)).fetchone()
        if not r: raise HTTPException(404,"Request not found")
        if status=="approved":
            col="bonus_balance" if r["kind"]=="bonus_credit" else "bonus_balance"
            delta=r["amount"] if r["kind"]=="bonus_credit" else -r["amount"]
            c.execute(f"UPDATE users SET {col}=MAX(0,{col}+?) WHERE tg_id=?",(delta,r["tg_id"]))
            c.execute("INSERT INTO ledger(tg_id,amount,bucket,reason,actor,created_at) VALUES(?,?,?,?,?,?)",
                      (r["tg_id"],delta,"bonus",r["kind"],uid,int(time.time())))
        c.execute("UPDATE requests SET status=?,handled_by=? WHERE id=?",(status,uid,rid))
    return {"ok":True}

@app.get("/api/admin/users")
def admin_users(q: str="", uid: int = __import__("fastapi").Depends(auth)):
    require_admin(uid)
    with db() as c:
        rows=c.execute("SELECT tg_id,username,first_name,balance,bonus_balance,created_at FROM users WHERE CAST(tg_id AS TEXT) LIKE ? OR username LIKE ? ORDER BY created_at DESC LIMIT 100",(f"%{q}%",f"%{q}%")).fetchall()
    return [dict(r) for r in rows]

@app.websocket("/ws/lobby/{lid}")
async def lobby_ws(ws: WebSocket, lid: str):
    await ws.accept()
    try:
        while True:
            await ws.send_json({"type":"heartbeat","lobby_id":lid,"server_time":int(time.time())})
            await __import__("asyncio").sleep(15)
    except WebSocketDisconnect:
        pass

@DP.message(CommandStart())
async def start(message: Message):
    payload=(message.text or "").split(maxsplit=1)
    ref=None
    if len(payload)>1 and payload[1].isdigit(): ref=int(payload[1])
    u=message.from_user
    ensure_user(u.id,u.username or "",u.first_name or "",u.language_code or "ru",ref)
    kb=InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="Открыть игру",web_app=WebAppInfo(url=WEBAPP_URL))]])
    await message.answer("Добро пожаловать в <b>DurakMaster</b>.",reply_markup=kb)

@app.on_event("startup")
async def startup():
    if BOT:
        import asyncio
        asyncio.create_task(DP.start_polling(BOT))

@app.on_event("shutdown")
async def shutdown():
    if BOT: await BOT.session.close()

app.mount("/static",StaticFiles(directory=".",html=False),name="static")
